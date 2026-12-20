"""Keep the published image coordinates and the docs that name them in step."""

import os

import pytest

yaml = pytest.importorskip("yaml")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKFLOW = os.path.join(ROOT, ".github", "workflows", "docker-images.yml")
CANONICAL = "ghcr.io/redacid/voicestudiored"


def _plan_env():
    with open(WORKFLOW, encoding="utf-8") as fh:
        steps = yaml.safe_load(fh)["jobs"]["image"]["steps"]
    return next(s for s in steps if s.get("name") == "Resolve image names and tags")


def test_images_publish_to_the_fork_coordinates():
    plan = _plan_env()
    assert plan["env"]["DOCKERHUB_IMAGE"] == "${{ vars.DOCKERHUB_IMAGE || 'redacid/voicestudiored' }}"
    assert 'ghcr="ghcr.io/${GITHUB_REPOSITORY_OWNER,,}/voicestudiored"' in plan["run"]


def test_active_templates_use_the_canonical_public_path():
    for rel in (
        "deploy/docker-compose.yml",
        "docs/integration-directory.md",
        "docs/install/linux.md",
        "electron/src/renderer/src/features/integrations/setup-registry.ts",
    ):
        text = open(os.path.join(ROOT, rel), encoding="utf-8").read()
        assert CANONICAL in text, f"{rel} does not use the canonical GHCR path"


def test_the_docs_name_the_path_that_is_actually_published():
    """Docs drift here is invisible: a wrong pull command fails only for users."""
    published = CANONICAL
    for rel in ("docs/install/docker.md", "deploy/dockerhub-overview.md"):
        path = os.path.join(ROOT, rel)
        if not os.path.isfile(path):
            continue
        text = open(path, encoding="utf-8").read()
        if "ghcr.io/" not in text:
            continue
        assert published in text, f"{rel} does not document {published}"
        # VoiceStudioRed never publishes the upstream alias, so its docs must not offer it.
        assert "debpalash/omnivoice-studio" not in text, f"{rel} documents the upstream alias"
        assert "palashdeb/omnivoice-studio" not in text, f"{rel} documents the upstream Docker Hub image"
