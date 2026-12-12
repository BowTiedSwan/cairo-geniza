import {woodcut} from './interior.js';
import {loadCatalog} from './corpus.js';

const captions={
  'ascalon-elders':['1100','Ascalon','A ransom appeal','In the summer after Jerusalem fell, the elders of Ascalon appealed to the community in Fustat. They needed money for captives, books and passage out of danger.'],
  '03-book':['12th c.','Fustat · Findspot','The price of a book','A commentary is on its way. The merchant divides the cost between himself and his correspondent. The note carries no date.'],
  '03-rose':['Mid-12th c.','Fustat · Findspot','Half a raṭl of rose syrup','An order for the bearer, on the other side of a book payment. The dating is an estimate; the place of handover is unknown.'],
  'david-to-moses':['c. 1170','ʿAydhāb','A letter home','On the Red Sea coast, David writes to his brother Moses. He has just seen wounded travelers arrive and knows the news will reach home.'],
};
export function chronology(host,{rs,esc,readURL,icon,signal}){
  if(!rs.length)return;
  const scenes=[];
  for(const r of rs){
    for(const ev of r.events.filter(v=>v.dateCE)){
      const year=ev.dateCE.slice(0,4);
      scenes.push({r,event:true,year,start:Number(year),place:ev.place,title:ev.name,copy:ev.detail,...ev.timeline});
    }
    const [year,place,title,copy]=captions[r.id]||[r.date.label,r.places[0]?.name||r.genre,r.title,r.date.basis];
    scenes.push({r,start:r.date.start??Infinity,year,place,title,copy,...r.timeline});
  }
  scenes.sort((a,b)=>a.start-b.start);
  host.innerHTML=`<div class="exhibit"></div><div class="ribbon">
    <div class="ticks" role="group" aria-label="Moments ordered by earliest possible year">${scenes.map((s,i)=>`<button data-index="${i}" data-record="${esc(s.r.id)}"><strong>${esc(s.year)}</strong><span>${esc(s.title)}</span></button>`).join('')}</div>
    <div class="playback"><button aria-label="Previous moment">${icon('back')}</button><span></span><button aria-label="Next moment">${icon('arrow')}</button></div>
    </div><button class="long-view">${icon('time')} All centuries ${icon('up')}</button>
    <dialog class="centuries glass"><div class="drawer-top"><span class="rubric">Princeton catalogue</span><button aria-label="Close chronology">${icon('close')}</button></div>
      <h2>The archive through <em>time</em></h2><section>Reading the catalogue…</section></dialog>`;
  const exhibit=host.querySelector('.exhibit'), ticks=[...host.querySelectorAll('.ticks button')];
  let current=0;
  function display(index){
    current=(index+scenes.length)%scenes.length;
    const {r,event,year,place,title,copy}=scenes[current];
    host.dataset.chapter=r.chapterId;
    const illustration=woodcut({id:r.chapterId});
    illustration.querySelector('svg').setAttribute('preserveAspectRatio','none');
    if(event)illustration.classList.add('event-art');
    exhibit.innerHTML=`<article><span class="rubric">${event?'Historical event':'Document'} · ${esc(place)}</span>
      <h1 class="${year.length>6?'date-range':''}">${esc(year)}${year.match(/\d$/)?'<small> CE</small>':''}</h1>
      <h2>${esc(title)}</h2><p>${esc(copy)}</p>
      <a class="ink-btn ${event?'context-event':''}" href="${readURL(r)}${event?'?tab=evidence':''}">${event?'Evidence for '+esc(year):'Read the document'} ${icon('arrow')}</a></article>`;
    exhibit.prepend(illustration);
    ticks.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)));
    const track=ticks[0].parentNode;
    track.scrollLeft=ticks[current].offsetLeft-track.clientWidth/2+ticks[current].offsetWidth/2;
    host.querySelector('.playback span').textContent=`${String(current+1).padStart(2,'0')} / ${String(scenes.length).padStart(2,'0')}`;
  }
  ticks.forEach((b,i)=>b.onclick=()=>display(i));
  host.querySelectorAll('.playback button').forEach((b,i)=>b.onclick=()=>display(current+(i?1:-1)));
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.target.closest('input,select,textarea'))return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();display(current+(e.key==='ArrowLeft'?-1:1))}
  },{signal});
  let touch;
  exhibit.ontouchstart=e=>touch=e.touches[0].clientX;
  exhibit.ontouchend=e=>{const dx=e.changedTouches[0].clientX-touch;if(Math.abs(dx)>55)display(current+(dx<0?1:-1))};
  display(0);
  const dlg=host.querySelector('dialog'),content=dlg.querySelector('section');
  dlg.querySelector('button').onclick=()=>dlg.close();
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
  host.querySelector('.long-view').onclick=async()=>{
    dlg.showModal();
    if(content.querySelector('.histogram'))return;
    let rows;
    try{rows=await loadCatalog()}catch{content.textContent='The catalogue could not be opened. Close this panel and try again.';return}
    if(signal.aborted)return;
    const dated=rows.filter(r=>r.dateRange);
    const bins=Array.from({length:12},(_,i)=>{
      const lo=801+i*100,hi=lo+99;
      return {lo,hi,count:dated.filter(({dateRange:d})=>d.start<=hi&&d.end>=lo).length};
    });
    const largest=Math.max(...bins.map(b=>b.count));
    content.innerHTML=`<p>${dated.length.toLocaleString('en')} records have usable writing dates. Select a century to explore the documents whose possible dates overlap it.</p>
    <div class="histogram">${bins.map(({lo,hi,count})=>`<button style="--amount:${100*count/largest}%" aria-label="${lo}–${hi} CE, ${count} records"><i></i><span>${lo}</span></button>`).join('')}</div>
    <div class="era-result" aria-live="polite"></div><small>Years CE · A record spanning two centuries counts in both.</small>`;
    const bars=[...content.querySelectorAll('.histogram button')];
    function select(i){
      const {lo,hi,count}=bins[i];
      bars.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
      content.querySelector('.era-result').innerHTML=`<strong>${lo}–${hi} CE</strong><a href="#catalogue?from=${lo}&to=${hi}">${count.toLocaleString('en')} documents ${icon('arrow')}</a>`;
    }
    bars.forEach((b,i)=>{b.onclick=()=>select(i);b.onfocus=()=>select(i);b.onpointerenter=()=>select(i)});
    select(3);
  };
}
