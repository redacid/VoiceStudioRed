"""Legacy clients cannot turn on product analytics in this fork."""
from pathlib import Path


def test_analytics_stays_unavailable_even_after_opt_in():
    from api.routers.settings import _AnalyticsBody, get_analytics, set_analytics

    disabled = {"enabled": False, "opted_in": False, "available": False, "prompted": True}
    assert get_analytics() == disabled
    assert set_analytics(_AnalyticsBody(enabled=True)) == disabled
    assert get_analytics() == disabled


def test_release_build_has_no_analytics_destination():
    root = Path(__file__).resolve().parents[1]
    assert not (root / "backend/core/analytics.py").exists()
    for path in ("electron/electron.vite.config.ts", ".github/workflows/electron-release.yml"):
        assert "analytics" not in (root / path).read_text(encoding="utf-8").lower()
