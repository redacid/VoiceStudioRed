"""VoiceStudioRed publishes Docker images from docker-images.yml only.

The upstream docker.yml (CUDA/ROCm/arm64, `release: published`) was removed:
in the fork it either did nothing or, once its repository gate was renamed,
rebuilt three heavy images on every main push beside docker-images.yml. These
guards keep one image pipeline, its tag rules, and the release workflow from
dispatching a workflow that no longer exists.
"""
from __future__ import annotations

from pathlib import Path

import yaml

_ROOT = Path(__file__).resolve().parents[1]
_WORKFLOWS = _ROOT / ".github" / "workflows"
_IMAGES = _WORKFLOWS / "docker-images.yml"
_RELEASE = _WORKFLOWS / "electron-release.yml"


def _load(path: Path) -> dict:
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    data["on"] = data.pop(True, data.get("on"))
    return data


def _plan_script() -> str:
    steps = _load(_IMAGES)["jobs"]["image"]["steps"]
    return next(s["run"] for s in steps if s.get("name") == "Resolve image names and tags")


def test_the_upstream_docker_workflow_stays_removed():
    assert not (_WORKFLOWS / "docker.yml").exists()
    for workflow in _WORKFLOWS.glob("*.y*ml"):
        assert "docker.yml" not in workflow.read_text(encoding="utf-8"), workflow.name


def test_images_build_from_main_and_version_tags_in_this_repository_only():
    workflow = _load(_IMAGES)
    assert workflow["on"]["push"]["branches"] == ["main"]
    assert workflow["on"]["push"]["tags"] == ["v*"]
    assert workflow["jobs"]["image"]["if"] == "github.repository == 'redacid/VoiceStudioRed'"
    assert workflow["jobs"]["image"]["strategy"]["matrix"]["flavor"] == ["cpu", "gpu"]


def test_version_tags_must_match_package_json_and_only_stable_moves_stable():
    plan = _plan_script()
    assert 'test "${GITHUB_REF_NAME#v}" = "$version"' in plan
    # A `-beta.N` version never sets stable=true, so it never moves :stable-<flavor>.
    assert '[[ "$version" == *-* ]] || stable=true' in plan
    assert "stable=false" in plan.split('ghcr="ghcr.io', 1)[0]


def test_main_builds_cancel_superseded_runs_but_tags_never_do():
    concurrency = _load(_IMAGES)["concurrency"]
    assert concurrency["group"] == "docker-images-${{ github.ref }}"
    assert concurrency["cancel-in-progress"] == "${{ github.ref == 'refs/heads/main' }}"


def test_publishing_a_release_does_not_dispatch_image_builds():
    """The `v*` tag push already built the release images; the release job only
    flips the draft and needs no `actions: write`."""
    job = _load(_RELEASE)["jobs"]["release"]
    assert "actions" not in job["permissions"]
    runs = "\n".join(step.get("run", "") for step in job["steps"])
    assert "gh workflow run" not in runs


def test_arm64_base_stage_installs_the_pinned_cu129_torch_trio():
    """The source-built ARM64 NVIDIA image (docs/install/docker.md) still needs
    the cuda-arm64-base stage to pin the same torch trio."""
    dockerfile = (_ROOT / "deploy" / "Dockerfile").read_text(encoding="utf-8")
    assert "FROM ubuntu:24.04 AS cuda-arm64-base" in dockerfile
    start = dockerfile.index("AS cuda-arm64-base")
    end = dockerfile.index("FROM ${BASE_IMAGE} AS runtime")
    assert start < end
    stage = dockerfile[start:end]
    # cu128 has no aarch64 torch 2.8.0. cu129 is the only index, so PyPI can
    # never substitute a different torch build.
    assert "--index-url https://download.pytorch.org/whl/cu129" in stage
    assert "--extra-index-url" not in stage
    pins = dict(
        line.split("==", 1)
        for line in (_ROOT / "deploy" / "torch-constraints.txt").read_text(encoding="utf-8").splitlines()
        if line and not line.startswith("#")
    )
    assert f"torch=={pins['torch']}+cu129" in stage
    assert f"torchaudio=={pins['torchaudio']}" in stage
    assert f"torchvision=={pins['torchvision']}" in stage
    assert "libopus-dev" in stage, "sphn builds from source on aarch64 and links Opus"
