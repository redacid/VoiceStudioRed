"""The Docker Hub overview sync: payload limits, repo shape, wiring, no secrets leak."""
from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location("dockerhub_overview", ROOT / "scripts" / "dockerhub_overview.py")
overview = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(overview)


def test_the_committed_overview_fits_docker_hub():
    body = overview.payload(overview.OVERVIEW.read_text(encoding="utf-8"))
    assert 0 < len(body["full_description"]) <= overview.FULL_LIMIT
    assert 0 < len(body["description"]) <= overview.SHORT_LIMIT


@pytest.mark.parametrize("text", ["", "   \n", "x" * (overview.FULL_LIMIT + 1)])
def test_empty_or_oversized_overviews_are_refused(text):
    with pytest.raises(overview.OverviewError):
        overview.payload(text)


@pytest.mark.parametrize("image", ["voicestudiored", "a/b/c", "/name", "ns/"])
def test_repository_must_be_namespace_and_name(image):
    with pytest.raises(overview.OverviewError):
        overview.repository(image)


def test_missing_credentials_fail_without_a_network_call(monkeypatch, capsys):
    monkeypatch.delenv("DOCKERHUB_USERNAME", raising=False)
    monkeypatch.delenv("DOCKERHUB_TOKEN", raising=False)
    monkeypatch.setattr(overview, "_request", lambda *a, **k: pytest.fail("network call"))
    assert overview.main([]) == 1
    assert "DOCKERHUB_TOKEN" in capsys.readouterr().err


def test_sync_logs_in_then_patches_the_repository(monkeypatch, capsys):
    monkeypatch.setenv("DOCKERHUB_USERNAME", "someone")
    monkeypatch.setenv("DOCKERHUB_TOKEN", "dckr_pat_secret")
    monkeypatch.setenv("DOCKERHUB_IMAGE", "someone/app")
    calls = []

    def fake(method, url, body, token=None):
        calls.append((method, url, body, token))
        return {"token": "jwt"} if url.endswith("/users/login") else {}

    monkeypatch.setattr(overview, "_request", fake)
    assert overview.main([]) == 0
    (login, patch) = calls
    assert login[:2] == ("POST", "https://hub.docker.com/v2/users/login")
    assert patch[0:2] == ("PATCH", "https://hub.docker.com/v2/repositories/someone/app/")
    assert patch[3] == "jwt"
    assert set(patch[2]) == {"full_description", "description"}
    out = capsys.readouterr()
    assert "dckr_pat_secret" not in out.out + out.err


def test_refused_update_names_the_token_scope(monkeypatch):
    import urllib.error

    def refuse(*_a, **_k):
        raise urllib.error.HTTPError("u", 403, "Forbidden", {}, None)

    monkeypatch.setattr(overview, "_request", refuse)
    with pytest.raises(overview.OverviewError, match="Read, Write, Delete"):
        overview.update("someone/app", {"full_description": "x", "description": "y"}, "jwt")


def test_workflow_and_make_target_use_the_script():
    workflow = yaml.safe_load((ROOT / ".github/workflows/dockerhub-overview.yml").read_text(encoding="utf-8"))
    trigger = workflow.get("on") or workflow.get(True)
    assert "deploy/dockerhub-overview.md" in trigger["push"]["paths"]
    steps = workflow["jobs"]["overview"]["steps"]
    runs = [step.get("run", "") for step in steps]
    assert "python3 scripts/dockerhub_overview.py" in runs
    update = next(step for step in steps if step.get("run") == "python3 scripts/dockerhub_overview.py")
    assert update["if"] == "steps.credentials.outputs.enabled == 'true'"
    makefile = (ROOT / "Makefile").read_text(encoding="utf-8")
    assert "dockerhub-overview:" in makefile and "scripts/dockerhub_overview.py" in makefile
