#!/usr/bin/env python3
"""Verify relationships among the edition, source catalogues and local facsimiles."""
from __future__ import annotations

import gzip
import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def load(name):
    p = DATA / name
    with (gzip.open if p.suffix == ".gz" else open)(p, "rt", encoding="utf-8") as file:
        return json.load(file)


def main():
    issues = []
    def check(ok, where, msg):
        if not ok:
            issues.append(f"{where}: {msg}")
    def url(value):
        u = urlparse(value or "")
        return u.scheme == "https" and bool(u.netloc)
    cat = load("catalog.json")
    meta = load("catalog-meta.json")
    by_id = {int(row["id"]): row for row in cat}
    check(len(cat) == len(by_id) == meta["documentCount"], "catalog", "count or unique PGPID mismatch")
    check(sum(len(row["texts"]) for row in cat) == meta["textFileCount"], "catalog", "stale text-file inventory")
    auth = load("authorities-meta.json")["counts"]
    for k in ("people","places"):
        entries = load(f"authorities-{k}.json")
        check(len(entries) == auth[k], k, "authority count mismatch")
    archive = DATA / "cambridge-genizah-index.json.gz"
    checksum = archive.with_suffix(".gz.sha256").read_text().split()[0]
    check(hashlib.sha256(archive.read_bytes()).hexdigest() == checksum, "Cambridge", "checksum mismatch")
    cam = load(archive.name)
    check(len(cam["records"]) == cam["record_count"], "Cambridge", "locator count mismatch")
    check(len({r["manifest"] for r in cam["records"]}) == len(cam["records"]), "Cambridge", "duplicate locators")
    ox = load("oxford-bodleian-genizah-tei-inventory.json")
    check(len(ox["records"]) == ox["record_count"], "Oxford", "inventory count mismatch")
    ids, pgpids, chapter_ids = set(), set(), set()
    chapters = load("chapters/index.json")
    totals = [0,0]
    translations = {}
    for file in chapters:
        ch = load("chapters/"+file)
        check(ch["id"] not in chapter_ids, file, "duplicate chapter id")
        chapter_ids.add(ch["id"])
        for r in ch["records"]:
            key = r["id"]
            check(key not in ids, key, "duplicate record id")
            ids.add(key)
            if r["pgpid"] is not None:
                check(r["pgpid"] in by_id, key, "unresolved PGPID")
                check(r["pgpid"] not in pgpids, key, "duplicated edition of same PGP record")
                pgpids.add(r["pgpid"])
            start,end = r["date"]["start"],r["date"]["end"]
            check((start is None and end is None) or (isinstance(start,int) and isinstance(end,int) and start<=end), key, "invalid date envelope")
            for f in ("title","shelfmark","language","genre","summary"):
                check(r[f],key,"missing "+f)
            check(r["date"]["label"] and r["date"]["basis"],key,"date needs a label and evidence")
            ed = r["edition"]
            check(all(ed.get(f) for f in ["scope","citation","rights","note"]) and url(ed["url"]),key,"incomplete edition provenance")
            row = by_id.get(r["pgpid"])
            if row:
                files = {t["url"].split("/")[-1] for t in row["texts"] if t["kind"]=="transcription" and t["format"]=="txt"}
                check(ed.get("file") in files,key,"missing or mismatched transcription file")
            if ch["id"] not in ("01","02","03"):
                check(all(r.get("timeline",{}).get(k) for k in ("year","title","place","copy")),key,"incomplete timeline caption")
                check(row and r["images"] and all(im.get("manifest") in row["iiif"] for im in r["images"]),key,"unmatched image manifest")
                if row and row["dateRange"]:
                    check(row["dateRange"]=={"start":start,"end":end},key,"review departure from catalogue date bounds")
            check(bool(r["passages"]),key,"empty reading")
            for p in r["passages"]:
                totals[0]+=1
                check(all(isinstance(p.get(f),str) and p[f].strip() for f in ("label","original","he","en")),key,"incomplete aligned passage")
                check(re.search(r"[\u05d0-\u05ea]",p["he"]),key,"no Hebrew-script modern rendering")
                check(re.search(r"[a-zA-Z]",p["en"]),key,"no English rendering")
                for lang in ("he","en"):
                    text = " ".join(p[lang].split())
                    original = " ".join(p["original"].split())
                    if len(text) > 60:
                        previous = translations.setdefault((lang,text),original)
                        check(previous == original,key,f"same lengthy {lang} rendering for different source texts; check for boilerplate")
            for node in r["places"]:
                lat,lon = node.get("lat"),node.get("lon")
                check(node["role"] and ((lat is None and lon is None) or (isinstance(lat,(int,float)) and isinstance(lon,(int,float)) and -90<=lat<=90 and -180<=lon<=180)),key,"invalid place role or coordinates")
            names = {p["name"] for p in r["people"]}
            check(len(names)==len(r["people"]),key,"duplicate person")
            check(len({p["name"] for p in r["places"]})==len(r["places"]),key,"combine multiple roles for the same place")
            for rel in r["relationships"]:
                check(all(rel.get(f) for f in ("from","to","type","evidence")),key,"relationship missing evidence")
                if ch["id"] not in ("01","02","03"):
                    check({rel["from"],rel["to"]} <= names,key,"relationship endpoint missing from people")
            for event in r["events"]:
                check(event.get("name") and event.get("detail") and event.get("sources"),key,"event without context or sources")
            for s in r["sources"]+[s for item in r["events"]+r["relationships"] for s in item.get("sources",[])]:
                check(url(s.get("url")) and s.get("label"),key,"invalid supporting source")
            for im in r["images"]:
                check(url(im.get("url")) and im.get("credit"),key,"missing image source/credit")
                if im.get("thumbnail"):
                    f = (ROOT / im["thumbnail"]).resolve()
                    check(f.is_relative_to(ROOT / "assets") and f.is_file() and f.stat().st_size>100,key,"missing local facsimile")
                    totals[1]+=1
    if issues:
        print("\n".join(issues),file=sys.stderr)
        return 1
    print(f"Verified {len(chapters)} chapters · {len(ids)} records · {totals[0]} aligned passages · {totals[1]} image references with local previews.")
    print(f"Cross-checked {len(cat):,} documentary records, {meta['textFileCount']:,} text-file links, {len(cam['records']):,} Cambridge locators and {len(ox['records']):,} Oxford entries.")
    return 0


if __name__=="__main__":
    raise SystemExit(main())
