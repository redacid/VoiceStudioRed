"""The documentation site is published on every stable release, however it is published."""

import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
WORKFLOWS = ROOT / ".github" / "workflows"


def _load(name):
    return yaml.load((WORKFLOWS / name).read_text(encoding="utf-8"), Loader=yaml.BaseLoader)


def test_a_release_published_by_hand_publishes_the_docs():
    workflow = _load("docs-site.yml")
    assert workflow["on"]["release"]["types"] == ["published"]
    publish = workflow["jobs"]["publish"]
    assert "!github.event.release.prerelease" in publish["if"]
    assert "make docs-publish" in publish["steps"][-1]["run"]


def test_a_release_published_by_the_workflow_publishes_the_docs():
    job = _load("electron-release.yml")["jobs"]["docs-site"]
    assert job["uses"] == "./.github/workflows/docs-site.yml"
    assert "release" in job["needs"]
    assert "inputs.publish" in job["if"] and "'stable'" in job["if"]


def test_pull_requests_build_the_site_without_write_access():
    workflow = _load("docs-site.yml")
    assert workflow["permissions"] == {"contents": "read"}
    assert "permissions" not in workflow["jobs"]["build"]
    assert "github.event_name != 'pull_request'" in workflow["jobs"]["publish"]["if"]


def test_the_menu_is_sections_of_groups_of_pages():
    # The phone menu (docs/.theme) shows exactly these levels.
    for section in yaml.safe_load((ROOT / "mkdocs.yml").read_text(encoding="utf-8"))["nav"][1:]:
        for groups in section.values():
            for group in groups:
                for pages in group.values():
                    assert isinstance(pages, list), f"{group} must be a group of pages"


def test_every_page_in_the_menu_exists():
    text = (ROOT / "mkdocs.yml").read_text(encoding="utf-8")
    pages = re.findall(r": ([\w/.-]+\.md)$", text[text.index("\nnav:") :], re.MULTILINE)
    assert len(pages) > 50
    assert [page for page in pages if not (ROOT / "docs" / page).is_file()] == []
