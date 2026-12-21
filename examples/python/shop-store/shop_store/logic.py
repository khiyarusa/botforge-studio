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
        if (not is_button) and (not is_mini_app) and command == "/daily":
            await self._run_b_daily_reward(transport)
        if (not is_button) and (not is_mini_app) and command == "/mission":
            await self._run_b_mission_reward(transport)
        if (not is_button) and (not is_mini_app) and command == "/shop":
            await self._run_b_send_shop(transport)
        if (not is_mini_app) and is_button and text.strip().casefold() == "apple (10)".casefold():
            await self._run_b_buy_apple(transport)
        if (not is_mini_app) and is_button and text.strip().casefold() == "potion (25)".casefold():
            await self._run_b_buy_potion(transport)
        if (not is_button) and (not is_mini_app) and command == "/use":
            await self._run_b_use_apple(transport)
        if (not is_button) and (not is_mini_app) and command == "/bag":
            await self._run_b_send_bag(transport)
        if (not is_button) and (not is_mini_app) and command == "/pay":
            await self._run_b_set_paid(transport)
        if (not is_button) and (not is_mini_app) and command == "/status":
            await self._run_b_send_status(transport)
        if (not is_button) and (not is_mini_app) and command == "/sales":
            await self._run_b_send_sales(transport)

    async def _run_b_daily_reward(self, transport: Transport) -> None:
        self._database.daily_reward(str(self._current_user.id), self._value_b_daily_amount())
        await self._run_b_send_daily(transport)

    def _value_b_daily_amount(self) -> int | float:
        return 100

    async def _run_b_send_daily(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_daily_text())

    def _value_b_daily_text(self) -> str:
        return "Daily 100 coins added (once per day)."

    async def _run_b_mission_reward(self, transport: Transport) -> None:
        self._database.reward_once(str(self._current_user.id), "shop_mission_1", self._value_b_mission_amount())
        await self._run_b_send_mission(transport)

    def _value_b_mission_amount(self) -> int | float:
        return 20

    async def _run_b_send_mission(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_mission_text())

    def _value_b_mission_text(self) -> str:
        return "Mission reward: 20 coins (once)."

    async def _run_b_send_shop(self, transport: Transport) -> None:
        buttons = [
            Button(text="Apple (10)", payload="Apple (10)"),
            Button(text="Potion (25)", payload="Potion (25)"),
        ]
        await transport.send_message(self._value_b_shop_text(), buttons=buttons)

    def _value_b_shop_text(self) -> str:
        return "Choose an item:"

    async def _run_b_buy_apple(self, transport: Transport) -> None:
        self._last_purchase_ok = self._database.buy(str(self._current_user.id), "Apple", self._value_b_apple_price())
        await self._run_b_apple_ok_if(transport)

    def _value_b_apple_price(self) -> int | float:
        return 10

    async def _run_b_apple_ok_if(self, transport: Transport) -> None:
        if self._value_b_apple_ok():
            await self._run_b_send_apple_receipt(transport)
        await self._run_b_apple_fail_if(transport)

    def _value_b_apple_ok(self) -> bool:
        return self._last_purchase_ok

    async def _run_b_send_apple_receipt(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_apple_receipt())

    def _value_b_apple_receipt(self) -> str:
        return self._database.last_receipt(str(self._current_user.id))

    async def _run_b_apple_fail_if(self, transport: Transport) -> None:
        if self._value_b_apple_not_ok():
            await self._run_b_send_apple_fail(transport)

    def _value_b_apple_not_ok(self) -> bool:
        return not (self._value_b_apple_ok_2())

    def _value_b_apple_ok_2(self) -> bool:
        return self._last_purchase_ok

    async def _run_b_send_apple_fail(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_apple_fail())

    def _value_b_apple_fail(self) -> str:
        return "Not enough coins for Apple."

    async def _run_b_buy_potion(self, transport: Transport) -> None:
        self._last_purchase_ok = self._database.buy(str(self._current_user.id), "Potion", self._value_b_potion_price())
        await self._run_b_potion_ok_if(transport)

    def _value_b_potion_price(self) -> int | float:
        return 25

    async def _run_b_potion_ok_if(self, transport: Transport) -> None:
        if self._value_b_potion_ok():
            await self._run_b_send_potion_receipt(transport)
        await self._run_b_potion_fail_if(transport)

    def _value_b_potion_ok(self) -> bool:
        return self._last_purchase_ok

    async def _run_b_send_potion_receipt(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_potion_receipt())

    def _value_b_potion_receipt(self) -> str:
        return self._database.last_receipt(str(self._current_user.id))

    async def _run_b_potion_fail_if(self, transport: Transport) -> None:
        if self._value_b_potion_not_ok():
            await self._run_b_send_potion_fail(transport)

    def _value_b_potion_not_ok(self) -> bool:
        return not (self._value_b_potion_ok_2())

    def _value_b_potion_ok_2(self) -> bool:
        return self._last_purchase_ok

    async def _run_b_send_potion_fail(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_potion_fail())

    def _value_b_potion_fail(self) -> str:
        return "Not enough coins for Potion."

    async def _run_b_use_apple(self, transport: Transport) -> None:
        self._database.inventory_remove(str(self._current_user.id), self._value_b_use_item(), self._value_b_use_quantity())
        await self._run_b_send_use(transport)

    def _value_b_use_item(self) -> str:
        return "Apple"

    def _value_b_use_quantity(self) -> int | float:
        return 1

    async def _run_b_send_use(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_use_text())

    def _value_b_use_text(self) -> str:
        return "Used one Apple from your bag."

    async def _run_b_send_bag(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_bag_text())

    def _value_b_bag_text(self) -> str:
        return str(self._value_b_bag_label()) + str(self._value_b_bag_count_text())

    def _value_b_bag_label(self) -> str:
        return "Apples in bag: "

    def _value_b_bag_count_text(self) -> str:
        return format(self._value_b_bag_count(), "g")

    def _value_b_bag_count(self) -> int | float:
        return self._database.inventory_count(str(self._current_user.id), self._value_b_bag_item())

    def _value_b_bag_item(self) -> str:
        return "Apple"

    async def _run_b_set_paid(self, transport: Transport) -> None:
        self._database.set_payment_status(str(self._current_user.id), "paid")
        await self._run_b_send_pay(transport)

    async def _run_b_send_pay(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_pay_text())

    def _value_b_pay_text(self) -> str:
        return "Payment status updated to paid."

    async def _run_b_send_status(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_status_text())

    def _value_b_status_text(self) -> str:
        return str(self._value_b_status_label()) + str(self._value_b_status_value_text())

    def _value_b_status_label(self) -> str:
        return "Payment: "

    def _value_b_status_value_text(self) -> str:
        return self._database.last_payment_status(str(self._current_user.id))

    async def _run_b_send_sales(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_sales_text())

    def _value_b_sales_text(self) -> str:
        return self._database.sales_report()

