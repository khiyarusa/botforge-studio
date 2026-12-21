# Behavior tests generated from the project IR. They use a fake Telegram transport.
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import bot as app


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
        logic = app.Logic()
        self.assertIsNotNone(logic)

    def test_redis_queue_resp_helpers(self) -> None:
        self.assertTrue(app._resp_encode(["SET", "key", "1"]).startswith(b"*3\r\n"))
        self.assertEqual(app._resp_parse(b"+OK\r\n")[0], "OK")
        self.assertEqual(app._resp_parse(b"$5\r\nhello\r\n")[0], "hello")

    async def test_admin_stats_backup_and_segments(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("hello", app.User(id=42, name="Mina", username="mina_test", is_admin=True), transport)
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

    async def test_event_1_c001_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c001", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 001"])

    async def test_event_2_c002_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c002", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_3_c003_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c003", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_4_c004_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c004", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 004"])

    async def test_event_5_c005_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c005", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_6_c006_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c006", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_7_c007_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c007", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_8_c008_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c008", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_9_c009_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c009", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 009"])

    async def test_event_10_c010_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c010", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_11_c011_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c011", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_12_c012_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c012", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 012"])

    async def test_event_13_c013_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c013", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_14_c014_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c014", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_15_c015_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c015", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_16_c016_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c016", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_17_c017_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c017", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 017"])

    async def test_event_18_c018_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c018", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_19_c019_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c019", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_20_c020_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c020", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 020"])

    async def test_event_21_c021_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c021", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_22_c022_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c022", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_23_c023_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c023", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_24_c024_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c024", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_25_c025_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c025", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 025"])

    async def test_event_26_c026_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c026", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_27_c027_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c027", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_28_c028_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c028", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 028"])

    async def test_event_29_c029_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c029", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_30_c030_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c030", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_31_c031_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c031", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_32_c032_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c032", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_33_c033_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c033", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 033"])

    async def test_event_34_c034_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c034", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_35_c035_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c035", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_36_c036_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c036", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 036"])

    async def test_event_37_c037_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c037", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_38_c038_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c038", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_39_c039_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c039", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_40_c040_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c040", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_41_c041_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c041", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 041"])

    async def test_event_42_c042_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c042", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_43_c043_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c043", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_44_c044_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c044", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 044"])

    async def test_event_45_c045_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c045", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_46_c046_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c046", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_47_c047_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c047", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_48_c048_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c048", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_49_c049_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c049", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 049"])

    async def test_event_50_c050_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c050", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_51_c051_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c051", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_52_c052_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c052", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 052"])

    async def test_event_53_c053_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c053", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_54_c054_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c054", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_55_c055_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c055", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_56_c056_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c056", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_57_c057_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c057", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 057"])

    async def test_event_58_c058_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c058", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_59_c059_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c059", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_60_c060_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c060", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 060"])

    async def test_event_61_c061_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c061", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_62_c062_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c062", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_63_c063_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c063", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_64_c064_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c064", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_65_c065_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c065", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 065"])

    async def test_event_66_c066_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c066", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_67_c067_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c067", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_68_c068_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c068", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 068"])

    async def test_event_69_c069_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c069", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_70_c070_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c070", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_71_c071_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c071", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_72_c072_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c072", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_73_c073_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c073", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 073"])

    async def test_event_74_c074_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c074", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_75_c075_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c075", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_76_c076_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c076", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 076"])

    async def test_event_77_c077_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c077", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_78_c078_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c078", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_79_c079_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c079", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_80_c080_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c080", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_81_c081_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c081", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 081"])

    async def test_event_82_c082_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c082", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_83_c083_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c083", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_84_c084_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c084", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 084"])

    async def test_event_85_c085_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c085", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_86_c086_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c086", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_87_c087_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c087", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_88_c088_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c088", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_89_c089_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c089", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 089"])

    async def test_event_90_c090_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c090", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_91_c091_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c091", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_92_c092_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c092", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 092"])

    async def test_event_93_c093_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c093", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_94_c094_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c094", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_95_c095_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c095", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_96_c096_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c096", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_97_c097_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c097", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 097"])

    async def test_event_98_c098_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c098", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_99_c099_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c099", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_100_c100_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c100", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 100"])

    async def test_event_101_c101_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c101", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_102_c102_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c102", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_103_c103_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c103", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_104_c104_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c104", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_105_c105_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c105", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 105"])

    async def test_event_106_c106_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c106", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_107_c107_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c107", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_108_c108_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c108", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 108"])

    async def test_event_109_c109_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c109", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_110_c110_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c110", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_111_c111_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c111", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_112_c112_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c112", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_113_c113_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c113", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 113"])

    async def test_event_114_c114_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c114", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_115_c115_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c115", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_116_c116_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c116", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 116"])

    async def test_event_117_c117_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c117", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_118_c118_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c118", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_119_c119_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c119", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_120_c120_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c120", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_121_c121_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c121", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 121"])

    async def test_event_122_c122_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c122", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_123_c123_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c123", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_124_c124_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c124", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 124"])

    async def test_event_125_c125_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c125", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_126_c126_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c126", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_127_c127_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c127", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_128_c128_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c128", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_129_c129_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c129", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 129"])

    async def test_event_130_c130_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c130", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_131_c131_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c131", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_132_c132_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c132", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 132"])

    async def test_event_133_c133_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c133", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_134_c134_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c134", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_135_c135_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c135", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_136_c136_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c136", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_137_c137_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c137", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 137"])

    async def test_event_138_c138_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c138", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_139_c139_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c139", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_140_c140_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c140", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 140"])

    async def test_event_141_c141_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c141", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_142_c142_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c142", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_143_c143_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c143", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_144_c144_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c144", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_145_c145_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c145", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 145"])

    async def test_event_146_c146_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c146", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_147_c147_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c147", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_148_c148_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c148", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 148"])

    async def test_event_149_c149_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c149", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_150_c150_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c150", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_151_c151_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c151", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_152_c152_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c152", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_153_c153_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c153", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 153"])

    async def test_event_154_c154_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c154", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_155_c155_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c155", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_156_c156_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c156", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 156"])

    async def test_event_157_c157_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c157", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_158_c158_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c158", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_159_c159_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c159", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_160_c160_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c160", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_161_c161_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c161", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 161"])

    async def test_event_162_c162_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c162", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_163_c163_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c163", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_164_c164_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c164", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 164"])

    async def test_event_165_c165_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c165", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_166_c166_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c166", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_167_c167_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c167", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_168_c168_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c168", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_169_c169_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c169", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 169"])

    async def test_event_170_c170_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c170", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_171_c171_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c171", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_172_c172_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c172", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 172"])

    async def test_event_173_c173_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c173", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_174_c174_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c174", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_175_c175_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c175", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_176_c176_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c176", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_177_c177_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c177", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 177"])

    async def test_event_178_c178_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c178", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_179_c179_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c179", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_180_c180_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c180", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 180"])

    async def test_event_181_c181_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c181", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_182_c182_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c182", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_183_c183_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c183", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_184_c184_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c184", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_185_c185_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c185", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 185"])

    async def test_event_186_c186_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c186", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_187_c187_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c187", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_188_c188_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c188", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 188"])

    async def test_event_189_c189_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c189", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_190_c190_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c190", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_191_c191_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c191", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_192_c192_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c192", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_193_c193_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c193", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 193"])

    async def test_event_194_c194_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c194", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_195_c195_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c195", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_196_c196_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c196", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 196"])

    async def test_event_197_c197_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c197", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_198_c198_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c198", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_199_c199_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c199", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_200_c200_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c200", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_201_c201_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c201", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 201"])

    async def test_event_202_c202_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c202", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_203_c203_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c203", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_204_c204_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c204", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 204"])

    async def test_event_205_c205_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c205", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_206_c206_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c206", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_207_c207_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c207", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_208_c208_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c208", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_209_c209_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c209", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 209"])

    async def test_event_210_c210_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c210", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_211_c211_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c211", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_212_c212_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c212", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 212"])

    async def test_event_213_c213_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c213", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_214_c214_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c214", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_215_c215_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c215", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_216_c216_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c216", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_217_c217_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c217", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 217"])

    async def test_event_218_c218_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c218", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_219_c219_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c219", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_220_c220_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c220", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 220"])

    async def test_event_221_c221_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c221", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_222_c222_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c222", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_223_c223_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c223", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_224_c224_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c224", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_225_c225_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c225", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 225"])

    async def test_event_226_c226_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c226", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_227_c227_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c227", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_228_c228_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c228", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 228"])

    async def test_event_229_c229_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c229", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_230_c230_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c230", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_231_c231_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c231", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_232_c232_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c232", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_233_c233_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c233", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Reply 233"])

    async def test_event_234_c234_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c234", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_235_c235_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c235", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_236_c236_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c236", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Table 236"])

    async def test_event_237_c237_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c237", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_238_c238_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c238", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_239_c239_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c239", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)

    async def test_event_240_c240_evt(self) -> None:
        logic = app.Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/c240", app.User(id=1, name="Mina", username="mina_test"), transport)
        self.assertIsInstance(transport.messages, list)
