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
        if (not is_button) and (not is_mini_app) and command == "/read":
            await self._run_b_read_send(transport)
        if (not is_button) and (not is_mini_app) and command == "/make":
            await self._run_b_make_send(transport)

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

