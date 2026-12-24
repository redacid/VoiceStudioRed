"""Cancelling in the app closes the /generate stream; the render must end too."""
import os

os.environ.setdefault("OMNIVOICE_MODEL", "test")
os.environ.setdefault("OMNIVOICE_DISABLE_FILE_LOG", "1")

import asyncio
import importlib
import threading
import time
from urllib.parse import urlencode

import pytest
import torch


@pytest.fixture()
def slow_engine(monkeypatch):
    tts = importlib.import_module("services.tts_backend")
    from services.inference_cancellation import raise_if_cancelled

    class SlowEngine(tts.TTSBackend):
        id = "slow-engine"
        display_name = "Slow Engine (test)"
        gpu_compat = ("cpu",)
        sample_rate = 24000
        supported_languages = ["multi"]
        started = threading.Event()
        ended = threading.Event()
        steps = 0
        total = 250

        @classmethod
        def is_available(cls):
            return True, "ready"

        def generate(self, text, **kw):
            cls = type(self)
            cls.started.set()
            try:
                for _ in range(cls.total):
                    time.sleep(0.02)
                    raise_if_cancelled()
                    cls.steps += 1
                return torch.zeros(1, 24000)
            finally:
                cls.ended.set()

    monkeypatch.setitem(tts._REGISTRY, SlowEngine.id, SlowEngine)
    return SlowEngine


def _post_streamed(engine):
    """POST /generate through the whole app; the app's way, and leave mid-render."""
    from main import app

    body = urlencode({"text": "A line nobody waits for", "engine": engine.id, "stream": "true"}).encode()
    async def scenario():
        delivered = False

        async def receive():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": body, "more_body": False}
            while not engine.started.is_set():
                await asyncio.sleep(0.01)
            return {"type": "http.disconnect"}

        async def send(message):
            return None

        await asyncio.wait_for(app({
            "type": "http", "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1", "method": "POST", "scheme": "http",
            "path": "/generate", "raw_path": b"/generate", "query_string": b"",
            "root_path": "", "client": ("127.0.0.1", 50000), "server": ("127.0.0.1", 3900),
            "headers": [(b"host", b"127.0.0.1:3900"),
                        (b"content-type", b"application/x-www-form-urlencoded"),
                        (b"content-length", str(len(body)).encode())],
        }, receive, send), 30)

    asyncio.run(scenario())


def test_leaving_the_stream_stops_the_render(slow_engine):
    _post_streamed(slow_engine)

    assert slow_engine.ended.wait(10)
    assert slow_engine.steps < slow_engine.total / 2
