# Behavior tests generated from the project IR. They use a fake Telegram transport.
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from welcome_bot.logic import Logic
from welcome_bot.runtime import User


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


class BotLogicTests(unittest.IsolatedAsyncioTestCase):
    def test_project_logic_starts(self) -> None:
        logic = Logic()
        self.assertIsNotNone(logic)

    async def test_event_1_evt_1(self) -> None:
        logic = Logic()
        transport = FakeTelegramTransport()
        await logic.handle_message("/start", User(id=1, name="Mina", username="mina_test"), transport)
        self.assertEqual([message["text"] for message in transport.messages], ["Hello!"])
