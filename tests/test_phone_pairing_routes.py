"""A PIN-paired phone on the LAN must reach the desktop routes it uses.

Regression: every content router sat on ``require_admin``, so the phone's
connect check (``GET /profiles`` after ``/health``) was refused with
"loopback origin required" and pairing could never finish. Reads and
generation runs are consumption; editing stored content stays admin-only.
"""
from __future__ import annotations

import pytest

PIN = "123456"
LAN_PEER = "192.168.2.50"

# GETs the Android/iOS clients make while connecting and reloading.
PHONE_READS = [
    "/health",
    "/profiles",
    "/engines",
    "/engines/translation",
    "/history",
    "/jobs",
    "/dub/history",
    "/community/items",
]


@pytest.fixture
def phone(monkeypatch):
    for name in ("OMNIVOICE_API_KEY", "OMNIVOICE_SERVER_MODE", "OMNIVOICE_TRUSTED_NETWORKS"):
        monkeypatch.delenv(name, raising=False)
    from fastapi.testclient import TestClient

    from core.db import ensure_schema
    from main import app
    from services.network_share import ShareState

    ensure_schema()
    monkeypatch.setattr(app.state, "network_share", ShareState(
        enabled=True, share_port=3901, pin=PIN, lan_addresses=["192.168.2.115"],
    ), raising=False)
    return TestClient(app, client=(LAN_PEER, 50000))


@pytest.mark.parametrize("path", PHONE_READS)
def test_paired_phone_reads_desktop_content(phone, path):
    response = phone.get(path, headers={"X-OmniVoice-Pin": PIN})
    assert response.status_code == 200, (path, response.text)


def test_unpaired_lan_peer_is_still_refused(phone):
    assert phone.get("/profiles").status_code in (401, 403)


def test_paired_phone_cannot_edit_or_delete_stored_content(phone):
    headers = {"X-OmniVoice-Pin": PIN}
    for method, path in (("DELETE", "/profiles/x"), ("PUT", "/profiles/x"), ("DELETE", "/projects/x")):
        response = phone.request(method, path, headers=headers)
        assert response.status_code == 403, (method, path, response.text)
