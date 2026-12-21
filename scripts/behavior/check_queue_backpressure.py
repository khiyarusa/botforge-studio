#!/usr/bin/env python3
"""Verifies generated queue enqueue/pop behavior with a tiny in-process RESP server:
deduplication, FIFO delivery, backpressure when BOTFORGE_QUEUE_MAX is reached,
and safe direct-processing fallback when Redis is unavailable.
"""
import asyncio
import importlib.util
import json
import os
import pathlib
import socket
import sys
import threading


class FakeRedis:
    def __init__(self) -> None:
        self.values: dict[bytes, bytes] = {}
        self.lists: dict[bytes, list[bytes]] = {}
        self.lock = threading.Lock()
        self.socket = socket.socket()
        self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.socket.bind(("127.0.0.1", 0))
        self.socket.listen(32)
        self.port = self.socket.getsockname()[1]
        self.running = True
        threading.Thread(target=self.serve, daemon=True).start()

    def serve(self) -> None:
        while self.running:
            try:
                connection, _ = self.socket.accept()
            except OSError:
                return
            threading.Thread(target=self.handle, args=(connection,), daemon=True).start()

    def handle(self, connection: socket.socket) -> None:
        with connection:
            reader = connection.makefile("rb")
            try:
                parts = self.read_value(reader)
                if not isinstance(parts, list):
                    return
                reply = self.execute(parts)
                connection.sendall(reply)
            except Exception:
                return
            finally:
                try:
                    reader.close()
                except Exception:
                    pass

    def read_value(self, reader):
        line = reader.readline()
        if not line:
            raise ValueError("closed")
        kind, rest = line[:1], line[1:-2]
        if kind == b"*":
            return [self.read_value(reader) for _ in range(int(rest))]
        if kind == b"$":
            length = int(rest)
            if length < 0:
                return None
            payload = reader.read(length)
            trailer = reader.read(2)
            if trailer != b"\r\n":
                raise ValueError("bad bulk string")
            return payload
        raise ValueError("unsupported RESP type")

    def execute(self, parts) -> bytes:
        if not parts:
            return b"-ERR empty\r\n"
        command = parts[0].decode().upper()
        with self.lock:
            if command == "SET":
                key, value = parts[1], parts[2]
                if len(parts) >= 5 and parts[3].decode().upper() == "NX" and key in self.values:
                    return b"$-1\r\n"
                self.values[key] = value
                return b"+OK\r\n"
            if command == "DEL":
                removed = 0
                if self.values.pop(parts[1], None) is not None:
                    removed = 1
                if self.lists.pop(parts[1], None) is not None:
                    removed = 1
                return f":{removed}\r\n".encode()
            if command == "LLEN":
                return f":{len(self.lists.get(parts[1], []))}\r\n".encode()
            if command == "RPUSH":
                items = self.lists.setdefault(parts[1], [])
                items.extend(parts[2:])
                return f":{len(items)}\r\n".encode()
            if command == "LPOP":
                items = self.lists.get(parts[1], [])
                if not items:
                    return b"$-1\r\n"
                item = items.pop(0)
                return b"$" + str(len(item)).encode() + b"\r\n" + item + b"\r\n"
            return b"-ERR unsupported\r\n"

    def close(self) -> None:
        self.running = False
        try:
            self.socket.close()
        except OSError:
            pass


def load_module(path: pathlib.Path):
    spec = importlib.util.spec_from_file_location("bot_under_test", path)
    module = importlib.util.module_from_spec(spec)
    sys.modules["bot_under_test"] = module
    assert spec and spec.loader
    spec.loader.exec_module(module)
    return module


async def main() -> None:
    project_bot = pathlib.Path(sys.argv[1]).resolve()
    module = load_module(project_bot)
    server = FakeRedis()
    os.environ["BOTFORGE_REDIS_URL"] = f"redis://127.0.0.1:{server.port}/0"
    os.environ["BOTFORGE_QUEUE_MAX"] = "2"
    try:
        e1 = {"key": "m1", "text": "/start"}
        e2 = {"key": "m2", "text": "/start"}
        e3 = {"key": "m3", "text": "/start"}
        assert await module._queue_enqueue(e1) is True
        assert await module._queue_enqueue(e1) is True, "duplicate should be acknowledged without re-queueing"
        assert await module._queue_enqueue(e2) is True
        assert await module._queue_enqueue(e3) is False, "queue must backpressure when full"
        assert json.loads(await module._queue_pop())["key"] == "m1"
        assert json.loads(await module._queue_pop())["key"] == "m2"
        assert await module._queue_pop() is None
        assert await module._queue_enqueue(e3) is True, "rejected update should be accepted after queue drains"
        assert json.loads(await module._queue_pop())["key"] == "m3"
        assert await module._queue_enqueue(e1) is True
        assert await module._queue_pop() is None
    finally:
        server.close()
    os.environ["BOTFORGE_REDIS_URL"] = "redis://127.0.0.1:1/0"
    assert await module._queue_enqueue({"key": "offline", "text": "/start"}) is False
    print("Queue backpressure, dedupe, FIFO and offline fallback verified.")


if __name__ == "__main__":
    asyncio.run(main())
