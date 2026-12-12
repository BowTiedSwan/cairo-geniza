import {loadCatalog} from './corpus.js';

const pageSize=20, nf=new Intl.NumberFormat('en');
const esc=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const plain=v=>String(v??'').replace(/<\/?(?:a|em|i|b|strong|br|p|span)(?:\s+[^>]{0,2048})?\s*\/?>/gi,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
const fold=v=>String(v??'').normalize('NFKD').replace(/\p{M}+/gu,'').toLowerCase().trim();
const compact=v=>fold(v).replace(/[^\p{L}\p{N}]+/gu,'');
const link=(text,url)=>{try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))return '';return `<a href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`}catch{return ''}};
function citation(value){
  if(!/<(?:a|em)\b/i.test(value))return esc(plain(value));
  const tmpl=document.createElement('template');tmpl.innerHTML=value;
  const render=n=>{
    if(n.nodeType===3)return esc(n.textContent);
    if(n.nodeType!==1||['SCRIPT','STYLE','TEMPLATE'].includes(n.tagName))return '';
    const body=[...n.childNodes].map(render).join('');
    if(n.tagName==='A')return link(n.textContent,n.getAttribute('href'))||body;
    return n.tagName==='EM'?`<em>${body}</em>`:body;
  };return [...tmpl.content.childNodes].map(render).join('');
}
const option=(v,label)=>`<option value="${esc(v)}">${esc(label)}</option>`;
const choices=xs=>[...new Set(xs.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const period=d=>d?`${d.start??'…'}${d.end===d.start?'':'–'+(d.end??'…')} CE`:'No standardized CE range';
let fastIndex;
function index(rows){
  if(fastIndex?.rows===rows)return fastIndex;
  const search=rows.map(r=>({mark:compact(r.shelfmark),text:fold([r.id,r.shelfmark,r.type,plain(r.description),...r.topics,...r.languages,...r.places].join(' '))}));
  fastIndex={rows,search,types:choices(rows.map(r=>r.type)),languages:choices(rows.flatMap(r=>r.languages)),topics:choices(rows.flatMap(r=>r.topics))};
  return fastIndex;
}
function workLinks(r){
  const works=new Map();
  for(const t of r.texts){
    const file=decodeURIComponent(t.url.split('/').pop()||'');
    const name=file.replace(/\.(txt|html)$/i,'');
    if(!works.has(name))works.set(name,{name:name.replace(/^PGPID\d+_?/,'').replaceAll('_',' · '),files:[]});
    works.get(name).files.push(t);
  }
  return [...works.values()].map(w=>`<li><span>${esc(w.name)}</span> ${w.files.map(f=>link(f.format.toUpperCase(),f.url)).filter(Boolean).join(' · ')}</li>`).join('');
}
export async function renderCatalogue(container,{records=[],query=''}={}){
  const local=new Map(records.map(r=>[String(r.pgpid),r]));
  container.innerHTML=`<div class="intro"><span class="eyebrow">Princeton Geniza Project / Discovery index</span><h1>The documentary catalogue</h1><p>Search by shelfmark, person named in a description, topic, place or Princeton ID. Open a record for the available scans, editions and full texts.</p></div><p class="loading" role="status">Opening the local documentary catalogue…</p>`;
  let rows,meta;
  try{[rows,meta]=await Promise.all([loadCatalog(),fetch('data/catalog-meta.json').then(r=>r.json())])}catch(e){const line=container.querySelector('.loading');line.textContent='The local snapshot could not be opened. ';const retry=document.createElement('button');retry.className='plain-btn';retry.textContent='Try again';retry.onclick=()=>renderCatalogue(container,{records,query});line.append(retry);return}
  if(!container.isConnected)return;
  container.querySelector('.loading').remove();
  const {search,types,languages,topics}=index(rows);
  const form=document.createElement('form');form.className='desk-form';form.setAttribute('role','search');
  form.innerHTML=`<label class="desk-query"><span class="field-label">Search ${nf.format(rows.length)} documentary records</span><input id="desk-q" type="search" placeholder="Shelfmark, PGPID, name or topic…" value="${esc(query)}" autocomplete="off"></label><div class="desk-facets">
  <label>Document type<select name="type">${option('','All types')}${types.map(x=>option(x,x)).join('')}</select></label>
  <label>Language<select name="lang">${option('','All languages')}${languages.map(x=>option(x,x)).join('')}</select></label>
  <label>Exact topic<input type="search" name="topic" list="catalogue-topics" placeholder="All topics"><datalist id="catalogue-topics">${topics.map(x=>option(x,x)).join('')}</datalist></label>
  <label>Available material<select name="available">${[['','All material'],['text','Full-text file'],['transcription','Transcription'],['translation','Translation'],['images','Image / manifest'],['local','In the edited chapters']].map(([v,t])=>option(v,t)).join('')}</select></label>
  <label>From year CE<input type="number" name="from" placeholder="Any"></label><label>Through year CE<input type="number" name="to" placeholder="Any"></label><button class="plain-btn" type="reset">Reset</button></div></form>`;
  const out=document.createElement('div');container.append(form,out);
  const foot=document.createElement('p');foot.className='reading-note';
  foot.innerHTML=`Metadata: ${link('Princeton Geniza Project',meta.snapshot.commitUrl)} · ${link('CC BY-NC 4.0',meta.license.url)}. ${nf.format(meta.documentsWithTextFiles)} catalogue IDs link to files in the ${link('pinned text repository',meta.textRepository.commitUrl)}. Topic and language coverage varies. Name search matches descriptions; it does not establish identity.`;
  container.append(foot);
  const q=form.querySelector('#desk-q'),ctrl=k=>form.elements.namedItem(k);let matched=[],page=0,timer;
  const dates=new URLSearchParams(location.hash.split('?')[1]);
  for(const key of ['from','to'])ctrl(key).value=dates.get(key)||'';
  function filter(){
    const raw=q.value.trim(), terms=fold(raw).split(/\s+/).filter(Boolean),sch=compact(raw);
    const id=/^(?:pgp(?:id)?[\s:#-]*)?(\d+)$/i.exec(raw)?.[1];
    const type=ctrl('type').value,lang=ctrl('lang').value,avail=ctrl('available').value,topic=fold(ctrl('topic').value);
    const from=ctrl('from').value===''?null:Number(ctrl('from').value),to=ctrl('to').value===''?null:Number(ctrl('to').value);
    matched=[];
    for(let i=0;i<rows.length;i++){
      const r=rows[i],s=search[i],d=r.dateRange;
      if(type&&r.type!==type||lang&&!r.languages.includes(lang)||topic&&!r.topics.some(x=>fold(x)===topic))continue;
      if((from!==null||to!==null)&&(!d||(from!==null&&to!==null&&from>to)||(d.end!=null&&from!=null&&d.end<from)||(d.start!=null&&to!=null&&d.start>to)))continue;
      if(avail==='text'&&!r.texts.length||avail==='transcription'&&!r.transcription&&!r.texts.some(t=>t.kind==='transcription')||avail==='translation'&&!r.translation&&!r.texts.some(t=>t.kind==='translation')||avail==='images'&&!r.iiif.length&&!r.imageLinks.length||avail==='local'&&!local.has(r.id))continue;
      const exact=Boolean(id&&id===r.id),mark=Boolean(sch&&s.mark.includes(sch));
      if(terms.length&&!exact&&!mark&&!terms.every(t=>s.text.includes(t)))continue;
      matched.push({i,score:exact?3:s.mark===sch&&sch?2:mark?1:0});
    }
    if(sch)matched.sort((a,b)=>b.score-a.score);
    page=0;draw();
  }
  function draw(){
    const start=page*pageSize,end=Math.min(start+pageSize,matched.length);
    const step=`<div><button data-step="-1" ${page?'':'disabled'}>← Previous</button><button data-step="1" ${end<matched.length?'':'disabled'}>Next →</button></div>`;
    out.innerHTML=`<div class="pager"><span aria-live="polite">${matched.length?`${nf.format(start+1)}–${nf.format(end)} of ${nf.format(matched.length)} results`:'No results'}</span>${step}</div>${matched.slice(start,end).map(({i})=>{
      const r=rows[i],c=local.get(r.id),desc=plain(r.description);
      return `<article class="desk-row"><div class="desk-id"><span class="micro">PGP ${esc(r.id)}</span><small>${esc(r.type||'Type unassigned')}</small></div><div><h2>${link(r.shelfmark||`Document ${r.id}`,r.url)}</h2>${c?`<a class="tag" href="#read/${encodeURIComponent(c.id)}">Read the bilingual edition →</a>`:''}
      <p>${esc(desc.slice(0,320))}${desc.length>320?'…':''}</p><small class="meta">${esc(period(r.dateRange))}${r.languages.length?' · '+esc(r.languages.join(', ')):''}</small><details data-row="${i}"><summary>Text, images &amp; catalogue details${r.texts.length?' · full text available':''}</summary><div class="desk-evidence"></div></details></div></article>`;
    }).join('')}${!matched.length?'<p class="empty">No records match these filters. Try a shorter shelfmark, remove a date boundary, or reset the search.</p>':''}${matched.length>pageSize?`<div class="pager"><span>Page ${page+1} of ${Math.ceil(matched.length/pageSize)}</span>${step}</div>`:''}`;
    out.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{page+=Number(b.dataset.step);draw();out.scrollIntoView({block:'start'})});
    out.querySelectorAll('details').forEach(det=>det.ontoggle=()=>{
      if(!det.open||det.dataset.built)return;det.dataset.built='yes';const r=rows[Number(det.dataset.row)],e=det.querySelector('.desk-evidence');
      const roleNames={origin:'Origin',destination:'Destination',location:'Location',mentioned:'Mentioned',possibly_mentioned:'Possibly mentioned',formerly_believed_to_be_mentioned:'Formerly believed mentioned'};
      e.innerHTML=`<p>${esc(plain(r.description)||'No description supplied.')}</p>
        ${r.dateDisplay?`<p><b>Source date:</b> ${esc(r.dateDisplay)} <small>(${esc((r.dateBasis||'source wording').replaceAll('-',' '))}; not necessarily CE)</small></p>`:''}
        ${r.topics.length?`<p><b>Topics:</b> ${esc(r.topics.join(' · '))}</p>`:''}
        ${Object.entries(r.placeRoles||{}).filter(([,v])=>v.length).map(([k,v])=>`<p><b>${esc(roleNames[k]||k)}:</b> ${esc(v.join(' · '))}</p>`).join('')}
        ${r.texts.length?`<h3>Text files</h3><ul>${workLinks(r)}</ul>`:`<p><b>Text:</b> ${r.transcription||r.translation?'Princeton flags a digital edition; consult the source record.':'No text file matched in this snapshot.'}</p>`}
        ${r.imageLinks.length||r.iiif.length?`<h3>Manuscript images</h3><p class="guide-links">${[...r.imageLinks.map((u,j)=>link(`Viewer ${j+1}`,u)),...r.iiif.map((u,j)=>link(`IIIF manifest ${j+1}`,u))].join(' ')}</p>`:''}
        ${r.editions.length?`<h3>Scholarship</h3><ul>${r.editions.map(ed=>`<li>${citation(ed)}</li>`).join('')}</ul>`:''}<p>${link('Full Princeton record',r.url)}</p>`;
    });
  }
  form.onsubmit=e=>{e.preventDefault();filter()};
  form.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(container.isConnected){
    const params=new URLSearchParams();
    for(const [key,value] of [['q',q.value.trim()],['from',ctrl('from').value],['to',ctrl('to').value]])if(value)params.set(key,value);
    history.replaceState(null,'','#catalogue'+(params.size?'?'+params:''));filter()
  }},120)};
  form.onreset=e=>{e.preventDefault();for(const el of form.querySelectorAll('select,input'))el.value='';history.replaceState(null,'','#catalogue');filter()};
  filter();
}
