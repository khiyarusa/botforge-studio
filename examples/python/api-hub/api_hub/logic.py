from .runtime import Button, IncomingMessage, TableRow, Transport, User
import json
import re
import time
import asyncio
import json
import os
import re
import time
import urllib.error
import urllib.request

# Bot logic generated from BotForge Studio IR. Edit it freely.
class Logic:
    def __init__(self) -> None:
        self.variables: dict[str, int | float] = {}
        self.tables: dict[str, str] = {}
        self._updates_count = 0
        self._errors_count = 0
        self._recent_errors: list[str] = []
        self._known_users: dict[int, User] = {}
        self._current_user = User(id=0, name="")
        self._incoming = IncomingMessage(id="", text="", sender=self._current_user)
        self._message_counter = 0
        self._api_ok = False
        self._api_status = 0
        self._api_response = ""
        self._api_error = ""
        self._rss_latest = ""
        self._last_external_at = 0.0

    def _set_external_result(self, ok: bool, status: int, response: str, error: str) -> None:
        self._api_ok = ok
        self._api_status = status
        self._api_response = response
        self._api_error = error

    async def _external_http(
        self,
        method: str,
        url: str,
        body: str = "",
        headers_text: str = "",
        bearer_env: str = "none",
    ) -> tuple[bool, int, str, str]:
        if os.environ.get("BOTFORGE_OFFLINE", "").strip() == "1":
            return (
                False,
                0,
                "",
                "Offline mode is on. Turn off BOTFORGE_OFFLINE in .env to call external services.",
            )
        try:
            min_interval = max(
                0.0, float(os.environ.get("BOTFORGE_EXTERNAL_MIN_INTERVAL", "0.25"))
            )
        except ValueError:
            min_interval = 0.25
        now = time.monotonic()
        if self._last_external_at and now - self._last_external_at < min_interval:
            await asyncio.sleep(min_interval - (now - self._last_external_at))
        self._last_external_at = time.monotonic()
        headers: dict[str, str] = {}
        for raw_line in headers_text.splitlines():
            line = raw_line.strip()
            if not line or line.lower() == "none" or ":" not in line:
                continue
            name, value = line.split(":", 1)
            headers[name.strip()] = value.strip()
        auth_env = bearer_env.strip()
        if auth_env and auth_env.lower() != "none":
            token = os.environ.get(auth_env, "").strip()
            if not token or token.startswith("replace-me"):
                return False, 0, "", f"Missing API key. Set {auth_env} in .env."
            headers["Authorization"] = f"Bearer {token}"
        data = body.encode("utf-8") if method not in ("GET", "HEAD") and body else None
        if data is not None and not any(name.lower() == "content-type" for name in headers):
            headers["Content-Type"] = "application/json"
        last_status = 0
        last_error = "Could not reach the service. Check your internet connection and the URL."
        for attempt in range(2):
            request = urllib.request.Request(url, data=data, headers=headers, method=method)
            try:
                with urllib.request.urlopen(request, timeout=10) as response:
                    status = int(response.status)
                    text = response.read(50000).decode("utf-8", errors="replace")
                    return True, status, text, ""
            except urllib.error.HTTPError as error:
                last_status = int(error.code)
                if (last_status == 429 or last_status >= 500) and attempt == 0:
                    await asyncio.sleep(0.3)
                    continue
                if last_status in (401, 403):
                    key_name = auth_env if auth_env else "API_KEY"
                    return False, last_status, "", f"The service rejected the key. Check {key_name} in .env."
                if last_status == 404:
                    return False, last_status, "", "The service address was not found. Check the URL."
                if last_status == 429:
                    return False, last_status, "", "The service is busy right now. Please try again shortly."
                if last_status >= 500:
                    return False, last_status, "", "The service is temporarily unavailable. Please try again shortly."
                return False, last_status, "", f"The service returned status {last_status}."
            except Exception:
                if attempt == 0:
                    await asyncio.sleep(0.3)
                    continue
                return False, last_status, "", last_error
        return False, last_status, "", last_error

    async def _api_call(
        self,
        method: str,
        url: str,
        body: str = "",
        headers: str = "",
        auth_env: str = "none",
    ) -> None:
        ok, status, response, error = await self._external_http(
            method.upper(), url, body, headers, auth_env
        )
        self._set_external_result(ok, status, response, error)

    async def _ai_call(self, kind: str, text: str, model: str, option: str = "") -> str:
        first_label = option.split(",")[0].strip() if option else ""
        if kind == "chat":
            fallback = ""
            prompt = text
        elif kind == "summarize":
            fallback = text
            prompt = f"Summarize in at most {option} words. Reply with only the summary:\n{text}"
        elif kind == "translate":
            fallback = text
            prompt = f"Translate to {option}. Reply with only the translation:\n{text}"
        else:
            fallback = first_label or "unknown"
            prompt = f"Classify into one of these labels: {option}. Reply with only the label:\n{text}"
        max_calls = int(os.environ.get("BOTFORGE_AI_MAX_CALLS", "40") or "40")
        self._ai_calls = getattr(self, "_ai_calls", 0)
        if self._ai_calls >= max(1, max_calls):
            self._set_external_result(False, 0, fallback, "AI call cap reached. Try again later.")
            return fallback
        self._ai_calls += 1
        api_key = os.environ.get("BOTFORGE_AI_API_KEY", "").strip()
        if not api_key or api_key.startswith("replace-me"):
            self._set_external_result(
                False, 0, fallback, "AI is not configured. Add BOTFORGE_AI_API_KEY to .env."
            )
            return fallback
        base_url = (
            os.environ.get("BOTFORGE_AI_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/")
            or "https://api.openai.com/v1"
        )
        payload = json.dumps(
            {
                "model": model or "gpt-4o-mini",
                "messages": [
                    {"role": "system", "content": "You are a helpful assistant for a Telegram bot."},
                    {"role": "user", "content": prompt},
                ],
                "temperature": 0,
            }
        )
        ok, status, response, error = await self._external_http(
            "POST",
            f"{base_url}/chat/completions",
            payload,
            "Accept: application/json",
            "BOTFORGE_AI_API_KEY",
        )
        if not ok:
            self._set_external_result(False, status, fallback, error)
            return fallback
        try:
            parsed = json.loads(response)
            content = parsed["choices"][0]["message"]["content"]
            if not isinstance(content, str):
                raise ValueError("content")
            content = content.strip()
            self._set_external_result(True, status, content, "")
            return content
        except Exception:
            self._set_external_result(
                False, status, fallback, "AI returned an unexpected answer. Try again."
            )
            return fallback

    async def _ai_rag_answer(self, question: str, max_chunks: str, model: str) -> str:
        tokens = [token.strip(".,!?;:()[]{}\"'") for token in question.lower().split()]
        tokens = [token for token in tokens if len(token) >= 2]
        rows = []
        for key, value in self.tables.items():
            if not (key.startswith("rag:") or key.startswith("doc:")):
                continue
            haystack = f"{key} {value}".lower()
            score = sum(1 for token in tokens if token in haystack)
            if score > 0:
                rows.append((score, key, value))
        rows.sort(key=lambda item: (-item[0], item[1]))
        try:
            limit = max(1, min(10, int(float(max_chunks or "3"))))
        except ValueError:
            limit = 3
        selected = rows[:limit]
        context = " | ".join(value for _score, _key, value in selected)
        fallback = selected[0][2] if selected else "I could not find that yet."
        if not context:
            self._set_external_result(True, 200, fallback, "")
            return fallback
        prompt = f"Answer using only this bot data. If missing, say you do not know.\nData: {context}\nQuestion: {question}"
        result = await self._ai_call("chat", prompt, model)
        if not self._api_ok:
            self._set_external_result(False, self._api_status, fallback, self._api_error)
            return fallback
        return result

    async def _ai_moderate(self, text: str, blocked_words: str) -> None:
        words = [word.strip().lower() for word in blocked_words.split(",") if word.strip()]
        blocked = any(word in text.lower() for word in words)
        self._set_external_result(
            not blocked,
            400 if blocked else 200,
            "block" if blocked else "allow",
            "Message blocked by moderation." if blocked else "",
        )

    async def _ai_intent(self, text: str, intents: str) -> None:
        labels = [item.strip().lower() for item in intents.split(",") if item.strip()]
        keywords = {
            "greeting": ["hi", "hello", "hey", "salam", "سلام", "درود"],
            "help": ["help", "support", "how", "کمک", "راهنما"],
            "buy": ["buy", "price", "order", "cart", "خرید", "قیمت", "سفارش"],
            "bye": ["bye", "goodbye", "خداحافظ"],
        }
        lowered = text.lower()
        matched = "other"
        for intent in labels:
            if any(keyword in lowered for keyword in keywords.get(intent, [intent])):
                matched = intent
                break
        self._set_external_result(True, 200, matched, "")

    def _memory_save(self, key: str, value: str) -> None:
        storage_key = "memory:" + str(self._current_user.id) + ":" + (key or "note").strip().lower()
        self.tables[storage_key] = value

    async def _send_email(self, to: str, subject: str, body_text: str) -> None:
        api_key = os.environ.get("BOTFORGE_EMAIL_API_KEY", "").strip()
        if not api_key or api_key.startswith("replace-me"):
            self._set_external_result(
                False, 0, "", "Email is not configured. Add BOTFORGE_EMAIL_API_KEY to .env."
            )
            return
        sender = (
            os.environ.get("BOTFORGE_EMAIL_FROM", "bot@example.com").strip() or "bot@example.com"
        )
        api_url = (
            os.environ.get("BOTFORGE_EMAIL_API_URL", "https://api.resend.com/emails").strip()
            or "https://api.resend.com/emails"
        )
        payload = json.dumps({"from": sender, "to": to, "subject": subject, "text": body_text})
        ok, status, response, error = await self._external_http(
            "POST", api_url, payload, "Accept: application/json", "BOTFORGE_EMAIL_API_KEY"
        )
        self._set_external_result(ok, status, response, error)

    async def _rss_fetch(self, url: str) -> None:
        ok, status, response, error = await self._external_http(
            "GET", url, "", "Accept: application/rss+xml, application/xml, text/xml", "none"
        )
        self._set_external_result(ok, status, response, error)
        if not ok:
            self._rss_latest = ""
            return
        match = re.search(
            r"<(?:item|entry)[^>]*>.*?<title[^>]*>(.*?)</title>",
            response,
            re.IGNORECASE | re.DOTALL,
        )
        if not match:
            self._rss_latest = ""
            return
        title = match.group(1).strip()
        title = re.sub(r"^<!\[CDATA\[(.*?)\]\]>$", r"\1", title, flags=re.DOTALL)
        title = re.sub(r"<[^>]+>", "", title).strip()
        self._rss_latest = title


    @staticmethod
    def _analytics_hash(value: str) -> str:
        hashed = 2166136261
        for byte in str(value).encode("utf-8"):
            hashed = ((hashed ^ byte) * 16777619) & 0xFFFFFFFF
        return f"{hashed:08x}"

    @staticmethod
    def _analytics_day() -> int:
        return int(time.time() // 86400)

    def _analytics_summary(self) -> dict:
        day = self._analytics_day()
        dau = sum(1 for key in self.tables if key.startswith(f"analytics:dau:{day}:"))
        events = {}
        funnel = []
        for key, value in self.tables.items():
            if key.startswith("analytics:event:"):
                try:
                    events[key[len("analytics:event:"):]] = int(float(value or 0))
                except ValueError:
                    events[key[len("analytics:event:"):]] = 0
            elif key.startswith("analytics:funnel:"):
                rest = key[len("analytics:funnel:"):]
                order_text, _, step = rest.partition(":")
                try:
                    order = int(order_text)
                    count = int(float(value or 0))
                except ValueError:
                    order, count = 0, 0
                funnel.append({"order": order, "step": step, "count": count})
        funnel.sort(key=lambda item: (item["order"], item["step"]))
        rate = round(self._errors_count * 100.0 / self._updates_count, 2) if self._updates_count else 0.0
        return {"dau": dau, "events": events, "funnel": funnel, "errorRate": rate}

    async def handle_message(
        self,
        text: str,
        user: User,
        transport: Transport,
        *,
        is_button: bool = False,
        mini_app_data: str | None = None,
    ) -> None:
        is_mini_app = mini_app_data is not None
        self._message_counter += 1
        self._updates_count += 1
        if user.id != 0:
            self._known_users[user.id] = user
            while len(self._known_users) > 5000:
                self._known_users.pop(next(iter(self._known_users)))
        self._current_user = user
        self._incoming = IncomingMessage(
            id=f"msg-{self._message_counter}",
            text=text,
            sender=user,
        )
        stripped = text.strip()
        command = stripped.split()[0] if stripped else ""
        if (not is_button) and (not is_mini_app) and command == "/start":
            await self._run_b_start_send(transport)
        if (not is_button) and (not is_mini_app) and command == "/weather":
            await self._run_b_weather_get(transport)
        if (not is_button) and (not is_mini_app) and command == "/notify":
            await self._run_b_notify_advanced(transport)
        if (not is_button) and (not is_mini_app) and command == "/news":
            await self._run_b_news_fetch(transport)
        if (not is_button) and (not is_mini_app) and command == "/subscribe":
            await self._run_b_subscribe_email(transport)

    def record_error(self, message: str) -> None:
        self._errors_count += 1
        clean = re.sub(r"\d{5,}:[A-Za-z0-9_-]{10,}", "[redacted]", str(message or ""))[:240]
        if clean:
            self._recent_errors.append(clean)
            if len(self._recent_errors) > 10:
                self._recent_errors = self._recent_errors[-10:]

    def _admin_recipient_list(self, segment: str) -> list[str]:
        ids: set[str] = set()
        normalized = str(segment or "").strip().casefold()
        def add_known(admins_only: bool) -> None:
            for user in self._known_users.values():
                if (not admins_only) or user.is_admin:
                    ids.add(str(user.id))
        def add_subscribers(prefix: str) -> None:
            for key in self.tables:
                if key.startswith(prefix):
                    ids.add(key[len(prefix):])
        if normalized in ("", "all"):
            add_known(False)
            add_subscribers("subscriber:")
        elif normalized == "users":
            add_known(False)
        elif normalized == "admins":
            add_known(True)
        elif normalized == "subscribers":
            add_subscribers("subscriber:")
        elif normalized.startswith("tag:"):
            add_subscribers(f"segment:{normalized[4:]}:")
        return sorted(ids)

    def admin_recipient_total(self, segment: str) -> int:
        return len(self._admin_recipient_list(segment))

    def admin_recipients(self, segment: str, offset: int = 0, limit: int = 25) -> list[str]:
        safe_offset = max(0, int(offset or 0))
        safe_limit = min(100, max(1, int(limit or 25)))
        return self._admin_recipient_list(segment)[safe_offset : safe_offset + safe_limit]

    def _admin_stats(self) -> dict:
        summary = {"orders": 0, "revenue": 0.0, "paid": 0}
        return {"updates": self._updates_count, "errors": self._errors_count, "users": len(self._known_users), "subscribers": sum(1 for key in self.tables if key.startswith("subscriber:")), "orders": int(summary["orders"]), "revenue": float(summary["revenue"]), "paid": int(summary["paid"]), "lastErrors": self._recent_errors[-5:], "analytics": self._analytics_summary()}

    def admin_stats_json(self) -> str:
        return json.dumps(self._admin_stats(), ensure_ascii=False)

    def admin_backup_json(self) -> str:
        users = [{"id": user.id, "name": user.name, "username": user.username, "isAdmin": user.is_admin} for user in self._known_users.values()]
        return json.dumps({"project": "API hub", "variables": self.variables, "tables": self.tables, "users": users, "recentErrors": self._recent_errors, "database": None}, ensure_ascii=False)


    def restore_backup_json(self, raw: str) -> bool:
        if not isinstance(raw, str) or len(raw) > 2_000_000:
            return False
        try:
            payload = json.loads(raw)
        except (ValueError, TypeError):
            return False
        if not isinstance(payload, dict):
            return False
        variables = payload.get("variables")
        tables = payload.get("tables")
        if not isinstance(variables, dict) or not isinstance(tables, dict):
            return False
        restored_variables: dict[str, int | float] = {}
        for key, value in variables.items():
            if isinstance(key, str) and isinstance(value, (int, float)) and not isinstance(value, bool):
                restored_variables[key[:80]] = value
        restored_tables: dict[str, str] = {}
        for key, value in tables.items():
            if isinstance(key, str) and isinstance(value, (str, int, float, bool)):
                restored_tables[key[:120]] = str(value)
        self.variables = restored_variables
        self.tables = restored_tables
        return True

    async def _run_b_start_send(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_start_text())

    def _value_b_start_text(self) -> str:
        return "Service hub ready. Try /weather, /notify, /news or /subscribe."

    async def _run_b_weather_get(self, transport: Transport) -> None:
        await self._api_call("GET", self._value_b_weather_url())
        await self._run_b_weather_ok_if(transport)

    def _value_b_weather_url(self) -> str:
        return "https://api.open-meteo.com/v1/forecast?latitude=35.6892&longitude=51.3890&current_weather=true"

    def _value_b_weather_fail_prefix(self) -> str:
        return "Weather service is unavailable. "

    async def _run_b_weather_ok_if(self, transport: Transport) -> None:
        if self._value_b_weather_ok():
            await self._run_b_weather_send_ok(transport)
        await self._run_b_weather_fail_if(transport)

    def _value_b_weather_ok(self) -> bool:
        return self._api_ok

    async def _run_b_weather_send_ok(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_weather_reply())

    def _value_b_weather_reply(self) -> str:
        return self._api_response

    async def _run_b_weather_fail_if(self, transport: Transport) -> None:
        if self._value_b_weather_fail_not():
            await self._run_b_weather_send_fail(transport)

    def _value_b_weather_fail_not(self) -> bool:
        return not (self._value_b_weather_ok_2())

    def _value_b_weather_ok_2(self) -> bool:
        return self._api_ok

    async def _run_b_weather_send_fail(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_weather_fail_text())

    def _value_b_weather_fail_text(self) -> str:
        return str(self._value_b_weather_fail_prefix()) + str(self._value_b_weather_error())

    def _value_b_weather_error(self) -> str:
        return self._api_error

    def _value_b_notify_in(self) -> IncomingMessage:
        return self._incoming

    def _value_b_notify_body(self) -> str:
        message = self._value_b_notify_in()
        return message.text if message is not None else ""

    async def _run_b_notify_advanced(self, transport: Transport) -> None:
        await self._api_call("POST", self._value_b_notify_url(), self._value_b_notify_body(), "Content-Type: application/json", "WEBHOOK_SECRET")
        await self._run_b_notify_ok_if(transport)

    def _value_b_notify_url(self) -> str:
        return "https://example.com/webhook"

    def _value_b_notify_fail_prefix(self) -> str:
        return "Webhook could not be sent. "

    async def _run_b_notify_ok_if(self, transport: Transport) -> None:
        if self._value_b_notify_ok():
            await self._run_b_notify_send_ok(transport)
        await self._run_b_notify_fail_if(transport)

    def _value_b_notify_ok(self) -> bool:
        return self._api_ok

    async def _run_b_notify_send_ok(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_notify_reply())

    def _value_b_notify_reply(self) -> str:
        return self._api_response

    async def _run_b_notify_fail_if(self, transport: Transport) -> None:
        if self._value_b_notify_fail_not():
            await self._run_b_notify_send_fail(transport)

    def _value_b_notify_fail_not(self) -> bool:
        return not (self._value_b_notify_ok_2())

    def _value_b_notify_ok_2(self) -> bool:
        return self._api_ok

    async def _run_b_notify_send_fail(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_notify_fail_text())

    def _value_b_notify_fail_text(self) -> str:
        return str(self._value_b_notify_fail_prefix()) + str(self._value_b_notify_error())

    def _value_b_notify_error(self) -> str:
        return self._api_error

    async def _run_b_news_fetch(self, transport: Transport) -> None:
        await self._rss_fetch(self._value_b_news_url())
        await self._run_b_news_ok_if(transport)

    def _value_b_news_url(self) -> str:
        return "https://feeds.bbci.co.uk/news/rss.xml"

    async def _run_b_news_ok_if(self, transport: Transport) -> None:
        if self._value_b_news_ok():
            await self._run_b_news_send_ok(transport)
        await self._run_b_news_fail_if(transport)

    def _value_b_news_ok(self) -> bool:
        return self._api_ok

    async def _run_b_news_send_ok(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_news_title())

    def _value_b_news_title(self) -> str:
        return self._rss_latest

    async def _run_b_news_fail_if(self, transport: Transport) -> None:
        if self._value_b_news_fail_not():
            await self._run_b_news_send_fail(transport)

    def _value_b_news_fail_not(self) -> bool:
        return not (self._value_b_news_ok_2())

    def _value_b_news_ok_2(self) -> bool:
        return self._api_ok

    async def _run_b_news_send_fail(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_news_fail_text())

    def _value_b_news_fail_text(self) -> str:
        return str(self._value_b_news_fail_prefix()) + str(self._value_b_news_error())

    def _value_b_news_fail_prefix(self) -> str:
        return "News feed is unavailable. "

    def _value_b_news_error(self) -> str:
        return self._api_error

    def _value_b_subscribe_in(self) -> IncomingMessage:
        return self._incoming

    def _value_b_subscribe_body(self) -> str:
        message = self._value_b_subscribe_in()
        return message.text if message is not None else ""

    async def _run_b_subscribe_email(self, transport: Transport) -> None:
        await self._send_email(self._value_b_subscribe_to(), self._value_b_subscribe_subject(), self._value_b_subscribe_body())
        await self._run_b_subscribe_ok_if(transport)

    def _value_b_subscribe_to(self) -> str:
        return "admin@example.com"

    def _value_b_subscribe_subject(self) -> str:
        return "New subscriber"

    async def _run_b_subscribe_ok_if(self, transport: Transport) -> None:
        if self._value_b_subscribe_ok():
            await self._run_b_subscribe_send_ok(transport)
        await self._run_b_subscribe_fail_if(transport)

    def _value_b_subscribe_ok(self) -> bool:
        return self._api_ok

    async def _run_b_subscribe_send_ok(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_subscribe_ok_text())

    def _value_b_subscribe_ok_text(self) -> str:
        return "Email sent."

    async def _run_b_subscribe_fail_if(self, transport: Transport) -> None:
        if self._value_b_subscribe_fail_not():
            await self._run_b_subscribe_send_fail(transport)

    def _value_b_subscribe_fail_not(self) -> bool:
        return not (self._value_b_subscribe_ok_2())

    def _value_b_subscribe_ok_2(self) -> bool:
        return self._api_ok

    async def _run_b_subscribe_send_fail(self, transport: Transport) -> None:
        await transport.send_message(self._value_b_subscribe_fail_text())

    def _value_b_subscribe_fail_text(self) -> str:
        return str(self._value_b_subscribe_fail_prefix()) + str(self._value_b_subscribe_error())

    def _value_b_subscribe_fail_prefix(self) -> str:
        return "Email could not be sent. "

    def _value_b_subscribe_error(self) -> str:
        return self._api_error

