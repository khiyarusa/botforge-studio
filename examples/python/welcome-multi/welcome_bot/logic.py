from .runtime import Button, IncomingMessage, TableRow, Transport, User

# Bot logic generated from BotForge Studio IR. Edit it freely.
class Logic:
    def __init__(self) -> None:
        self.variables: dict[str, int | float] = {}
        self.tables: dict[str, str] = {}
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
        self._current_user = user
        self._incoming = IncomingMessage(
            id=f"msg-{self._message_counter}",
            text=text,
            sender=user,
        )
        stripped = text.strip()
        command = stripped.split()[0] if stripped else ""
        if (not is_button) and (not is_mini_app) and command == "/start":
            await self._run_b_send_1(transport)

    async def _run_b_send_1(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_txt_1())

    def _value_b_txt_1(self) -> str:
        return "Hello!"

