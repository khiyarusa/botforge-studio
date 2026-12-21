# Behavior tests generated from the project IR. They use a fake Telegram transport.
import json
import sys
import unittest
from pathlib import Path
import os

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

os.environ["BOTFORGE_DB_PATH"] = ":memory:"

from quiz_game.logic import Logic
from quiz_game.runtime import User
from quiz_game.main import _resp_encode, _resp_parse
from quiz_game.database import Database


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

    def test_database_data_store(self) -> None:
        db = Database(":memory:")
        db.set("p1", "Mina", 12)
        db.set("p2", "Ali", 20)
        db.update("p1", "Mina", 30)
        self.assertEqual(db.get("p1"), "Mina")
        self.assertEqual(db.count(), 2)
        self.assertEqual(db.sort("desc"), ["p1", "p2"])
        self.assertEqual(db.rank("p1"), 1)
        self.assertEqual(db.rank("p2"), 2)
        db.delete("p2")
        self.assertEqual(db.count(), 1)
        db.clear()
        self.assertEqual(db.count(), 0)

    def test_economy_is_atomic_and_replay_safe(self) -> None:
        db = Database(":memory:")
        self.assertTrue(db.reward_once("u1", "mission", 10))
        self.assertFalse(db.reward_once("u1", "mission", 10))
        self.assertTrue(db.daily_reward("u1", 5))
        self.assertFalse(db.daily_reward("u1", 5))
        self.assertEqual(db.coins("u1"), 15)
        self.assertTrue(db.buy("u1", "apple", 10))
        self.assertFalse(db.buy("u1", "apple", 10))
        self.assertEqual(db.coins("u1"), 5)
        self.assertEqual(db.inventory_count("u1", "apple"), 1)
        db.inventory_add("u1", "key", 2)
        self.assertEqual(db.inventory_count("u1", "key"), 2)
        self.assertTrue(db.inventory_remove("u1", "key", 1))
        self.assertFalse(db.inventory_remove("u1", "key", 5))
        self.assertEqual(db.inventory_count("u1", "key"), 1)
        db.add_xp("u1", 150)
        self.assertEqual(db.level("u1"), 2)
        db.set_lives("u1", 2)
        self.assertEqual(db.lives("u1"), 2)
        self.assertEqual(db.sales_report(), "orders=1, revenue=10, paid=1")
        self.assertIn("apple", db.last_receipt("u1"))
        db.set_payment_status("u1", "pending")
        self.assertEqual(db.last_payment_status("u1"), "pending")

    async def test_event_1_evt_start(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/start", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Quick quiz: What is 2 + 2?"])

    async def test_event_2_evt_quiz(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/quiz", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Another quiz: 2 + 2 = ?"])

    async def test_event_3_evt_right(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("4", User(id=1, name="Mina", username="mina_test"), transport, is_button=True)
        self.assertEqual([message["text"] for message in transport.messages], ["Correct! You earned 10 coins and 50 XP."])

    async def test_event_4_evt_wrong(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("5", User(id=1, name="Mina", username="mina_test"), transport, is_button=True)
        self.assertEqual([message["text"] for message in transport.messages], ["Not quite. Try /quiz again!"])

    async def test_event_5_evt_daily(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/daily", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Daily 20 coins added (once per day)."])

    async def test_event_6_evt_hit(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/hit", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_7_evt_restore(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/restore", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], [])

    async def test_event_8_evt_status(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/status", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_9_evt_rank(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/rank", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)
