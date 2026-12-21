#!/usr/bin/env python3
"""Measures one generated Python bot under N synthetic /start updates."""
import asyncio
import importlib
import json
import pathlib
import resource
import sys
import time


class FakeTransport:
    def __init__(self) -> None:
        self.messages = 0

    async def send_message(self, text, buttons=None, reply_to=None):
        self.messages += 1

    async def send_mini_app(self, text, url, button):
        self.messages += 1

    async def send_media(self, kind, url, caption):
        self.messages += 1

    async def send_keyboard(self, text, buttons):
        self.messages += 1

    async def edit_message(self, message_id, text):
        pass

    async def delete_message(self, message_id):
        pass

    async def pin_message(self, message_id):
        pass

    async def send_to_channel(self, chat_id, text):
        self.messages += 1

    async def warn_user(self, user, reason):
        self.messages += 1

    async def mute_user(self, user, minutes):
        self.messages += 1

    async def ban_user(self, user, reason):
        self.messages += 1

    async def set_role(self, user, role):
        self.messages += 1


async def main() -> None:
    project_dir = pathlib.Path(sys.argv[1]).resolve()
    updates = int(sys.argv[2])
    sys.path.insert(0, str(project_dir))
    module = importlib.import_module("bot")
    logic = module.Logic()
    user = module.User(id=1, name="Mina", username="mina_test")
    transport = FakeTransport()
    for _ in range(50):
        await logic.handle_message("/start", user, transport)
    transport.messages = 0
    before_cpu = resource.getrusage(resource.RUSAGE_SELF)
    started = time.perf_counter()
    for _ in range(updates):
        await logic.handle_message("/start", user, transport)
    elapsed_ms = (time.perf_counter() - started) * 1000.0
    after_cpu = resource.getrusage(resource.RUSAGE_SELF)
    cpu_ms = (
        (after_cpu.ru_utime - before_cpu.ru_utime)
        + (after_cpu.ru_stime - before_cpu.ru_stime)
    ) * 1000.0
    print(
        json.dumps(
            {
                "backend": "python",
                "updates": updates,
                "wallMs": round(elapsed_ms, 3),
                "cpuMs": round(cpu_ms, 3),
                "msPerUpdate": round(elapsed_ms / updates, 4),
                "peakRssKb": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
                "messages": transport.messages,
            }
        )
    )


if __name__ == "__main__":
    asyncio.run(main())
