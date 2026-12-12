import {merc,terrain} from './terrain.js';
import {chronology} from './time.js';

const paths={
  map:'<path d="M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17"/>',
  time:'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2.5"/>',
  filters:'<path d="M2 7h4m5 0h11M2 17h11m5 0h4"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  layers:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="2"/>',
  close:'<path d="m5 5 14 14m0-14L5 19"/>',arrow:'<path d="M2 12h19m-7-7 7 7-7 7"/>',
  book:'<path d="M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1zM12 6v15"/>',
  globe:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.6" ry="10"/><path d="M2 12h20M4 6q8 3 16 0M4 18q8-3 16 0"/>',
  back:'<path d="M22 12H3m7-7-7 7 7 7"/>',
  up:'<path d="M5 19 19 5M6 5h13v13"/>',
};
const icon=name=>`<svg class="line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
const button=(id,label,symbol)=>`<button data-tool="${id}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const art={Fustat:'fustat',Jerusalem:'jerusalem',Alexandria:'alexandria',Antioch:'antioch',Ascalon:'port','ʿAydhāb':'port',Dahlak:'port'};
const rose=`<svg viewBox="-54 -58 108 112" class="rose" aria-hidden="true">
  <circle r="37" fill="#fcf5e1" opacity=".27"/><g stroke="currentColor" fill="none" stroke-width=".65">
  <circle r="31"/><circle r="34" stroke-width="3.5" stroke-dasharray=".65 2.317"/><circle r="37"/>
  ${Array.from({length:16},(_,i)=>`<g transform="rotate(${22.5*i}) scale(${i%2?.46:i%4?.77:1})"><path d="M-5 0 0-46 5 0" fill="#fcf4da"/><path d="M0 0v-46L5 0" fill="${i===0?'#ab4226':'currentColor'}"/></g>`).join('')}
  <circle r="6" fill="#fcf4da"/><circle r="3" fill="#a03d20"/></g><text text-anchor="middle" y="-47" fill="currentColor" font-size="12" font-family="Georgia">N</text></svg>`;

export function mountPlate(main,{rs,mode,filters,filtered,register,esc,readURL,params}){
  const lifecycle=new AbortController(), {signal}=lifecycle;
  const places=new Map();
  for(const record of rs)for(const p of record.places){
    if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon))continue;
    if(!places.has(p.name))places.set(p.name,{...p,items:[]});
    places.get(p.name).items.push({record,role:p.role});
  }
  const map=mode==='map';
  main.innerHTML=`<section class="theatre ${map?'is-earth':'is-time'}" aria-label="Interactive historical atlas">
    ${map?`<div class="field" tabindex="0" role="group" aria-label="Interactive relief. Drag or use arrow keys to pan, plus and minus to zoom, Home to reset.">
      <div class="relief"></div><svg class="connections" aria-hidden="true"></svg><div class="labels"></div>
      <div class="mist"></div><div class="cities"></div></div>
      <div class="invitation"><span class="rubric">The Cairo Geniza</span>
      <h1>A world in<br><em>fragments.</em></h1>
      <p>${filtered?`${rs.length} matching ${rs.length===1?'document':'documents'} · ${places.size?`${places.size} mapped ${places.size===1?'place':'places'}`:'No recorded location. Open the documents or switch to Timeline.'}`:'Explore the letters, lives and journeys of the medieval Mediterranean through the documents of the Cairo Geniza.'}</p>
      <button class="ink-btn" id="browse">Explore documents ${icon('arrow')}</button></div>
      <button class="map-register glass">${icon('book')} Documents · ${rs.length}</button>
      <button class="north" title="Reset map" aria-label="Reset map">${rose}</button>
      <div class="tools"><div class="glass">${button('in','Zoom in','plus')}${button('out','Zoom out','minus')}</div>
      <div class="glass">${button('tilt','Toggle perspective','layers')}${button('fit','Show all places','expand')}</div></div>
      <div class="measure"><span></span><i></i></div>
      <button class="return glass">${icon('back')} Overview</button>`:'<div class="chronicle"></div>'}
    <a class="broader" href="#archive-map">${icon('globe')} Wider atlas ${icon('up')}</a>
    <div class="cockpit glass" role="group" aria-label="Atlas view">
      <button data-mode="map" aria-pressed="${map}">${icon('map')} Map</button>
      <button data-mode="time" aria-pressed="${!map}">${icon('time')} Timeline</button>
      <i></i><button id="options" aria-expanded="false" class="${filtered?'applied':''}">${icon('filters')} Filters</button>
    </div>
    <section class="options glass" hidden><div class="drawer-top"><span class="rubric">Filter readings</span>${button('shut','Close filters','close')}</div>${filters}
    <div class="filter-bottom">${rs.length} document${rs.length===1?'':'s'} ${filtered?'<button id="clear" class="plain-btn">Clear filters</button>':''}</div></section>
    <aside class="folio glass" aria-label="Document register" hidden></aside>
    ${!rs.length?'<a class="no-match glass" href="#atlas">No matching readings · Clear filters ↗</a>':''}
  </section>`;
  const $=s=>main.querySelector(s), frame=$('.theatre'),drawer=$('.folio'),options=$('.options');
  let backTo,focusPlace,reset;
  function close(focus=false){
    drawer.hidden=true;options.hidden=true;$('#options').setAttribute('aria-expanded','false');
    frame.classList.remove('has-folio');
    $('.city.picked')?.classList.remove('picked');
    if(focus)backTo?.focus({preventScroll:true});
  }
  function show(place){
    close();
    backTo=document.activeElement;
    const docs=place?place.items.map(({record,role})=>`<a class="folio-item" href="${readURL(record)}"><small>${esc(record.date.label)}</small><strong>${esc(record.title)} ${icon('up')}</strong><p>${esc(role)}</p></a>`).join(''):register(rs);
    drawer.innerHTML=`<div class="drawer-top"><span class="rubric">${place?'Place index':'Reading room'}</span>${button('dismiss','Close documents','close')}</div>
      <h2>${esc(place?.name||'The documents')}</h2>
      ${place?`<span class="folio-meta">${place.lat.toFixed(2)}° N &nbsp; ${place.lon.toFixed(2)}° E · ${place.items.length} reading${place.items.length===1?'':'s'}</span>`:''}
      <div class="folio-scroll">${place?'':`<div class="city-index">${[...places.keys()].sort().map(n=>`<button>${esc(n)}</button>`).join('')}</div>`}${docs||'No readings match these filters.'}</div>
      <a class="folio-more" href="${place?'#archive-map?place='+encodeURIComponent(place.name):'#chapters'}">${place?'See this place in the wider atlas':'Explore all chapters'} ${icon('arrow')}</a>`;
    drawer.hidden=false;frame.classList.add('has-folio');
    drawer.querySelectorAll('.city-index button').forEach(b=>b.onclick=()=>show(places.get(b.textContent)));
    if(place){focusPlace(place);place.node.classList.add('picked')}
    const x=drawer.querySelector('button');x.onclick=()=>close(true);x.focus({preventScroll:true});
  }
  $('#options').onclick=()=>{
    const open=options.hidden;close();options.hidden=!open;backTo=$('#options');
    backTo.setAttribute('aria-expanded',String(open));
    if(open)options.querySelector('select').focus({preventScroll:true});
  };
  $('[data-tool=shut]').onclick=()=>close(true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&(!options.hidden||!drawer.hidden))close(true)},{signal});
  frame.addEventListener('pointerdown',e=>{if(!e.target.closest('.folio,.options,.cockpit,.city'))close()});
  if(map){
    $('#browse').onclick=$('.map-register').onclick=()=>show();
    ({focusPlace,reset}=landscape(frame,places,show,signal));
    $('.north').onclick=$('.return').onclick=()=>{close();reset()};
    if(params.get('place')&&places.has(params.get('place')))show(places.get(params.get('place')));
    else if(filtered&&places.size)$('[data-tool=fit]').click();
  }else chronology($('.chronicle'),{rs,esc,readURL,icon,signal});
  return ()=>lifecycle.abort();
}

function landscape(frame,places,show,signal){
  const $=s=>frame.querySelector(s), field=$('.field'), cities=$('.cities'), sea=$('.labels');
  const tool=id=>$(`[data-tool="${id}"]`);
  const base=31.2375, lat=merc(30), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let w,h,small,cam,flight,raf,home=true,fitted=false;
  const drawSurface=terrain($('.relief'),()=>draw(),signal);
  const labels=[
    ['Mediterranean Sea',30.95,33.92,'water'],['Red Sea',37.4,23.2,'water redwater'],
    ['Egypt',29.5,27.7,'country'],['Sinai',33.82,29.3,'country'],
    ['Levant',38.9,33.6,'country'],['Arabia',42,27,'country'],
    ['Nile',31.1,28.25,'river'],['',32.93,33.03,'ship'],['',28.82,34.65,'ship distant'],
  ].map(([text,x,y,style])=>{
    const el=document.createElement('span');el.className=style;el.textContent=text;sea.append(el);
    return {el,x,y:merc(y)};
  });
  const links=[['Alexandria','Ascalon',-.22],['Fustat','Ascalon',.10],['Jerusalem','Antioch',.13],['Fustat','Alexandria',-.1],['Fustat','Qūṣ',.16],['Qūṣ','ʿAydhāb',-.13],['ʿAydhāb','Dahlak',-.1],['al-Mahdiyya','Alexandria',-.1],['Sfax','Alexandria',.11]].filter(([a,b])=>places.get(a)?.items.some(i=>places.get(b)?.items.some(j=>j.record===i.record)));
  $('.connections').innerHTML=links.map(()=>'<path/>').join('');
  const paths=[...frame.querySelectorAll('.connections path')];
  // Give the illustrated landmarks first choice of space; smaller labels
  // fan out around the densely documented towns of the Nile Delta.
  const landmarks=new Set([...Object.keys(art),'Luxor','Qūṣ']);
  const ordered=[...places.values()].sort((a,b)=>Number(landmarks.has(b.name))-Number(landmarks.has(a.name)));
  for(const p of ordered){
    const b=document.createElement('button');p.node=b;
    p.minor=!landmarks.has(p.name);
    b.className=`city ${art[p.name]||'town'}${p.minor?' minor':''}`;
    b.setAttribute('aria-label',`${p.name} · ${p.items.length} document${p.items.length>1?'s':''}`);
    b.innerHTML=`<img draggable="false" src="assets/cities/${art[p.name]||'town'}.svg" alt=""><span></span><i></i>`;
    b.querySelector('span').textContent=p.name==='Madīnat al-Fayyūm'?'Fayyūm':p.name;b.onclick=()=>show(p);
    b.onfocus=()=>{if(b.matches(':focus-visible')&&(p.x<60||p.x>w-55||p.y<65||p.y>h-65||home&&p.x<w*.4))focusPlace(p,false)};
    cities.append(b);
  }
  function start(){
    const sx=small?w*.12:w*.062,sy=small?Math.min(h*.054,w*.105):h*.053;
    return {cx:base+(small?.50-.334:.5-.565)*w/sx,cy:lat+(small?.5-.66:.5-.565)*h/sy,sx,sy,tilt:1};
  }
  function refresh(){
    w=field.clientWidth;h=field.clientHeight;small=w<=740;
    cancelAnimationFrame(flight);
    if(home||!cam)cam=start();
    else if(fitted)cam=allPlaces();
    else{
      cam.sx=Math.max(w/56,cam.sx);
      cam.sy=Math.max(h/51,cam.sy);
    }
    draw();
  }
  function draw(){
    if(signal.aborted||!cam)return;
    const {sx,sy,tilt}=cam;
    cam.cx=clamp(cam.cx,6.8+w/(2*sx),66.1-w/(2*sx));
    cam.cy=clamp(cam.cy,-54.7+h/(2*sy),-1.6-h/(2*sy));
    const project=(x,y)=>[w/2+(x-cam.cx)*sx,h/2+(y-cam.cy)*sy];
    drawSurface(project,w,h,sx,sy,tilt);
    const size=clamp(sx/90,.43,1.3);
    field.style.setProperty('--mag',size);
    field.classList.toggle('distant-view',!home&&sx<55);
    for(const {el,x,y} of labels){
      const [px,py]=project(x,y);el.style.left=px+'px';el.style.top=py+'px';
    }
    const occupied=[];
    for(const p of ordered){
      const [x,y]=project(p.lon,merc(p.lat));
      p.x=x;p.y=y;
      const pair=p.name==='Ascalon'&&places.has('Jerusalem')?-1:p.name==='Jerusalem'&&places.has('Ascalon')?1:0;
      const south=p.name==='Luxor'?-1:p.name==='Qūṣ'?1:0;
      const dx=pair?pair*Math.max(0,Math.min(68,Math.max(fitted&&small?23:39,w*.043))-sx*.27):south*Math.max(0,Math.min(52,Math.max(34,w*.04))-sx*.06);
      const dy=pair===1?-Math.min(35,Math.max(26,w*.024)):pair===-1?Math.min(30,w*.05):0;
      const west=p.name==='Alexandria'&&places.has('Fustat')?clamp((small?76:Math.min(165,w*.13))-sx*1.35,0,small?12:42) : 0;
      p.node.hidden=home && (p.minor||y>h);
      let u=x+dx-west,v=y+dy;
      if(!home){
        const compact=fitted&&small;
        const half=p.node.querySelector('span').textContent.length*(small?2.9:3.6)+(small?8:15);
        const above=p.minor||compact?4:Math.max(28,size*60);
        const right=w-(small?58:115)-half;
        if(compact){u=x;v=y}
        if(fitted||p.minor&&x>0&&x<w&&y>0&&y<h){
          u=clamp(u,half+5,right);
          v=clamp(v,above+73,h-135);
          let score=Infinity,bx=u,by=v;
          for(let row=-8;row<=8;row++)for(let col=-5;col<=5;col++){
            const X=u+col*24,Y=v+row*(compact?27:30),cost=col*col+row*row*1.6;
            if(cost>=score||X<half+4||X>right||Y<above+70||Y>h-125)continue;
            const below=compact?21:27;
            if(occupied.some(o=>Math.abs(X-o.x)<half+o.half+2&&Y-above<o.y+below&&Y+below>o.y-o.above))continue;
            score=cost;bx=X;by=Y;
          }
          u=bx;v=by;
        }
        occupied.push({x:u,y:v,half,above});
      }
      p.node.style.transform=`translate(${u}px,${v}px)`;
      const leader=p.node.querySelector('i');
      leader.style.width=Math.hypot(u-x,v-y)+'px';leader.style.transform=`rotate(${Math.atan2(y-v,x-u)}rad)`;
    }
    links.forEach(([a,b,bend],i)=>{
      const {x,y}=places.get(a),{x:X,y:Y}=places.get(b);
      paths[i].setAttribute('d',`M${x} ${y}Q${(x+X)/2-(Y-y)*bend} ${(y+Y)/2+(X-x)*bend} ${X} ${Y}`);
    });
    const kmPerDegree=111.32/Math.cosh(cam.cy*Math.PI/180);
    const km=[5,10,20,50,100,200,500].filter(d=>d*sx/kmPerDegree<115).at(-1)||5;
    $('.measure span').textContent=km+' km';$('.measure i').style.width=km*sx/kmPerDegree+'px';
    tool('tilt').setAttribute('aria-pressed',String(tilt>.5));
  }
  function move(target,reset=false,animate=true){
    cancelAnimationFrame(flight);home=reset;fitted=false;
    frame.classList.remove('fitted');
    frame.classList.toggle('navigating',!home);
    if(reduced.matches||!animate){cam=target;draw();return}
    const original={...cam},begin=performance.now();
    function tick(now){
      if(signal.aborted)return;
      const t=clamp((now-begin)/530,0,1),e=1-(1-t)**4;
      for(const k of Object.keys(target))cam[k]=original[k]+(target[k]-original[k])*e;
      draw();if(t<1)flight=requestAnimationFrame(tick);
    }
    flight=requestAnimationFrame(tick);
  }
  const reset=()=>move(start(),true);
  function focusPlace(p,panel=true){
    const sx=Math.max(cam.sx,small?92:w*.099),sy=sx*(cam.tilt?.625:1);
    move({...cam,sx,sy,cx:p.lon-(panel&&!small?Math.min(225,w*.2):0)/sx,cy:merc(p.lat)+(panel&&small?h*.25:-40)/sy});
  }
  function zoom(factor,x=w/2,y=h/2,animate=true){
    const scale=clamp(factor,Math.max(w/56/cam.sx,h/51/cam.sy),Math.max(300,w*.2)/cam.sx);
    move({...cam,sx:cam.sx*scale,sy:cam.sy*scale,cx:cam.cx+(x-w/2)*(1-1/scale)/cam.sx,cy:cam.cy+(y-h/2)*(1-1/scale)/cam.sy},false,animate);
  }
  function allPlaces(){
    if(!ordered.length)return start();
    const xs=ordered.map(p=>p.lon),ys=ordered.map(p=>merc(p.lat));
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    const sx=clamp((w-180)/Math.max(1,right-left),w/55,135);
    const sy=clamp((h-270)/Math.max(1,bottom-top),h/51,Math.max(h/51,sx*(small?1.5:.75)));
    return {sx,sy,cx:(left+right)/2+22/sx,cy:(top+bottom)/2+14/sy,tilt:1};
  }
  tool('fit').onclick=()=>{
    move(allPlaces());fitted=true;frame.classList.add('fitted');if(reduced.matches)draw();
  };
  tool('in').onclick=()=>zoom(1.48);tool('out').onclick=()=>zoom(.68);
  tool('tilt').onclick=()=>move({...cam,tilt:cam.tilt>.5?0:1,sy:cam.sx*(cam.tilt>.5?1:.6)});
  field.addEventListener('keydown',e=>{
    const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const d=steps[e.key];
    if(d)move({...cam,cx:cam.cx+d[0]*w*.18/cam.sx,cy:cam.cy+d[1]*h*.18/cam.sy});
    else if(e.key==='Home')reset();
    else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?.7:1.45);
    else return;
    e.preventDefault();
  });
  field.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();const rect=field.getBoundingClientRect();
    zoom(Math.exp(clamp(-e.deltaY*.0019,-.35,.35)),e.clientX-rect.left,e.clientY-rect.top,false);
  },{passive:false});
  const points=new Map();
  field.onpointerdown=e=>{
    if(e.button!==0||e.target.closest('button'))return;
    field.setPointerCapture(e.pointerId);points.set(e.pointerId,e);
  };
  field.onlostpointercapture=e=>points.delete(e.pointerId);
  field.onpointermove=e=>{
    const p=points.get(e.pointerId);if(!p)return;
    points.set(e.pointerId,e);
    const other=[...points.values()].find(v=>v!==e);
    if(other){
      const distance=v=>Math.max(1,Math.hypot(other.clientX-v.clientX,other.clientY-v.clientY));
      zoom(distance(e)/distance(p),(e.clientX+other.clientX)/2,(e.clientY+other.clientY)/2-field.getBoundingClientRect().top,false);
    }else{
      cancelAnimationFrame(flight);home=false;fitted=false;frame.classList.remove('fitted');frame.classList.add('navigating');
      cam.cx+=(p.clientX-e.clientX)/cam.sx;cam.cy+=(p.clientY-e.clientY)/cam.sy;
      cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);
    }
  };
  const observer=new ResizeObserver(refresh);observer.observe(field);
  signal.addEventListener('abort',()=>{observer.disconnect();cancelAnimationFrame(flight);cancelAnimationFrame(raf)});
  refresh();
  return {focusPlace,reset};
}
