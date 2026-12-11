#!/usr/bin/env python3
"""Build a compact locator index from Cambridge's public Genizah IIIF collection.
Does not request individual manifests or image bytes. Python 3 standard library only.
"""
import argparse
import datetime as dt
import gzip
import hashlib
import json
import pathlib
import urllib.request

SOURCE = 'https://cudl.lib.cam.ac.uk/iiif/collection/genizah'
DEFAULT_OUT = pathlib.Path(__file__).resolve().parents[1] / 'data/cambridge-genizah-index.json.gz'

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=pathlib.Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    req = urllib.request.Request(SOURCE, headers={'User-Agent': 'cairo-geniza-discovery-index/1.0'})
    with urllib.request.urlopen(req, timeout=120) as response:
        raw = response.read()
        retrieved = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    collection = json.loads(raw)
    manifests = collection.get('manifests')
    if not isinstance(manifests, list):
        raise SystemExit('Unexpected IIIF collection format: no manifests array')
    entries = []
    for item in manifests:
        mid = item.get('@id')
        if not mid:
            continue
        # Convert legacy http identifiers to the official https endpoint for use.
        mid = mid.replace('http://cudl.lib.cam.ac.uk/', 'https://cudl.lib.cam.ac.uk/')
        entries.append({'shelfmark': item.get('label'), 'manifest': mid,
                        'viewer': 'https://cudl.lib.cam.ac.uk/view/' + mid.rsplit('/', 1)[-1]})
    payload = {
        'schema': 'cairo-geniza.cambridge-iiif-locator-index.v1',
        'holding': 'Cambridge University Library, Cairo Genizah collection',
        'source': SOURCE,
        'source_label': collection.get('label'),
        'retrieved_at_utc': retrieved,
        'source_sha256': hashlib.sha256(raw).hexdigest(),
        'source_bytes': len(raw),
        'record_count': len(entries),
        'record_unit': 'IIIF manifest locator in Cambridge collection manifest; not a physical fragment count',
        'scope_caveat': 'Indexes only listed Cambridge IIIF manifests; it is not an archive-wide census. No manuscript manifest bodies or image bytes are fetched by this script.',
        'credit': 'Source catalogue and IIIF locators: Cambridge University Library, Cambridge Digital Library. Retain Cambridge attribution and check item-level rights before reuse.',
        'records': entries,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open('wb') as f:
        with gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0, compresslevel=9) as gz:
            gz.write((json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n').encode())
    print(json.dumps({'output': str(args.output), 'records': len(entries),
                      'retrieved_at_utc': retrieved, 'source_sha256': payload['source_sha256'],
                      'compressed_bytes': args.output.stat().st_size}, indent=2))

if __name__ == '__main__':
    main()
