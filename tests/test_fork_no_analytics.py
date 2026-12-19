"""Fork guard (redacid/VoiceStudio, see FORK.md): product analytics is removed.

Upstream ships opt-in PostHog analytics with an in-repo token. This fork sends
nothing: no token, no SDK dependency, no CSP origin, and env/build-time tokens
are ignored. These checks fail loudly if an upstream merge brings any of it back.
"""
from __future__ import annotations

import json
import re
import subprocess
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_TOKEN_RE = re.compile(r"phc_[A-Za-z0-9]{20,}")
# .gitleaks.toml keeps the former token only for the full-history secret scan.
_TOKEN_ALLOWED = {".gitleaks.toml"}
_SCAN_EXT = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".py", ".json", ".toml", ".yml", ".yaml", ".md", ".html", ".env"}


def _tracked() -> list[str]:
    out = subprocess.run(
        ["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, text=True, check=True
    ).stdout
    return [n for n in out.split("\0") if n and Path(n).suffix.lower() in _SCAN_EXT]


def test_no_posthog_token_in_tracked_files():
    offenders = []
    for name in _tracked():
        if name in _TOKEN_ALLOWED or "node_modules" in Path(name).parts:
            continue
        path = ROOT / name
        if not path.is_file():
            continue
        if _TOKEN_RE.search(path.read_text(encoding="utf-8", errors="ignore")):
            offenders.append(name)
    assert not offenders, f"PostHog token found (analytics is removed in this fork): {offenders}"


def test_no_posthog_dependencies():
    pyproject = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    deps = pyproject["project"]["dependencies"]
    assert not [d for d in deps if re.match(r"posthog\b", d)]
    for pkg in ("package.json", "electron/package.json"):
        data = json.loads((ROOT / pkg).read_text(encoding="utf-8"))
        for section in ("dependencies", "devDependencies", "optionalDependencies"):
            assert not [n for n in data.get(section, {}) if "posthog" in n], pkg
    assert "posthog" not in (ROOT / "uv.lock").read_text(encoding="utf-8")
    assert "posthog" not in (ROOT / "bun.lock").read_text(encoding="utf-8")


def test_renderer_csp_allows_no_posthog_origin():
    html = (ROOT / "electron/src/renderer/index.html").read_text(encoding="utf-8")
    assert "posthog" not in html


def test_backend_analytics_never_enables(monkeypatch):
    from core import analytics

    monkeypatch.setenv("POSTHOG_PROJECT_TOKEN", "phc_" + "x" * 30)
    monkeypatch.setenv("POSTHOG_HOST", "https://example.invalid")
    monkeypatch.delenv("OMNIVOICE_ANALYTICS_DISABLED", raising=False)
    monkeypatch.setattr(analytics, "user_opted_in", lambda: True)

    assert analytics.token_configured() is False
    assert analytics.enabled() is False
    assert analytics._get_client() is None
    analytics.capture("app_installed", {"app_version": "1"})  # must be a silent no-op
