"""MkDocs hooks: show the repository's Markdown, written for GitHub, on the documentation site.

Links to files the site does not have lead to GitHub, and GitHub's callouts become admonitions.
"""

import posixpath
import re
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# [text](target "title") and ![alt](target), then href="target" and src="target" in raw HTML.
MARKDOWN_LINK = re.compile(r"(?P<head>\]\()(?P<target>[^)\s]+)")
HTML_LINK = re.compile(r'(?P<head>\b(?:href|src)=")(?P<target>[^"]+)')
CALLOUT = re.compile(r"^> \[!(\w+)\][ \t]*\n((?:^>.*(?:\n|\Z))+)", re.MULTILINE)
CODE = re.compile(r"(^[ \t]*(?P<fence>```+|~~~+).*?^[ \t]*(?P=fence)[ \t]*$|`[^`\n]+`)", re.MULTILINE | re.DOTALL)


def github_slug(text, separator):
    """The anchor GitHub gives a heading, so links to sections work in both places."""
    return re.sub(r"[^\w\- ]", "", text.strip().lower()).replace(" ", separator)


def on_config(config):
    config.mdx_configs.setdefault("toc", {})["slugify"] = github_slug
    return config


def on_page_markdown(markdown, page, config, files):
    source = f"docs/{page.file.src_uri}"

    def resolve(target, html):
        if re.match(r"[a-z][a-z0-9+.-]*:|//|#|/", target, re.IGNORECASE):
            return target
        path, hash_, anchor = target.partition("#")
        path = posixpath.normpath(posixpath.join(posixpath.dirname(source), path))
        file = files.get_file_from_path(path.removeprefix("docs/")) if path.startswith("docs/") else None
        if file and file.inclusion.is_included():
            here = posixpath.dirname(page.file.src_uri) or "."
            url = file.url if html else file.src_uri
            return posixpath.relpath(url, here) + hash_ + anchor
        if not (ROOT / path).exists():
            return target  # MkDocs reports it.
        kind = "tree" if (ROOT / path).is_dir() else "blob"
        return f"{config.repo_url.rstrip('/')}/{kind}/main/{path}{hash_}{anchor}"

    def adapt(text):
        text = MARKDOWN_LINK.sub(lambda m: m["head"] + resolve(m["target"], html=False), text)
        text = HTML_LINK.sub(lambda m: m["head"] + resolve(m["target"], html=True), text)
        return text

    def admonition(match):
        body = re.sub(r"^> ?", "    ", match[2], flags=re.MULTILINE)
        return f"!!! {match[1].lower()}\n\n{body}\n"

    markdown = CALLOUT.sub(admonition, markdown)
    # Code stays as it is written.
    parts, end = [], 0
    for code in CODE.finditer(markdown):
        parts += [adapt(markdown[end : code.start()]), code[0]]
        end = code.end()
    return "".join([*parts, adapt(markdown[end:])])


def on_page_content(html, page, config, files):
    """Let whole commands and checksums wrap in a table; site.css keeps shorter code on one line."""

    def mark(cell):
        return re.sub(
            r"<code>([^<]*)</code>",
            lambda m: f'<code class="long">{m[1]}</code>' if len(unescape(m[1])) > 52 else m[0],
            cell[0],
        )

    return re.sub(r"<td.*?</td>", mark, html, flags=re.DOTALL)
