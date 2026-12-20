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
