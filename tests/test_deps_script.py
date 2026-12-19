"""scripts/deps.sh: reports what is missing and installs it through the right
package manager. Runs against stub commands — nothing real is installed."""
from __future__ import annotations

import os
import platform
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "deps.sh"

pytestmark = pytest.mark.skipif(platform.system() != "Linux", reason="Linux package managers")


def _stub(bin_dir: Path, name: str, body: str) -> None:
    path = bin_dir / name
    path.write_text("#!/bin/sh\n" + body + "\n", encoding="utf-8")
    path.chmod(0o755)


def _env(tmp_path: Path, **extra: str) -> tuple[dict, Path]:
    """A PATH where only stubs and basic shell tools exist (no bun/uv/cargo)."""
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    log = tmp_path / "calls.log"
    for tool in ("bash", "sh", "uname", "awk", "cat", "printf", "env"):
        real = subprocess.run(["sh", "-c", f"command -v {tool}"], capture_output=True, text=True).stdout.strip()
        if real:
            (bin_dir / tool).symlink_to(real)
    _stub(bin_dir, "git", "exit 0")
    _stub(bin_dir, "cc", "exit 0")
    _stub(bin_dir, "node", 'echo 18')  # too old: `node -p` prints the major version
    _stub(bin_dir, "pkg-config", "exit 1")  # every library missing
    _stub(bin_dir, "sudo", f'echo "sudo $*" >> "{log}"')
    _stub(bin_dir, "curl", f'echo "curl $*" >> "{log}"; echo true')
    home = tmp_path / "home"
    home.mkdir()
    env = {"PATH": str(bin_dir), "HOME": str(home), **extra}
    return env, log


def _run(env: dict, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [str(SCRIPT), *args], env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL
    )


def test_check_lists_every_missing_dependency_and_fails(tmp_path):
    env, _ = _env(tmp_path, DEPS_PM="apt-get")
    result = _run(env, "check")
    assert result.returncode == 1
    out = result.stdout
    for item in ("bun", "uv", "Node.js 22+ (found", "Rust / Cargo", "lib:alsa", "lib:openssl"):
        assert item in out, item
    assert "make deps" in out


@pytest.mark.parametrize(
    ("pm", "expected"),
    [
        ("apt-get", "sudo apt-get install -y libasound2-dev libx11-dev"),
        ("dnf", "sudo dnf install -y alsa-lib-devel libX11-devel"),
        ("pacman", "sudo pacman -S --needed --noconfirm alsa-lib libx11"),
        ("zypper", "sudo zypper install -y alsa-devel libX11-devel"),
    ],
)
def test_install_uses_the_distro_package_names(tmp_path, pm, expected):
    env, log = _env(tmp_path, DEPS_PM=pm, YES="1")
    result = _run(env, "install")
    assert result.returncode == 1  # stubs install nothing, so the re-check still fails
    calls = log.read_text(encoding="utf-8")
    assert expected in calls
    # bun, uv and Rust come from their official installers, not the distro.
    for url in ("https://bun.sh/install", "https://astral.sh/uv/install.sh", "https://sh.rustup.rs"):
        assert url in calls


def test_install_never_runs_unattended_without_yes(tmp_path):
    env, log = _env(tmp_path, DEPS_PM="apt-get")
    result = _run(env, "install")
    assert result.returncode == 1
    assert "YES=1" in result.stderr
    assert not log.exists()


def test_unknown_group_is_rejected(tmp_path):
    env, _ = _env(tmp_path)
    assert _run(env, "check", "nope").returncode == 2


def test_makefile_routes_dependency_checks_through_the_script():
    makefile = (ROOT / "Makefile").read_text(encoding="utf-8")
    assert "scripts/deps.sh install" in makefile
    assert "scripts/deps.sh check" in makefile
    assert "deps:" in makefile and "deps-check:" in makefile
    assert os.access(SCRIPT, os.X_OK)
