from .runtime import Button, IncomingMessage, TableRow, Transport, User
import json
import re
import time
import os
from .database import Database

# Bot logic generated from BotForge Studio IR. Edit it freely.
class Logic:
    def __init__(self, database_path: str | None = None) -> None:
        self._database = Database(database_path or os.environ.get("BOTFORGE_DB_PATH", "botforge.db"))
        self._last_purchase_ok = False
        self.variables: dict[str, int | float] = {}
        self.tables: dict[str, str] = {}
        self._updates_count = 0
        self._errors_count = 0
        self._recent_errors: list[str] = []
        self._known_users: dict[int, User] = {}
        self._current_user = User(id=0, name="")
        self._incoming = IncomingMessage(id="", text="", sender=self._current_user)
        self._message_counter = 0

    @staticmethod
    def _analytics_hash(value: str) -> str:
        hashed = 2166136261
        for byte in str(value).encode("utf-8"):
            hashed = ((hashed ^ byte) * 16777619) & 0xFFFFFFFF
        return f"{hashed:08x}"

    @staticmethod
    def _analytics_day() -> int:
        return int(time.time() // 86400)

    def _analytics_summary(self) -> dict:
        day = self._analytics_day()
        dau = sum(1 for key in self.tables if key.startswith(f"analytics:dau:{day}:"))
        events = {}
        funnel = []
        for key, value in self.tables.items():
            if key.startswith("analytics:event:"):
                try:
                    events[key[len("analytics:event:"):]] = int(float(value or 0))
                except ValueError:
                    events[key[len("analytics:event:"):]] = 0
            elif key.startswith("analytics:funnel:"):
                rest = key[len("analytics:funnel:"):]
                order_text, _, step = rest.partition(":")
                try:
                    order = int(order_text)
                    count = int(float(value or 0))
                except ValueError:
                    order, count = 0, 0
                funnel.append({"order": order, "step": step, "count": count})
        funnel.sort(key=lambda item: (item["order"], item["step"]))
        rate = round(self._errors_count * 100.0 / self._updates_count, 2) if self._updates_count else 0.0
        return {"dau": dau, "events": events, "funnel": funnel, "errorRate": rate}

    async def handle_message(
        self,
        text: str,
        user: User,
        transport: Transport,
        *,
        is_button: bool = False,
        mini_app_data: str | None = None,
    ) -> None:
        is_mini_app = mini_app_data is not None
        self._message_counter += 1
        self._updates_count += 1
        if user.id != 0:
            self._known_users[user.id] = user
            while len(self._known_users) > 5000:
                self._known_users.pop(next(iter(self._known_users)))
        self._current_user = user
        self._incoming = IncomingMessage(
            id=f"msg-{self._message_counter}",
            text=text,
            sender=user,
        )
        stripped = text.strip()
        command = stripped.split()[0] if stripped else ""
        if (not is_button) and (not is_mini_app) and command == "/daily":
            await self._run_b_daily_reward(transport)
        if (not is_button) and (not is_mini_app) and command == "/mission":
            await self._run_b_mission_reward(transport)
        if (not is_button) and (not is_mini_app) and command == "/shop":
            await self._run_b_send_shop(transport)
        if (not is_mini_app) and is_button and text.strip().casefold() == "apple (10)".casefold():
            await self._run_b_buy_apple(transport)
        if (not is_mini_app) and is_button and text.strip().casefold() == "potion (25)".casefold():
            await self._run_b_buy_potion(transport)
        if (not is_button) and (not is_mini_app) and command == "/use":
            await self._run_b_use_apple(transport)
        if (not is_button) and (not is_mini_app) and command == "/bag":
            await self._run_b_send_bag(transport)
        if (not is_button) and (not is_mini_app) and command == "/pay":
            await self._run_b_set_paid(transport)
        if (not is_button) and (not is_mini_app) and command == "/status":
            await self._run_b_send_status(transport)
        if (not is_button) and (not is_mini_app) and command == "/sales":
            await self._run_b_send_sales(transport)

    def record_error(self, message: str) -> None:
        self._errors_count += 1
        clean = re.sub(r"\d{5,}:[A-Za-z0-9_-]{10,}", "[redacted]", str(message or ""))[:240]
        if clean:
            self._recent_errors.append(clean)
            if len(self._recent_errors) > 10:
                self._recent_errors = self._recent_errors[-10:]

    def _admin_recipient_list(self, segment: str) -> list[str]:
        ids: set[str] = set()
        normalized = str(segment or "").strip().casefold()
        def add_known(admins_only: bool) -> None:
            for user in self._known_users.values():
                if (not admins_only) or user.is_admin:
                    ids.add(str(user.id))
        def add_subscribers(prefix: str) -> None:
            for key in self.tables:
                if key.startswith(prefix):
                    ids.add(key[len(prefix):])
        if normalized in ("", "all"):
            add_known(False)
            add_subscribers("subscriber:")
        elif normalized == "users":
            add_known(False)
        elif normalized == "admins":
            add_known(True)
        elif normalized == "subscribers":
            add_subscribers("subscriber:")
        elif normalized.startswith("tag:"):
            add_subscribers(f"segment:{normalized[4:]}:")
        return sorted(ids)

    def admin_recipient_total(self, segment: str) -> int:
        return len(self._admin_recipient_list(segment))

    def admin_recipients(self, segment: str, offset: int = 0, limit: int = 25) -> list[str]:
        safe_offset = max(0, int(offset or 0))
        safe_limit = min(100, max(1, int(limit or 25)))
        return self._admin_recipient_list(segment)[safe_offset : safe_offset + safe_limit]

    def _admin_stats(self) -> dict:
        summary = self._database.admin_summary()
        return {"updates": self._updates_count, "errors": self._errors_count, "users": len(self._known_users), "subscribers": sum(1 for key in self.tables if key.startswith("subscriber:")), "orders": int(summary["orders"]), "revenue": float(summary["revenue"]), "paid": int(summary["paid"]), "lastErrors": self._recent_errors[-5:], "analytics": self._analytics_summary()}

    def admin_stats_json(self) -> str:
        return json.dumps(self._admin_stats(), ensure_ascii=False)

    def admin_backup_json(self) -> str:
        users = [{"id": user.id, "name": user.name, "username": user.username, "isAdmin": user.is_admin} for user in self._known_users.values()]
        return json.dumps({"project": "Shop store", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self._recent_errors, "database": self._database.backup_snapshot()}, ensure_ascii=False)


    def restore_backup_json(self, raw: str) -> bool:
        if not isinstance(raw, str) or len(raw) > 2_000_000:
            return False
        try:
            payload = json.loads(raw)
        except (ValueError, TypeError):
            return False
        if not isinstance(payload, dict):
            return False
        variables = payload.get("variables")
        tables = payload.get("tables")
        if not isinstance(variables, dict) or not isinstance(tables, dict):
            return False
        restored_variables: dict[str, int | float] = {}
        for key, value in variables.items():
            if isinstance(key, str) and isinstance(value, (int, float)) and not isinstance(value, bool):
                restored_variables[key[:80]] = value
        restored_tables: dict[str, str] = {}
        for key, value in tables.items():
            if isinstance(key, str) and isinstance(value, (str, int, float, bool)):
                restored_tables[key[:120]] = str(value)
        self.variables = restored_variables
        self.tables = restored_tables
        return True

    async def _run_b_daily_reward(self, transport: Transport) -> None:
        self._database.daily_reward(str(self._current_user.id), self._value_b_daily_amount())
        await self._run_b_send_daily(transport)

    def _value_b_daily_amount(self) -> int | float:
        return 100

    async def _run_b_send_daily(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_daily_text())

    def _value_b_daily_text(self) -> str:
        return "Daily 100 coins added (once per day)."

    async def _run_b_mission_reward(self, transport: Transport) -> None:
        self._database.reward_once(str(self._current_user.id), "shop_mission_1", self._value_b_mission_amount())
        await self._run_b_send_mission(transport)

    def _value_b_mission_amount(self) -> int | float:
        return 20

    async def _run_b_send_mission(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_mission_text())

    def _value_b_mission_text(self) -> str:
        return "Mission reward: 20 coins (once)."

    async def _run_b_send_shop(self, transport: Transport) -> None:
        buttons = [
            Button(text="Apple (10)", payload="Apple (10)"),
            Button(text="Potion (25)", payload="Potion (25)"),
        ]
        await transport.send_message(self._value_b_shop_text(), buttons=buttons)

    def _value_b_shop_text(self) -> str:
        return "Choose an item:"

    async def _run_b_buy_apple(self, transport: Transport) -> None:
        self._last_purchase_ok = self._database.buy(str(self._current_user.id), "Apple", self._value_b_apple_price())
        await self._run_b_apple_ok_if(transport)

    def _value_b_apple_price(self) -> int | float:
        return 10

    async def _run_b_apple_ok_if(self, transport: Transport) -> None:
        if self._value_b_apple_ok():
            await self._run_b_send_apple_receipt(transport)
        await self._run_b_apple_fail_if(transport)

    def _value_b_apple_ok(self) -> bool:
        return self._last_purchase_ok

    async def _run_b_send_apple_receipt(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_apple_receipt())

    def _value_b_apple_receipt(self) -> str:
        return self._database.last_receipt(str(self._current_user.id))

    async def _run_b_apple_fail_if(self, transport: Transport) -> None:
        if self._value_b_apple_not_ok():
            await self._run_b_send_apple_fail(transport)

    def _value_b_apple_not_ok(self) -> bool:
        return not (self._value_b_apple_ok_2())

    def _value_b_apple_ok_2(self) -> bool:
        return self._last_purchase_ok

    async def _run_b_send_apple_fail(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_apple_fail())

    def _value_b_apple_fail(self) -> str:
        return "Not enough coins for Apple."

    async def _run_b_buy_potion(self, transport: Transport) -> None:
        self._last_purchase_ok = self._database.buy(str(self._current_user.id), "Potion", self._value_b_potion_price())
        await self._run_b_potion_ok_if(transport)

    def _value_b_potion_price(self) -> int | float:
        return 25

    async def _run_b_potion_ok_if(self, transport: Transport) -> None:
        if self._value_b_potion_ok():
            await self._run_b_send_potion_receipt(transport)
        await self._run_b_potion_fail_if(transport)

    def _value_b_potion_ok(self) -> bool:
        return self._last_purchase_ok

    async def _run_b_send_potion_receipt(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_potion_receipt())

    def _value_b_potion_receipt(self) -> str:
        return self._database.last_receipt(str(self._current_user.id))

    async def _run_b_potion_fail_if(self, transport: Transport) -> None:
        if self._value_b_potion_not_ok():
            await self._run_b_send_potion_fail(transport)

    def _value_b_potion_not_ok(self) -> bool:
        return not (self._value_b_potion_ok_2())

    def _value_b_potion_ok_2(self) -> bool:
        return self._last_purchase_ok

    async def _run_b_send_potion_fail(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_potion_fail())

    def _value_b_potion_fail(self) -> str:
        return "Not enough coins for Potion."

    async def _run_b_use_apple(self, transport: Transport) -> None:
        self._database.inventory_remove(str(self._current_user.id), self._value_b_use_item(), self._value_b_use_quantity())
        await self._run_b_send_use(transport)

    def _value_b_use_item(self) -> str:
        return "Apple"

    def _value_b_use_quantity(self) -> int | float:
        return 1

    async def _run_b_send_use(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_use_text())

    def _value_b_use_text(self) -> str:
        return "Used one Apple from your bag."

    async def _run_b_send_bag(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_bag_text())

    def _value_b_bag_text(self) -> str:
        return str(self._value_b_bag_label()) + str(self._value_b_bag_count_text())

    def _value_b_bag_label(self) -> str:
        return "Apples in bag: "

    def _value_b_bag_count_text(self) -> str:
        return format(self._value_b_bag_count(), "g")

    def _value_b_bag_count(self) -> int | float:
        return self._database.inventory_count(str(self._current_user.id), self._value_b_bag_item())

    def _value_b_bag_item(self) -> str:
        return "Apple"

    async def _run_b_set_paid(self, transport: Transport) -> None:
        self._database.set_payment_status(str(self._current_user.id), "paid")
        await self._run_b_send_pay(transport)

    async def _run_b_send_pay(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_pay_text())

    def _value_b_pay_text(self) -> str:
        return "Payment status updated to paid."

    async def _run_b_send_status(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_status_text())

    def _value_b_status_text(self) -> str:
        return str(self._value_b_status_label()) + str(self._value_b_status_value_text())

    def _value_b_status_label(self) -> str:
        return "Payment: "

    def _value_b_status_value_text(self) -> str:
        return self._database.last_payment_status(str(self._current_user.id))

    async def _run_b_send_sales(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_sales_text())

    def _value_b_sales_text(self) -> str:
        return self._database.sales_report()

