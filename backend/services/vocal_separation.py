"""One-shot Demucs vocal separation for callers outside the dubbing pipeline."""
from __future__ import annotations

import asyncio
import importlib.util
import logging
import os
import sys

logger = logging.getLogger("omnivoice.vocal_separation")


def separation_available() -> bool:
    return importlib.util.find_spec("demucs") is not None


async def separate_vocals(track: str, workdir: str, *, offline: bool = False) -> "tuple[str, str] | None":
    """Split ``track`` into ``(vocals, background)`` WAVs under ``workdir``.

    ``None`` when Demucs is missing or fails. Same command Dubbing's ingest
    runs. ``offline`` keeps Demucs' Hugging Face loader on its local cache (it
    falls back to the torch hub checkpoint), for callers that have checked one
    is there.
    """
    if not separation_available():
        return None
    from services.ffmpeg_utils import run_ffmpeg
    from services.model_manager import get_best_device

    try:
        rc, _out, _err = await run_ffmpeg(
            [sys.executable, "-m", "demucs.separate", "--two-stems", "vocals", "-n", "htdemucs",
             "-d", get_best_device(), track, "-o", workdir],
            timeout=1800.0,
            env={**os.environ, "HF_HUB_OFFLINE": "1"} if offline else None,
        )
    except asyncio.TimeoutError:
        logger.warning("Demucs timed out separating vocals")
        return None
    stem_dir = os.path.join(workdir, "htdemucs", os.path.splitext(os.path.basename(track))[0])
    vocals = os.path.join(stem_dir, "vocals.wav")
    background = os.path.join(stem_dir, "no_vocals.wav")
    if rc != 0 or not (os.path.isfile(vocals) and os.path.isfile(background)):
        logger.warning("Demucs failed separating vocals (rc=%s)", rc)
        return None
    return vocals, background
