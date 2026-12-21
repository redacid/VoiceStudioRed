"""The desktop release must find the phone binaries however many phone artifacts exist."""

from pathlib import Path

import yaml

WORKFLOW = Path(__file__).resolve().parents[1] / ".github/workflows/electron-release.yml"


def _steps():
    jobs = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))["jobs"]
    return [step for job in jobs.values() for step in job.get("steps", [])]


def test_phone_artifacts_are_flattened_and_copied_from_the_flat_folder():
    downloads = [
        s for s in _steps() if s.get("with", {}).get("path") == "phone-assets"
    ]
    assert len(downloads) == 1
    # download-artifact drops the per-artifact folder when a pattern matches only
    # one artifact (Android alone while iOS builds are paused); merging keeps one layout.
    assert downloads[0]["with"].get("merge-multiple") is True
    collect = next(s for s in _steps() if s.get("name") == "Collect phone binaries")
    assert "phone-assets/VoiceStudioRed.apk" in collect["run"]
    assert "phone-assets/VoiceStudioRed.aab" in collect["run"]
    assert "phone-assets/VoiceStudioRed-" not in collect["run"].replace(
        "phone-assets/VoiceStudioRed-unsigned.ipa", ""
    )
