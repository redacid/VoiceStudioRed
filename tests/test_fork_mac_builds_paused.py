"""VoiceStudioRed: macOS builds are paused until the repository variable MAC_BUILDS is true."""

import json
import sys
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[1]
WORKFLOWS = ROOT / ".github/workflows"
sys.path.insert(0, str(ROOT / "scripts"))

from check_electron_release_assets import ReleaseContractError, verify_release  # noqa: E402
from prepare_electron_release import mac_builds, package_legs  # noqa: E402

GATE = "vars.MAC_BUILDS != 'true'"


def _wf(name):
    return yaml.safe_load((WORKFLOWS / name).read_text(encoding="utf-8"))


def test_mac_builds_follow_the_repository_variable():
    assert not mac_builds({})
    assert not mac_builds({"MAC_BUILDS": "false"})
    assert mac_builds({"MAC_BUILDS": "true"})
    assert {leg["platform"] for leg in package_legs(False)} == {"linux", "win32"}
    assert {leg["platform"] for leg in package_legs(True)} == {"linux", "win32", "darwin"}


def test_release_matrix_and_validation_read_the_variable():
    wf = _wf("electron-release.yml")
    validate = wf["jobs"]["validate"]
    step = next(s for s in validate["steps"] if s.get("id") == "legs")
    assert step["env"]["MAC_BUILDS"] == "${{ vars.MAC_BUILDS }}"
    assert "--print-legs" in step["run"]
    assert validate["outputs"]["legs"] == "${{ steps.legs.outputs.legs }}"
    check = next(s for j in wf["jobs"].values() for s in j.get("steps", [])
                 if s.get("name") == "Validate all platforms before creating a release")
    assert check["env"]["MAC_BUILDS"] == "${{ vars.MAC_BUILDS }}"


@pytest.mark.parametrize("name,job,labels", [
    ("build-omnivoice-tts.yml", "build-omnivoice-tts", ["darwin-arm64"]),
    ("ci.yml", "electron-ui", ["macOS"]),
    ("ci.yml", "smoke-matrix", ["macOS", "macOS Intel"]),
])
def test_macos_matrix_legs_are_excluded_without_include_entries(name, job, labels):
    jobs = _wf(name)["jobs"]
    matrix = next(j for key, j in jobs.items() if key == job or j.get("name", "").startswith(
        {"electron-ui": "Desktop UI", "smoke-matrix": "Smoke"}.get(job, "\0")))["strategy"]["matrix"]
    # An `include` that matches no combination re-adds it and defeats the exclude.
    assert "include" not in matrix
    excluded = [next(iter(e.values())) for e in matrix["exclude"]]
    for label in labels:
        assert f"{GATE} && '{label}' || 'none'" in "".join(excluded)


def test_release_validation_needs_mac_installers_only_while_enabled(tmp_path):
    release = {"tagName": "v1.2.3", "isPrerelease": False, "assets": []}
    with pytest.raises(ReleaseContractError):
        verify_release(release, tmp_path, channel="stable", version="1.2.3")
    with pytest.raises(ReleaseContractError) as missing:
        verify_release(release, tmp_path, channel="stable", version="1.2.3", mac_required=False)
    assert "darwin" not in str(missing.value)
