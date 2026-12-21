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
        if (not is_button) and (not is_mini_app) and command == "/start":
            await self._run_b_send_question(transport)
        if (not is_button) and (not is_mini_app) and command == "/quiz":
            await self._run_b_send_question2(transport)
        if (not is_mini_app) and is_button and text.strip().casefold() == "4".casefold():
            await self._run_b_reward_once(transport)
        if (not is_mini_app) and is_button and text.strip().casefold() == "5".casefold():
            await self._run_b_send_wrong(transport)
        if (not is_button) and (not is_mini_app) and command == "/daily":
            await self._run_b_daily_reward(transport)
        if (not is_button) and (not is_mini_app) and command == "/hit":
            await self._run_b_lose_life(transport)
        if (not is_button) and (not is_mini_app) and command == "/restore":
            await self._run_b_restore_lives(transport)
        if (not is_button) and (not is_mini_app) and command == "/status":
            await self._run_b_send_status(transport)
        if (not is_button) and (not is_mini_app) and command == "/rank":
            await self._run_b_save_score(transport)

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
        return json.dumps({"project": "Quiz game", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self._recent_errors, "database": self._database.backup_snapshot()}, ensure_ascii=False)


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

    async def _run_b_send_question(self, transport: Transport) -> None:
        buttons = [
            Button(text="4", payload="4"),
            Button(text="5", payload="5"),
        ]
        await transport.send_message(self._value_b_question_text(), buttons=buttons)

    def _value_b_question_text(self) -> str:
        return "Quick quiz: What is 2 + 2?"

    async def _run_b_send_question2(self, transport: Transport) -> None:
        buttons = [
            Button(text="4", payload="4"),
            Button(text="5", payload="5"),
        ]
        await transport.send_message(self._value_b_question2_text(), buttons=buttons)

    def _value_b_question2_text(self) -> str:
        return "Another quiz: 2 + 2 = ?"

    async def _run_b_reward_once(self, transport: Transport) -> None:
        self._database.reward_once(str(self._current_user.id), "quiz_plus", self._value_b_reward_amount())
        await self._run_b_add_xp(transport)

    def _value_b_reward_amount(self) -> int | float:
        return 10

    async def _run_b_add_xp(self, transport: Transport) -> None:
        self._database.add_xp(str(self._current_user.id), self._value_b_xp_amount())
        await self._run_b_send_right(transport)

    def _value_b_xp_amount(self) -> int | float:
        return 50

    async def _run_b_send_right(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_right_text())

    def _value_b_right_text(self) -> str:
        return "Correct! You earned 10 coins and 50 XP."

    async def _run_b_send_wrong(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_wrong_text())

    def _value_b_wrong_text(self) -> str:
        return "Not quite. Try /quiz again!"

    async def _run_b_daily_reward(self, transport: Transport) -> None:
        self._database.daily_reward(str(self._current_user.id), self._value_b_daily_amount())
        await self._run_b_send_daily(transport)

    def _value_b_daily_amount(self) -> int | float:
        return 20

    async def _run_b_send_daily(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_daily_text())

    def _value_b_daily_text(self) -> str:
        return "Daily 20 coins added (once per day)."

    async def _run_b_lose_life(self, transport: Transport) -> None:
        self._database.set_lives(str(self._current_user.id), self._value_b_life_sum())
        await self._run_b_send_hit(transport)

    def _value_b_life_sum(self) -> int | float:
        return (self._value_b_lives_now()) + (self._value_b_minus_one())

    def _value_b_lives_now(self) -> int | float:
        return self._database.lives(str(self._current_user.id))

    def _value_b_minus_one(self) -> int | float:
        return -1

    async def _run_b_send_hit(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_hit_text())

    def _value_b_hit_text(self) -> str:
        return str(self._value_b_lives_label()) + str(self._value_b_lives_text())

    def _value_b_lives_label(self) -> str:
        return "Lives left: "

    def _value_b_lives_text(self) -> str:
        return format(self._value_b_lives_after(), "g")

    def _value_b_lives_after(self) -> int | float:
        return self._database.lives(str(self._current_user.id))

    async def _run_b_restore_lives(self, transport: Transport) -> None:
        self._database.set_lives(str(self._current_user.id), self._value_b_three_lives())

    def _value_b_three_lives(self) -> int | float:
        return 3

    async def _run_b_send_status(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_status_text())

    def _value_b_status_text(self) -> str:
        return str(self._value_b_coins_label()) + str(self._value_b_coins_text())

    def _value_b_coins_label(self) -> str:
        return "Coins: "

    def _value_b_coins_text(self) -> str:
        return format(self._value_b_coins_now(), "g")

    def _value_b_coins_now(self) -> int | float:
        return self._database.coins(str(self._current_user.id))

    async def _run_b_save_score(self, transport: Transport) -> None:
        self._database.set(self._value_b_rank_key(), self._value_b_rank_name(), self._value_b_rank_xp())
        await self._run_b_send_rank(transport)

    def _value_b_rank_key(self) -> str:
        return str(self._current_user.id)

    def _value_b_rank_name(self) -> str:
        user = self._value_b_rank_user()
        return user.name if user is not None else ""

    def _value_b_rank_user(self) -> User:
        return self._current_user

    def _value_b_rank_xp(self) -> int | float:
        return self._database.xp(str(self._current_user.id))

    async def _run_b_send_rank(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_rank_text())

    def _value_b_rank_text(self) -> str:
        return str(self._value_b_rank_label()) + str(self._value_b_rank_number_text())

    def _value_b_rank_label(self) -> str:
        return "Your rank: "

    def _value_b_rank_number_text(self) -> str:
        return format(self._value_b_rank_value(), "g")

    def _value_b_rank_value(self) -> int | float:
        return self._database.rank(self._value_b_rank_key_2())

    def _value_b_rank_key_2(self) -> str:
        return str(self._current_user.id)

