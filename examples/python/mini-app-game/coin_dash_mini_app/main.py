from __future__ import annotations

import asyncio
import logging
import os

from .logic import Logic
from .runtime import Button, IncomingMessage, TableRow, Transport, User

import json
import re
import time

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


_OPS_STATE: dict = {}
_ADMIN_PANEL_HTML = "<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n    <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'\" />\n    <title>BotForge Admin</title>\n    <style>\n      :root { color-scheme: light dark; }\n      * { box-sizing: border-box; }\n      body { margin: 0; padding: 1.25rem; font-family: \"Segoe UI\", system-ui, sans-serif; background: #faf5f0; color: #2b2140; }\n      main { max-width: 48rem; margin: 0 auto; display: grid; gap: 1rem; }\n      section { padding: 1rem; border: 1px solid #e6d9d0; border-radius: 1rem; background: #fff; display: grid; gap: 0.65rem; }\n      h1, h2 { margin: 0; }\n      label { display: grid; gap: 0.25rem; font-weight: 650; font-size: 0.9rem; }\n      input, select, textarea, button { font: inherit; border-radius: 0.65rem; border: 1px solid #d9cbc2; padding: 0.5rem 0.65rem; }\n      button { cursor: pointer; font-weight: 700; background: #5b3fd6; color: #fff; border-color: #5b3fd6; }\n      button.secondary { background: #fff; color: #2b2140; border-color: #d9cbc2; }\n      .row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: end; }\n      .row > label { flex: 1; min-width: 9rem; }\n      pre { margin: 0; padding: 0.75rem; overflow: auto; border-radius: 0.65rem; background: #f4eee8; font-size: 0.82rem; }\n      p { margin: 0; color: #5e5275; font-size: 0.88rem; }\n      .status { font-weight: 650; min-height: 1.3rem; }\n    </style>\n  </head>\n  <body>\n    <main>\n      <h1>BotForge Admin</h1>\n      <p>Read-only stats, segmented broadcasts and backups. The admin token from <code>BOTFORGE_ADMIN_TOKEN</code> stays only in this page's memory and is sent as a Bearer header.</p>\n      <section>\n        <label>Admin token <input id=\"token\" type=\"password\" autocomplete=\"off\" placeholder=\"BOTFORGE_ADMIN_TOKEN\" /></label>\n        <div class=\"row\">\n          <button id=\"refresh\" type=\"button\">Refresh stats</button>\n          <button id=\"backup\" type=\"button\" class=\"secondary\">Download backup JSON</button>\n        </div>\n        <p id=\"status\" class=\"status\" role=\"status\"></p>\n        <pre id=\"stats\">{}</pre>\n      </section>\n      <section>\n        <h2>Segmented broadcast</h2>\n        <p>Segment examples: <code>all</code>, <code>users</code>, <code>admins</code>, <code>subscribers</code>, <code>tag:vip</code>. Messages are paced by the bot transport and sent in resumable slices.</p>\n        <div class=\"row\">\n          <label>Segment <input id=\"segment\" value=\"all\" /></label>\n          <label>Offset <input id=\"offset\" type=\"number\" min=\"0\" value=\"0\" /></label>\n          <label>Limit <input id=\"limit\" type=\"number\" min=\"1\" max=\"100\" value=\"25\" /></label>\n        </div>\n        <label>Message <textarea id=\"message\" rows=\"3\" maxlength=\"4096\" placeholder=\"Short announcement...\"></textarea></label>\n        <div class=\"row\">\n          <button id=\"broadcast\" type=\"button\">Send broadcast slice</button>\n        </div>\n      </section>\n    </main>\n    <script>\n      (() => {\n        const tokenInput = document.getElementById(\"token\");\n        const statusEl = document.getElementById(\"status\");\n        const statsEl = document.getElementById(\"stats\");\n        const messageEl = document.getElementById(\"message\");\n        const segmentEl = document.getElementById(\"segment\");\n        const offsetEl = document.getElementById(\"offset\");\n        const limitEl = document.getElementById(\"limit\");\n        const headers = (json) => {\n          const headers = { Authorization: \"Bearer \" + tokenInput.value.trim() };\n          if (json) headers[\"Content-Type\"] = \"application/json\";\n          return headers;\n        };\n        const show = (text) => { statusEl.textContent = text; };\n        async function refresh() {\n          try {\n            const response = await fetch(\"/admin/api/stats\", { headers: headers(false) });\n            const payload = await response.json();\n            if (!response.ok) { show(\"Request failed: \" + (payload.error || response.status)); return; }\n            statsEl.textContent = JSON.stringify(payload, null, 2);\n            show(\"Stats updated.\");\n          } catch (error) { show(\"Could not reach the bot admin API.\"); }\n        }\n        async function backup() {\n          try {\n            const response = await fetch(\"/admin/api/backup\", { headers: headers(false) });\n            if (!response.ok) { show(\"Backup failed: \" + response.status); return; }\n            const blob = await response.blob();\n            const url = URL.createObjectURL(blob);\n            const link = document.createElement(\"a\");\n            link.href = url;\n            link.download = \"botforge-backup.json\";\n            link.click();\n            URL.revokeObjectURL(url);\n            show(\"Backup downloaded.\");\n          } catch (error) { show(\"Could not download backup.\"); }\n        }\n        async function broadcast() {\n          const text = messageEl.value.trim();\n          if (!text) { show(\"Write a message first.\"); return; }\n          try {\n            const response = await fetch(\"/admin/api/broadcast\", {\n              method: \"POST\",\n              headers: headers(true),\n              body: JSON.stringify({\n                text,\n                segment: segmentEl.value.trim() || \"all\",\n                offset: Math.max(0, Number(offsetEl.value) || 0),\n                limit: Math.max(1, Math.min(100, Number(limitEl.value) || 25)),\n              }),\n            });\n            const payload = await response.json();\n            if (!response.ok) { show(\"Broadcast failed: \" + (payload.error || response.status)); return; }\n            show(\"Sent \" + payload.sent + \" of \" + payload.total + \" (failed: \" + payload.failed + \").\");\n            if (typeof payload.nextOffset === \"number\") offsetEl.value = String(payload.nextOffset);\n          } catch (error) { show(\"Could not send broadcast.\"); }\n        }\n        document.getElementById(\"refresh\").addEventListener(\"click\", refresh);\n        document.getElementById(\"backup\").addEventListener(\"click\", backup);\n        document.getElementById(\"broadcast\").addEventListener(\"click\", broadcast);\n      })();\n    </script>\n  </body>\n</html>\n"


def _log_structured(level: str, event: str, **fields) -> None:
    record = {"ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "level": level, "event": event}
    record.update(fields)
    print(json.dumps(record, ensure_ascii=False), flush=True)


def _ops_authorized(request) -> bool:
    token = os.environ.get("BOTFORGE_ADMIN_TOKEN", "").strip()
    if not token or token == "replace-me-with-a-long-random-token":
        return False
    return request.headers.get("Authorization", "") == f"Bearer {token}"


def _ops_uptime() -> int:
    started = float(_OPS_STATE.get("started", time.monotonic()))
    return max(0, int(round(time.monotonic() - started)))


async def _ops_health(request):
    from aiohttp import web
    return web.json_response({"ok": True, "service": "botforge-bot", "uptimeSeconds": _ops_uptime()})


async def _ops_admin_page(request):
    from aiohttp import web
    return web.Response(text=_ADMIN_PANEL_HTML, content_type="text/html")


async def _ops_metrics(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    if logic is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    stats = json.loads(logic.admin_stats_json())
    lines = [
        "# HELP botforge_updates_total Handled updates",
        "# TYPE botforge_updates_total counter",
        f"botforge_updates_total {stats.get('updates', 0)}",
        f"botforge_errors_total {stats.get('errors', 0)}",
        f"botforge_known_users {stats.get('users', 0)}",
        f"botforge_subscribers {stats.get('subscribers', 0)}",
        f"botforge_orders_total {stats.get('orders', 0)}",
        f"botforge_uptime_seconds {_ops_uptime()}",
        "",
    ]
    return web.Response(text="\n".join(lines), content_type="text/plain")


async def _ops_stats(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    if logic is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    stats = json.loads(logic.admin_stats_json())
    payload = {"ok": True, "uptimeSeconds": _ops_uptime()}
    payload.update(stats)
    return web.json_response(payload)


async def _ops_backup(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    if logic is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    return web.Response(text=logic.admin_backup_json(), content_type="application/json")


async def _ops_broadcast(request):
    from aiohttp import web
    if not _ops_authorized(request):
        return web.json_response({"ok": False, "error": "forbidden"}, status=403)
    logic = _OPS_STATE.get("logic")
    transport = _OPS_STATE.get("transport")
    if logic is None or transport is None:
        return web.json_response({"ok": False, "error": "not-ready"}, status=503)
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "invalid-json"}, status=400)
    if not isinstance(payload, dict):
        return web.json_response({"ok": False, "error": "invalid-json"}, status=400)
    text = str(payload.get("text") or "").strip()
    if not text or len(text) > 4096:
        return web.json_response({"ok": False, "error": "invalid-text"}, status=400)
    segment = str(payload.get("segment") or "all").strip().casefold() or "all"
    try:
        offset = max(0, int(payload.get("offset") or 0))
        limit = min(100, max(1, int(payload.get("limit") or 25)))
    except (TypeError, ValueError):
        offset, limit = 0, 25
    total = logic.admin_recipient_total(segment)
    recipients = logic.admin_recipients(segment, offset, limit)
    sent = 0
    failed = 0
    for chat_id in recipients:
        try:
            await transport.send_to_channel(str(chat_id), text)
            sent += 1
        except Exception:
            failed += 1
    _log_structured("info", "admin.broadcast", segment=segment, total=total, sent=sent, failed=failed)
    next_offset = offset + len(recipients) if offset + len(recipients) < total else None
    return web.json_response({"ok": True, "segment": segment, "total": total, "sent": sent, "failed": failed, "nextOffset": next_offset})


def _register_ops_routes(app) -> None:
    app.router.add_get("/health", _ops_health)
    app.router.add_get("/admin", _ops_admin_page)
    app.router.add_get("/metrics", _ops_metrics)
    app.router.add_get("/admin/api/stats", _ops_stats)
    app.router.add_get("/admin/api/backup", _ops_backup)
    app.router.add_post("/admin/api/backup", _ops_backup)
    app.router.add_post("/admin/api/broadcast", _ops_broadcast)


async def _run_admin_server(host: str, port: int) -> None:
    from aiohttp import web
    app = web.Application()
    _register_ops_routes(app)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, host, port)
    await site.start()
    _log_structured("info", "admin.listening", host=host, port=port)
    await asyncio.Event().wait()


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
        except Exception as error:
            logic.record_error(str(error))
            _log_structured("error", "handler.failed")
            logging.exception("The bot handler failed.")

    @dispatcher.callback_query()
    async def handle_callback(callback: CallbackQuery) -> None:
        if callback.data is None or callback.from_user is None or callback.message is None:
            return
        await callback.answer()
        try:
            await logic.handle_message(callback.data, build_user(callback.from_user), AiogramTransport(callback.message.chat.id, callback.message.message_id), is_button=True)
        except Exception as error:
            logic.record_error(str(error))
            _log_structured("error", "handler.failed")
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
        except Exception as error:
            logic.record_error(str(error))
            _log_structured("error", "handler.failed")
            logging.exception("The bot handler failed.")

    @dispatcher.poll_answer()
    async def handle_poll_answer(answer) -> None:
        if getattr(answer, "user", None) is None:
            return
        user = build_user(answer.user)
        try:
            await logic.handle_message("[poll]", user, AiogramTransport(user.id))
        except Exception as error:
            logic.record_error(str(error))
            _log_structured("error", "handler.failed")
            logging.exception("The bot handler failed.")

    _OPS_STATE.update(logic=logic, transport=AiogramTransport(0), started=time.monotonic())
    _ops_port = os.environ.get("BOTFORGE_ADMIN_PORT", "").strip() or os.environ.get("PORT", "").strip()
    if _ops_port.isdigit():
        try:
            _ops_host = os.environ.get("BOTFORGE_ADMIN_HOST", "127.0.0.1").strip() or "127.0.0.1"
            asyncio.get_running_loop().create_task(_run_admin_server(_ops_host, int(_ops_port)))
        except RuntimeError:
            pass
    return bot, dispatcher


async def run_bot() -> None:
    _load_env_file()
    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if not token or token == "replace-me-with-your-bot-token":
        raise SystemExit("Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.")
    bot, dispatcher = build_aiogram_app(token)
    _log_structured("info", "bot.starting", transport="polling")
    await dispatcher.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(run_bot())
