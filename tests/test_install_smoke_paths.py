"""Install smoke must look for the app under the name install.sh installs it as.

The smoke checked `VoiceStudio` paths after the rename while install.sh writes
`VoiceStudioRed`, so every Linux and macOS leg failed after a good install.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_install_sh_installs_under_the_product_name():
    product = json.loads((ROOT / "config/app.json").read_text(encoding="utf-8"))["productName"]
    assert re.search(rf"(?m)^APP={re.escape(product)}$", (ROOT / "scripts/install.sh").read_text(encoding="utf-8"))


def test_smoke_checks_the_installed_product_paths():
    product = json.loads((ROOT / "config/app.json").read_text(encoding="utf-8"))["productName"]
    workflow = (ROOT / ".github/workflows/install-smoke.yml").read_text(encoding="utf-8")
    apps = re.findall(r"/Applications/([^/\s\"]+)\.app", workflow)
    bins = re.findall(r"\.local/bin/([^/\s\"]+)", workflow)
    assert apps and bins
    assert set(apps) == {product}, apps
    assert set(bins) == {product}, bins
