import {renderMap} from './map.js';
import {mountFacsimiles} from './facsimile.js';

const main = document.querySelector('#main');
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc = encodeURIComponent;
const pad = n => String(n).padStart(2,'0');
const uniq = xs => [...new Set(xs.filter(Boolean))];
const alpha = xs => xs.sort((a,b)=>a.localeCompare(b));
const sortDate = (a,b) => (a.date.start ?? Infinity)-(b.date.start ?? Infinity) || a.title.localeCompare(b.title);
const norm = v => String(v ?? '').normalize('NFKD').replace(/\p{M}+/gu,'').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').toLowerCase().trim();
const safeURL = value => {try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}};
const external = (label,url,cls='') => safeURL(url)?`<a class="${esc(cls)}" href="${esc(safeURL(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`:esc(label);
async function json(url){const r=await fetch(url);if(!r.ok)throw new Error(`${url}: ${r.status}`);return r.json()}
const svgPath = {
  map:'<path d="m2 3 4 2 4-2 4 2v9l-4-2-4 2-4-2zM6 5v9m4-11v9"/>',
  time:'<path d="M1 8h14M3 5v6m4-9v12m5-9v6"/>',
};
const icon=n=>`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true">${svgPath[n]}</svg>`;
const glyphs=[
  '<path d="M2 32h53M4 28h47M8 27V14h4V9h5v5h5v-4h5v4h5V9h5v5h4V7h5v7h3v14M24 28v-6a4 4 0 0 1 8 0v6M13 18v4m27-4v4M2 35h46"/>',
  '<path d="m8 16 27-9 13 13-27 11zM8 16l22 4 5-13m-5 13 18 0M3 29l15 5 31-10M4 34l13 3 31-9"/><circle cx="31" cy="21" r="3"/>',
  '<path d="M3 29q21 6 46-2l-5 6q-18 6-34 0zm23-4V3m-2 3L8 24l16 1zm5 1 15 15-15 2zm-6 21 3-3 3 3M5 38q6-3 12 0t12 0t12 0t12 0"/>'
];
let chapters=[], records=[], sources=[], catalogueMeta={}, run=0;
const byId=id=>records.find(r=>r.id===id);
const chapterOf=r=>chapters.find(c=>c.id===r.chapterId);
const chNum=c=>pad(chapters.indexOf(c)+1);
const readURL=r=>`#read/${enc(typeof r==='string'?r:r.id)}`;
const chapterURL=c=>`#chapter/${enc(c.id)}`;
const entityURL=(kind,name)=>`#entities/${kind}/${enc(name)}`;
const navTo=(id)=>{location.hash=readURL(id)};
const setTitle=t=>document.title=t?`${t} · The Geniza Atlas`:'The Geniza Atlas';
const sourcesList=ss=>ss?.length?`<ul class="source-list">${ss.map(s=>`<li>${external(s.label,s.url)}${s.note?`<small>${esc(s.note)}</small>`:''}</li>`).join('')}</ul>`:'';
const opt=(val,label,selected)=>`<option value="${esc(val)}"${String(selected)===String(val)?' selected':''}>${esc(label)}</option>`;
function routeParts(){let [path,qs='']=location.hash.slice(1).split('?');return {parts:(path||'atlas').split('/').map(x=>{try{return decodeURIComponent(x)}catch{return x}}),params:new URLSearchParams(qs)}}
function setAtlas(key,value){const {params}=routeParts();if(value)params.set(key,value);else params.delete(key);const s=params.toString();location.hash=`atlas${s?'?'+s:''}`}
function intro(kicker,title,text){return `<div class="intro"><span class="eyebrow">${esc(kicker)}</span><h1>${esc(title)}</h1>${text?`<p>${esc(text)}</p>`:''}</div>`}
function chapterCard(c,i){
  const image=c.records.flatMap(r=>r.images).find(im=>typeof im.thumbnail==='string'&&im.thumbnail.startsWith('assets/'));
  return `<a class="chapter-card" href="${chapterURL(c)}"><div class="chapter-top"><span class="sequence">Chapter ${chNum(c)}</span>${image?`<img class="chapter-specimen" src="${esc(image.thumbnail)}" alt="" title="${esc(image.credit)}" loading="lazy">`:`<svg class="chapter-glyph" viewBox="0 0 56 41" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[i%3]}</svg>`}</div><h3>${esc(c.title)}</h3><p>${esc(c.description)}</p><span class="chapter-tail micro"><span>${c.records.length} ${c.records.length===1?'document':'documents'}</span><span aria-hidden="true">↗</span></span></a>`;
}
function readings(rs){return rs.length?`<div class="reading-list">${rs.map(r=>`<a href="${readURL(r)}"><span><small>${esc(r.shelfmark)} · ${esc(r.date.label)}</small><strong>${esc(r.title)}</strong></span><span aria-hidden="true">→</span></a>`).join('')}</div>`:'<p class="empty">No readings match this selection.</p>'}
function register(rs){return rs.map((r,i)=>`<a class="record-line" href="${readURL(r)}"><span class="num">${pad(i+1)}</span><span><small>${esc(r.date.label)}</small><strong>${esc(r.title)}</strong><small>${esc(r.shelfmark)}</small></span><span class="angle" aria-hidden="true">↗</span></a>`).join('')}
function timeline(rs){
  const context=rs.flatMap(r=>r.events.filter(e=>e.dateCE).map(e=>({r,e,year:Number(e.dateCE.slice(0,4))}))).sort((a,b)=>a.year-b.year);
  const dated=rs.filter(r=>Number.isFinite(r.date.start)&&Number.isFinite(r.date.end));
  const lo=dated.length?Math.floor(Math.min(...dated.map(r=>r.date.start),...context.map(e=>e.year))/25)*25:0;
  const hi=dated.length?Math.max(lo+25,Math.ceil(Math.max(...dated.map(r=>r.date.end))/25)*25):0;
  const x=y=>100*(y-lo)/(hi-lo);
  return `<div class="timeline"><span class="micro section-label">Chronology / CE</span><h3>When the records were written</h3>${dated.length?`<div class="time-axis"><span>${lo}</span><span>${Math.round((hi+lo)/2)}</span><span>${hi}</span></div>`:''}${context.map(({e,r,year})=>`<a class="time-row context-event" href="${readURL(r)}?tab=evidence"><span class="time-label"><small>EVENT · ${esc(e.place)}</small> ${esc(e.name)}</span><span class="time-track" style="display:block"><i style="left:${Math.min(99,x(year))}%"></i></span></a>`).join('')}${rs.map(r=>`<a class="time-row" href="${readURL(r)}"><span class="time-label">${esc(r.title)} <small>${esc(r.date.label)}</small></span>${dated.includes(r)?`<span class="time-track" style="display:block"><i style="left:${Math.min(99,x(r.date.start))}%;width:${Math.max(.5,x(r.date.end)-x(r.date.start))}%"></i></span>`:''}</a>`).join('')}<p class="small-note">${rs.length?'Bars show possible writing dates. A diamond marks a separately dated historical event. Select either for its evidence.':'No documents match these filters.'}</p></div>`;
}
function atlas(params){
  const mode=params.get('view')==='time'?'time':'map',chapter=params.get('chapter')||'',topic=params.get('topic')||'',period=params.get('period')||'';
  const isDated=r=>Number.isFinite(r.date.start)&&Number.isFinite(r.date.end);
  const cs=uniq(records.flatMap(r=>{if(!isDated(r))return ['undated'];const c=[];for(let i=Math.ceil(r.date.start/100);i<=Math.ceil(r.date.end/100);i++)c.push(String(i));return c})).sort((a,b)=>(a==='undated'?1:b==='undated'?-1:Number(a)-Number(b)));
  const rs=records.filter(r=>(!chapter||r.chapterId===chapter)&&(!topic||r.topics.includes(topic))&&(!period||(period==='undated'?!isDated(r):isDated(r)&&r.date.end>=(Number(period)-1)*100+1&&r.date.start<=Number(period)*100))).sort(sortDate);
  const mapped=rs.filter(r=>r.places.some(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon))).length;
  main.innerHTML=`<section class="hero"><div><span class="eyebrow">Cairo Geniza &nbsp;/&nbsp; Digital field atlas</span><h1>A world in fragments.</h1><p>Explore the lives recorded in the Cairo Geniza. Follow a place on the map, then read the document in its original language, modern Hebrew and English.</p></div><div class="edition-stamp"><a href="#chapters"><strong>${pad(chapters.length)}</strong><small class="micro">Chapters</small></a><a href="#catalogue"><strong>${Number(catalogueMeta.documentCount).toLocaleString('en')}</strong><small class="micro">Catalogue records ↗</small></a></div></section>
  <section class="plate" aria-label="Interactive historical atlas"><div class="plate-bar"><span class="plate-label"><i class="red-dot"></i>Plate 01 <span class="desktop-extra">/ Field atlas</span></span><div class="mode-group" aria-label="Atlas view"><button data-mode="map" aria-pressed="${mode==='map'}">${icon('map')} Map</button><button data-mode="time" aria-pressed="${mode==='time'}">${icon('time')} Timeline</button></div></div>
  <div class="atlas-grid"><div class="map-zone">${mode==='time'?timeline(rs):`<div class="map-slot" id="map-slot"><p class="loading">Drawing the map…</p></div>`}<div class="plate-caption"><span>${mode==='time'?'Document dates':'Historical places · approximate positions'}</span><span>${mode==='time'?'Common Era':`${mapped} of ${rs.length} documents mapped`}</span></div></div>
  <aside class="register"><div class="register-head"><span class="micro">Document register</span><h2>On this plate</h2><p>Select a document to open its reading.</p></div><div class="record-list">${rs.length?register(rs):'<p class="empty">No matching records.</p>'}</div><div class="register-foot"><a class="btn-link" href="#archive-map">Map the wider catalogue ↗</a></div></aside></div>
  <div class="filterline"><span class="field-label">Filter plate</span><select id="f-chapter" aria-label="Filter by chapter">${opt('','All chapters',chapter)}${chapters.map(c=>opt(c.id,`${chNum(c)} · ${c.title}`,chapter)).join('')}</select><select id="f-topic" aria-label="Filter by topic">${opt('','All topics',topic)}${alpha(uniq(records.flatMap(r=>r.topics))).map(t=>opt(t,t,topic)).join('')}</select><select id="f-period" aria-label="Filter by date">${opt('','All writing dates',period)}${cs.map(c=>opt(c,c==='undated'?'Undated':`${(Number(c)-1)*100+1}–${Number(c)*100} CE`,period)).join('')}</select>${chapter||topic||period?'<button id="clear" class="plain-btn">Clear</button>':''}<span class="filter-status">Curated edition · ${rs.length} / ${records.length}</span></div></section>
  <section><div class="section-head"><div><span class="eyebrow">Reading room</span><h2>The opening chapters</h2></div><a class="btn-link" href="#chapters">View all →</a></div><div class="chapter-grid">${chapters.map(chapterCard).join('')}</div></section>`;
  main.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setAtlas('view',b.dataset.mode==='map'?'':'time'));
  for(const key of ['chapter','period','topic'])main.querySelector('#f-'+key).onchange=e=>setAtlas(key,e.target.value);
  main.querySelector('#clear')?.addEventListener('click',()=>location.hash=mode==='map'?'atlas':'atlas?view=time');
  if(mode==='map'){const el=main.querySelector('#map-slot');renderMap(el,rs,{onSelect:navTo}).catch(()=>el.innerHTML='<p class="empty">The map could not load. All records remain available in the register.</p>')}
}
function chapterPage(c){
  if(!c){main.innerHTML=intro('Reading room','The opening chapters','These chapters are editorial groupings of surviving documents. Each reading identifies the physical shelfmark and the edition behind it.')+`<div class="chapter-grid">${chapters.map(chapterCard).join('')}</div>`;return}
  setTitle(c.title);
  main.innerHTML=`<a class="back-link" href="#chapters">← Reading room</a>${intro(`Chapter ${chNum(c)}${c.kicker?' / '+c.kicker:''}`,c.title,c.description)}${readings(c.records)}<a class="btn-link mini-atlas" href="#atlas?chapter=${enc(c.id)}">Locate this chapter on the map →</a>`;
}
const personRef=(r,name)=>r.people.some(p=>p.name===name)?`<a href="${entityURL('people',name)}">${esc(name)}</a>`:esc(name);
function edgeReading(r,x){
  return `<article class="annotation relation-edge">${x.basis?`<span class="field-label">${esc(x.basis)}</span>`:''}<div class="pair"><b>${personRef(r,x.from)}</b><i>${esc(x.type)} →</i><b>${personRef(r,x.to)}</b></div><p>${esc(x.evidence)}</p>${sourcesList(x.sources)}<a class="btn-link" href="${readURL(r)}?tab=evidence">Document · ${esc(r.shelfmark)} ↗</a></article>`;
}
function evidence(r){
  return `<div class="section-head"><h2>People, places &amp; events</h2></div>
    ${r.relationships.map(x=>edgeReading(r,x)).join('')}
    ${r.places.map(p=>`<article class="annotation"><div class="pair"><b><a href="${entityURL('places',p.name)}">${esc(p.name)}</a></b><i>Place</i></div><p>${esc(p.role)}</p></article>`).join('')}
    ${r.events.length?r.events.map(v=>`<article class="annotation"><span class="field-label">Event &amp; context</span><h3>${esc(v.name)}</h3><p>${esc(v.detail)}</p>${sourcesList(v.sources)}</article>`).join(''):'<p class="reading-note">No separately sourced public event is attached to this reading.</p>'}`;
}
const modes={all:['original','he','en'],translations:['he','en'],original:['original'],he:['he'],en:['en']};
const layerLabels={original:'Source text',he:'Modern Hebrew',en:'English'};
function paragraphs(r,mode){const cols=modes[mode]||modes.all;return r.passages.map(p=>`<section class="parallel-group"><h3>${esc(p.label)}</h3><div class="columns" style="--columns:${cols.length}">${cols.map(k=>`<div class="reading-col"><span class="field-label">${layerLabels[k]}</span><p class="passage-text" lang="${k==='he'?'he':k==='en'?'en':originalLang(r,p)}" dir="${k==='he'?'rtl':k==='en'?'ltr':'auto'}">${esc(p[k])}</p></div>`).join('')}</div></section>`).join('')}
function originalLang(r,p){
  if(p.originalLang && /^[a-zA-Z-]+$/.test(p.originalLang))return p.originalLang;
  if(/[\u0600-\u06ff]/u.test(p.original)&&!/[\u0590-\u05ff]/u.test(p.original))return 'ar';
  if(/jud(?:ae|e)o[- ]arabic/i.test(r.language))return /\bHebrew and Arabic\b/i.test(r.language)?'und':'jrb';
  return /^Hebrew\b/i.test(r.language)?'he':'und';
}
function reader(r,params){
  const c=chapterOf(r),tab=params.get('tab')||'text';
  const tabs={text:'Read the text',images:'Manuscript images',evidence:'Historical evidence',sources:'Edition & sources'};
  setTitle(r.title);
  main.innerHTML=`<a class="back-link" href="${chapterURL(c)}">← Chapter ${chNum(c)} · ${esc(c.title)}</a><section class="detail-banner">${intro(`${r.shelfmark}   /   ${r.genre}`,r.title,r.summary)}<div class="tag-row"><span class="badge">${esc(r.date.label)}</span><span class="tag">${esc(r.language)}</span>${r.topics.map(t=>`<a class="tag" href="${entityURL('topics',t)}">${esc(t)}</a>`).join('')}</div></section><div class="reader-subnav">${Object.entries(tabs).map(([k,v])=>`<button data-tab="${k}" aria-pressed="${tab===k}">${v}</button>`).join('')}</div><div class="read-layout"><div id="reader-panel" class="reader-panel"></div><aside class="reading-aside"><div class="aside-block"><span class="eyebrow">Field notes</span><dl><dt>Shelfmark</dt><dd>${esc(r.shelfmark)}</dd><dt>Writing date</dt><dd>${esc(r.date.label)}<br>${esc(r.date.basis)}</dd><dt>Reading coverage</dt><dd>${esc(r.edition.scope)}</dd></dl></div>${r.people.length?`<div class="aside-block"><h3>People in the record</h3>${r.people.map(p=>`<p><a href="${entityURL('people',p.name)}">${esc(p.name)}</a><br><span class="small-note">${esc(p.role)}</span></p>`).join('')}</div>`:''}<div class="aside-block"><h3>Source record</h3>${r.pgpid?`<p>${external(`Princeton Geniza Project #${r.pgpid}`,`https://geniza.princeton.edu/en/documents/${r.pgpid}/`)}</p>`:''}<p>${external('Open the source edition',r.edition.url)}</p></div></aside></div>`;
  main.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>location.hash=readURL(r)+(b.dataset.tab==='text'?'':'?tab='+b.dataset.tab));
  const panel=main.querySelector('#reader-panel');
  if(tab==='images'){mountFacsimiles(panel,r);panel.insertAdjacentHTML('beforeend','<p class="reading-note">For offline study, see the <a href="https://github.com/BowTiedSwan/cairo-geniza#working-with-the-project">local manuscript reader instructions</a>.</p>');return}
  if(tab==='evidence'){panel.innerHTML=evidence(r);return}
  if(tab==='sources'){panel.innerHTML=`<div class="section-head"><h2>Edition &amp; sources</h2></div><div class="citation">${esc(r.edition.citation)}<br>${external('Consult the edition',r.edition.url)}</div><div class="annotation"><h3>What is reproduced</h3><p>${esc(r.edition.scope)} ${esc(r.edition.note)}</p><p>${esc(r.edition.rights)}</p></div>${sourcesList(r.sources)}`;return}
  let mode='all';try{const stored=localStorage.getItem('geniza-reading-view');if(Object.hasOwn(modes,stored))mode=stored}catch{}
  panel.innerHTML=`<div class="reader-tools"><h2>Parallel reading</h2><label><span class="field-label">Show </span><select id="read-mode" aria-label="Reading columns">${Object.entries({all:'All three texts',translations:'Hebrew + English',original:'Source text only',he:'Modern Hebrew only',en:'English only'}).map(([k,v])=>opt(k,v,mode)).join('')}</select></label></div><p class="reading-note"><strong>${esc(r.edition.scope)}</strong> · ${esc(r.edition.note)} Hebrew and English are AI-assisted project translations, pending scholarly review.</p><div id="passages">${paragraphs(r,mode)}</div><div class="citation">${esc(r.edition.citation)} · ${external('Edition and full source',r.edition.url)}</div>`;
  main.querySelector('#read-mode').onchange=e=>{main.querySelector('#passages').innerHTML=paragraphs(r,e.target.value);try{localStorage.setItem('geniza-reading-view',e.target.value)}catch{}};
}
const entityKinds={people:'People',places:'Places',topics:'Topics',events:'Events'};
function groupEntities(kind){
  const dict=new Map();
  for(const r of records){for(const node of (r[kind]||[])){const label=node?.name||node;const list=dict.get(label)||[];list.push({r,note:node.role||node.detail||''});dict.set(label,list)}}
  return [...dict].sort((a,b)=>a[0].localeCompare(b[0]));
}
function entityPage(kind='people',name=''){
  if(!Object.hasOwn(entityKinds,kind))kind='people';
  const groups=groupEntities(kind);
  if(name){const rows=groups.find(([n])=>n===name)?.[1];if(!rows)return notFound();setTitle(name);const edges=kind==='people'?rows.flatMap(({r})=>r.relationships.filter(x=>[x.from,x.to].includes(name)).map(x=>({r,x}))):[];
    main.innerHTML=`<a href="#entities/${kind}" class="back-link">← ${entityKinds[kind]} index</a>${intro(`Curated index / ${entityKinds[kind]}`,name,`${rows.length} ${rows.length===1?'record':'records'} in the opening chapters.`)}${kind==='topics'?`<a class="btn-link mini-atlas" href="#atlas?topic=${enc(name)}">Show this topic on the atlas →</a>`:''}${rows.slice().sort((a,b)=>sortDate(a.r,b.r)).map(({r,note})=>`<article class="annotation"><span class="micro section-label">${esc(r.date.label)} / ${esc(r.shelfmark)}</span><h3><a href="${readURL(r)}">${esc(r.title)}</a></h3><p>${esc(note||r.summary)}</p></article>`).join('')}${edges.length?`<div class="section-head"><h2>Documented connections</h2></div><div class="relationship-chain">${edges.map(({r,x})=>edgeReading(r,x)).join('')}</div>`:''}<p class="guide-links"><a href="#catalogue?q=${enc(name)}">Search this name or term in the wider catalogue →</a></p>`;return}
  main.innerHTML=`${intro('Prosopography / Subject index','People, places & connections','Follow a name across the edited records. Family and business relationships are tied to the document that supports them.')}<div class="guide-links"><a href="#authorities">Explore the wider catalogue’s authority index →</a></div><div class="list-header">${Object.entries(entityKinds).map(([k,v])=>`<button class="tab-btn" data-kind="${k}" aria-pressed="${k===kind}">${v}</button>`).join('')}<label>Find <input class="lookup-input" id="entity-search" type="search" placeholder="Name or term…" autocomplete="off"></label></div><div id="entity-list" class="directory-grid"></div>`;
  main.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>location.hash=`entities/${b.dataset.kind}`);
  const draw=q=>{const shown=groups.filter(([n])=>norm(n).includes(norm(q)));main.querySelector('#entity-list').innerHTML=shown.length?shown.map(([n,rows])=>`<a class="entry-link" href="${entityURL(kind,n)}"><span>${esc(n)}</span><small class="meta">${rows.length} ${rows.length===1?'record':'records'} ↗</small></a>`).join(''):'<p class="empty">No matching entries in the edited chapters.</p>'};draw('');main.querySelector('#entity-search').oninput=e=>draw(e.target.value);
}
function sourcesPage(){
  main.innerHTML=`${intro('Holdings / Finding aids','Finding the Geniza','The Geniza is dispersed across libraries. An image, a physical fragment and a catalogued text are different units: one text may span several fragments, and one fragment can preserve more than one text.')}
  <div class="guide-links"><a href="#holdings">Search the holding-library inventories →</a><a href="#catalogue">Search the documentary catalogue →</a><a href="reports/guide.html">Read the archive guide ↗</a></div>
  <div class="section-head"><h2>Where to look</h2></div><div class="source-grid">${sources.map(s=>`<article class="source-card"><span class="micro">${esc(s.kind)}</span><h3>${external(s.name,s.url)}</h3><p>${esc(s.coverage)}</p><p class="small-note">${esc(s.access)}</p></article>`).join('')}</div><div class="section-head"><h2>How to read this edition</h2></div><div class="source-grid">
  <article class="source-card"><h3>Script is not language</h3><p>Hebrew letters can carry Hebrew, Judeo-Arabic or another language. The source layer follows a named edition. Modern Hebrew and English are translations, not letter-by-letter substitutions. The two translations are editorial drafts.</p></article>
  <article class="source-card"><h3>Evidence has a scope</h3><p>A letter’s writing date may differ from the date of the event it recalls. The map includes a place only with a documented role. Independent chronicles can support the wider event without confirming private details such as kinship or a payment.</p></article>
  <article class="source-card"><h3>Fragments stay fragmentary</h3><p>Brackets, gaps and uncertain readings belong to the cited edition. Reading coverage states whether a witness, a side or a selected passage is presented. A source link leads to the full available edition.</p></article>
  <article class="source-card"><h3>Credits travel with the source</h3><p>Image, catalogue and edition rights can differ even on the same record. Consult the holding library and the item credits before reusing a scan. Map outlines: ${external('Natural Earth','https://www.naturalearthdata.com/')} (public domain); type: Fraunces and Frank Ruhl Libre (SIL OFL).</p></article></div>`;
}
function notFound(){setTitle('Not found');main.innerHTML=intro('Index','Record not found','This link does not identify a record in the local edition.')+'<a class="btn-link" href="#atlas">Back to the atlas →</a>'}
async function route(){
  const token=++run,{parts:[part,id,name],params}=routeParts();
  const active=({read:'chapters',chapter:'chapters',holdings:'sources',authorities:'entities','archive-map':'atlas'}[part]||part);
  for(const a of document.querySelectorAll('[data-nav]')){if(a.dataset.nav===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  setTitle(({atlas:'',chapters:'Reading room',entities:'People & places',catalogue:'Catalogue',sources:'Sources',authorities:'Authority index',holdings:'Holding inventories'})[part]);
  try{
    if(part==='atlas')atlas(params);
    else if(part==='chapters')chapterPage();
    else if(part==='chapter'){const c=chapters.find(x=>x.id===id);c?chapterPage(c):notFound()}
    else if(part==='read'){const r=byId(id);r?reader(r,params):notFound()}
    else if(part==='entities')entityPage(id,name);
    else if(part==='sources')sourcesPage();
    else if(part==='archive-map'){
      setTitle('Documentary map');const holder=document.createElement('section');main.innerHTML=`<a class="back-link" href="#atlas">← Curated atlas</a>`;main.append(holder);holder.innerHTML='<p class="loading">Opening the documentary map…</p>';
      const [m,source]=await Promise.all([import('./archive-map.js'),import('./corpus.js').then(m=>m.loadCatalog())]);
      if(token===run){const local=new Map(records.map(r=>[String(r.pgpid),r]));const linked=source.map(row=>{const r=local.get(String(row.id));return r?{...row,title:r.title,curatedReaderUrl:readURL(r)}:row});await m.renderArchiveMap(holder,{records:linked})}
    }
    else if(['catalogue','holdings','authorities'].includes(part)){const holder=document.createElement('section');main.replaceChildren(holder);holder.innerHTML='<p class="loading">Opening the index…</p>';if(part==='catalogue'){const m=await import('./document-desk.js');if(token===run)await m.renderCatalogue(holder,{records,query:params.get('q')||''})}else{const m=await import('./discovery.js');if(token===run)await m.discovery(holder,part,params,{records,renderMap,esc,enc,norm,intro,external,readURL})}}
    else notFound();
  }catch(e){if(token!==run)return;console.error(e);main.innerHTML=`<p class="warn">This view could not be opened. ${esc(e.message)}</p><a href="#atlas">Return to atlas</a>`}
}
let last='';
function navigate(){const {parts}=routeParts(),page=parts.join('/');if(last!==page){window.scrollTo({top:0,behavior:'instant'});if(last)main.focus({preventScroll:true})}last=page;route()}
document.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus()};
try{
  const [ch,ss,meta]=await Promise.all([json('data/chapters/index.json').then(files=>Promise.all(files.map(f=>json('data/chapters/'+f)))),json('data/sources.json'),json('data/catalog-meta.json')]);chapters=ch;sources=ss;catalogueMeta=meta;
  for(const c of chapters){for(const r of c.records){r.chapterId=c.id;records.push(r)}}
  window.addEventListener('hashchange',navigate);navigate();
}catch(e){console.error(e);main.innerHTML='<p class="warn">The edition could not be loaded. Reload the page, or consult the <a href="https://github.com/BowTiedSwan/cairo-geniza">project repository</a> for offline access.</p>'}
