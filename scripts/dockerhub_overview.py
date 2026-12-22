#!/usr/bin/env python3
"""Sync deploy/dockerhub-overview.md to the Docker Hub repository overview.

    DOCKERHUB_USERNAME=... DOCKERHUB_TOKEN=... python3 scripts/dockerhub_overview.py
    python3 scripts/dockerhub_overview.py --dry-run

The token is a Docker Hub personal access token with Read, Write, Delete
access: a Read & Write token can push images but Docker Hub refuses it for
repository settings. The repository is DOCKERHUB_IMAGE (default
redacid/voicestudiored). Standard library only, so CI needs no install step.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OVERVIEW = ROOT / "deploy" / "dockerhub-overview.md"
DEFAULT_IMAGE = "redacid/voicestudiored"
HUB = "https://hub.docker.com"
SHORT_DESCRIPTION = (
    "Fully local voice cloning, voice design and video dubbing, with optional RunPod GPUs."
)
# Docker Hub's own limits for the two fields.
SHORT_LIMIT = 100
FULL_LIMIT = 25_000


class OverviewError(RuntimeError):
    pass


def payload(text: str, short: str = SHORT_DESCRIPTION) -> dict[str, str]:
    if not text.strip():
        raise OverviewError(f"{OVERVIEW.relative_to(ROOT)} is empty")
    if len(text) > FULL_LIMIT:
        raise OverviewError(f"the overview has {len(text)} characters; Docker Hub allows {FULL_LIMIT}")
    if len(short) > SHORT_LIMIT:
        raise OverviewError(f"the short description has {len(short)} characters; Docker Hub allows {SHORT_LIMIT}")
    return {"full_description": text, "description": short}


def repository(image: str) -> str:
    parts = image.strip().split("/")
    if len(parts) != 2 or not all(parts):
        raise OverviewError(f"DOCKERHUB_IMAGE must be namespace/name, got {image!r}")
    return "/".join(parts)


def _request(method: str, url: str, body: dict, token: str | None = None) -> dict:
    headers = {"Content-Type": "application/json", "User-Agent": "VoiceStudioRed-release"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(
        url, data=json.dumps(body).encode(), headers=headers, method=method
    )
    with urllib.request.urlopen(request, timeout=30) as response:  # nosec B310 -- fixed https host
        return json.loads(response.read() or b"{}")


def login(username: str, token: str) -> str:
    try:
        reply = _request("POST", f"{HUB}/v2/users/login", {"username": username, "password": token})
    except urllib.error.HTTPError as error:
        raise OverviewError(f"Docker Hub login failed (HTTP {error.code}); check DOCKERHUB_USERNAME and DOCKERHUB_TOKEN") from None
    jwt = reply.get("token")
    if not isinstance(jwt, str) or not jwt:
        raise OverviewError("Docker Hub login returned no session token")
    return jwt


def update(repo: str, body: dict[str, str], jwt: str) -> None:
    try:
        _request("PATCH", f"{HUB}/v2/repositories/{repo}/", body, jwt)
    except urllib.error.HTTPError as error:
        hint = (
            "; the token needs Read, Write, Delete access to edit repository settings"
            if error.code in (401, 403)
            else ""
        )
        raise OverviewError(f"Docker Hub refused the overview update for {repo} (HTTP {error.code}){hint}") from None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="validate and show what would be sent")
    args = parser.parse_args(argv)
    try:
        repo = repository(os.environ.get("DOCKERHUB_IMAGE") or DEFAULT_IMAGE)
        body = payload(OVERVIEW.read_text(encoding="utf-8"))
        if args.dry_run:
            print(f"{repo}: overview {len(body['full_description'])} chars, short description {body['description']!r}")
            return 0
        username = os.environ.get("DOCKERHUB_USERNAME", "").strip()
        token = os.environ.get("DOCKERHUB_TOKEN", "").strip()
        if not username or not token:
            raise OverviewError("set DOCKERHUB_USERNAME and DOCKERHUB_TOKEN (for make, in .env)")
        update(repo, body, login(username, token))
    except OverviewError as error:
        print(f"dockerhub-overview: {error}", file=sys.stderr)
        return 1
    print(f"{repo}: Docker Hub overview updated")
    return 0


if __name__ == "__main__":
    sys.exit(main())
