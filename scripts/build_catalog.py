#!/usr/bin/env python3
"""Build a compact, static PGP documentary catalog from pinned official CSV exports."""
from __future__ import annotations

import csv
import gzip
import io
import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
REPO = "https://raw.githubusercontent.com/princetongenizalab/pgp-metadata"
COMMIT = "9ae0d99440bd01ca8271d65c37dcbcb12fc1dbce"
TEXT_COMMIT = "f3479c81be27200040e03088e4ab169d75c7409d"
FILES = ("documents", "people", "places", "sources", "footnotes")


def fetch_csv(name: str) -> list[dict[str, str]]:
    url = f"{REPO}/{COMMIT}/data/{name}.csv"
    request = urllib.request.Request(url, headers={"User-Agent": "cairo-geniza-static-catalog/1.0"})
    with urllib.request.urlopen(request, timeout=90) as response:
        text = response.read().decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(text)))


def fetch_text_links() -> dict[str, list[dict[str, str]]]:
    url = f"https://api.github.com/repos/princetongenizalab/pgp-text/git/trees/{TEXT_COMMIT}?recursive=1"
    request = urllib.request.Request(url, headers={"User-Agent": "cairo-geniza-static-catalog/1.0"})
    with urllib.request.urlopen(request, timeout=90) as response:
        tree = json.load(response)
    if tree.get("truncated"):
        raise RuntimeError("pgp-text tree response is truncated; refusing to publish an incomplete text index")
    links: dict[str, list[dict[str, str]]] = {}
    for entry in tree.get("tree", []):
        path = entry.get("path", "")
        match = re.search(r"(?:^|/)PGPID(\d+)_.*\.(txt|html)$", path, re.IGNORECASE)
        if entry.get("type") == "blob" and match:
            pid, fmt = match.groups()
            links.setdefault(pid, []).append({
                "format": fmt.lower(),
                "kind": "transcription" if "_transcription." in path.lower() else (
                    "translation" if "_translation." in path.lower() else "other"
                ),
                "url": f"https://github.com/princetongenizalab/pgp-text/blob/{TEXT_COMMIT}/{path}",
            })
    for records in links.values():
        records.sort(key=lambda item: (item["format"], item["url"]))
    return links


def split(value: str | None, separator: str = r"\s*;\s*|\s*\|\s*") -> list[str]:
    if not value:
        return []
    return [part.strip() for part in re.split(separator, value) if part.strip()]


def split_authority_values(value: str | None, authority_names: set[str]) -> tuple[list[str], bool]:
    """Split comma lists only when the pieces resolve to canonical place names."""
    raw = (value or "").strip()
    if not raw:
        return [], False
    canonical = {name.casefold(): name for name in authority_names}
    if raw.casefold() in canonical:
        return [canonical[raw.casefold()]], False
    parts = [part.strip() for part in raw.split(",")]
    if len(parts) == 1:
        return [raw], False

    # Dynamic programming: maximize the number of characters covered by exact
    # canonical matches; unresolved spans remain grouped rather than guessed.
    best: list[tuple[int, list[str], int] | None] = [None] * (len(parts) + 1)
    best[0] = (0, [], 0)
    for i in range(len(parts)):
        if best[i] is None:
            continue
        score, result, unmatched = best[i]
        for j in range(i + 1, len(parts) + 1):
            candidate = ", ".join(parts[i:j]).strip()
            name = canonical.get(candidate.casefold())
            if name:
                state = (score + len(candidate), result + [name], unmatched)
            else:
                # Unknown text is retained as a single string from the
                # original field when there is no complete canonical parse.
                state = (score, result + [candidate], unmatched + 1)
            previous = best[j]
            if previous is None or state[0] > previous[0] or (
                state[0] == previous[0] and state[2] < previous[2]
            ):
                best[j] = state
    final = best[-1]
    if final and final[0] == sum(map(len, parts)) and not final[2]:
        return final[1], False
    return final[1] if final else [raw], bool(final and final[2])


def parse_ce_endpoint(value: str) -> int | None:
    value = value.strip()
    match = re.fullmatch(r"(\d{3,4})(?:-\d{2}(?:-\d{2})?)?", value)
    return int(match.group(1)) if match else None


def date_info(row: dict[str, str]) -> tuple[str | None, str | None, dict[str, int | None] | None, int | list[int] | None]:
    document_date = row.get("doc_date_standard", "").strip()
    inferred_date = row.get("inferred_date_standard", "").strip()
    display = (
        row.get("inferred_date_display", "").strip()
        or row.get("doc_date_original", "").strip()
        or document_date
        or inferred_date
        or None
    )
    if row.get("inferred_date_display", "").strip():
        basis = "scholarly-inferred-display"
    elif row.get("doc_date_original", "").strip():
        basis = "date-written-on-document"
    elif document_date:
        basis = "standardized-date-written-on-document"
    elif inferred_date:
        basis = "standardized-scholarly-inference"
    else:
        basis = None

    raw = document_date or inferred_date
    if not raw:
        return display, basis, None, None
    if ";" in raw or "," in raw:
        return display, basis, None, None
    endpoints = raw.split("/")
    if len(endpoints) > 2:
        return display, basis, None, None
    start = parse_ce_endpoint(endpoints[0]) if endpoints[0] else None
    end = parse_ce_endpoint(endpoints[1]) if len(endpoints) == 2 and endpoints[1] else (
        start if len(endpoints) == 1 else None
    )
    if start is None and end is None:
        return display, basis, None, None
    date_range = {"start": start, "end": end}
    if start is not None and end is not None:
        legacy_year: int | list[int] = start if start == end else [min(start, end), max(start, end)]
    else:
        legacy_year = start if start is not None else end
    return display, basis, date_range, legacy_year


def main() -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    tables = {name: fetch_csv(name) for name in FILES}
    text_links = fetch_text_links()
    authority_names = {row.get("name", "").strip() for row in tables["places"] if row.get("name", "").strip()}
    unmatched_places = 0
    footnotes: dict[str, set[str]] = {}
    for row in tables["footnotes"]:
        pid = row.get("document_id", "").strip()
        if pid and row.get("source"):
            footnotes.setdefault(pid, set()).add(row["source"].strip())

    catalog = []
    for row in tables["documents"]:
        pid = row.get("pgpid", "").strip()
        if not pid:
            continue
        url = row.get("url") or f"https://geniza.princeton.edu/documents/{pid}/"
        place_roles: dict[str, list[str]] = {}
        role_to_field = {
            "origin": "origin",
            "destination": "destination",
            "location": "location",
            "mentioned": "mentioned",
            "possibly_mentioned": "possibly_mentioned",
            "formerly_believed_to_be_mentioned": "formerly_believed_to_be_mentioned",
        }
        for role, field in role_to_field.items():
            resolved, unmatched = split_authority_values(row.get(field), authority_names)
            unmatched_places += int(unmatched)
            place_roles[role] = resolved
        locations = list(dict.fromkeys(place for values in place_roles.values() for place in values))
        editions = sorted(set(split(row.get("scholarship_records")) + sorted(footnotes.get(pid, set()))))
        date_display, date_basis, date_range, legacy_year = date_info(row)
        topics = split(row.get("tags"), r"\s*,\s*")
        languages = list(dict.fromkeys(
            split(row.get("languages_primary"), r"\s*,\s*")
            + split(row.get("languages_secondary"), r"\s*,\s*")
        ))
        catalog.append({
            "id": pid,
            "url": url,
            "shelfmark": row.get("shelfmark", "").strip(),
            "type": row.get("type", "").strip(),
            "topics": topics,
            "description": row.get("description", "").strip(),
            "people": [],
            "places": list(dict.fromkeys(locations)),
            "placeRoles": place_roles,
            "year": legacy_year,
            "dateDisplay": date_display,
            "dateBasis": date_basis,
            "dateRange": date_range,
            "languages": languages,
            "editions": editions,
            "transcription": row.get("has_transcription", "").strip().upper() == "Y",
            "translation": row.get("has_translation", "").strip().upper() == "Y",
            "iiif": split(row.get("iiif_urls")),
            "imageLinks": split(row.get("fragment_urls")),
            "texts": text_links.get(pid, []),
        })
    catalog.sort(key=lambda item: int(item["id"]))
    serialized = (json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    (DATA / "catalog.json").write_bytes(serialized)
    (DATA / "catalog.json.gz").write_bytes(gzip.compress(serialized, compresslevel=6, mtime=0))

    text_kind_counts = {"transcription": 0, "translation": 0, "other": 0}
    text_work_sets = {kind: set() for kind in text_kind_counts}
    text_format_counts = {"txt": 0, "html": 0, "other": 0}
    place_field_count = 0
    comma_place_field_count = 0
    for item in catalog:
        for link in item["texts"]:
            kind = link["kind"]
            path = link["url"].split(f"/{TEXT_COMMIT}/", 1)[-1]
            stem = re.sub(r"\.(txt|html)$", "", path, flags=re.IGNORECASE)
            text_kind_counts[kind] += 1
            text_work_sets[kind].add(stem)
            text_format_counts[link["format"]] = text_format_counts.get(link["format"], 0) + 1
    # Count distinct populated source-role fields and those whose raw source
    # contained commas, for a measurable audit of conservative segmentation.
    for row in tables["documents"]:
        for field in ("origin", "destination", "location", "mentioned", "possibly_mentioned", "formerly_believed_to_be_mentioned"):
            value = row.get(field, "").strip()
            if value:
                place_field_count += 1
                comma_place_field_count += "," in value
    type_counts: dict[str, int] = {}
    for item in catalog:
        type_counts[item["type"] or "(unspecified)"] = type_counts.get(item["type"] or "(unspecified)", 0) + 1
    metadata = {
        "title": "Princeton Geniza Project documentary catalog",
        "documentCount": len(catalog),
        "peopleCount": len(tables["people"]),
        "placeCount": len(tables["places"]),
        "sourceCount": len(tables["sources"]),
        "footnoteCount": len(tables["footnotes"]),
        "documentsWithTextFiles": sum(bool(item["texts"]) for item in catalog),
        "textFileCount": sum(len(item["texts"]) for item in catalog),
        "textFileCountsByKind": text_kind_counts,
        "textWorkCountsByKind": {kind: len(stems) for kind, stems in text_work_sets.items()},
        "textFileCountsByFormat": text_format_counts,
        "documentsWithTranscriptionFlag": sum(item["transcription"] for item in catalog),
        "documentsWithTranslationFlag": sum(item["translation"] for item in catalog),
        "documentsWithIIIF": sum(bool(item["iiif"]) for item in catalog),
        "documentsWithImageLinks": sum(bool(item["imageLinks"]) for item in catalog),
        "documentTypeCounts": dict(sorted(type_counts.items())),
        "documentsWithDateDisplay": sum(bool(item["dateDisplay"]) for item in catalog),
        "documentsWithMachineDateRange": sum(bool(item["dateRange"]) for item in catalog),
        "documentsWithDateButUnparsed": sum(bool(item["dateDisplay"]) and not item["dateRange"] for item in catalog),
        "openDateRangeCount": sum(bool(item["dateRange"]) and (item["dateRange"]["start"] is None or item["dateRange"]["end"] is None) for item in catalog),
        "populatedPlaceFieldCount": place_field_count,
        "commaDelimitedPlaceFieldCount": comma_place_field_count,
        "unmatchedPlaceFieldCount": unmatched_places,
        "parsing": {
            "tags": "Comma-separated, as in the pinned source CSV.",
            "languages": "Comma-separated, as in the pinned source CSV; whitespace around commas is ignored.",
            "places": "Comma splitting is accepted only when resulting values resolve to exact canonical names in places.csv; unresolved values are retained intact and counted.",
            "dateRange": "Only strict 3-4 digit CE year or year-month[-day] endpoints separated by one slash are parsed. Null endpoint denotes an open range; unrecognized/non-Gregorian displays remain in dateDisplay and dateRange is null.",
        },
        "snapshot": {
            "repository": "https://github.com/princetongenizalab/pgp-metadata",
            "commit": COMMIT,
            "commitUrl": f"https://github.com/princetongenizalab/pgp-metadata/commit/{COMMIT}",
            "generatedFrom": [f"data/{name}.csv" for name in FILES],
        },
        "license": {
            "name": "CC-BY-NC-4.0",
            "url": "https://creativecommons.org/licenses/by-nc/4.0/",
            "notice": "Noncommercial use; provide attribution. The original source includes its own complete terms.",
        },
        "specification": {
            "id": "PGP document identifier (string)",
            "url": "PGP public document page",
            "shelfmark": "Current shelfmark display text",
            "type": "PGP document type",
            "topics": "Comma-separated upstream tags",
            "description": "English PGP description",
            "people": "Empty: export does not include document-to-person edges",
            "places": "Explicitly populated location fields, not every linked place",
            "placeRoles": "Explicit role-specific location values; formerly_believed_to_be_mentioned preserves uncertainty and is not asserted as true",
            "year": "Backwards-compatible CE year integer, [start,end] range, open endpoint integer, or null",
            "dateDisplay": "Original scholarly inferred display, else date as written, else standardized source value",
            "dateBasis": "Label for the dateDisplay source",
            "dateRange": "Strictly parsed CE year endpoints as {start,end}; either endpoint may be null for an open range, otherwise null when unparseable",
            "dateBasis": "scholarly-inferred-display, date-written-on-document, standardized-date-written-on-document, standardized-scholarly-inference, or null",
            "languages": "Primary and secondary languages, comma-separated in upstream CSV",
            "editions": "Scholarship records and linked footnote source labels",
            "transcription": "Whether PGP metadata marks a digital transcription",
            "translation": "Whether PGP metadata marks a digital translation",
            "iiif": "IIIF manifest/image URLs where supplied",
            "imageLinks": "Non-IIIF fragment image URLs where supplied",
            "texts": "PGPID-specific links into the independently versioned pgp-text repository; each has kind (transcription/translation/other), format (txt/html), and pinned URL; files are not copied locally",
        },
        "textRepository": {
            "repository": "https://github.com/princetongenizalab/pgp-text",
            "commit": TEXT_COMMIT,
            "commitUrl": f"https://github.com/princetongenizalab/pgp-text/commit/{TEXT_COMMIT}",
            "note": "This index links to repository files by PGPID; it does not redistribute transcription or translation bodies. The text files are distinct from metadata; verify applicable rights before reuse.",
        },
    }
    (DATA / "catalog-meta.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(catalog):,} documents to {DATA / 'catalog.json'}")


if __name__ == "__main__":
    main()
