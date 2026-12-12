# Private study facsimiles

The bounded downloader is `scripts/fetch_facsimiles.py`. Its private outputs,
including unmodified source IIIF manifests and reduced image derivatives, live
only in `.research-cache/facsimiles/`. That directory is ignored by git
(`.gitignore`) and is not part of the application’s public data/assets. Do not
copy these files into the app, commit them, or serve this cache publicly.

## Permission and use

These are local copies for personal, noncommercial research and study. Cambridge
Digital Library distinguishes fair use/fair dealing for teaching and research
from reproduction on the public web or in publications, for which it asks users
to contact `genizah@lib.cam.ac.uk`. Its metadata CC0 dedication does not license
the photographs. Manchester item records identify the images as CC BY-NC-SA 4.0;
attribute the University of Manchester Library and preserve the license and
share-alike terms for any permitted noncommercial reuse. This local cache is not
permission to republish either institution’s images.

The script requests every canvas in each explicitly selected witness
manifest, at a maximum requested edge of 1800 pixels. These are bounded
study-size derivatives, not archival originals. Each inventory entry preserves
the canvas/service identifiers and image URL for zoom or original access at the
institution. No collection manifests are crawled, and no unrelated codex is
expanded beyond the explicitly selected witness manifests. A failed manifest or
image request stays link-only; the script does not use alternate access paths.

## Verified coverage

Run dates: 2026-12-11 and 2026-12-12. The inventory is
`.research-cache/facsimiles/inventory.json`; it records source/viewer URLs,
rights statements, canvas labels and dimensions, cached paths, byte counts and
SHA-256 checksums. Raw manifest JSON is also preserved in the same private
directory.

| Witness | Source manifest | Available canvases saved |
|---|---|---:|
| Ascalon appeal, T-S 20.113 | [Cambridge IIIF](https://cudl.lib.cam.ac.uk/iiif/MS-TS-00020-00113) | 1r, 1v (2/2) |
| Joining fragment, T-S 10J5.6 | [Cambridge IIIF](https://cudl.lib.cam.ac.uk/iiif/MS-TS-00010-J-00005-00006) | 1r, 1v (2/2) |
| David letter, Cambridge Or.1081 J1 | [Cambridge IIIF](https://cudl.lib.cam.ac.uk/iiif/MS-OR-01081-J-00001) | 1r, 1v (2/2) |
| B 4066 book note, recto | [Manchester IIIF](https://luna.manchester.ac.uk/luna/servlet/iiif/m/ManchesterDev~95~2~36915~103087/manifest) | 1 canvas |
| B 4066 rose-syrup order, verso | [Manchester IIIF](https://luna.manchester.ac.uk/luna/servlet/iiif/m/ManchesterDev~95~2~36919~103088/manifest) | 1 canvas |
| 04 · Miryam, wine, responsum | [Three Cambridge manifests](../../data/chapters/04.json) | 6/6 |
| 05 · Legal records | [Three Cambridge manifests](../../data/chapters/05.json) | 6/6 |
| 06 · Fayyūm receipts | [Three Cambridge manifests](../../data/chapters/06.json) | 6/6 |
| 07 · Petitions | [Three Cambridge manifests](../../data/chapters/07.json) | 6/6 |
| 08 · Alexandria letters | [Three Cambridge manifests](../../data/chapters/08.json) | 6/6 |

Total: 20 explicitly linked manifests, 38 canvases, 38 reduced images. All
38 files matched the inventory SHA-256 values. The 15 added Cambridge items
each have two canvases. `records[].images[].manifest` in each chapter gives
the exact identifier. The downloader reuses verified files on subsequent runs.

## Repeat

From the repository root:

```sh
python3 scripts/fetch_facsimiles.py
```

The script uses Python’s standard library. If institutional access or rights
change, do not bypass the block; leave that resource link-only and update this
note and the inventory accordingly.

## Offline private reading room

Build the self-contained file:// reader from the current chapter records and
the current private inventory:

```sh
python3 scripts/build_private_reader.py
```

Open `.research-cache/facsimiles/reading-room.html` directly in a browser, or
double-click the root `Open Manuscripts.command` to rebuild and open it. The
reader uses only relative local JPG paths and embedded JSON; it does not need
the app server or make network requests on page load. Institution record,
viewer, and manifest links are explicit external links and require connectivity
only when followed. It contains 19 records, 38 scan canvases across
20 manifests, and 92 aligned original-script, modern Hebrew, and English
passages. Use the record selector or a fragment such as
`reading-room.html#ascalon-elders` to select a record. Cambridge canvas labels
are retained; the documented 10J5.6 and Or.1081 J1 face reversals are mapped
explicitly. For chapters 04–08, choose the scan manually: a recto label in
an edition need not correspond to a library’s first canvas.
