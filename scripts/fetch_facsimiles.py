#!/usr/bin/env python3
"""Fetch bounded private-study facsimiles for explicitly selected witnesses.

Only pilot witnesses and individually reviewed Cambridge records are considered. Raw
manifests and derivatives are confined to .research-cache/facsimiles/.
"""
import hashlib
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from urllib.parse import urlparse

ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = ROOT / ".research-cache" / "facsimiles"
CAMBRIDGE = {1525,23450,40127,3508,8866,1414,16719,29029,29024,21129,16795,39055,5969,2059,5826}
MAX_EDGE = 1800
UA = "CairoGenizaPrivateResearch/1.0 (personal noncommercial study)"


def fetch(url, timeout=35):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return response.read(), response.headers.get("Content-Type", "")


def text(value):
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        return " ".join(text(v) for v in value.values())
    if isinstance(value, list):
        return " ".join(text(v) for v in value)
    return ""


def canvases_v2(manifest):
    for seq in manifest.get("sequences", []):
        for canvas in seq.get("canvases", []):
            yield canvas


def canvases_v3(manifest):
    for item in manifest.get("items", []):
        if item.get("type") == "Canvas":
            yield item


def get_canvases(manifest):
    yield from (canvases_v2(manifest) if "sequences" in manifest else canvases_v3(manifest))


def image_service(canvas):
    # IIIF Presentation 2 image resource / service.
    for ann in canvas.get("images", []):
        resource = ann.get("resource", {})
        svc = resource.get("service", {})
        if isinstance(svc, list):
            svc = svc[0] if svc else {}
        ident = svc.get("@id") or svc.get("id")
        if ident:
            return ident.rstrip("/"), "v2"
        rid = resource.get("@id")
        if rid:
            return rid, None
    # IIIF Presentation 3 annotation pages.
    for page in canvas.get("items", []):
        for ann in page.get("items", []):
            body = ann.get("body", {})
            if isinstance(body, list):
                body = body[0] if body else {}
            svc = body.get("service", [])
            if isinstance(svc, dict):
                svc = [svc]
            for entry in svc:
                ident = entry.get("id") or entry.get("@id")
                if ident:
                    return ident.rstrip("/"), "v3"
            ident = body.get("id") or body.get("@id")
            if ident:
                return ident, None
    return None, None


def image_url(service, version):
    if version == "v2":
        return f"{service}/full/{MAX_EDGE},/0/default.jpg"
    if version == "v3":
        return f"{service}/full/max{MAX_EDGE},/0/default.jpg"
    # Resource URL may already identify an image, not an IIIF service.
    return service


def safe_name(s):
    return re.sub(r"[^a-zA-Z0-9._-]+", "-", s).strip("-")[:90] or "canvas"


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    inventory = {
        "schema": "cairo-geniza.private-facsimile-inventory.v1",
        "retrieved_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "scope": "Pilot witnesses and selected Cambridge fragments in the edited chapters; no collection crawl.",
        "max_edge_px": MAX_EDGE,
        "items": [],
    }
    manifests_seen = set()
    directory = ROOT / "data/chapters"
    allowed = {int(r["id"]):r["iiif"] for r in json.loads((ROOT / "data/catalog.json").read_text())
               if int(r["id"]) in CAMBRIDGE}
    old = CACHE / "inventory.json"
    previous = {i["manifest_url"]:i for i in json.loads(old.read_text())["items"]} if old.is_file() else {}
    for filename in json.loads((directory / "index.json").read_text()):
        record = json.loads((directory / filename).read_text())
        chapter, witness = record["id"], record["title"]
        records = record.get("records", [record]) if isinstance(record, dict) else []
        for rec in records:
            for image in rec.get("images", []):
                manifest_url = image.get("manifest")
                if not manifest_url or manifest_url in manifests_seen:
                    continue
                if chapter not in {"01","02","03"} and manifest_url not in allowed.get(rec["pgpid"],[]):
                    continue
                manifests_seen.add(manifest_url)
                existing = previous.get(manifest_url)
                if existing and existing["canvases"] and all(
                    c["status"]=="saved" and (ROOT / c["path"]).is_file() and
                    hashlib.sha256((ROOT / c["path"]).read_bytes()).hexdigest()==c["sha256"]
                    for c in existing["canvases"]
                ):
                    inventory["items"].append(existing)
                    continue
                item = {
                    "chapter": chapter, "witness": witness,
                    "retrieved_at_utc": inventory["retrieved_at_utc"],
                    "label": image.get("label", ""), "viewer_url": image.get("url"),
                    "manifest_url": manifest_url,
                    "rights": image.get("reuseTerms") or image.get("credit", ""),
                    "status": "link-only", "canvases": [],
                }
                key = safe_name(
                    f"{chapter}-{pathlib.Path(urlparse(manifest_url).path).name or 'manifest'}"
                    f"-{hashlib.sha256(manifest_url.encode()).hexdigest()[:8]}"
                )
                try:
                    raw, _ = fetch(manifest_url)
                    mpath = CACHE / f"{key}.manifest.json"
                    mpath.write_bytes(raw)
                    item["manifest_cache_path"] = str(mpath.relative_to(ROOT))
                    item["manifest_bytes"] = len(raw)
                    item["manifest_sha256"] = hashlib.sha256(raw).hexdigest()
                    manifest = json.loads(raw)
                    metadata = text(manifest.get("metadata", []))
                    rights_meta = text(manifest.get("rights", "")) + " " + text(manifest.get("license", ""))
                    item["manifest_rights_metadata"] = rights_meta or metadata
                    canv = list(get_canvases(manifest))
                    item["canvas_count"] = len(canv)
                    item["status"] = "manifest-only"
                    for ix, canvas in enumerate(canv, 1):
                        label = text(canvas.get("label")) or f"Canvas {ix}"
                        cid = canvas.get("@id") or canvas.get("id") or ""
                        entry = {"index": ix, "label": label, "canvas_id": cid,
                                 "width": canvas.get("width"), "height": canvas.get("height"),
                                 "status": "link-only"}
                        service, version = image_service(canvas)
                        if service:
                            entry["service_url"] = service
                            entry["requested_edge_px"] = MAX_EDGE
                            try:
                                img, content_type = fetch(image_url(service, version))
                                if not content_type.startswith("image/"):
                                    raise ValueError(f"Unexpected content type: {content_type}")
                                suffix = ".jpg" if "jpeg" in content_type or "jpg" in content_type else ".bin"
                                out = CACHE / f"{key}-canvas-{ix:03d}{suffix}"
                                out.write_bytes(img)
                                entry.update(status="saved", path=str(out.relative_to(ROOT)),
                                             bytes=len(img), sha256=hashlib.sha256(img).hexdigest(),
                                             content_type=content_type, source_image_url=image_url(service, version))
                                item["status"] = "images-saved"
                            except Exception as exc:
                                entry["error"] = f"{type(exc).__name__}: {exc}"
                        item["canvases"].append(entry)
                        time.sleep(0.15)
                except Exception as exc:
                    item["error"] = f"{type(exc).__name__}: {exc}"
                inventory["items"].append(item)
                print(f"{chapter}: {item['label']} — {item['status']} ({len(item['canvases'])} canvases)")
    out = CACHE / "inventory.json"
    out.write_text(json.dumps(inventory, ensure_ascii=False, indent=2) + "\n")
    print(f"Inventory: {out.relative_to(ROOT)}")
    print(f"Manifests: {len(inventory['items'])}; canvases: {sum(i.get('canvas_count', 0) for i in inventory['items'])}; image files: {sum(c.get('status') == 'saved' for i in inventory['items'] for c in i['canvases'])}")


if __name__ == "__main__":
    main()
