"""Every Docker stage that runs `bun install` must ship the patched-dependency files.

bun applies `patchedDependencies` from package.json during install, so a stage
that copies package.json but not `patches/` fails `bun install --frozen-lockfile`
("Couldn't find patch file") and breaks the image build.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCKERFILES = sorted((ROOT / "deploy").glob("Dockerfile*"))


def _stages(text: str) -> list[str]:
    return re.split(r"(?m)^FROM\s", text)[1:]


def test_patched_dependencies_exist():
    patched = json.loads((ROOT / "package.json").read_text(encoding="utf-8")).get(
        "patchedDependencies", {}
    )
    for path in patched.values():
        assert (ROOT / path).is_file(), path


def test_bun_install_stages_copy_patches_first():
    patched = json.loads((ROOT / "package.json").read_text(encoding="utf-8")).get(
        "patchedDependencies"
    )
    if not patched:
        return
    checked = 0
    for dockerfile in DOCKERFILES:
        for stage in _stages(dockerfile.read_text(encoding="utf-8")):
            install = re.search(r"(?m)^RUN .*\bbun install\b", stage)
            if not install:
                continue
            checked += 1
            before = stage[: install.start()]
            assert re.search(r"(?m)^COPY\s+patches/", before), (
                f"{dockerfile.name}: a stage runs `bun install` without copying patches/ first"
            )
    assert checked, "no Dockerfile stage runs bun install; update this test"
