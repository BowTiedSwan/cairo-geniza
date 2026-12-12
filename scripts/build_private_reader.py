#!/usr/bin/env python3
"""Build a self-contained, file://-safe private manuscript reader."""
import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = ROOT / ".research-cache" / "facsimiles"
OUT = CACHE / "reading-room.html"


def esc(s):
    return html.escape(str(s or ""), quote=True)


def side_from_label(label):
    m = re.search(r"\b(recto|verso)\b", label, re.I)
    return m.group(1).lower() if m else None


def map_canvas(record, manifest, canvas, passage=None):
    """Return a side only when the chapter's explicit orientation supports it."""
    shelf = record.get("shelfmark", "")
    label = passage or ""
    canvas_side = canvas.get("canvas_label", canvas.get("label", "")).lower()
    if "03-book" == record.get("id"):
        return "recto" if "recto" in canvas.get("shelfmark_label", "").lower() else None
    if "03-rose" == record.get("id"):
        return "verso"
    if record.get("id") == "david-to-moses":
        # Chapter edition note: the opening/recto is Cambridge 1v; continuation/verso 1r.
        return {"1v": "recto", "1r": "verso"}.get(canvas_side)
    if record.get("id") == "ascalon-elders":
        witness_label = canvas.get("shelfmark_label", "")
        if "T-S 10J5.6" in witness_label:
            # Explicit chapter note: Cambridge 1v is letter recto; 1r is letter verso.
            return {"1v": "recto", "1r": "verso"}.get(canvas_side)
        if "T-S 20.113" in witness_label:
            return {"1r": "recto", "1v": "verso"}.get(canvas_side)
    return None


def load_records():
    inv = json.loads((CACHE / "inventory.json").read_text())
    by_manifest = {x["manifest_url"]: x for x in inv["items"]}
    results = []
    directory = ROOT / "data" / "chapters"
    for filename in json.loads((directory / "index.json").read_text()):
        source = json.loads((directory / filename).read_text())
        chap = source["id"]
        for rec in source.get("records", []):
            record = {
                "id": rec["id"], "title": rec.get("title", rec["id"]),
                "shelfmark": rec.get("shelfmark", ""), "pgpid": rec.get("pgpid"),
                "chapter": chap, "chapter_title": source.get("title", ""),
                "edition": rec.get("edition", {}),
                "images": [], "passages": rec.get("passages", []),
            }
            seen_manifests = set()
            for im in rec.get("images", []):
                if im.get("manifest") in seen_manifests:
                    continue
                seen_manifests.add(im.get("manifest"))
                inv_item = by_manifest.get(im.get("manifest"))
                if not inv_item:
                    continue
                for canvas in inv_item.get("canvases", []):
                    if canvas.get("status") != "saved":
                        continue
                    file_path = (ROOT / canvas["path"]).resolve()
                    if not file_path.is_file():
                        continue
                    record["images"].append({
                        "shelfmark_label": im.get("label", rec.get("shelfmark", "")),
                        "display_label": (
                            im.get("label", "") if chap == "03" else
                            "T-S 20.113" if "T-S 20.113" in im.get("label", "") else
                            "T-S 10J5.6" if "T-S 10J5.6" in im.get("label", "") else
                            rec.get("shelfmark", "")
                        ),
                        "institution": im.get("credit", inv_item.get("rights", "")),
                        "rights": im.get("reuseTerms") or inv_item.get("rights", ""),
                        "viewer": inv_item.get("viewer_url"),
                        "manifest": inv_item.get("manifest_url"),
                        "canvas_label": "" if canvas.get("label") == "DEFAULT_LABEL" else canvas.get("label", ""),
                        "canvas_id": canvas.get("canvas_id", ""),
                        "width": canvas.get("width"), "height": canvas.get("height"),
                        "src": pathlib.Path(canvas["path"]).name,
                    })
            for passage in record["passages"]:
                passage["face"] = side_from_label(passage.get("label", ""))
                if "join" in passage.get("label", "").lower() and "across the join" not in passage.get("label", "").lower():
                    passage["face"] = None
                passage["face_images"] = []
                for im in record["images"]:
                    plabel = passage.get("label", "")
                    if record.get("id") == "ascalon-elders":
                        mentions_10j = "T-S 10J5.6" in plabel
                        mentions_20 = "T-S 20.113" in plabel
                        if mentions_10j != mentions_20:
                            if mentions_10j and "T-S 10J5.6" not in im["shelfmark_label"]:
                                continue
                            if mentions_20 and "T-S 20.113" not in im["shelfmark_label"]:
                                continue
                    face = map_canvas(record, im["manifest"], im, passage.get("label"))
                    # Here im is the prepared image dict; orientation helper expects its label.
                    if face and passage["face"] == face:
                        passage["face_images"].append(im["src"])
                if not passage["face"]:
                    passage["face_images"] = []
            # Mark face choices by explicit witness and side labels, not list position.
            for im in record["images"]:
                im["face"] = map_canvas(record, im["manifest"], im)
            results.append(record)
    return results


STYLE = r"""
:root{--ink:#25251f;--muted:#77766c;--paper:#f1eee5;--sheet:#faf8f1;--line:#d8d2c3;--red:#8b3529;--gold:#a77b32;--green:#41564b}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 Georgia,"Times New Roman",serif}
a{color:var(--red);text-underline-offset:3px}button,select{font:inherit;color:inherit}
.mast{padding:1.2rem clamp(1rem,4vw,4rem);border-bottom:1px solid var(--line);display:flex;align-items:end;justify-content:space-between;gap:2rem;background:#e8e3d7}
.eyebrow,.tiny{font:700 .68rem/1.2 system-ui,sans-serif;letter-spacing:.13em;text-transform:uppercase;color:var(--muted)}
h1{font-size:clamp(1.7rem,3vw,2.7rem);font-weight:400;line-height:1;margin:.35rem 0 0;letter-spacing:-.035em}
.private{font:600 .72rem system-ui,sans-serif;text-transform:uppercase;letter-spacing:.1em;color:var(--green);border:1px solid #9cad9d;padding:.45rem .65rem;white-space:nowrap}
.controls{padding:.8rem clamp(1rem,4vw,4rem);display:flex;align-items:center;gap:.8rem;border-bottom:1px solid var(--line);background:var(--sheet);position:sticky;top:0;z-index:5}
.controls select{max-width:min(70vw,540px);padding:.5rem 2rem .5rem .65rem;border:1px solid var(--line);background:white}
.record-head{padding:1.5rem clamp(1rem,4vw,4rem) 1rem;display:grid;grid-template-columns:1fr auto;gap:.5rem 1rem;align-items:end}
.record-head h2{font-size:clamp(1.5rem,2.5vw,2.1rem);font-weight:400;margin:.2rem 0}
.metadata{color:var(--muted);font: .85rem/1.5 system-ui,sans-serif}
.rights{grid-column:1/-1;color:#57564d;font: .75rem/1.45 system-ui,sans-serif;border-left:3px solid var(--gold);padding:.45rem .7rem;max-width:1000px}
.room{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(360px,.92fr);gap:1px;border-top:1px solid var(--line);background:var(--line);min-height:70vh}
.scan-pane,.text-pane{background:var(--sheet);min-width:0}
.pane-head{padding:.75rem 1rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;border-bottom:1px solid var(--line)}
.pane-head strong{font:700 .72rem system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase}
.scan-nav{display:flex;align-items:center;gap:.45rem}.scan-nav button,.passage-nav button{border:1px solid var(--line);background:transparent;padding:.35rem .65rem;cursor:pointer}
.scan-nav button:hover,.passage-nav button:hover{background:#e8e3d7}
.scan-stage{min-height:55vh;height:calc(100vh - 270px);max-height:900px;background:#d9d4c8;display:grid;place-items:center;overflow:auto;padding:1rem}
.scan-stage img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;box-shadow:0 4px 20px #342b1e33;background:#eee;cursor:zoom-in}
.scan-caption{padding:.75rem 1rem;border-top:1px solid var(--line);font: .75rem/1.5 system-ui,sans-serif;color:var(--muted)}
.scan-caption a{margin-right:.9rem}
.text-pane{display:flex;flex-direction:column;max-height:calc(100vh - 185px);min-height:70vh}
.passage-nav{padding:.65rem 1rem;display:flex;gap:.4rem;border-bottom:1px solid var(--line);align-items:center}
.passage-nav select{min-width:0;flex:1;padding:.35rem;border:1px solid var(--line);background:white;font-size:.85rem}
.reading{padding:1rem clamp(1rem,2.2vw,2rem);overflow:auto}
.reading h3{font-size:1.1rem;font-weight:400;margin:0 0 .2rem}
.face-note{font: .75rem/1.4 system-ui,sans-serif;color:var(--muted);margin:0 0 1rem}
.parallel{display:grid;grid-template-columns:1fr 1fr;gap:.65rem}
.text-card{border:1px solid var(--line);background:#fffdf8;padding:.8rem;min-width:0}
.text-card h4{font:700 .64rem system-ui,sans-serif;text-transform:uppercase;letter-spacing:.12em;color:var(--muted);margin:0 0 .45rem}
.text-card p{white-space:pre-wrap;margin:0;font-size:1.08rem;line-height:1.85;overflow-wrap:anywhere}
.text-card.original p,.text-card.hebrew p{font-size:1.2rem;line-height:1.95}
[dir=rtl]{direction:rtl;text-align:right;font-family:"Times New Roman",serif}
.edition-note{padding:0 1rem 1rem;color:var(--muted);font-size:.84rem}
.credits{padding:1rem clamp(1rem,4vw,4rem);border-top:1px solid var(--line);color:#65645b;font: .74rem/1.55 system-ui,sans-serif}
.credits strong{color:var(--ink)}
.empty{padding:2rem;color:var(--muted)}
@media(max-width:850px){.room{grid-template-columns:1fr}.scan-stage{height:65vh;min-height:340px}.text-pane{max-height:none;min-height:unset}.record-head{grid-template-columns:1fr}.rights{grid-column:auto}.mast{align-items:start;flex-direction:column;gap:.8rem}.controls{position:static}}
@media(max-width:520px){.parallel{grid-template-columns:1fr}.scan-stage{padding:.5rem}.scan-stage img{max-height:65vh}.text-card p{font-size:1rem}}
"""

SCRIPT = r"""
const records=JSON.parse(document.getElementById('reader-data').textContent);
const select=document.getElementById('record-select'), faceSelect=document.getElementById('face-select'), passageSelect=document.getElementById('passage-select');
let current, faceIndex=0;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderRecord(id,scroll=true){
 current=records.find(r=>r.id===id)||records[0]; if(!current)return;
 select.value=current.id; faceIndex=0;
 document.getElementById('record-kicker').textContent=`Chapter ${current.chapter} · ${current.chapter_title}`;
 for(const control of document.querySelectorAll('.scan-nav button, #face-select'))control.disabled=current.images.length<2;
 document.getElementById('record-title').textContent=current.title;
 document.getElementById('record-meta').textContent=[current.shelfmark,current.pgpid?'PGP '+current.pgpid:null].filter(Boolean).join(' · ');
 const ed=current.edition||{};
 document.getElementById('rights').textContent=(ed.rights||'')+' '+(ed.citation||'');
 const opening=current.passages.find(p=>p.face_images?.length);
 if(opening) faceIndex=Math.max(0,current.images.findIndex(im=>im.src===opening.face_images[0]));
 faceSelect.innerHTML=current.images.map((im,i)=>`<option value="${i}">${esc(im.display_label)} — ${esc(im.canvas_label||'canvas label not supplied')}${im.face?' · letter '+esc(im.face):''}</option>`).join('');
 passageSelect.innerHTML=current.passages.map((p,i)=>`<option value="${i}">${esc(p.label)}</option>`).join('');
 renderFace(); renderPassage();
 if(scroll) history.replaceState(null,'','#'+encodeURIComponent(current.id));
}
function renderFace(){
 const im=current.images[faceIndex];
 if(!im){document.getElementById('scan-caption').textContent='';document.getElementById('scan-stage').innerHTML='<div class="empty">No cached scan is available for this record.</div>';return}
 faceSelect.value=String(faceIndex);
 document.getElementById('scan-stage').innerHTML=`<a href="${esc(im.src)}" target="_blank" rel="noopener" title="Open reduced study image at full browser size"><img src="${esc(im.src)}" alt="${esc(im.display_label)}${im.canvas_label?' — '+esc(im.canvas_label):''}" id="scan-image"></a>`;
 document.getElementById('scan-caption').innerHTML=`<span><b>${esc(im.display_label)}</b> · ${im.canvas_label?'canvas '+esc(im.canvas_label):'canvas label not supplied by repository'} · ${im.width} × ${im.height} px</span><br><a href="${esc(im.src)}" target="_blank" rel="noopener">Open cached JPG</a><a href="${esc(im.viewer||im.manifest)}" target="_blank" rel="noopener">Institution record / viewer ↗</a><a href="${esc(im.manifest)}" target="_blank" rel="noopener">IIIF manifest ↗</a><br><span>${esc(im.institution)} ${esc(im.rights)}</span>`;
}
function renderPassage(){
 const p=current.passages[Number(passageSelect.value)||0]; if(!p)return;
 const linked=p.face_images||[];
 const selected=current.images[faceIndex];
 let notice=p.face ? `Text side: ${esc(p.face)}${!linked.length?' · scan correspondence unverified':linked.includes(selected?.src)?' · shown scan matches this passage':' · passage belongs to the other face; scan is not presented as its match'}` : 'No single face assigned by the edition label; consult the institution viewer.';
 document.getElementById('reading').innerHTML=`<h3>${esc(p.label)}</h3><p class="face-note">${notice}</p><div class="parallel">
 <section class="text-card original" dir="rtl"><h4>Original</h4><p>${esc(p.original||'—')}</p></section>
 <section class="text-card hebrew" dir="rtl"><h4>Modern Hebrew</h4><p>${esc(p.he||'—')}</p></section>
 <section class="text-card english"><h4>English</h4><p>${esc(p.en||'—')}</p></section>
 ${p.notes?`<section class="text-card"><h4>Note</h4><p>${esc(p.notes)}</p></section>`:''}
 </div>`;
}
select.addEventListener('change',()=>renderRecord(select.value));
faceSelect.addEventListener('change',()=>{faceIndex=Number(faceSelect.value);renderFace();renderPassage()});
passageSelect.addEventListener('change',renderPassage);
document.getElementById('prev-face').onclick=()=>{faceIndex=(faceIndex+current.images.length-1)%current.images.length;renderFace();renderPassage()};
document.getElementById('next-face').onclick=()=>{faceIndex=(faceIndex+1)%current.images.length;renderFace();renderPassage()};
window.addEventListener('hashchange',()=>{const id=decodeURIComponent(location.hash.slice(1));if(records.some(r=>r.id===id)&&id!==current.id)renderRecord(id,false)});
const initial=decodeURIComponent(location.hash.slice(1));
renderRecord(records.some(r=>r.id===initial)?initial:records[0]?.id,false);
"""


def main():
    if not (CACHE / "inventory.json").is_file():
        raise SystemExit("Missing private inventory. Run scripts/fetch_facsimiles.py first.")
    records = load_records()
    if not records:
        raise SystemExit("No indexed readings.")
    data = json.dumps(records, ensure_ascii=False).replace("</", "<\\/")
    options = "".join(f'<option value="{esc(r["id"])}">{esc(r["title"])} · {esc(r["shelfmark"])}</option>' for r in records)
    html_doc = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Private Manuscript Reading Room</title><style>{STYLE}</style></head>
<body><header class="mast"><div><div class="eyebrow">Cairo Geniza · private study edition</div><h1>Manuscript reading room</h1></div><div class="private">Local copy · not for republication</div></header>
<nav class="controls"><label for="record-select" class="tiny">Reading</label><select id="record-select">{options}</select><span class="tiny">Use #record-id to reopen a witness</span></nav>
<header class="record-head"><div><div class="eyebrow" id="record-kicker">Pilot witness</div><h2 id="record-title"></h2><div class="metadata" id="record-meta"></div></div><div class="tiny">Parallel text</div><div class="rights" id="rights"></div></header>
<main class="room"><section class="scan-pane"><div class="pane-head"><strong>Cached facsimile</strong><div class="scan-nav"><button id="prev-face" aria-label="Previous canvas">←</button><select id="face-select" aria-label="Select manuscript canvas"></select><button id="next-face" aria-label="Next canvas">→</button></div></div><div id="scan-stage" class="scan-stage"></div><div class="scan-caption" id="scan-caption"></div></section>
<section class="text-pane"><div class="pane-head"><strong>Edition &amp; translation</strong><span class="tiny">Original · Hebrew · English</span></div><div class="passage-nav"><label for="passage-select" class="tiny">Passage</label><select id="passage-select"></select></div><article id="reading" class="reading"></article></section></main>
<footer class="credits"><strong>Attribution &amp; use.</strong> Cambridge University Library, Taylor-Schechter Genizah Collection / Cambridge Digital Library; Cambridge permits fair use/fair dealing for teaching and research, but asks permission for public-web reproduction. University of Manchester Library, Rylands Genizah Collection; B 4066 images CC BY-NC-SA 4.0. Texts and translations retain the contributor/editor credits and rights described in the selected record’s edition metadata. This companion and its cached scans are local private research materials, not public assets.</footer>
<script id="reader-data" type="application/json">{data}</script><script>{SCRIPT}</script></body></html>"""
    OUT.write_text(html_doc, encoding="utf-8")
    print(f"Built {OUT}")
    print(f"Records: {len(records)}; image canvases: {sum(len(r['images']) for r in records)}; passages: {sum(len(r['passages']) for r in records)}")


if __name__ == "__main__":
    main()
