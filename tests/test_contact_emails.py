"""VoiceStudioRed publishes exactly two contact addresses (owner-set 2026-12-20).

    sr@ios.in.ua        general contact (maintainer)
    security@ios.in.ua  vulnerability reports

LICENSE-NOTICE.md alone keeps the upstream copyright holder's licensing
address: only they can grant a commercial licence for upstream code.

Any other real address in a shipped file (docs, UI, locales, package metadata,
legal text) is a stale or personal contact. Tests and fixtures may use
reserved example domains (RFC 2606 / RFC 6761) or fake addresses, and docs may
show GitHub no-reply commit addresses.
"""
from __future__ import annotations

import re
import subprocess
from pathlib import Path

_REPO = Path(__file__).resolve().parents[1]
_CONTACTS = {"sr@ios.in.ua", "security@ios.in.ua"}
_UPSTREAM_LICENSING = ("LICENSE-NOTICE.md", "hi@voicestudio.sh")
_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
_RESERVED_DOMAIN = re.compile(r"(^|\.)(example\.(com|net|org)|example|test|invalid|localhost|local)$", re.I)
# GitHub no-reply commit addresses are identities, not contact addresses.
_NOREPLY_DOMAIN = "users.noreply.github.com"
_TEST_PATH = re.compile(r"(^|/)(tests?|__tests__|fixtures)/|\.test\.[a-z]+$|_test\.py$")
# Vendored copyright notices retain upstream identities, not project contacts.
_NATIVE_LICENCE_PATH = re.compile(
    r"^mobile/(?:ios/VoiceStudio/Resources/NativeLicences/[^/]+\.txt"
    r"|android/app/src/main/assets/licenses/native-[^/]+\.txt"
    # LAME (LGPL) is vendored unmodified for MP3 export; its source headers name its authors.
    r"|ios/VoiceStudioKit/Sources/VSNative/Lame/.+)$"
)


def _tracked_text_files():
    names = subprocess.run(
        ["git", "-C", str(_REPO), "ls-files", "-z"], capture_output=True, text=True, check=True
    ).stdout.split("\0")
    for name in filter(None, names):
        try:
            yield name, (_REPO / name).read_text(encoding="utf-8")
        except (UnicodeDecodeError, FileNotFoundError, IsADirectoryError):
            continue


def test_only_project_contact_addresses_are_published():
    stray = []
    for name, text in _tracked_text_files():
        # Release history records the addresses that were current at the time.
        if _NATIVE_LICENCE_PATH.fullmatch(name) or name == "CHANGELOG.md":
            continue
        for address in _EMAIL.findall(text):
            domain = address.rsplit("@", 1)[1]
            if ((name, address.lower()) == _UPSTREAM_LICENSING or address.lower() in _CONTACTS or _RESERVED_DOMAIN.search(domain) or domain.lower() == _NOREPLY_DOMAIN
                    or _TEST_PATH.search(name)):
                continue
            stray.append(f"{name}: {address}")
    assert not stray, "Use the maintainer or security address from this module's docstring:\n" + "\n".join(stray)
