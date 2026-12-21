from .runtime import Button, IncomingMessage, TableRow, Transport, User
import json
import re
import time

# Bot logic generated from BotForge Studio IR. Edit it freely.
class Logic:
    def __init__(self) -> None:
        self.variables: dict[str, int | float] = {}
        self.tables: dict[str, str] = {}
        self._updates_count = 0
        self._errors_count = 0
        self._recent_errors: list[str] = []
        self._known_users: dict[int, User] = {}
        self._current_user = User(id=0, name="")
        self._incoming = IncomingMessage(id="", text="", sender=self._current_user)
        self._message_counter = 0
        self._scene_background = "#fff8f2"
        self._sprites: dict[str, dict[str, float]] = {}
        self._scene_score = 0.0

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
        if (not is_button) and (not is_mini_app) and command == "/play":
            await self._run_b_scene_bg(transport)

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
        summary = {"orders": 0, "revenue": 0.0, "paid": 0}
        return {"updates": self._updates_count, "errors": self._errors_count, "users": len(self._known_users), "subscribers": sum(1 for key in self.tables if key.startswith("subscriber:")), "orders": int(summary["orders"]), "revenue": float(summary["revenue"]), "paid": int(summary["paid"]), "lastErrors": self._recent_errors[-5:], "analytics": self._analytics_summary()}

    def admin_stats_json(self) -> str:
        return json.dumps(self._admin_stats(), ensure_ascii=False)

    def admin_backup_json(self) -> str:
        users = [{"id": user.id, "name": user.name, "username": user.username, "isAdmin": user.is_admin} for user in self._known_users.values()]
        return json.dumps({"project": "2D sprite game", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self._recent_errors, "database": None}, ensure_ascii=False)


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

    async def _run_b_scene_bg(self, transport: Transport) -> None:
        self._scene_background = "#10162a"
        await self._run_b_create_hero(transport)

    async def _run_b_create_hero(self, transport: Transport) -> None:
        self._sprites["hero"] = {"x": float(self._value_b_hero_x()), "y": float(self._value_b_hero_y()), "width": float(10), "height": float(10)}
        await self._run_b_create_coin(transport)

    def _value_b_hero_x(self) -> int | float:
        return 0

    def _value_b_hero_y(self) -> int | float:
        return 0

    async def _run_b_create_coin(self, transport: Transport) -> None:
        self._sprites["coin"] = {"x": float(self._value_b_coin_x()), "y": float(self._value_b_coin_y()), "width": float(10), "height": float(10)}
        await self._run_b_move_hero(transport)

    def _value_b_coin_x(self) -> int | float:
        return 8

    def _value_b_coin_y(self) -> int | float:
        return 0

    async def _run_b_move_hero(self, transport: Transport) -> None:
        sprite = self._sprites.get("hero")
        if sprite is not None:
            sprite["x"] += float(self._value_b_move_dx())
            sprite["y"] += float(self._value_b_move_dy())
        await self._run_b_touch_if(transport)

    def _value_b_move_dx(self) -> int | float:
        return 10

    def _value_b_move_dy(self) -> int | float:
        return 0

    async def _run_b_touch_if(self, transport: Transport) -> None:
        if self._value_b_touch_cond():
            await self._run_b_add_score(transport)
        await self._run_b_status_send(transport)

    def _value_b_touch_cond(self) -> bool:
        first = self._sprites.get("hero")
        second = self._sprites.get("coin")
        return bool(first is not None and second is not None and first["x"] < second["x"] + second["width"] and first["x"] + first["width"] > second["x"] and first["y"] < second["y"] + second["height"] and first["y"] + first["height"] > second["y"])

    async def _run_b_add_score(self, transport: Transport) -> None:
        self._scene_score += float(self._value_b_score_points())
        await self._run_b_score_send(transport)

    def _value_b_score_points(self) -> int | float:
        return 1

    async def _run_b_score_send(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_score_text())

    def _value_b_score_text(self) -> str:
        return str(self._value_b_score_prefix()) + str(self._value_b_score_number())

    def _value_b_score_prefix(self) -> str:
        return "Score: "

    def _value_b_score_number(self) -> str:
        return format(self._value_b_score_value(), "g")

    def _value_b_score_value(self) -> int | float:
        return self._scene_score

    async def _run_b_status_send(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_status_text())

    def _value_b_status_text(self) -> str:
        return str(self._value_b_status_prefix()) + str(self._value_b_status_number())

    def _value_b_status_prefix(self) -> str:
        return "Hero x: "

    def _value_b_status_number(self) -> str:
        return format(self._value_b_hero_pos(), "g")

    def _value_b_hero_pos(self) -> int | float:
        sprite = self._sprites.get("hero")
        return float(sprite["x"]) if sprite is not None else 0.0

