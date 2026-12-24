"""VoiceStudioRed publishes Docker images from docker-images.yml only.

The upstream docker.yml (CUDA/ROCm/arm64, `release: published`) was removed:
in the fork it either did nothing or, once its repository gate was renamed,
rebuilt three heavy images on every main push beside docker-images.yml. These
guards keep one image pipeline, its tag rules, and the release workflow from
dispatching a workflow that no longer exists.
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pytest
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


@pytest.mark.skipif(sys.platform == "win32", reason="runs the Linux runner's bash steps")
@pytest.mark.parametrize(
    ("flavor", "ref", "version", "expected"),
    [
        ("gpu", "refs/heads/main", "1.2.3", {"latest-gpu", "latest"}),
        ("cpu", "refs/heads/main", "1.2.3", {"latest-cpu"}),
        ("gpu", "refs/tags/v1.2.3", "1.2.3",
         {"1.2.3-gpu", "latest-gpu", "stable-gpu", "latest", "stable"}),
        ("cpu", "refs/tags/v1.2.3", "1.2.3", {"1.2.3-cpu", "latest-cpu", "stable-cpu"}),
        ("gpu", "refs/tags/v1.2.3-beta.1", "1.2.3-beta.1",
         {"1.2.3-beta.1-gpu", "latest-gpu", "latest"}),
    ],
)
def test_every_moving_tag_is_pushed_to_both_registries(tmp_path, flavor, ref, version, expected):
    """`latest` once kept an image from a removed pipeline, without its security
    fixes, because only the suffixed tags were pushed."""
    steps = _load(_IMAGES)["jobs"]["image"]["steps"]
    (tmp_path / "package.json").write_text(f'{{\n  "version": "{version}"\n}}\n', encoding="utf-8")
    (tmp_path / "scripts").mkdir()
    (tmp_path / "bin").mkdir()
    log = tmp_path / "pushed"
    stubs = {
        "scripts/docker_push.sh": 'echo "$1" >> "$PUSHED"',
        "bin/docker": "exit 0",
        "bin/git": "echo abc1234",
        # What the Makefile's docker-push-app-<flavor> target pushes.
        "bin/make": 'case "$*" in *docker-push-app-*) for a in "$@"; do export "${a?}" 2>/dev/null || true; done\n'
        'echo "$IMAGE:$IMAGE_TAG-$FLAVOR" >> "$PUSHED"; echo "$IMAGE:latest-$FLAVOR" >> "$PUSHED";;\n'
        "*) echo basehash;; esac",
    }
    for name, body in stubs.items():
        stub = tmp_path / name
        stub.write_text(f"#!/usr/bin/env bash\n{body}\n", encoding="utf-8")
        stub.chmod(0o755)
    output = tmp_path / "output"
    output.touch()
    env = {
        "PATH": f"{tmp_path / 'bin'}{os.pathsep}{os.environ['PATH']}",
        "PUSHED": str(log), "GITHUB_OUTPUT": str(output), "GITHUB_REF": ref,
        "GITHUB_REF_NAME": ref.split("/", 2)[2], "GITHUB_REPOSITORY_OWNER": "Owner",
        "DOCKERHUB_ENABLED": "true", "DOCKERHUB_IMAGE": "hub/app", "FLAVOR": flavor,
    }
    for name in ("Resolve image names and tags", "Build and push the app image", "Mirror to GHCR"):
        step = next(s for s in steps if s.get("name") == name)
        outputs = dict(line.split("=", 1) for line in output.read_text(encoding="utf-8").splitlines())
        step_env = {
            key: outputs[value.split("steps.plan.outputs.")[1].split()[0]]
            for key, value in step["env"].items() if "steps.plan.outputs." in value
        }
        subprocess.run(["bash", "-c", step["run"]], cwd=tmp_path, env=env | step_env, check=True)
    pushed = set(log.read_text(encoding="utf-8").split())
    for image in ("hub/app", "ghcr.io/owner/voicestudiored"):
        tags = {p.rsplit(":", 1)[1] for p in pushed if p.startswith(f"{image}:")}
        assert {t for t in tags if not t.startswith(("base-", "sha-"))} == expected, image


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
    # cu129 is the only index, so PyPI can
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
