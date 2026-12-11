#!/usr/bin/env python3
"""Rebuild Oxford Genizah TEI discovery index from an immutable official GitHub commit.
Downloads only the source tarball (catalogue XML), never manuscript image bytes.
Requires Python 3 standard library only.
"""
import argparse, datetime as dt, hashlib, io, json, pathlib, re, tarfile, urllib.request, xml.etree.ElementTree as ET

REPO='bodleian/genizah-mss'
COMMIT='48ff4d6ee3bdf2584b195461b026c5497b7aadbe'
TREE='b439bed0425769caabd2fccab6f0f3581ea9802a'
TARBALL=f'https://api.github.com/repos/{REPO}/tarball/{COMMIT}'
DEFAULT_OUT=pathlib.Path(__file__).resolve().parents[1]/'data/oxford-bodleian-genizah-tei-inventory.json'
NS={'tei':'http://www.tei-c.org/ns/1.0'}

def text(el):
    return ' '.join(' '.join(el.itertext()).split()) if el is not None else None

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--output',type=pathlib.Path,default=DEFAULT_OUT)
    args=ap.parse_args()
    req=urllib.request.Request(TARBALL,headers={'User-Agent':'cairo-geniza-oxford-index/1.0','Accept':'application/vnd.github+json'})
    with urllib.request.urlopen(req,timeout=120) as r: tarraw=r.read()
    retrieved=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    tf=tarfile.open(fileobj=io.BytesIO(tarraw),mode='r:gz')
    members=sorted((m for m in tf.getmembers() if m.isfile() and re.search(r'/collections/[^/]+\.xml$',m.name)),key=lambda m:m.name)
    records=[]
    for member in members:
        raw=tf.extractfile(member).read()
        root=ET.fromstring(raw)
        ms=root.find('.//tei:msDesc',NS)
        identifiers=[]
        if ms is not None:
            identifiers=[text(x) for x in ms.findall('./tei:msIdentifier/tei:idno',NS) if text(x)]
        shelfmarks=[x for x in identifiers if not x.lower().startswith('ark:')]
        ark_ids=[x for x in identifiers if x.lower().startswith('ark:')]
        title=text(root.find('./tei:teiHeader/tei:fileDesc/tei:titleStmt/tei:title',NS))
        msid=text(root.find('./tei:teiHeader/tei:fileDesc/tei:publicationStmt/tei:idno[@type="msID"]',NS))
        recid=root.attrib.get('{http://www.w3.org/XML/1998/namespace}id')
        links=[]
        for el in root.iter():
            target=el.attrib.get('target')
            if target and target.startswith(('http://','https://')):
                links.append(target)
        # Prefer explicit catalogue links and links to digital objects when the TEI supplies them.
        catalog_links=sorted(set(x for x in links if 'hebrew.bodleian.ox.ac.uk/catalog/' in x))
        digital_links=sorted(set(x for x in links if any(k in x.lower() for k in ('iiif','digital.bodleian','digitalcollections','digital.ox.ac.uk'))))
        digital_links += ['https://n2t.net/'+x for x in ark_ids]
        rel=member.name.split('/collections/',1)[-1]
        catalog_url=f'https://hebrew.bodleian.ox.ac.uk/catalog/{recid}' if recid else None
        records.append({'shelfmarks':shelfmarks,'ark_ids':ark_ids,'title':title,'ms_id':msid,'tei_xml_id':recid,
            'is_stub':root.attrib.get('type')=='stub','tei_file':rel,
            'tei_blob_sha1':hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest(),
            'tei_url':f'https://raw.githubusercontent.com/{REPO}/{COMMIT}/collections/{rel}',
            'catalogue_url':catalog_url,'catalogue_links':catalog_links,'digital_links':digital_links})
    payload={'schema':'cairo-geniza.oxford-bodleian-tei-index.v1','holding':'Bodleian Libraries, University of Oxford',
      'source_repository':f'https://github.com/{REPO}','source_commit':COMMIT,'source_tree':TREE,
      'source_tarball':TARBALL,'source_tarball_sha256':hashlib.sha256(tarraw).hexdigest(),
      'retrieved_at_utc':retrieved,'record_count':len(records),
      'record_unit':'TEI XML records in collections/ at pinned source commit; repository includes manuscript descriptions beyond narrowly defined Genizah fragments; not a count of physical fragments or unique shelfmarks',
      'credit':'Catalogue descriptions ©/provided by Bodleian Libraries; source repository and commit are cited per record. Check Bodleian terms before redistribution or reuse. Links point to catalogue/TEI, not image downloads.',
      'records':records}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'output':str(args.output),'record_count':len(records),'retrieved_at_utc':retrieved,
      'commit':COMMIT,'tarball_sha256':payload['source_tarball_sha256']},indent=2))
if __name__=='__main__': main()
