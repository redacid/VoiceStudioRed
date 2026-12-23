"""Every image push goes through scripts/docker_push.sh, which retries."""
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "docker_push.sh"


def test_no_push_bypasses_the_retry():
    for name in (".github/workflows/docker-images.yml", "Makefile"):
        text = (ROOT / name).read_text(encoding="utf-8")
        assert not re.search(r"(docker|\$\(DOCKER\))\s+push\s", text), name
        assert "scripts/docker_push.sh" in text, name


@pytest.mark.skipif(sys.platform == "win32", reason="POSIX shell script")
@pytest.mark.parametrize("failures,code,calls", [(0, 0, 1), (2, 0, 3), (9, 1, 4)])
def test_push_retries_then_gives_up(tmp_path, failures, code, calls):
    log = tmp_path / "calls"
    fake = tmp_path / "docker"
    fake.write_text(f'#!/usr/bin/env bash\necho "$*" >> "{log}"\n[ "$(wc -l < "{log}")" -gt {failures} ]\n', encoding="utf-8")
    fake.chmod(0o755)
    env = {**os.environ, "DOCKER": str(fake), "DOCKER_PUSH_RETRY_DELAY": "0"}
    result = subprocess.run(["bash", str(SCRIPT), "img:tag"], env=env, capture_output=True, text=True)
    assert result.returncode == code
    assert log.read_text(encoding="utf-8").splitlines() == ["push img:tag"] * calls
