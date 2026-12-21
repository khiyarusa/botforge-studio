from .runtime import Button, IncomingMessage, TableRow, Transport, User

# Bot logic generated from BotForge Studio IR. Edit it freely.
class Logic:
    def __init__(self) -> None:
        self.variables: dict[str, int | float] = {}
        self.tables: dict[str, str] = {}
        self._current_user = User(id=0, name="")
        self._incoming = IncomingMessage(id="", text="", sender=self._current_user)
        self._message_counter = 0
        self._scene_background = "#fff8f2"
        self._sprites: dict[str, dict[str, float]] = {}
        self._scene_score = 0.0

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
        if (not is_button) and (not is_mini_app) and command == "/play":
            await self._run_b_scene_bg(transport)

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

