from .runtime import Button, IncomingMessage, TableRow, Transport, User
import json
import re
import json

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
        if (not is_button) and (not is_mini_app) and command == "/read":
            await self._run_b_read_send(transport)
        if (not is_button) and (not is_mini_app) and command == "/make":
            await self._run_b_make_send(transport)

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
        return {"updates": self._updates_count, "errors": self._errors_count, "users": len(self._known_users), "subscribers": sum(1 for key in self.tables if key.startswith("subscriber:")), "orders": int(summary["orders"]), "revenue": float(summary["revenue"]), "paid": int(summary["paid"]), "lastErrors": self._recent_errors[-5:]}

    def admin_stats_json(self) -> str:
        return json.dumps(self._admin_stats(), ensure_ascii=False)

    def admin_backup_json(self) -> str:
        users = [{"id": user.id, "name": user.name, "username": user.username, "isAdmin": user.is_admin} for user in self._known_users.values()]
        return json.dumps({"project": "JSON automation", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self._recent_errors, "database": None}, ensure_ascii=False)


    async def _run_b_read_send(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_read_text())

    def _value_b_read_text(self) -> str:
        return str(self._value_b_read_prefix()) + str(self._value_b_read_value())

    def _value_b_read_prefix(self) -> str:
        return "Name: "

    def _value_b_read_value(self) -> str:
        json_text = self._value_b_read_json()
        json_path = str(self._value_b_read_path())
        try:
            value = json.loads(json_text)
            for part in json_path.split("."):
                if not part:
                    continue
                if isinstance(value, list):
                    index = int(part)
                    value = value[index] if -len(value) <= index < len(value) else None
                elif isinstance(value, dict):
                    value = value.get(part)
                else:
                    value = None
                if value is None:
                    break
            if value is None:
                return ""
            return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
        except Exception:
            return ""

    def _value_b_read_json(self) -> str:
        return json.dumps({str(self._value_b_read_key()): str(self._value_b_read_name())}, ensure_ascii=False)

    def _value_b_read_key(self) -> str:
        return "name"

    def _value_b_read_name(self) -> str:
        return "Mina"

    def _value_b_read_path(self) -> str:
        return "name"

    async def _run_b_make_send(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_make_json_value())

    def _value_b_make_json_value(self) -> str:
        return json.dumps({str(self._value_b_make_key()): str(self._value_b_make_value())}, ensure_ascii=False)

    def _value_b_make_key(self) -> str:
        return "reply"

    def _value_b_make_value(self) -> str:
        return "Hello from blocks"

