# PGP authorities and relationship evidence

## What is available in bulk

The Princeton Geniza Project (PGP) publishes automated CSV metadata exports in [princetongenizalab/pgp-metadata](https://github.com/princetongenizalab/pgp-metadata). The official [technical page](https://geniza.princeton.edu/en/about/technical/) links to these raw exports and says the metadata is available for noncommercial use. The repository README and data package document `people.csv` and `places.csv` as authority-like entity records, with public-page URLs, names/variants, person date ranges and descriptive fields, place coordinate text, and relationship counts.

The relationship situation needs a distinction: `documents.csv` **does** contain explicit named-place text fields by role (`origin`, `destination`, `location`, `mentioned`, `possibly_mentioned`, and `formerly_believed_to_be_mentioned`). These are role-labelled names, not authority IDs or foreign-key edges. PGP’s dataset README says the exported people/place tables provide counts but omit the specific linked document lists; person rows expose `related_people_count`, not related-person IDs or relation types. Therefore place names can be joined to authority rows only by a deliberately conservative exact canonical-name match, while person/document and person/person links cannot be rebuilt from the flat export.

## Local files and rebuild

From the project root:

```sh
python3 scripts/build_authorities.py
```

The standard-library-only builder downloads `people.csv` and `places.csv` at immutable upstream commit `9ae0d99440bd01ca8271d65c37dcbcb12fc1dbce` and writes:

- `data/authorities-people.json`
- `data/authorities-places.json`
- `data/authorities-meta.json`

Entity `id` is the final path segment of the PGP public URL (a slug, not an asserted numeric database key); retain `url` for the canonical authority page. Person records preserve upstream active/manual date-range strings rather than normalizing ambiguous historical ranges. Place `coordinates` is `[latitude, longitude]` only if the upstream string is an explicit decimal pair or DMS pair with compass directions and validates geographically; west/south are negative. The original string is retained as `coordinatesSourceText`. No coordinates are geocoded or inferred from names.

The current checked-in `data/catalog.json` predates the role-aware `placeRoles` projection: its `places` array is a flattened union of the six source fields and cannot recover which field supplied a name. Do not treat those legacy flat strings as typed role evidence. When `placeRoles` is supplied, use only a unique normalized match to the authority’s **canonical `name`**, not `nameVariants`; discard ambiguous duplicate canonical names and places without coordinates. This is name matching, not an upstream relationship ID.

For a complete relationship view, use the PGP public entity page (`url`) and its “Related Documents”, “Related People”, or “Related Places” sections. The bulk README confirms the pages expose the lists omitted from the CSV package. This local build deliberately does not crawl thousands of pages or claim that a summary count is a complete/typed relationship graph.

## Data shape and coverage

`authorities-people.json` is an array of objects with: `id`, `url`, `name`, `nameVariants`, `gender`, `socialRoles`, `activeDateRange`, `manualDateRange`, `description`, `tags`, `familyTracesRootsTo`, `homeBase`, `traveledTo`, `relatedPeopleCount`, and `relatedDocumentsCount`.

`authorities-places.json` is an array with: `id`, `url`, `name`, `nameVariants`, `isRegion`, `coordinates`, `coordinatesSourceText`, `geographicArea`, `notes`, `relatedDocumentsCount`, `relatedPeopleCount`, and `relatedEventsCount`.

Coverage counts are generated in `authorities-meta.json` at build time. They describe the pinned upstream entity tables, not all historical people or places. A `familyTracesRootsTo` text is faithfully retained as PGP editorial data; it should not be rendered as a confirmed birthplace or kinship edge without context. Likewise, do not infer family from patronymics, surnames, repeated names, shared documents, or PGPID. PGPIDs identify PGP document records; they do not identify a holding library object. The PGP metadata dataset treats fragments/shelfmarks and their holding libraries as a separate entity/table.

## Provenance and rights

- Primary dataset and file definitions: [PGP metadata repository](https://github.com/princetongenizalab/pgp-metadata), pinned at [commit `9ae0d99440bd01ca8271d65c37dcbcb12fc1dbce`](https://github.com/princetongenizalab/pgp-metadata/commit/9ae0d99440bd01ca8271d65c37dcbcb12fc1dbce).
- Official project explanation of raw exports: [PGP technical page](https://geniza.princeton.edu/en/about/technical/).
- Upstream dataset README specifies **CC BY-NC 4.0**: [license deed](https://creativecommons.org/licenses/by-nc/4.0/). Attribution and noncommercial restrictions apply to this derived snapshot; consult the upstream terms before reuse.
- PGP’s records and entity relationships are scholarly-curated and may change; link users back to PGP for context and current interpretations.

## Research resources and gaps

- PGP public browse pages: [People](https://geniza.princeton.edu/en/people/) and [Places](https://geniza.princeton.edu/en/places/); use an individual record’s PGP URL for the curated evidence and linked documents.
- PGP source code and model/database documentation: [Princeton-CDH/geniza](https://github.com/Princeton-CDH/geniza) and its [database diagrams](https://dbdocs.io/princetoncdh/geniza).
- PGP dataset repository README lists published research that uses the dataset, including Koeser et al., “Undate: Humanistic Dates for Computation,” *Computational Humanities Research* (2025), [DOI 10.1017/chr.2025.10006](https://doi.org/10.1017/chr.2025.10006).

**Gap:** the published bulk package provides typed named-place fields in `documents.csv`, but no authority-ID edges for document↔place, no specific bulk document↔person or person↔person links, and no event edge list. PGP entity pages expose relationship lists for interactive research, but this authority snapshot does not scrape them. Any future person-edge dataset should preserve PGP’s displayed relation role/type, link to the cited PGP page/document, distinguish certainty/uncertainty when exposed, and be separately audited before being presented as family evidence.
