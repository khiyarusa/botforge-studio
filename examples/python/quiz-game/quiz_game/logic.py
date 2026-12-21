from .runtime import Button, IncomingMessage, TableRow, Transport, User
import os
from .database import Database

# Bot logic generated from BotForge Studio IR. Edit it freely.
class Logic:
    def __init__(self, database_path: str | None = None) -> None:
        self._database = Database(database_path or os.environ.get("BOTFORGE_DB_PATH", "botforge.db"))
        self._last_purchase_ok = False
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

