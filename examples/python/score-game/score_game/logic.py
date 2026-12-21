from .runtime import Button, IncomingMessage, TableRow, Transport, User
import json
import re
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
            await self._run_b_db_set(transport)
        if (not is_mini_app) and is_button and text.strip().casefold() == "add 5".casefold():
            await self._run_b_db_update(transport)
        if (not is_mini_app) and is_button and text.strip().casefold() == "show rank".casefold():
            await self._run_b_rank_if(transport)
        if (not is_button) and (not is_mini_app) and command == "/status":
            await self._run_b_status_if(transport)
        if (not is_button) and (not is_mini_app) and command == "/leaders":
            await self._run_b_sort_if(transport)
        if (not is_button) and (not is_mini_app) and command == "/remove":
            await self._run_b_db_delete(transport)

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
        return {"updates": self._updates_count, "errors": self._errors_count, "users": len(self._known_users), "subscribers": sum(1 for key in self.tables if key.startswith("subscriber:")), "orders": int(summary["orders"]), "revenue": float(summary["revenue"]), "paid": int(summary["paid"]), "lastErrors": self._recent_errors[-5:]}

    def admin_stats_json(self) -> str:
        return json.dumps(self._admin_stats(), ensure_ascii=False)

    def admin_backup_json(self) -> str:
        users = [{"id": user.id, "name": user.name, "username": user.username, "isAdmin": user.is_admin} for user in self._known_users.values()]
        return json.dumps({"project": "Score game", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self._recent_errors, "database": self._database.backup_snapshot()}, ensure_ascii=False)


    async def _run_b_db_set(self, transport: Transport) -> None:
        self._database.set(self._value_b_play_key(), self._value_b_play_name(), self._value_b_play_number())
        await self._run_b_send_play(transport)

    def _value_b_play_key(self) -> str:
        return str(self._current_user.id)

    def _value_b_play_name(self) -> str:
        user = self._value_b_play_user()
        return user.name if user is not None else ""

    def _value_b_play_user(self) -> User:
        return self._current_user

    def _value_b_play_number(self) -> int | float:
        return 10

    async def _run_b_send_play(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_play_text())

    def _value_b_play_text(self) -> str:
        return "Score saved as 10!"

    async def _run_b_db_update(self, transport: Transport) -> None:
        self._database.update(self._value_b_add_key(), self._value_b_add_name(), self._value_b_add_number())
        await self._run_b_send_add(transport)

    def _value_b_add_key(self) -> str:
        return str(self._current_user.id)

    def _value_b_add_name(self) -> str:
        user = self._value_b_add_user()
        return user.name if user is not None else ""

    def _value_b_add_user(self) -> User:
        return self._current_user

    def _value_b_add_number(self) -> int | float:
        return 15

    async def _run_b_send_add(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_add_text())

    def _value_b_add_text(self) -> str:
        return "Score updated to 15!"

    async def _run_b_rank_if(self, transport: Transport) -> None:
        if self._value_b_rank_compare():
            await self._run_b_rank_send(transport)

    def _value_b_rank_compare(self) -> bool:
        return (self._value_b_rank_value()) == (self._value_b_rank_one())

    def _value_b_rank_value(self) -> int | float:
        return self._database.rank(self._value_b_rank_key())

    def _value_b_rank_key(self) -> str:
        return str(self._current_user.id)

    def _value_b_rank_one(self) -> int | float:
        return 1

    async def _run_b_rank_send(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_rank_text())

    def _value_b_rank_text(self) -> str:
        return "You are number 1!"

    async def _run_b_status_if(self, transport: Transport) -> None:
        if self._value_b_status_compare():
            await self._run_b_status_send(transport)

    def _value_b_status_compare(self) -> bool:
        return (self._value_b_status_count()) > (self._value_b_status_zero())

    def _value_b_status_count(self) -> int | float:
        return self._database.count()

    def _value_b_status_zero(self) -> int | float:
        return 0

    async def _run_b_status_send(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_status_text())

    def _value_b_status_text(self) -> str:
        return "Scores are saved."

    async def _run_b_sort_if(self, transport: Transport) -> None:
        if self._value_b_sort_compare():
            await self._run_b_sort_send(transport)

    def _value_b_sort_compare(self) -> bool:
        return (self._value_b_sort_length()) > (self._value_b_sort_zero())

    def _value_b_sort_length(self) -> int | float:
        return len(self._value_b_sort_keys())

    def _value_b_sort_keys(self) -> list[str]:
        return self._database.sort("desc")

    def _value_b_sort_zero(self) -> int | float:
        return 0

    async def _run_b_sort_send(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_sort_text())

    def _value_b_sort_text(self) -> str:
        return "Leaderboard is ready."

    async def _run_b_db_delete(self, transport: Transport) -> None:
        self._database.delete(self._value_b_remove_key())
        await self._run_b_send_remove(transport)

    def _value_b_remove_key(self) -> str:
        return str(self._current_user.id)

    async def _run_b_send_remove(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_remove_text())

    def _value_b_remove_text(self) -> str:
        return "Score removed."

