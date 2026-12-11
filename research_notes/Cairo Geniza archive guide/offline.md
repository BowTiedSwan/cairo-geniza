# Offline text archive (private local research)

The Princeton Geniza Project (PGP) publishes automated transcription-content backups at [princetongenizalab/pgp-text](https://github.com/princetongenizalab/pgp-text). This project stores a byte-for-byte GitHub source tarball for commit `f3479c81be27200040e03088e4ab169d75c7409d` under `.research-cache/`; it is not unpacked or served by the site.

## Reuse and scope

The upstream README describes the repository as automated backups of PGP transcription content, with W3C annotation backups and per-document text/HTML files; it asks that repository files not be edited on GitHub. GitHub's repository metadata reports **no license**, and the pinned tree contains no `LICENSE` file. Public download/visibility is not a blanket grant to redistribute the entire corpus or relicense authors' transcription/translation contributions. The cache and reader here are for this project's private local research only; do not publish, expose through the local web server, bundle into releases, or mirror the archive/all bodies. Attribute records to PGP and retain their individual contributor/source metadata when citing or using an excerpt. This implementation deliberately makes no legal determination that all local copying is permitted; seek rights-holder guidance for broader use or publication.

The public upstream source is not an authenticated API and the pinned public commit is the reproducible source used here. If upstream access or reuse terms change, stop using the cached copy and confirm with PGP rather than substituting an unofficial mirror.

## Snapshot and verified inventory

- Upstream: `https://github.com/princetongenizalab/pgp-text`
- Commit: `f3479c81be27200040e03088e4ab169d75c7409d`
- Archive: `.research-cache/pgp-text-f3479c81be27200040e03088e4ab169d75c7409d.tar.gz`
- SHA-256: `3adccf5931f36a51efcc9364b1a96dbbe3f26d8e672485ed8c97bcee81f839c9`
- Compressed download: 26 MiB; total tar regular-file payload: 172,753,051 bytes
- `.txt` files: 10,845 (2,266 translations; 8,579 transcriptions/original-language text)
- Distinct document identities represented by PGPID in `.txt` filenames: 8,000

Counts are a reproducible snapshot inventory, not counts of unique manuscripts or authors. One PGP document may have multiple source texts/transcriptions/translations. This archive contains HTML and annotation material too; the reader exposes only bounded `.txt` content.

## Local use

Run from the project directory:

```sh
python3 scripts/text_archive.py stats
python3 scripts/text_archive.py show 5221
python3 scripts/text_archive.py search "silver" --limit 20
```

`show` outputs every matching `.txt` transcription/translation for that PGPID; the filenames preserve source IDs and contributor labels. The command hashes the pinned tarball before use, reads directly from it without extraction, rejects unsafe paths, and caps member size/output. Keep `.research-cache/` private and unserved (the project owner is adding it to `.gitignore`).
