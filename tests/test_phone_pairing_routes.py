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


# ── RunPod / remote Docker backend ───────────────────────────────────────────
# The desktop's RunPod integration starts the Docker image (server mode) with
# OMNIVOICE_API_KEY and talks to it as a remote backend: it exchanges the key at
# /api/auth/session for a bearer session token. Opening reads and generations to
# consumers must not take anything away from that administrator session.

REMOTE_KEY = "RUNPOD_BACKEND_KEY_0123456789abcdef"


@pytest.fixture
def remote_admin(monkeypatch):
    for name in ("OMNIVOICE_TRUSTED_NETWORKS",):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("OMNIVOICE_SERVER_MODE", "1")
    monkeypatch.setenv("OMNIVOICE_API_KEY", REMOTE_KEY)
    from fastapi.testclient import TestClient

    from core.db import ensure_schema
    from main import app

    ensure_schema()
    client = TestClient(app, client=("100.64.0.7", 50000))
    exchange = client.post(
        "/api/auth/session",
        headers={"Authorization": f"Bearer {REMOTE_KEY}"},
        json={"transport": "bearer"},
    )
    assert exchange.status_code == 201, exchange.text
    client.headers["Authorization"] = f"Bearer {exchange.json()['token']}"
    return client


@pytest.mark.parametrize("path", PHONE_READS)
def test_remote_admin_session_still_reads_content(remote_admin, path):
    response = remote_admin.get(path)
    assert response.status_code == 200, (path, response.text)


@pytest.mark.parametrize("method,path", [
    ("POST", "/profiles"),           # consumer generation (clone)
    ("POST", "/dub/translate"),      # consumer generation
    ("PUT", "/profiles/missing"),    # admin edit
    ("DELETE", "/profiles/missing"), # admin delete
    ("DELETE", "/projects/missing"), # admin delete
    ("POST", "/dub/qc/missing"),     # admin-only dub pass
])
def test_remote_admin_session_still_passes_write_guards(remote_admin, method, path):
    response = remote_admin.request(method, path)
    assert response.status_code not in (401, 403), (method, path, response.text)


def test_remote_backend_without_the_key_is_refused(monkeypatch):
    monkeypatch.setenv("OMNIVOICE_SERVER_MODE", "1")
    monkeypatch.setenv("OMNIVOICE_API_KEY", REMOTE_KEY)
    monkeypatch.delenv("OMNIVOICE_TRUSTED_NETWORKS", raising=False)
    from fastapi.testclient import TestClient

    from main import app

    client = TestClient(app, client=("100.64.0.7", 50000))
    assert client.get("/profiles").status_code in (401, 403)
    assert client.delete("/profiles/missing").status_code in (401, 403)


# ── stored recordings, transcripts and job rows ─────────────────────────────

STORED_READS = [
    "/history", "/jobs", "/dub/history", "/audio/deadbeef/quality", "/audio/deadbeef.opus",
    "/elevenlabs/v1/history", "/elevenlabs/v1/dubbing/nope",
    "/batch/jobs", "/batch/jobs/nope", "/batch/download/nope/es",
    "/projects", "/projects/nope",
    "/project-bundles", "/project-bundles/nope", "/project-bundles/nope/document",
    "/profiles/nope/audio", "/profiles/nope/usage", "/voice_audio/nope.wav",
    "/audiobook/jobs", "/longform/jobs", "/export/history", "/glossary/nope",
]


@pytest.mark.parametrize("path", STORED_READS)
@pytest.mark.parametrize("credential", [
    {"headers": {"X-OmniVoice-Pin": PIN}},   # phone app
    {"params": {"pin": PIN}},                # QR link, <audio src>
    {"headers": {"Cookie": f"ov_pin={PIN}"}},  # web UI after the first visit
])
def test_every_pin_transport_reads_stored_content(phone, path, credential):
    response = phone.get(path, **credential)
    assert response.status_code not in (401, 403), (path, response.text)


@pytest.mark.parametrize("path", STORED_READS)
def test_a_server_without_credentials_keeps_stored_content_private(monkeypatch, path):
    """Server mode with neither a key nor a PIN used to answer any LAN peer."""
    from types import SimpleNamespace

    from fastapi.testclient import TestClient

    from core.db import ensure_schema
    from main import app

    ensure_schema()
    monkeypatch.setenv("OMNIVOICE_SERVER_MODE", "1")
    monkeypatch.delenv("OMNIVOICE_API_KEY", raising=False)
    monkeypatch.delenv("OMNIVOICE_TRUSTED_NETWORKS", raising=False)
    monkeypatch.setattr(app.state, "network_share", SimpleNamespace(
        enabled=False, pin=None, share_port=None, lan_addresses=[]), raising=False)
    anonymous = TestClient(app, client=(LAN_PEER, 50000))
    assert anonymous.get(path).status_code == 403
    # Bootstrap reads the setup page needs stay open.
    assert anonymous.get("/engines").status_code == 200
    # The desktop app itself is loopback and is never asked for anything.
    local = TestClient(app, client=("127.0.0.1", 50000))
    assert local.get(path).status_code not in (401, 403)
