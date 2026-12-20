"""Filesystem boundaries for uploaded covers and native media probing."""
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi import HTTPException


def _link(link, target):
    try:
        link.symlink_to(target, target_is_directory=target.is_dir())
    except OSError as exc:
        pytest.skip(f"Symlinks unavailable: {exc}")


@pytest.mark.parametrize("directory", [True, False])
def test_cover_rejects_redirected_upload(tmp_path, monkeypatch, directory):
    import core.config as cfg
    from api.routers.audiobook import _safe_cover_path

    monkeypatch.setattr(cfg, "OUTPUTS_DIR", str(tmp_path))
    covers = tmp_path / "audiobook_covers"
    name = "0123456789ab.png"
    if directory:
        other = tmp_path / "other"
        other.mkdir()
        (other / name).write_bytes(b"image")
        _link(covers, other)
    else:
        covers.mkdir()
        (covers / "other.png").write_bytes(b"image")
        _link(covers / name, covers / "other.png")
    assert _safe_cover_path(name) is None


@pytest.mark.asyncio
async def test_upload_rejects_redirected_cover_directory(tmp_path, monkeypatch):
    import core.config as cfg
    from api.routers.audiobook import audiobook_cover

    monkeypatch.setattr(cfg, "OUTPUTS_DIR", str(tmp_path))
    other = tmp_path / "other"
    other.mkdir()
    _link(tmp_path / "audiobook_covers", other)
    upload = Mock(filename="cover.png", read=AsyncMock(return_value=b"image"))
    with pytest.raises(HTTPException) as error:
        await audiobook_cover(upload)
    assert error.value.status_code == 400
    assert not list(other.iterdir())


def test_render_rejects_linked_cover(tmp_path):
    from services.longform_render import validate_cover_image

    original = tmp_path / "original.png"
    original.write_bytes(b"image")
    link = tmp_path / "cover.png"
    _link(link, original)
    assert not validate_cover_image(str(link))


@pytest.mark.asyncio
async def test_probe_only_accepts_explicit_files(tmp_path, monkeypatch):
    from api.routers import tools

    monkeypatch.chdir(tmp_path)
    media = tmp_path / "sample.wav"
    media.touch()
    proc = Mock(returncode=0, communicate=AsyncMock(return_value=(b'{}', b'')))
    spawn = AsyncMock(return_value=proc)
    monkeypatch.setattr(tools, "find_ffprobe", lambda: "ffprobe")
    monkeypatch.setattr(tools, "spawn_subprocess", spawn)
    child = tmp_path / "child"
    child.mkdir()
    for path in (str(child / ".." / media.name), media.name, str(tmp_path), str(tmp_path / "missing.wav"), "bad\x00path"):
        with pytest.raises(HTTPException) as error:
            await tools.probe(tools.ProbeReq(path=path))
        assert error.value.status_code in (400, 404)
    spawn.assert_not_called()
    assert await tools.probe(tools.ProbeReq(path=str(media))) == {}
    assert spawn.await_args.args[-1] == str(media.resolve())


@pytest.mark.asyncio
async def test_probe_rejects_link_outside_selected_directory(tmp_path):
    from api.routers import tools

    directory = tmp_path / "selected"
    directory.mkdir()
    media = tmp_path / "media.wav"
    media.touch()
    link = directory / "linked.wav"
    _link(link, media)
    with pytest.raises(HTTPException) as error:
        await tools.probe(tools.ProbeReq(path=str(link)))
    assert error.value.status_code == 400
