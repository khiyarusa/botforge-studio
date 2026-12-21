#!/usr/bin/env python3
"""Runs a shared behavior scenario against a generated single-file Python bot.

Usage: run_python_scenario.py <project-dir> <scenario-json>
Prints JSON: [{ "input": str, "replies": [str], "buttons": [[str]], "variables": {}, "tables": {} }]
"""
import asyncio
import importlib
import json
import pathlib
import sys


class FakeTransport:
    def __init__(self):
        self.messages = []

    async def send_message(self, text, buttons=None, reply_to=None):
        self.messages.append(
            {
                "text": text,
                "buttons": [[button.text for button in (buttons or [])]],
            }
        )

    async def send_media(self, kind, url, caption):
        self.messages.append({"text": caption or f"[{kind}] {url}", "buttons": [[]]})

    async def send_keyboard(self, text, buttons):
        self.messages.append({"text": text, "buttons": [list(buttons)]})

    async def edit_message(self, message_id, text):
        self.messages.append({"text": text, "buttons": [[]]})

    async def delete_message(self, message_id):
        pass

    async def pin_message(self, message_id):
        pass

    async def send_to_channel(self, chat_id, text):
        self.messages.append({"text": f"[{chat_id}] {text}", "buttons": [[]]})

    async def send_mini_app(self, text, url, button):
        self.messages.append({"text": text, "buttons": [[button]]})

    async def warn_user(self, user, reason):
        pass

    async def mute_user(self, user, minutes):
        pass

    async def ban_user(self, user, reason):
        pass

    async def set_role(self, user, role):
        pass


async def main() -> None:
    project_dir = pathlib.Path(sys.argv[1]).resolve()
    scenario_path = pathlib.Path(sys.argv[2]).resolve()
    scenario = json.loads(scenario_path.read_text(encoding="utf-8"))

    sys.path.insert(0, str(project_dir))
    module = importlib.import_module("bot")

    logic = module.Logic()
    user = module.User(id=1, name="Mina", username="mina_test")
    results = []

    for step in scenario["steps"]:
        transport = FakeTransport()
        before = len(transport.messages)
        await logic.handle_message(step["input"], user, transport)
        new_messages = transport.messages[before:]
        replies = [message["text"] for message in new_messages]
        buttons = [row for message in new_messages for row in message["buttons"]]
        expected = step.get("expect")
        if expected is not None and not any(expected.casefold() in reply.casefold() for reply in replies):
            raise SystemExit(
                f"Scenario expectation failed for {step['input']!r}: expected {expected!r}, got {replies!r}"
            )
        results.append(
            {
                "input": step["input"],
                "replies": replies,
                "buttons": buttons,
                "variables": dict(sorted(logic.variables.items())),
                "tables": dict(sorted(logic.tables.items())),
            }
        )

    print(json.dumps(results, ensure_ascii=False, sort_keys=True))


if __name__ == "__main__":
    asyncio.run(main())
