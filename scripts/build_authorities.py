#!/usr/bin/env python3
"""Build compact PGP person/place authority snapshots from pinned official CSVs."""
from __future__ import annotations

import csv
import io
import json
import re
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
REPO = "https://raw.githubusercontent.com/princetongenizalab/pgp-metadata"
COMMIT = "9ae0d99440bd01ca8271d65c37dcbcb12fc1dbce"


def fetch_csv(name: str) -> list[dict[str, str]]:
    url = f"{REPO}/{COMMIT}/data/{name}.csv"
    request = urllib.request.Request(url, headers={"User-Agent": "cairo-geniza-authorities/1.0"})
    with urllib.request.urlopen(request, timeout=90) as response:
        text = response.read().decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(text)))


def text(row: dict[str, str], key: str) -> str | None:
    value = row.get(key, "").strip()
    return value or None


def count(row: dict[str, str], key: str) -> int | None:
    try:
        return int(row.get(key, "").strip())
    except (TypeError, ValueError):
        return None


def entity_id(url: str | None) -> str | None:
    if not url:
        return None
    parts = [part for part in urlparse(url).path.split("/") if part]
    return parts[-1] if parts else None


def coordinates(value: str | None) -> list[float] | None:
    """Parse explicit decimal pairs or degree-minute-second values with hemispheres."""
    if not value:
        return None
    dms = re.fullmatch(
        r"\s*(\d{1,3})°\s*(\d{1,2})[′']\s*(\d{1,2}(?:\.\d+)?)[″\"]?\s*([NS])"
        r"\s*,\s*(\d{1,3})°\s*(\d{1,2})[′']\s*(\d{1,2}(?:\.\d+)?)[″\"]?\s*([EW])\s*",
        value,
        flags=re.IGNORECASE,
    )
    if dms:
        lat_d, lat_m, lat_s, ns, lon_d, lon_m, lon_s, ew = dms.groups()
        lat = int(lat_d) + int(lat_m) / 60 + float(lat_s) / 3600
        lon = int(lon_d) + int(lon_m) / 60 + float(lon_s) / 3600
        if ns.upper() == "S":
            lat = -lat
        if ew.upper() == "W":
            lon = -lon
    else:
        decimal = re.fullmatch(
            r"\s*([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)\s*", value
        )
        if not decimal:
            return None
        lat, lon = map(float, decimal.groups())
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    return [lat, lon]


def people(rows: list[dict[str, str]]) -> list[dict]:
    result = []
    for row in rows:
        url = text(row, "url")
        result.append({
            "id": entity_id(url),
            "url": url,
            "name": text(row, "name"),
            "nameVariants": text(row, "name_variants"),
            "gender": text(row, "gender"),
            "socialRoles": text(row, "social_roles"),
            "activeDateRange": text(row, "active_date_range"),
            "manualDateRange": text(row, "manual_date_range"),
            "description": text(row, "description"),
            "tags": text(row, "tags"),
            "familyTracesRootsTo": text(row, "family_traces_roots_to"),
            "homeBase": text(row, "home_base"),
            "traveledTo": text(row, "traveled_to"),
            "relatedPeopleCount": count(row, "related_people_count"),
            "relatedDocumentsCount": count(row, "related_documents_count"),
        })
    return sorted(result, key=lambda x: (x["name"] or "").casefold())


def places(rows: list[dict[str, str]]) -> list[dict]:
    result = []
    for row in rows:
        url = text(row, "url")
        raw_coords = text(row, "coordinates")
        result.append({
            "id": entity_id(url),
            "url": url,
            "name": text(row, "name"),
            "nameVariants": text(row, "name_variants"),
            "isRegion": text(row, "is_region"),
            "coordinates": coordinates(raw_coords),
            "coordinatesSourceText": raw_coords,
            "geographicArea": text(row, "geographic_area"),
            "notes": text(row, "notes"),
            "relatedDocumentsCount": count(row, "related_documents_count"),
            "relatedPeopleCount": count(row, "related_people_count"),
            "relatedEventsCount": count(row, "related_events_count"),
        })
    return sorted(result, key=lambda x: (x["name"] or "").casefold())


def main() -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    person_rows, place_rows = fetch_csv("people"), fetch_csv("places")
    people_data, place_data = people(person_rows), places(place_rows)
    (DATA / "authorities-people.json").write_text(
        json.dumps(people_data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    (DATA / "authorities-places.json").write_text(
        json.dumps(place_data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    metadata = {
        "title": "Princeton Geniza Project authority snapshot",
        "snapshot": {
            "repository": "https://github.com/princetongenizalab/pgp-metadata",
            "commit": COMMIT,
            "commitUrl": f"https://github.com/princetongenizalab/pgp-metadata/commit/{COMMIT}",
            "generatedFrom": ["data/people.csv", "data/places.csv"],
        },
        "license": {
            "name": "CC-BY-NC-4.0",
            "url": "https://creativecommons.org/licenses/by-nc/4.0/",
            "notice": "Noncommercial use; provide attribution. See upstream dataset README and license.",
        },
        "counts": {
            "people": len(people_data),
            "places": len(place_data),
            "peopleWithPublicId": sum(bool(x["id"]) for x in people_data),
            "placesWithPublicId": sum(bool(x["id"]) for x in place_data),
            "placesWithParsedCoordinates": sum(x["coordinates"] is not None for x in place_data),
        },
        "files": {
            "people": "authorities-people.json",
            "places": "authorities-places.json",
        },
        "relationshipCoverage": {
            "documentToPerson": "Not exported in bulk; entity pages link to related documents.",
            "documentToPlace": "Not exported in bulk; entity pages link to related documents.",
            "personToPerson": "Only relatedPeopleCount is exported; the linked individuals and relation types are not.",
            "personToPlace": "Only summary fields/counts are exported; explicit edges and roles are not.",
        },
        "coordinateConvention": "coordinates is [latitude, longitude] only when the upstream string contains exactly two valid numeric values; coordinatesSourceText preserves the supplied text.",
    }
    (DATA / "authorities-meta.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Wrote {len(people_data):,} people and {len(place_data):,} places")


if __name__ == "__main__":
    main()
