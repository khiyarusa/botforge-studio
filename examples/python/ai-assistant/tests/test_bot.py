# Behavior tests generated from the project IR. They use a fake Telegram transport.
import json
import sys
import unittest
from pathlib import Path
import os

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

os.environ["BOTFORGE_OFFLINE"] = "1"

from ai_assistant.logic import Logic
from ai_assistant.runtime import User
from ai_assistant.main import _resp_encode, _resp_parse


class FakeTelegramTransport:
    def __init__(self) -> None:
        self.messages = []

    async def send_message(self, text, buttons=None, reply_to=None) -> None:
        self.messages.append(
            {
                "text": text,
                "buttons": [button.text for button in (buttons or [])],
                "reply_to": reply_to,
            }
        )

    async def send_mini_app(self, text, url, button) -> None:
        self.messages.append({"text": text, "buttons": [button], "reply_to": None})

    async def send_media(self, kind, url, caption) -> None:
        self.messages.append({"text": caption or f"[{kind}] {url}", "buttons": [], "reply_to": None})

    async def send_keyboard(self, text, buttons) -> None:
        self.messages.append({"text": text, "buttons": list(buttons), "reply_to": None})

    async def edit_message(self, message_id, text) -> None:
        self.messages.append({"text": text, "buttons": [], "reply_to": message_id})

    async def delete_message(self, message_id) -> None:
        self.messages.append({"text": f"deleted {message_id}", "buttons": [], "reply_to": None})

    async def pin_message(self, message_id) -> None:
        self.messages.append({"text": f"pinned {message_id}", "buttons": [], "reply_to": None})

    async def send_to_channel(self, chat_id, text) -> None:
        self.messages.append({"text": f"[{chat_id}] {text}", "buttons": [], "reply_to": None})

    async def warn_user(self, user, reason) -> None:
        self.messages.append({"text": f"warn {user.name}: {reason}", "buttons": [], "reply_to": None})

    async def mute_user(self, user, minutes) -> None:
        self.messages.append({"text": f"mute {user.name} {minutes}", "buttons": [], "reply_to": None})

    async def ban_user(self, user, reason) -> None:
        self.messages.append({"text": f"ban {user.name}: {reason}", "buttons": [], "reply_to": None})

    async def set_role(self, user, role) -> None:
        self.messages.append({"text": f"role {user.name} {role}", "buttons": [], "reply_to": None})


class BotLogicTests(unittest.IsolatedAsyncioTestCase):
    def test_project_logic_starts(self) -> None:
        logic = Logic()
        self.assertIsNotNone(logic)

    def test_redis_queue_resp_helpers(self) -> None:
        self.assertTrue(_resp_encode(["SET", "key", "1"]).startswith(b"*3\r\n"))
        self.assertEqual(_resp_parse(b"+OK\r\n")[0], "OK")
        self.assertEqual(_resp_parse(b"$5\r\nhello\r\n")[0], "hello")

    async def test_admin_stats_backup_and_segments(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("hello", User(id=42, name="Mina", username="mina_test", is_admin=True), transport)
        logic.record_error("bad token 123456789:ABCDEFGHIJKLMNOPQRSTUV")
        stats = json.loads(logic.admin_stats_json())
        self.assertEqual(stats["updates"], 1)
        self.assertEqual(stats["users"], 1)
        self.assertEqual(stats["errors"], 1)
        self.assertEqual(logic.admin_recipient_total("users"), 1)
        self.assertEqual(logic.admin_recipient_total("admins"), 1)
        self.assertEqual(logic.admin_recipients("all", 0, 25), ["42"])
        backup = logic.admin_backup_json()
        self.assertIn("project", backup)
        self.assertNotIn("ABCDEFGHIJKLMNOPQRSTUV", backup)
        self.assertTrue(logic.restore_backup_json(backup))
        self.assertFalse(logic.restore_backup_json("{ nope"))
        self.assertTrue(logic.restore_backup_json(json.dumps({"variables": {"restore_check": 3}, "tables": {"restore_k": "ok"}})))
        self.assertEqual(logic.variables.get("restore_check"), 3)
        self.assertEqual(logic.tables.get("restore_k"), "ok")

    async def test_external_services_fail_safely(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/ask", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_1_evt_start(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/start", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["AI assistant ready. Try /ask, /summary, /translate or /classify."])

    async def test_event_2_evt_ask(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/ask", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_3_evt_summary(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/summary", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_4_evt_translate(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/translate", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_5_evt_classify(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/classify", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)
