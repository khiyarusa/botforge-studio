from .runtime import Button, IncomingMessage, TableRow, Transport, User
import json

# Bot logic generated from BotForge Studio IR. Edit it freely.
class Logic:
    def __init__(self) -> None:
        self.variables: dict[str, int | float] = {}
        self.tables: dict[str, str] = {}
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

