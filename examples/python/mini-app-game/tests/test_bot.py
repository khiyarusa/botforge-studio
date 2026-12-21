# Behavior tests generated from the project IR. They use a fake Telegram transport.
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from coin_dash_mini_app.logic import Logic
from coin_dash_mini_app.runtime import User
from coin_dash_mini_app.main import _resp_encode, _resp_parse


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

    def test_mini_app_data_is_validated(self) -> None:
        self.assertEqual(Logic.validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":42,\"duration\":15}"), 42)
        self.assertEqual(Logic.validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":0,\"duration\":5}"), 0)
        self.assertEqual(Logic.validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":-1,\"duration\":15}"), 0)
        self.assertEqual(Logic.validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":100001,\"duration\":15}"), 0)
        self.assertEqual(Logic.validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":1.5,\"duration\":15}"), 0)
        self.assertEqual(Logic.validate_mini_app_data("{\"v\":2,\"game\":\"tap\",\"score\":5,\"duration\":15}"), 0)
        self.assertEqual(Logic.validate_mini_app_data("{\"v\":1,\"game\":\"other\",\"score\":5,\"duration\":15}"), 0)
        self.assertEqual(Logic.validate_mini_app_data("{\"v\":1,\"game\":\"tap\",\"score\":5,\"duration\":121}"), 0)
        self.assertEqual(Logic.validate_mini_app_data("not-json"), 0)
        self.assertEqual(Logic.validate_mini_app_data("x" * 3000), 0)

    async def test_event_1_evt_play(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/play", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Tap the coin inside Telegram and send your score!"])

    async def test_event_2_evt_mini_app(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("[mini_app]", User(id=1, name="Mina", username="mina_test"), transport, mini_app_data="{\"v\":1,\"game\":\"tap\",\"score\":7,\"duration\":15}")
        self.assertIsInstance(transport.messages, list)
