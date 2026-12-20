"""Actions helper scripts survive transient GitHub API failures (429/5xx).

A single 503 from api.github.com used to fail the required commit-identity
check and the cancel-closed-pr-runs job outright.
"""
from __future__ import annotations

import importlib.util
import io
import sys
import urllib.error
import urllib.request
from pathlib import Path

import pytest

_SCRIPTS = Path(__file__).resolve().parents[1] / ".github" / "scripts"
sys.path.insert(0, str(_SCRIPTS))  # cla_check imports its sibling agent_identities


def _load(name: str):
    spec = importlib.util.spec_from_file_location(f"retry_{name}", _SCRIPTS / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module  # dataclasses resolve their module by name
    spec.loader.exec_module(module)
    return module


MODULES = [_load(name) for name in ("cancel_stale_runs", "cla_check", "scam_guard")]


def _http_error(code: int) -> urllib.error.HTTPError:
    return urllib.error.HTTPError("https://api.github.com/x", code, "err", {}, io.BytesIO(b"{}"))


@pytest.fixture
def fake_urlopen(monkeypatch):
    def install(module, outcomes):
        calls = []

        def urlopen(request, timeout=30):
            calls.append(request.get_method())
            outcome = outcomes.pop(0)
            if isinstance(outcome, Exception):
                raise outcome
            return outcome

        monkeypatch.setattr(module.urllib.request, "urlopen", urlopen)
        monkeypatch.setattr(module.time, "sleep", lambda _s: None)
        return calls

    return install


@pytest.mark.parametrize("module", MODULES, ids=lambda m: m.__name__)
def test_a_transient_503_is_retried_then_succeeds(module, fake_urlopen):
    ok = object()
    calls = fake_urlopen(module, [_http_error(503), _http_error(502), ok])
    request = urllib.request.Request("https://api.github.com/x", method="GET")
    assert module.urlopen_with_retry(request) is ok
    assert calls == ["GET", "GET", "GET"]


@pytest.mark.parametrize("module", MODULES, ids=lambda m: m.__name__)
def test_retries_are_bounded(module, fake_urlopen):
    calls = fake_urlopen(module, [_http_error(503)] * module.RETRY_ATTEMPTS)
    request = urllib.request.Request("https://api.github.com/x", method="GET")
    with pytest.raises(urllib.error.HTTPError):
        module.urlopen_with_retry(request)
    assert len(calls) == module.RETRY_ATTEMPTS


@pytest.mark.parametrize("module", MODULES, ids=lambda m: m.__name__)
@pytest.mark.parametrize("code", [404, 409, 422])
def test_client_errors_are_not_retried(module, fake_urlopen, code):
    calls = fake_urlopen(module, [_http_error(code)])
    request = urllib.request.Request("https://api.github.com/x", method="GET")
    with pytest.raises(urllib.error.HTTPError):
        module.urlopen_with_retry(request)
    assert len(calls) == 1


@pytest.mark.parametrize("module", MODULES, ids=lambda m: m.__name__)
def test_a_post_that_may_have_landed_is_not_repeated(module, fake_urlopen):
    calls = fake_urlopen(module, [_http_error(502)])
    request = urllib.request.Request("https://api.github.com/x", data=b"{}", method="POST")
    with pytest.raises(urllib.error.HTTPError):
        module.urlopen_with_retry(request)
    assert calls == ["POST"]


def test_the_identity_gate_reads_a_pr_through_a_503(fake_urlopen):
    cla = MODULES[1]

    class Response(io.BytesIO):
        status = 200
        headers = {}

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    fake_urlopen(cla, [_http_error(503), Response(b'{"number": 7}')])
    assert cla.GitHub("t", "owner/repo").get("/repos/owner/repo/pulls/7") == {"number": 7}
