# The Geniza Atlas

A research atlas of the Cairo Geniza: a map and chronology, four edited documents in three languages, searchable manuscript holdings, and a wider documentary catalogue. **[Open the public atlas](https://cairo-geniza.vercel.app/)**.

[Preview the atlas](artifacts/atlas-desktop.jpg) · [Read the research guide](https://cairo-geniza.vercel.app/reports/guide.html) · [Set up the offline manuscript reader](#working-with-the-project)

To run a local copy on macOS, double-click **`Open Atlas.command`** inside the cloned repository. After fetching the pilot facsimiles for private study, **`Open Manuscripts.command`** opens the offline reader. From a terminal:

```sh
git clone https://github.com/BowTiedSwan/cairo-geniza.git
cd cairo-geniza
python3 scripts/serve.py --open
```

Requires Python 3.9+ and a current browser; the web interface has no build step, account, API key, or external map service. `scripts/serve.py` binds to the loopback interface and does not serve hidden directories. Use it rather than serving the research cache with a generic file server.

## What to explore

| Chapter | Physical witness | Reading and evidence |
|---|---|---|
| [01 · After Jerusalem fell](https://cairo-geniza.vercel.app/#read/ascalon-elders) | Two joined Cambridge fragments: T-S 10J5.6 + T-S 20.113 · [PGP 1560](https://geniza.princeton.edu/en/documents/1560/) | The Ascalon elders appeal for captives and refugees. The writing date is inferred as summer **1100**; the [independent Latin account](https://sourcebooks.web.fordham.edu/source/cde-jlem.asp#gesta2) contextualizes the capture of Jerusalem in **1099**, not the subsequent private transactions. |
| [02 · David writes to his brother](https://cairo-geniza.vercel.app/#read/david-to-moses) | Cambridge, Or.1081 J1 · [PGP 9675](https://geniza.princeton.edu/en/documents/9675/) | David writes from ʿAydhāb to his brother Moses, about **1170**. The letter distinguishes what David saw, what happened to other travelers, and the voyage he still expected to make. |
| [03 · Ten dirhams and half a measure of rose syrup](https://cairo-geniza.vercel.app/#chapter/03) | Manchester, JRL B 4066 · [recto, PGP 5220](https://geniza.princeton.edu/en/documents/5220/) and [verso, PGP 5221](https://geniza.princeton.edu/en/documents/5221/) | Two transactions in the same hand on the same piece of paper. One allocates the price of a commentary; the other orders a measure of rose syrup. Neither side says the two transactions are connected. |

These are complete presentations of the **surviving text in the cited editions**, not reconstructed complete originals. The 36 aligned passage groups contain new, AI-assisted modern Hebrew and English renderings. Source-language text, line breaks, gaps, uncertain names and editorial interventions remain visible. A [second editorial check](research_notes/Cairo%20Geniza%20archive%20guide/editorial-review.md) is documented; a specialist has not signed off on these translations.

The [historical atlas](https://cairo-geniza.vercel.app/#atlas) plots places associated with the edited documents. Click an illustrated city to see each record and **why** it appears there; a findspot, a destination, and a reported event are different claims. Drag, pinch or use the arrow and +/− keys to explore. Use the layers control to change perspective, the framing control to see all nine places and the compass to reset. Dotted lines indicate places in a shared text, not proven itineraries. The relief uses modern [Mapzen elevation and Natural Earth geography](assets/geography-README.txt), with exaggerated heights and symbolic illustrations.

**⌘K / Ctrl+K** searches the edited texts in three languages, names, subjects, shelfmarks and wider catalogue metadata. In the [timeline](https://cairo-geniza.vercel.app/#atlas?view=time), move between scenes with the arrows or swipe. Open **All centuries** to explore the 7,046 records with standardized date bounds. In a reading, select **Historical evidence** to follow a relationship to its source. [People & places](https://cairo-geniza.vercel.app/#entities) links recurring individuals across the readings without treating every shared name as a match.

## How much of the archive is here?

There is **no verified single download of every Cairo Geniza fragment, image and transcription**. See the [archive research guide](reports/Cairo%20Geniza%20archive%20guide.md) and [source directory](https://cairo-geniza.vercel.app/#sources) for Friedberg, Ktiv and individual holding libraries. The distinct counts below are **not additive**.

| Local resource | Snapshot coverage | How to use it |
|---|---|---|
| [Princeton documentary catalogue](data/catalog-meta.json) | **36,723** PGP records. **32,668** have a IIIF locator. **7,877** catalogue IDs match files in the separate text snapshot. | [Search catalogue](https://cairo-geniza.vercel.app/#catalogue) by shelfmark, ID or descriptive metadata; open the edition, available full-text files or holding-library viewer. |
| [Wider documentary map](https://cairo-geniza.vercel.app/#archive-map) | **5,909 records** on **531 gazetteer targets** at the default settings of this snapshot. | Filter by writing period, topic, type and place role. Geocoding uses unambiguous canonical names with coordinates; possible and formerly believed mentions are excluded by default. Not all records can be dated or mapped. |
| [PGP authorities](data/authorities-meta.json) | **2,127 people**, **594 places**, of which **563** have parsed coordinates. | [Authority index](https://cairo-geniza.vercel.app/#authorities) includes variant names and links to Princeton’s related documents/people. The bulk tables do not export a complete person-to-document or kinship graph. |
| [Cambridge IIIF inventory](data/cambridge-genizah-index.json.gz) | **142,271 manifest locators** in Cambridge’s public Genizah collection. | [Search the shelves](https://cairo-geniza.vercel.app/#holdings?set=cambridge); try `T-S 20.113`. Each manifest enumerates the available pages for that item. |
| [Oxford inventory](data/oxford-bodleian-genizah-tei-inventory.json) | **234 TEI catalogue files** in the pinned Bodleian `collections/` directory. | [Search Oxford](https://cairo-geniza.vercel.app/#holdings?set=oxford) for TEI shelfmarks, catalogue entries and digital objects where recorded. Other Oxford records may be discoverable through its live catalogue. |
| [Private PGP text backup](research_notes/Cairo%20Geniza%20archive%20guide/offline.md) | **10,845 plain-text files** for **8,000 PGPIDs** in the entire pinned upstream tarball. Multiple contributors, editions, and translations can exist per document. | `python3 scripts/text_archive.py show 9675` or `python3 scripts/text_archive.py search "silver" --limit 20`. These are existing scholarly texts in their supplied languages, **not** 8,000 new bilingual translations. |
| [Pilot facsimiles](research_notes/Cairo%20Geniza%20archive%20guide/facsimiles.md) | **All 8 canvases** in the five selected manifests, locally cached for private study at reduced resolution. Original-size/zoom viewers remain at the institutions. | `Open Manuscripts.command`; Cambridge images remain in the private folder. The public-facing edition includes two separately credited Manchester previews. |

## Working with the project

```sh
python3 scripts/validate.py              # cross-check metadata, text layers, image inventory and catalogue
node scripts/build_public.mjs            # assemble only the browser-facing files in dist/
python3 scripts/prepare_relief.py        # optional terrain rebuild; requires numpy, scipy, Pillow
python3 scripts/build_cities.py          # regenerate the six illustrated city symbols
python3 scripts/build_catalog.py         # public pinned PGP metadata + matching text-file locators
python3 scripts/build_authorities.py     # people/place authority snapshots
python3 scripts/import_cambridge.py      # refresh the Cambridge collection locator index, not its images
python3 scripts/import_oxford.py         # rebuild the pinned Oxford TEI inventory
python3 scripts/text_archive.py fetch    # restore the verified private tarball on a fresh checkout
python3 scripts/text_archive.py stats    # verify & inspect the private, pinned text backup
python3 scripts/fetch_facsimiles.py      # retrieve/check the selected study witnesses
python3 scripts/build_private_reader.py  # rebuild the offline reading room from chapters + private scans
```

`data/chapters/index.json` lists chapters in reading order. To add a chapter, use one of the existing JSON files as a template. Each record requires a stable internal ID, shelfmark(s), institutional identification, source edition and license, explicit textual coverage, aligned `{label, original, he, en}` passages, and separate image credits. Keep spelling normalization in the **search index**; don't apply it to stored source text. For multiple places identify their roles; for kinship identify both endpoints **and the passage or separate witness establishing the relation**. Use documented date intervals; an unknown date is not zero. Give a public event its own date and citation instead of assigning that date to the document.

`ivrit-rune` inspired the local-first reading interface and separate stored/display text. Its modern Hebrew normalization is useful for lookup, but its vocabulary and alphabet data cannot decode damaged medieval hands or translate Judeo-Arabic into Hebrew. For a witness without a scholarly edition, retain the image and shelfmark first; treat any handwriting-recognition output as a line-by-line draft to collate with the scan before translating. Nothing in the edited pilot is presented as newly deciphered handwriting.

**Attribution and private material.** The Princeton catalogue and authority derivatives are credited to the Princeton Geniza Project (CC BY-NC 4.0); individual editions, translations, images and fonts retain their own attribution and terms. Natural Earth geographic data is public domain. The photographic and text caches in `.research-cache/` are excluded from Git and normal web access. Permission to study a scan does not transfer a right to republish it. Each reading links to the relevant evidence and rights statements.
