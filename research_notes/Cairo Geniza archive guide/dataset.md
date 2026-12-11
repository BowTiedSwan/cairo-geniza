# Princeton Geniza Project dataset and local catalog

## What this snapshot covers

`data/catalog.json` is a compact, browser-searchable index of **all document rows** in the official Princeton Geniza Project metadata export, not a sample. It is generated from the five official tables listed in `data/catalog-meta.json`; its `documentCount` is the authoritative number for this pinned export. Descriptions, current shelfmarks, topical tags, dates, language, edition/source labels, transcription/translation availability, and supplied image links are retained where present. Topics and languages are split on commas, as represented in the source exports. The export does not supply document-to-person relationship edges, so `people` is intentionally empty rather than guessing names from descriptions.

`places` remains the backwards-compatible flat search facet. `placeRoles` retains the source’s separate origin, destination, location, mentioned, possibly-mentioned, and formerly-believed-mentioned values. Comma-separated place values are split only when all resulting values match canonical names from `places.csv`; unresolved fields are kept intact and counted in `unmatchedPlaceFieldCount`. In particular, `formerly_believed_to_be_mentioned` preserves a source qualification and must not be presented as a verified mention.

`dateDisplay`, `dateBasis`, and `dateRange` preserve the source’s date wording and basis. Numeric ranges are parsed only from strict CE year or year-month[-day] endpoints in standardized source fields; open endpoints remain null, and unparseable/non-Gregorian dates remain display text with a null machine range. Legacy `year` remains available, but is null where no strict CE endpoint can safely be recovered.

The current build reports 1,100 populated place-role CSV fields containing commas; all resolved against canonical place names (`unmatchedPlaceFieldCount: 0`). It reports 7,080 documents with a date display, 7,046 with a strict machine-readable date range, and 34 display dates without a safe range. These are snapshot-specific metrics and are recalculated by the importer.

The official PGP site separately publishes the `pgp-text` repository, where text files are organized by PGPID. Each catalog item’s `texts` array links to matching `.txt` and/or `.html` files at a separately pinned `pgp-text` commit. Each link has `kind` (`transcription`, `translation`, or `other`), `format`, and URL. Metadata distinguishes files from unique text works and reports counts by kind and format. No text bodies are copied into this snapshot. This avoids silently assuming that the metadata license also applies to every transcription, translation, or scholarly edition.

## Rebuild

From the project root, run:

```sh
python3 scripts/build_catalog.py
```

The script uses only the Python standard library and fetches CSVs and a recursive Git tree by immutable Git commits, not moving branches. To update the snapshot, review the official repositories’ current documentation and licenses; choose and record new commit SHAs in the script; run the build; then inspect the resulting counts and diff. It makes five direct downloads from the pinned metadata repository and one Git tree request to the pinned text repository; it does not crawl PGP pages or image hosts.

## Provenance and rights

- Official PGP technical page: https://geniza.princeton.edu/en/about/technical/ — points to both raw metadata and the separate text repository; says the metadata is available for noncommercial use.
- Metadata source: https://github.com/princetongenizalab/pgp-metadata at commit [`9ae0d99440bd01ca8271d65c37dcbcb12fc1dbce`](https://github.com/princetongenizalab/pgp-metadata/commit/9ae0d99440bd01ca8271d65c37dcbcb12fc1dbce).
- That commit’s `pgp_datapackage.json` identifies the dataset license as **CC BY-NC 4.0**: https://creativecommons.org/licenses/by-nc/4.0/. Attribution and noncommercial restrictions apply to this derived index; consult the license and upstream notices before reuse.
- The project’s dataset README says the exported data are selected flat-file exports from PGPv4, and describes document, person, place, source, and footnote fields: https://github.com/princetongenizalab/pgp-metadata/blob/main/README.md.
- PGP digital transcription/translation files are in a distinct repository: https://github.com/princetongenizalab/pgp-text. This catalog records PGPID-specific source file links at the commit in `catalog-meta.json`, but not file contents. Confirm rights for that repository’s materials independently before copying or redistributing them.

## Browser interface

Fetch `data/catalog.json` and optionally `data/catalog-meta.json`. Each catalog item has `id`, `url`, `shelfmark`, `type`, `topics`, `description`, `people`, `places`, `placeRoles`, `year`, `dateDisplay`, `dateBasis`, `dateRange`, `languages`, `editions`, `transcription`, `translation`, `iiif`, `imageLinks`, and `texts`. Each text link has `kind`, `format` (`txt` or `html`), and a pinned GitHub `url`. Arrays represent zero or more values. `year` is an integer, a two-integer range, or `null`; `dateRange` is `{start, end}` with integer or null endpoints, or `null`. Full field notes, source SHAs, parsing rules, and quality/count metrics are in `catalog-meta.json`.

Please attribute the source as the Princeton Geniza Project (Princeton Geniza Lab) and retain the dataset’s **CC BY-NC 4.0** terms for metadata reuse. The linked text repository is separately maintained; do not assume the metadata license covers its texts.
