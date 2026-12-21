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
        self._mini_app_score = 0

    @staticmethod
    def validate_mini_app_data(raw: str | None) -> int | float:
        if not isinstance(raw, str) or len(raw) == 0 or len(raw) > 2048:
            return 0
        try:
            parsed = json.loads(raw)
        except (ValueError, TypeError):
            return 0
        if not isinstance(parsed, dict):
            return 0
        if parsed.get("v") != 1 or parsed.get("game") != "tap":
            return 0
        score = parsed.get("score")
        duration = parsed.get("duration")
        if isinstance(score, bool) or not isinstance(score, int) or score < 0 or score > 100000:
            return 0
        if isinstance(duration, bool) or not isinstance(duration, int) or duration < 5 or duration > 120:
            return 0
        return score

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
        self._mini_app_score = self.validate_mini_app_data(mini_app_data) if is_mini_app else 0.0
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
            await self._run_b_send_mini_app(transport)
        if (not is_button) and is_mini_app:
            await self._run_b_send_score(transport)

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
        return json.dumps({"project": "Coin dash mini app", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self._recent_errors, "database": None}, ensure_ascii=False)


    async def _run_b_send_mini_app(self, transport: Transport) -> None:
        mini_app_text = self._value_b_play_intro()
        mini_app_url = str(self._value_b_play_url())
        if (
            mini_app_url.startswith("https://")
            and len("https://") < len(mini_app_url) <= 2048
            and not any(ch.isspace() for ch in mini_app_url)
        ):
            await transport.send_mini_app(mini_app_text, mini_app_url, "Play Coin dash")
        # Unsafe or non-HTTPS URLs are skipped; Telegram requires public HTTPS for mini apps.

    def _value_b_play_intro(self) -> str:
        return "Tap the coin inside Telegram and send your score!"

    def _value_b_play_url(self) -> str:
        return "https://example.com/botforge-miniapp/index.html"

    async def _run_b_send_score(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_score_text())

    def _value_b_score_text(self) -> str:
        return str(self._value_b_score_prefix()) + str(self._value_b_score_value())

    def _value_b_score_prefix(self) -> str:
        return "Score received: "

    def _value_b_score_value(self) -> str:
        return format(self._value_b_score_number(), "g")

    def _value_b_score_number(self) -> int | float:
        return self._mini_app_score

