#!/usr/bin/env python3
"""Read Princeton Geniza Project text exports from a pinned, unextracted tarball."""
from __future__ import annotations

import argparse
import hashlib
import os
import re
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".research-cache"
REV = "f3479c81be27200040e03088e4ab169d75c7409d"
ARCHIVE = CACHE / f"pgp-text-{REV}.tar.gz"
SHA256 = "3adccf5931f36a51efcc9364b1a96dbbe3f26d8e672485ed8c97bcee81f839c9"
MAX_ARCHIVE = 64 * 1024 * 1024
MAX_MEMBER = 2 * 1024 * 1024
MAX_OUTPUT = 2 * 1024 * 1024


def verified_archive() -> tarfile.TarFile:
    if not ARCHIVE.is_file() or ARCHIVE.stat().st_size > MAX_ARCHIVE:
        raise ValueError(f"Missing or oversized pinned archive: {ARCHIVE}")
    h = hashlib.sha256()
    with ARCHIVE.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    if h.hexdigest() != SHA256:
        raise ValueError("Pinned archive SHA-256 mismatch; refusing to read.")
    return tarfile.open(ARCHIVE, "r:gz")


def fetch_archive() -> int:
    if ARCHIVE.exists():
        with verified_archive():
            print(f"Verified existing archive: {ARCHIVE}")
        return 0
    CACHE.mkdir(mode=0o700,parents=True,exist_ok=True)
    url = f"https://codeload.github.com/princetongenizalab/pgp-text/tar.gz/{REV}"
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=CACHE,delete=False) as out:
            temporary = Path(out.name)
            size=0
            checksum=hashlib.sha256()
            with urllib.request.urlopen(url,timeout=90) as response:
                for chunk in iter(lambda:response.read(1024*1024),b""):
                    size+=len(chunk)
                    if size>MAX_ARCHIVE:
                        raise ValueError("Archive exceeds the pinned study cache's size limit.")
                    checksum.update(chunk)
                    out.write(chunk)
        if checksum.hexdigest()!=SHA256:
            raise ValueError("Upstream archive bytes do not match the recorded SHA-256.")
        os.replace(temporary,ARCHIVE)
        print(f"Verified {size:,} bytes at {ARCHIVE}")
        return 0
    finally:
        if temporary is not None: temporary.unlink(missing_ok=True)


def safe_txt_members(tf: tarfile.TarFile):
    prefix = f"pgp-text-{REV}/"
    for m in tf:
        if not m.isfile() or not m.name.startswith(prefix) or not m.name.endswith(".txt"):
            continue
        rel = m.name[len(prefix):]
        p = PurePosixPath(rel)
        if p.is_absolute() or ".." in p.parts or len(p.parts) < 3 or m.size > MAX_MEMBER:
            continue
        if not re.fullmatch(r"PGPID[0-9]+_.+\.txt", p.name):
            continue
        yield m, p


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="command", required=True)
    sub.add_parser("fetch",help="restore the checksum-verified private text backup")
    sub.add_parser("stats", help="count text and translation files")
    show = sub.add_parser("show", help="display all .txt records for a PGP document ID")
    show.add_argument("pgpid", type=lambda s: str(int(s)), help="numeric PGP document ID")
    search = sub.add_parser("search", help="case-insensitive literal search over text bodies")
    search.add_argument("query")
    search.add_argument("--limit", type=int, default=30)
    args = ap.parse_args()
    try:
        if args.command=="fetch":return fetch_archive()
        with verified_archive() as tf:
            entries = list(safe_txt_members(tf))
            if args.command == "stats":
                translations = sum("translation" in p.name.lower() for _, p in entries)
                document_ids = {
                    match.group(1)
                    for _, p in entries
                    if (match := re.search(r"PGPID(\d+)", p.name))
                }
                print(f"revision {REV}\ntext files: {len(entries)}\ntranslations: {translations}\n"
                      f"original/transcription: {len(entries)-translations}\n"
                      f"unique document IDs: {len(document_ids)}")
                return 0
            matches = []
            for m, p in entries:
                id_match = re.search(r"PGPID(\d+)", p.name)
                if args.command == "show" and id_match and id_match.group(1) == args.pgpid:
                    matches.append((m, p))
                elif args.command == "search":
                    f = tf.extractfile(m)
                    if not f:
                        continue
                    body = f.read(MAX_MEMBER + 1)
                    if args.query.casefold() in body[:MAX_MEMBER].decode("utf-8", errors="replace").casefold():
                        matches.append((m, p))
                        if len(matches) >= max(1, min(args.limit, 100)):
                            break
            if not matches:
                print("No matching text files.", file=sys.stderr)
                return 1
            total = 0
            for m, p in matches:
                f = tf.extractfile(m)
                if not f:
                    continue
                body = f.read(min(MAX_MEMBER, MAX_OUTPUT - total) + 1)
                if total + len(body) > MAX_OUTPUT:
                    body = body[:MAX_OUTPUT - total]
                print(f"\n===== {p} ({m.size} bytes) =====")
                sys.stdout.write(body.decode("utf-8", errors="replace"))
                if not body.endswith(b"\n"):
                    print()
                total += len(body)
                if total >= MAX_OUTPUT:
                    print("\n[output capped]")
                    break
        return 0
    except (OSError, tarfile.TarError, ValueError) as e:
        print(f"text_archive: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
