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
    from datetime import timedelta
    from aiogram import Bot, Dispatcher
    from aiogram.exceptions import TelegramAPIError, TelegramRetryAfter
    from aiogram.types import (
        CallbackQuery,
        ChatPermissions,
        InlineKeyboardButton,
        InlineKeyboardMarkup,
        KeyboardButton,
        Message as TelegramMessage,
        ReplyKeyboardMarkup,
        WebAppInfo,
    )

    bot = Bot(token=token)
    dispatcher = Dispatcher()
    logic = Logic()
    min_interval = float(os.environ.get("BOTFORGE_MIN_SEND_INTERVAL", "0.05"))

    def build_user(source) -> User:
        return User(
            id=source.id,
            name=source.full_name,
            username=source.username or "",
            is_admin=False,
        )

    class AiogramTransport:
        def __init__(self, chat_id: int, incoming_message_id: int | None = None) -> None:
            self.chat_id = chat_id
            self.incoming_message_id = incoming_message_id
            self._lock = asyncio.Lock()
            self._last_sent = 0.0

        def _resolve_message_id(self, message_id: str) -> int:
            if message_id.isdigit() or (message_id.startswith("-") and message_id[1:].isdigit()):
                return int(message_id)
            return self.incoming_message_id or 0

        def _resolve_chat(self, chat_id: str):
            text = chat_id.strip()
            return int(text) if text.lstrip("-").isdigit() else text

        async def _call(self, action):
            loop = asyncio.get_running_loop()
            async with self._lock:
                for _attempt in range(3):
                    delay = min_interval - (loop.time() - self._last_sent)
                    if delay > 0:
                        await asyncio.sleep(delay)
                    try:
                        await action()
                        self._last_sent = loop.time()
                        return
                    except TelegramRetryAfter as error:
                        await asyncio.sleep(min(float(error.retry_after), 30.0))
                    except TelegramAPIError:
                        logging.exception("Telegram could not send a message.")
                        return

        async def send_message(self, text, buttons=None, reply_to=None):
            markup = None
            if buttons:
                markup = InlineKeyboardMarkup(
                    inline_keyboard=[[InlineKeyboardButton(text=button.text, callback_data=button.payload) for button in buttons]]
                )
            await self._call(lambda: bot.send_message(self.chat_id, text, reply_markup=markup))

        async def send_mini_app(self, text, url, button):
            if not (isinstance(url, str) and url.startswith("https://") and len("https://") < len(url) <= 2048 and not any(ch.isspace() for ch in url)):
                logging.error("Mini app URL must be a public HTTPS address; message skipped.")
                return
            markup = InlineKeyboardMarkup(
                inline_keyboard=[[InlineKeyboardButton(text=button or "Open mini app", web_app=WebAppInfo(url=url))]]
            )
            await self._call(lambda: bot.send_message(self.chat_id, text, reply_markup=markup))

        async def send_media(self, kind, url, caption):
            if kind == "video":
                await self._call(lambda: bot.send_video(self.chat_id, url, caption=caption))
            elif kind == "document":
                await self._call(lambda: bot.send_document(self.chat_id, url, caption=caption))
            else:
                await self._call(lambda: bot.send_photo(self.chat_id, url, caption=caption))

        async def send_keyboard(self, text, buttons):
            markup = ReplyKeyboardMarkup(
                keyboard=[[KeyboardButton(text=label)] for label in buttons],
                resize_keyboard=True,
            )
            await self._call(lambda: bot.send_message(self.chat_id, text, reply_markup=markup))

        async def edit_message(self, message_id, text):
            target = self._resolve_message_id(message_id)
            await self._call(lambda: bot.edit_message_text(text=text, chat_id=self.chat_id, message_id=target))

        async def delete_message(self, message_id):
            target = self._resolve_message_id(message_id)
            await self._call(lambda: bot.delete_message(self.chat_id, target))

        async def pin_message(self, message_id):
            target = self._resolve_message_id(message_id)
            await self._call(lambda: bot.pin_chat_message(self.chat_id, target))

        async def send_to_channel(self, chat_id, text):
            target = self._resolve_chat(chat_id)
            await self._call(lambda: bot.send_message(target, text))

        async def warn_user(self, user, reason):
            await self._call(lambda: bot.send_message(self.chat_id, f"Warning for {user.name}: {reason}"))

        async def mute_user(self, user, minutes):
            permissions = ChatPermissions(can_send_messages=False)
            await self._call(
                lambda: bot.restrict_chat_member(
                    self.chat_id,
                    user.id,
                    permissions=permissions,
                    until_date=timedelta(minutes=int(minutes)),
                )
            )

        async def ban_user(self, user, reason):
            await self._call(lambda: bot.ban_chat_member(self.chat_id, user.id))

        async def set_role(self, user, role):
            if role == "admin":
                await self._call(lambda: bot.promote_chat_member(self.chat_id, user.id))
            else:
                logging.info("Role for user %s set to %s", user.name, role)

    @dispatcher.message()
    async def handle_message(message: TelegramMessage) -> None:
        if message.from_user is None:
            return
        trigger = None
        mini_app_data = None
        source = message.from_user
        web_app_data = getattr(message, "web_app_data", None)
        if web_app_data is not None:
            trigger = "[mini_app]"
            mini_app_data = str(getattr(web_app_data, "data", ""))
        elif message.photo:
            trigger = "[photo]"
        elif message.document:
            trigger = "[file]"
        elif message.new_chat_members:
            trigger = "[join]"
            source = message.new_chat_members[0]
        elif message.text is not None:
            trigger = message.text
        if trigger is None:
            return
        try:
            await logic.handle_message(trigger, build_user(source), AiogramTransport(message.chat.id, message.message_id), mini_app_data=mini_app_data)
        except Exception:
            logging.exception("The bot handler failed.")

    @dispatcher.callback_query()
    async def handle_callback(callback: CallbackQuery) -> None:
        if callback.data is None or callback.from_user is None or callback.message is None:
            return
        await callback.answer()
        try:
            await logic.handle_message(callback.data, build_user(callback.from_user), AiogramTransport(callback.message.chat.id, callback.message.message_id), is_button=True)
        except Exception:
            logging.exception("The bot handler failed.")

    @dispatcher.message_reaction()
    async def handle_reaction(reaction) -> None:
        if reaction.user is None:
            return
        emoji = next((getattr(item, "emoji", None) for item in reaction.new_reaction if getattr(item, "emoji", None)), None)
        if emoji is None:
            return
        try:
            await logic.handle_message(f"[reaction] {emoji}", build_user(reaction.user), AiogramTransport(reaction.chat.id))
        except Exception:
            logging.exception("The bot handler failed.")

    @dispatcher.poll_answer()
    async def handle_poll_answer(answer) -> None:
        if getattr(answer, "user", None) is None:
            return
        user = build_user(answer.user)
        try:
            await logic.handle_message("[poll]", user, AiogramTransport(user.id))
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
