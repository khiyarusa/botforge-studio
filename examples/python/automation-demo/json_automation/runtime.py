from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol, Sequence


# Small data types shared by the generated bot logic.
@dataclass
class User:
    id: int
    name: str
    username: str = ""
    is_admin: bool = False


@dataclass
class Button:
    text: str
    payload: str


@dataclass
class TableRow:
    key: str
    value: str


@dataclass
class IncomingMessage:
    id: str
    text: str
    sender: User


class Transport(Protocol):
    async def send_message(
        self,
        text: str,
        buttons: Sequence[Button] | None = None,
        reply_to: str | None = None,
    ) -> None: ...
    async def send_mini_app(self, text: str, url: str, button: str) -> None: ...
    async def send_media(self, kind: str, url: str, caption: str) -> None: ...
    async def send_keyboard(self, text: str, buttons: Sequence[str]) -> None: ...
    async def edit_message(self, message_id: str, text: str) -> None: ...
    async def delete_message(self, message_id: str) -> None: ...
    async def pin_message(self, message_id: str) -> None: ...
    async def send_to_channel(self, chat_id: str, text: str) -> None: ...
    async def warn_user(self, user: User, reason: str) -> None: ...
    async def mute_user(self, user: User, minutes: int | float) -> None: ...
    async def ban_user(self, user: User, reason: str) -> None: ...
    async def set_role(self, user: User, role: str) -> None: ...
