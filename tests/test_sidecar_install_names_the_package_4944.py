"""An engine install names a missing or altered package instead of the network (#4944)."""
from collections import deque

import pytest

from services import sidecar_install as si

_MISSING_VERSION = """  × No solution found when resolving dependencies:
  ╰─▶ Because there is no version of six==99.99 and you require six==99.99, we
      can conclude that your requirements are unsatisfiable."""
_WRONG_WHEEL = """  × No solution found when resolving
  │ dependencies:
  ╰─▶ Because pywin32==306 has no wheels with a matching platform tag (e.g.,
      `macosx_27_0_arm64`) and you require pywin32==306, we can conclude that
      your requirements are unsatisfiable."""
_REMOVED_FILE = """  × Failed to download `nope @ https://files.pythonhosted.org/nope-1.0-py3-none-any.whl`
  ╰─▶ HTTP status client error (404 Not Found) for url
      (https://files.pythonhosted.org/nope-1.0-py3-none-any.whl)"""
_BAD_HASH = """  × Failed to download `six==1.16.0`
  ╰─▶ Hash mismatch for `six==1.16.0`"""



@pytest.fixture()
def failed_install(monkeypatch, tmp_path):
    import importlib

    si = importlib.import_module("services.sidecar_install")
    monkeypatch.setattr(si, "DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setattr(si, "_locate_uv", lambda: "uv")
    for key in ("UV_DEFAULT_INDEX", "UV_INDEX_URL"):
        monkeypatch.delenv(key, raising=False)
    spec = si.SidecarSpec(
        engine_id="fake-side", display_name="Fake Sidecar", repo_url="",
        tarball_url="https://github.com/example/fake/archive/main.tar.gz",
        checkout_dirname="fake-side", env_var="OMNIVOICE_FAKE_SIDE_DIR",
        probe_module="fake_side", weights_repo_id=None, required_bytes=1,
        invalidate=lambda: None,
    )

    def run(output):
        def fake(job, argv, **_kw):
            job["_last_run_output"] = deque(output.split("\n"))
            return 1

        monkeypatch.setattr(si, "_run_logged", fake)
        with pytest.raises(si._StepError) as err:
            si._step_install_deps(spec, si._new_job(spec.engine_id))
        return err.value

    return run


@pytest.mark.parametrize("output,reason", [
    (_MISSING_VERSION, "is not available"),
    (_WRONG_WHEEL, "is not available"),
    (_REMOVED_FILE, "is not available"),
    (_BAD_HASH, "does not match its expected checksum"),
])
def test_a_package_problem_is_not_called_a_network_problem(failed_install, output, reason):
    error = failed_install(output)
    assert reason in str(error)
    assert "network" not in error.remediation and "mirror (" not in error.remediation


@pytest.mark.parametrize("settings", [("UV_INDEX_URL",), ("UV_DEFAULT_INDEX", "UV_INDEX_URL")])
def test_an_outdated_mirror_and_its_setting_are_named(failed_install, monkeypatch, settings):
    for name in settings:
        monkeypatch.setenv(name, "https://mirror.example/simple")
    error = failed_install(_MISSING_VERSION)
    assert error.remediation.startswith("Your package mirror (mirror.example)")
    assert f"clear {' and '.join(settings)} in Settings" in error.remediation


@pytest.mark.parametrize("output", [
    "Caused by: error sending request for url (https://pypi.org/simple/six/)",
    "  ├─▶ error sending\n  │   request for url\n" + _REMOVED_FILE,
])
def test_a_network_failure_keeps_the_network_advice(failed_install, output):
    assert "network" in failed_install(output).remediation


def test_a_missing_compiler_is_found_in_wrapped_output():
    assert si._output_shows_missing_compiler(
        ["  │ error: Microsoft Visual C++ 14.0 or greater is", "  │ required."])
