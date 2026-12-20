from __future__ import annotations

import asyncio
import logging
import os

from .logic import Logic
from .runtime import Button, IncomingMessage, TableRow, Transport, User

# aiogram 3 adapter: polling or webhook, retries and rate guidance.
def _load_env_file(path: str = ".env") -> None:
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as handle:
        for raw_line in handle:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def build_aiogram_app(token: str):
    from aiogram import Bot, Dispatcher
    from aiogram.exceptions import TelegramAPIError, TelegramRetryAfter
    from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message as TelegramMessage

    bot = Bot(token=token)
    dispatcher = Dispatcher()
    logic = Logic()
    min_interval = float(os.environ.get("BOTFORGE_MIN_SEND_INTERVAL", "0.05"))

    class AiogramTransport:
        def __init__(self, chat_id: int) -> None:
            self.chat_id = chat_id
            self._lock = asyncio.Lock()
            self._last_sent = 0.0

        async def send_message(self, text, buttons=None, reply_to=None):
            markup = None
            if buttons:
                markup = InlineKeyboardMarkup(
                    inline_keyboard=[[InlineKeyboardButton(text=button.text, callback_data=button.payload) for button in buttons]]
                )
            loop = asyncio.get_running_loop()
            async with self._lock:
                for _attempt in range(3):
                    delay = min_interval - (loop.time() - self._last_sent)
                    if delay > 0:
                        await asyncio.sleep(delay)
                    try:
                        await bot.send_message(self.chat_id, text, reply_markup=markup)
                        self._last_sent = loop.time()
                        return
                    except TelegramRetryAfter as error:
                        await asyncio.sleep(min(float(error.retry_after), 30.0))
                    except TelegramAPIError:
                        logging.exception("Telegram could not send a message.")
                        return

    @dispatcher.message()
    async def handle_message(message: TelegramMessage) -> None:
        if message.text is None or message.from_user is None:
            return
        user = User(
            id=message.from_user.id,
            name=message.from_user.full_name,
            username=message.from_user.username or "",
            is_admin=False,
        )
        try:
            await logic.handle_message(message.text, user, AiogramTransport(message.chat.id))
        except Exception:
            logging.exception("The bot handler failed.")

    @dispatcher.callback_query()
    async def handle_callback(callback: CallbackQuery) -> None:
        if callback.data is None or callback.from_user is None or callback.message is None:
            return
        await callback.answer()
        user = User(
            id=callback.from_user.id,
            name=callback.from_user.full_name,
            username=callback.from_user.username or "",
            is_admin=False,
        )
        try:
            await logic.handle_message(callback.data, user, AiogramTransport(callback.message.chat.id), is_button=True)
        except Exception:
            logging.exception("The bot handler failed.")

    return bot, dispatcher


async def run_bot() -> None:
    _load_env_file()
    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if not token or token == "replace-me-with-your-bot-token":
        raise SystemExit("Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.")
    bot, dispatcher = build_aiogram_app(token)
    await dispatcher.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(run_bot())
