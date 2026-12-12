#!/usr/bin/env python3
"""Shortlist, bundle or collate an editorial batch against the pinned PGP texts."""
import argparse
import csv
import hashlib
from collections import defaultdict
from itertools import zip_longest
import json
from pathlib import Path
import re
import sys

from text_archive import REV, safe_txt_members, verified_archive

DATA = Path(__file__).resolve().parents[1] / "data"


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def texts_for(ids):
    """Scan once for the whole batch. Never unpack the repository onto disk."""
    groups = defaultdict(dict)
    with verified_archive() as tf:
        for member, path in safe_txt_members(tf):
            key = path.parent.name
            if key in ids:
                groups[key][path.name] = tf.extractfile(member).read().decode("utf-8")
    return groups


def shortlist(catalog, published, args):
    candidates = {}
    for key, row in catalog.items():
        if key in published or not row["dateRange"] or not row["iiif"]:
            continue
        if not {"transcription", "translation"} <= {t["kind"] for t in row["texts"] if t["format"] == "txt"}:
            continue
        description = " ".join([row["shelfmark"], row["type"], row["description"] or "",
                                *row["topics"], *row["places"]])
        if args.query.casefold() in description.casefold():
            candidates[key] = row
    results = []
    for key, group in texts_for(candidates).items():
        row = candidates[key]
        lengths = [len(t) for name, t in group.items() if name.endswith("_transcription.txt") and t.strip()]
        if lengths and max(lengths) <= args.max_chars:
            d = row["dateRange"]
            summary = " ".join((row["description"] or "").split())[:110]
            results.append((d["start"], d["end"], int(key), row["shelfmark"], max(lengths), summary))
    print("From\tTo\tPGPID\tShelfmark\tMax chars\tDescription")
    for result in sorted(results)[:args.limit]:
        print(*result, sep="\t")
    print(f"{len(results)} candidates; showing up to {args.limit}", file=sys.stderr)


# Recognized editorial headings only. Never discard arbitrary Latin text,
# dot-only lines, signs of damage, or numerals.
HEADING = re.compile(
    r"(?:T-S [0-9J.]+(?: \+ T-S [0-9J.]+)?[ ,]+)?(?:recto|verso)"
    r"(?:(?:, | - )(?:(?:right|top|upper) margin|margin|bottom (?:right|left)|right-hand page|address)"
    r"| \(recto in Khan's edition\))?:?|T-S [0-9J.]+(?: \+ T-S [0-9J.]+)?, right margin"
    r"|margin|top of page|the address on the backe of the page",
    re.IGNORECASE,
)


def edition_lines(key, source):
    lines = [line.strip() for line in source.splitlines() if line.strip()]
    if key == "1560":
        # Gil exports the joined letter in physical-fragment order. Follow
        # the reading order documented in the chapter 01 review.
        lines = lines[:13] + lines[97:] + lines[52:97] + lines[13:52]
    if key == "5221":
        lines = [s for s in lines if s not in {"{", "Below, upside down, and in a different hand.", "}"}]
    return [s for s in lines if not HEADING.fullmatch(s)]


def check_release(path, groups):
    """Compare the selected file against the licensed Digital Edition, not a translation."""
    digest = "0bf227a948a55c880883aa7334d4d24cdc27aa19c82b0b8a4401acd2c17bdaf8"
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError("Expected the pinned PGP v1.3 footnotes.csv")
    matched = set()
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            key = row["document_id"]
            if key not in groups or row["doc_relation"] != "Digital Edition":
                continue
            for name, text in groups[key].items():
                if name.endswith("_transcription.txt") and text.split() == row["content"].split():
                    matched.add(name)
    return matched


def collate(records, catalog, release):
    groups = texts_for({str(r["pgpid"]) for r in records})
    matched = check_release(release, groups) if release else None
    errors = []
    total = 0
    for r in records:
        key = str(r["pgpid"])
        name = r["edition"].get("file")
        known = {t["url"].rsplit("/", 1)[-1] for t in catalog[key]["texts"]
                 if t["kind"] == "transcription" and t["format"] == "txt" and REV in t["url"]}
        if name not in known or name not in groups[key]:
            errors.append(f"{key}: not a pinned transcription of this document: {name}")
            continue
        if matched is not None and name not in matched:
            errors.append(f"{key}: no matching Digital Edition in PGP v1.3 for {name}")
        expected = edition_lines(key, groups[key][name])
        actual = [s.strip() for p in r["passages"] for s in p["original"].splitlines() if s.strip()]
        total += len(expected)
        if key in {"1560", "9675"}:
            # Only these two pilot readings divide sentences within lines.
            expected = " ".join(expected).split()
            actual = " ".join(actual).split()
        for i, (a, b) in enumerate(zip_longest(expected, actual), 1):
            if a != b:
                unit = "word" if key in {"1560", "9675"} else "line"
                errors.append(f"{key}: first mismatch at {unit} {i}: expected {a!r}, found {b!r}")
                break
    if errors:
        raise ValueError("\n".join(errors))
    print(f"Matched {total} source lines in {len(records)} readings against pgp-text {REV[:10]}.")
    if release:
        print("All selected transcriptions also match PGP v1.3 Digital Edition fields.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    find = sub.add_parser("shortlist", help="dated, illustrated candidates with both text layers")
    find.add_argument("query", nargs="?", default="")
    find.add_argument("--max-chars", type=int, default=1800)
    find.add_argument("--limit", type=int, default=25)
    pack = sub.add_parser("packet", help="emit full private source packets as JSON on stdout")
    pack.add_argument("ids", nargs="+", type=int)
    verify = sub.add_parser("check", help="collate the published index or specific chapter files")
    verify.add_argument("--release", type=Path, help="also check against PGP v1.3 footnotes.csv")
    verify.add_argument("chapters", nargs="*", type=Path)
    args = parser.parse_args()
    catalog = {row["id"]: row for row in load("catalog.json")}
    if args.action == "packet":
        ids = [str(n) for n in args.ids]
        if len(set(ids)) != len(ids) or set(ids) - catalog.keys():
            parser.error("Supply unique PGPIDs in the local catalogue.")
        groups = texts_for(set(ids))
        if set(ids) - groups.keys():
            parser.error("Some records have no pinned text files.")
        json.dump([{"record": catalog[n], "texts": groups[n]} for n in ids],
                  sys.stdout, ensure_ascii=False, indent=2)
        return
    files = getattr(args, "chapters", []) or [DATA / "chapters" / f for f in load("chapters/index.json")]
    records = [r for f in files for r in json.loads(f.read_text(encoding="utf-8"))["records"]]
    if args.action == "shortlist":
        shortlist(catalog, {str(r["pgpid"]) for r in records}, args)
    else:
        collate(records, catalog, args.release)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        sys.exit(str(error))
