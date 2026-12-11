// Holding-library objects and PGP authorities are indexed separately from documents.
const files={
  cambridge:'cambridge-genizah-index.json.gz', oxford:'oxford-bodleian-genizah-tei-inventory.json',
  people:'authorities-people.json', places:'authorities-places.json'
};
const cache=new Map();
async function load(key){
  if(cache.has(key))return cache.get(key);
  const task=(async()=>{
    const r=await fetch('data/'+files[key]);if(!r.ok)throw new Error('Could not open '+files[key]);
    if(key!=='cambridge')return r.json();
    const blob=await r.blob();
    const sig=new Uint8Array(await blob.slice(0,2).arrayBuffer());
    if(sig[0]!==31||sig[1]!==139)return JSON.parse(await blob.text());
    if(!('DecompressionStream' in globalThis))throw new Error('Cambridge’s compressed index needs a current browser; the downloadable file and Cambridge catalogue are linked below.');
    return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).json();
  })();cache.set(key,task);try{return await task}catch(e){cache.delete(key);throw e}
}
function shelfKey(v){return String(v||'').toLowerCase().replace(/^ms[\s.-]*/,'').match(/[a-z]+|\d+/g)?.map(s=>/^\d/.test(s)?Number(s):s).join('')||''}
const nf=new Intl.NumberFormat('en');
const pagelen=18;
export async function discovery(container,part,params,{esc,enc,norm,intro,external}){
  const holding=part==='holdings', choices=holding?['cambridge','oxford']:['people','places'];
  const selected=choices.includes(params.get('set'))?params.get('set'):choices[0];
  const labels={people:'People',places:'Places',cambridge:'Cambridge',oxford:'Oxford'};
  const inQ=params.get('q')||'';
  container.innerHTML=holding?intro('Finding aids / Manuscript images','The library shelves','Search digitized manuscripts by shelfmark. Cambridge entries lead to the image viewer and its list of pages; Oxford entries lead back to the catalogue evidence.'):intro('Princeton Geniza Project / Authority files','Names in the catalogue','Look up a historical person or place by name or variant, including Hebrew spellings. Open the Princeton authority page to follow its documented relationships.');
  const bar=document.createElement('div');bar.className='list-header';
  bar.innerHTML=choices.map(k=>`<button class="tab-btn" data-set="${k}" aria-pressed="${k===selected}">${labels[k]}</button>`).join('')+`<label>${holding?'Shelfmark':'Name'} <input type="search" class="lookup-input" id="discovery-q" placeholder="${holding?'e.g. T-S 20.113':'Name or spelling…'}" value="${esc(inQ)}"></label>`;
  const region=document.createElement('section');container.append(bar,region);
  const route=()=>{const p=new URLSearchParams({set:selected});if(bar.querySelector('input').value)p.set('q',bar.querySelector('input').value);history.replaceState(null,'',`#${part}?${p}`)};
  bar.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>location.hash=`${part}?set=${b.dataset.set}`);
  region.innerHTML='<p class="loading">Opening the local index…</p>';
  const src=holding?(selected==='cambridge'?'https://cudl.lib.cam.ac.uk/collections/genizah':'https://genizah.bodleian.ox.ac.uk/'):`https://geniza.princeton.edu/en/${selected}/`;
  let data;
  try{data=await load(selected)}catch(e){region.innerHTML=`<p class="warn">${esc(e.message)}</p><p class="guide-links">${external('Open the source catalogue',src)} <a href="data/${files[selected]}" download>Download the local index</a></p>`;return}
  const rows=Array.isArray(data)?data:data.records;
  const rowName=row=>row.shelfmark||row.shelfmarks?.join(' / ')||row.name||row.tei_file;
  if(!data._lookup)Object.defineProperty(data,'_lookup',{value:rows.map(r=>holding?shelfKey(rowName(r)):norm([r.name,r.nameVariants].filter(Boolean).join(' ')))});
  const info=holding?(selected==='cambridge'?`${nf.format(rows.length)} IIIF manifest locators from Cambridge Digital Library. A manifest lists the available digital pages for one item; the images are held by Cambridge.`:`${nf.format(rows.length)} Bodleian TEI catalogue files. A catalogue file is not a count of physical fragments.`):`${nf.format(rows.length)} ${selected} from the Princeton Geniza Project. Source: princetongenizalab/pgp-metadata, CC BY-NC 4.0. Related-document counts are Princeton’s.`;
  let page=0, matched=[],delay;
  function draw(){
    const start=page*pagelen,end=Math.min(start+pagelen,matched.length);
    const links=(r)=>{
      if(selected==='cambridge')return `${external('Image viewer',r.viewer)} · ${external('IIIF manifest',r.manifest)}`;
      if(selected==='oxford')return [external('TEI catalogue file',r.tei_url),r.catalogue_url?external('Catalogue',r.catalogue_url):'',...(r.digital_links||[]).map((u,i)=>external(`Digital object ${i+1}`,u))].filter(Boolean).join(' · ');
      return external('Open authority & related records',r.url);
    };
    const item=r=>`<article class="directory-item"><h3>${esc(rowName(r))}</h3>${!holding?`<p class="small-note">${esc([r.activeDateRange||r.manualDateRange,r.socialRoles||r.geographicArea].filter(Boolean).join(' · '))}${r.relatedDocumentsCount!=null?` · ${nf.format(r.relatedDocumentsCount)} linked records`:''}</p>${r.nameVariants?`<p class="small-note" dir="auto">${esc(r.nameVariants)}</p>`:''}`:''}<p class="guide-links">${links(r)}</p></article>`;
    region.innerHTML=`<p class="reading-note">${esc(info)} ${external('Source',src)}</p><div class="pager"><span aria-live="polite">${matched.length?`${nf.format(start+1)}–${nf.format(end)} of ${nf.format(matched.length)} matches`:'No matches'}</span><div><button data-page="-1" ${page?'':'disabled'}>← Previous</button><button data-page="1" ${end<matched.length?'':'disabled'}>Next →</button></div></div>${matched.length?`<div class="directory-grid">${matched.slice(start,end).map(item).join('')}</div>`:'<p class="empty">Try another spelling or a shorter part of the shelfmark or name.</p>'}`;
    region.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page+=Number(b.dataset.page);draw();bar.scrollIntoView({block:'start'})});
  }
  function filter(){const raw=bar.querySelector('input').value;const q=holding?shelfKey(raw):norm(raw);matched=q?rows.filter((_,i)=>data._lookup[i].includes(q)):rows;page=0;draw()}
  bar.querySelector('input').oninput=()=>{clearTimeout(delay);delay=setTimeout(()=>{if(container.isConnected){route();filter()}},120)};filter();
}
