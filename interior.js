// Small woodcuts for the reading room. The skylines are illustrations,
// not reconstructions of the places or reproductions of the manuscripts.
const scenes = {
  '01': { place: 'Jerusalem', sky: '#f0d7b4', far: '#d9ac84', mid: '#bf7857', dark: '#783d30', sun: '#c6562f' },
  '02': { place: 'ʿAydhāb', sky: '#dbe4d9', far: '#afc8bc', mid: '#659795', dark: '#204d51', sun: '#d88b51' },
  '03': { place: 'Fustat', sky: '#efe1b9', far: '#d7bd85', mid: '#a6945c', dark: '#495138', sun: '#d18b3b' },
  '04': { place: 'Fustat', sky: '#f0d7b4', far: '#d9ac84', mid: '#bf7857', dark: '#783d30', sun: '#c6562f' },
  '05': { place: 'Fustat', sky: '#efe1b9', far: '#d7bd85', mid: '#a6945c', dark: '#495138', sun: '#d18b3b' },
  '06': { place: 'Fayyūm', sky: '#dbe4d9', far: '#afc8bc', mid: '#659795', dark: '#204d51', sun: '#d88b51' },
  '07': { place: 'Fatimid court', sky: '#f0d7b4', far: '#d9ac84', mid: '#bf7857', dark: '#783d30', sun: '#c6562f' },
  '08': { place: 'Alexandria', sky: '#dbe4d9', far: '#afc8bc', mid: '#659795', dark: '#204d51', sun: '#d88b51' }
};

const repeat = (count, draw) => Array.from({length: count}, (_, i) => draw(i)).join('');
const pad = n => String(n).padStart(2, '0');

function skyline(x, y, count, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">${repeat(count, i => {
    const h = 22 + (i * 43 % 37);
    return `<g transform="translate(${i * 29},${-h})">
      <path d="M0 0h32v${h}H0zM-2 0h35M8 1v${h-1}" fill="#f3e5c7"/>
      <path d="M0 0h8v${h}H0zM13 6h3v7h-3zM20 6h3v7h-3zM13 18h3v6h-3zM20 18h3v6h-3z" fill="currentColor"/>
      ${i % 4 === 1 ? '<path d="M4 0Q4-11 17-15Q30-11 30 0Z" fill="#f8ebcc"/><path d="M5 0Q4-10 17-15Q9-6 13 0Z" fill="currentColor"/>' : ''}
    </g>`;
  })}</g>`;
}

function palm(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="currentColor">
    <path d="M-21 143Q5 55 0 0L6 0Q14 65-10 143Z"/>
    ${repeat(10, i => `<g transform="rotate(${i * 24 - 114}) scale(${.8 + (i % 3) * .14})">
      <path d="M1 0Q20-70 79-46Q36-55 1 4Z"/>
      ${repeat(11, n => `<path transform="translate(${6+n*6} ${-6-n*8+n*n*.41}) rotate(${n*6-35})" d="M0 0l0 20 5-18z"/>`)}
    </g>`)}
  </g>`;
}

function city(id, hatch) {
  if (id === '04') return `
    <path d="M0 220Q132 189 284 219T640 199V300H0Z" fill="var(--mid)"/>
    ${skyline(18,207,7,.82)}${skyline(490,205,5,.82)}
    <g transform="translate(178 83)" stroke-width="2.5">
      <path d="M20 20Q20 5 38 5H248Q266 5 266 20V190H20Z" fill="#f3e5c7"/>
      <path d="M14 18H272M32 29V182M254 29V182" fill="none"/>
      <path d="M72 58Q72 31 104 31Q136 31 136 58V172H72Z" fill="currentColor"/>
      <path d="M81 58Q81 39 104 39Q127 39 127 58V166H81Z" fill="#e8c89c"/>
      <path d="M168 56Q168 37 190 37Q212 37 212 56V172H168Z" fill="currentColor"/>
      <path d="M178 56Q178 46 190 46Q202 46 202 56V166H178Z" fill="#e8c89c"/>
      <path d="M55 89h-5v-6h5m170 6h-5v-6h5" fill="none"/>
    </g>
    <g transform="translate(283 205) rotate(-5)" stroke-width="2">
      <path d="M0 0h105v69H0z" fill="#f7e6c6"/><path d="M0 0l53 36L105 0M0 69l36-34m69 34L69 35" fill="none"/>
      <path d="M16 17h27m-27 8h20m38-8h14" fill="none" stroke="var(--mid)"/>
    </g>
    <g transform="translate(443 202)" stroke-width="2">
      <path d="M15 17h25l5 14q20 25 14 46H-3q-6-21 14-46z" fill="#d88b51"/>
      <path d="M19 17V4h17v13M-1 75h62M8 41h39" fill="none"/>
      <path d="M25 42q6 7 12 0" fill="none" stroke="#f3e5c7"/>
    </g>`;
  if (id === '05') return `
    <path d="M0 215L150 188L310 213L476 181L640 207V300H0Z" fill="var(--mid)"/>
    ${skyline(12,207,8,.75)}${skyline(530,208,5,.72)}
    <g transform="translate(126 126)" stroke-width="2.5">
      <path d="M0 22Q0 0 22 0H366Q388 0 388 22V130H0Z" fill="#f3e5c7"/>
      <path d="M0 22H388M18 29v94m352-94v94" fill="none"/>
      <path d="M36 58Q36 36 64 36Q92 36 92 58V123H36ZM145 58Q145 36 173 36Q201 36 201 58V123H145ZM254 58Q254 36 282 36Q310 36 310 58V123H254Z" fill="currentColor"/>
      <path d="M45 59Q45 44 64 44Q83 44 83 59V119H45ZM154 59Q154 44 173 44Q192 44 192 59V119H154ZM263 59Q263 44 282 44Q301 44 301 59V119H263Z" fill="#e8cf9f"/>
      <path d="M6 130H382" fill="none"/>
    </g>
    <g transform="translate(214 205)" stroke-width="2.5">
      <path d="M0 0q4-12 15-12h185q12 0 16 12l-8 12H8z" fill="#d88b51"/>
      <path d="M8 12v54q0 12 12 12h176q12 0 12-12V12M20 25h160m-160 12h160m-160 12h160" fill="none"/>
      <path d="M32 23v30m23-30v30m23-30v30m23-30v30m23-30v30m23-30v30m23-30v30" stroke="#f3e5c7"/>
    </g>
    <path d="M80 271h478" stroke="var(--far)" stroke-width="2" fill="none"/>`;
  if (id === '06') return `
    <path d="M0 192Q144 166 294 194T640 178V300H0Z" fill="var(--mid)"/>
    <path d="M0 226Q149 205 302 226T640 210V300H0Z" fill="url(#${hatch})" opacity=".8"/>
    ${palm(86,160,.68)}${palm(554,151,.74)}
    <path d="M0 236Q160 216 320 237T640 222" fill="none" stroke="#dbe4d9" stroke-width="3"/>
    <g transform="translate(194 100)" stroke-width="2.5">
      <path d="M0 0h248v118H0z" fill="#f3e5c7"/>
      <path d="M0 18h248M14 0v118m220-118v118" fill="none"/>
      <path d="M24 20h54v91H24z" fill="#a33b24"/><path d="M89 20h54v91H89z" fill="#d88b51"/><path d="M154 20h72v91h-72z" fill="#659795"/>
      <path d="M24 20q27 13 54 0m11 0q27 13 54 0m11 0q36 13 72 0" fill="none" stroke="#f3e5c7"/>
      <path d="M39 38v56m16-56v56m49-56v56m17-56v56m48-56v56m19-56v56m18-56v56" stroke="#f3e5c7" stroke-width="1.2"/>
      <path d="M32 111h40m25 0h40m25 0h56" fill="none"/>
    </g>
    <g transform="translate(292 231)" fill="#f3e5c7" stroke-width="1.5">
      <path d="M0 0h70v37H0zM10-9h50v9H10z"/><path d="M8 8h54m-54 8h54m-54 8h54" fill="none" stroke="currentColor"/>
    </g>
    <path d="M106 282q98-19 182 0t237 0" fill="none" stroke="var(--far)" stroke-width="2"/>`;
  if (id === '07') return `
    ${skyline(12,199,7,.76)}${skyline(552,200,5,.72)}
    <path d="M0 216L140 191L310 218L485 190L640 212V300H0Z" fill="var(--mid)"/>
    <g transform="translate(165 69)" stroke-width="3">
      <path d="M0 65L154 0L310 65M16 66H294V204H16Z" fill="#f3e5c7"/>
      <path d="M0 65H310M30 78v116m250-116v116" fill="none"/>
      <path d="M73 204V119Q73 79 155 79Q237 79 237 119V204Z" fill="currentColor"/>
      <path d="M87 204V121Q87 93 155 93Q223 93 223 121V204Z" fill="#d9ac84"/>
      <path d="M98 204v-78q0-25 57-25t57 25v78" fill="none" stroke="#783d30"/>
      <path d="M38 85h27v18H38zm207 0h27v18h-27zM25 177h36m188 0h36" fill="none"/>
      <path d="M146 67h18M155 58v18" stroke="#c6562f"/>
    </g>
    <path d="M0 270q150-22 320 0t320-2" fill="none" stroke="var(--far)" stroke-width="2"/>`;
  if (id === '08') return `
    <path d="M0 177L96 153L182 171L275 140L384 163L480 137L640 158V300H0Z" fill="var(--far)"/>
    <path d="M0 194Q146 180 312 195T640 184V300H0Z" fill="var(--mid)"/>
    ${skyline(18,198,7,.7)}${skyline(510,198,6,.68)}
    <g transform="translate(35 206)" stroke-width="2">
      <path d="M0 54H566M22 54v-35m518 35V9M22 19h518" fill="none"/>
      <path d="M75 48q8-30 32-30t32 30m-55-1v-19m22 19V18m21 29V18M179 48q8-30 32-30t32 30m-55-1v-19m22 19V18m21 29V18" fill="none"/>
    </g>
    <g transform="translate(157 205)" stroke-width="2.5">
      <path d="M0 40h103v48H0zM113 28h108v60H113zM232 45h97v43h-97z" fill="#d88b51"/>
      <path d="M0 53h103m10-11h108m14 15h97M14 40v48m28-48v48m28-48v48m56-60v60m29-60v60m29-60v60m26-43v43m28-43v43m28-43v43" fill="none" stroke="#f3e5c7" stroke-width="1.4"/>
      <path d="M-8 88h345" fill="none"/>
    </g>
    <g transform="translate(401 201)" stroke-width="2.5">
      <path d="M0 54q67 17 141 0l-15 24H16z" fill="currentColor"/>
      <path d="M69 51V3L30 48zm8-35 47 32H77z" fill="#f3e5c7"/>
      <path d="M5 88h132m-118 8h107" fill="none" stroke="#dbe4d9"/>
    </g>`;
  if (id === '01') return `
    <g fill="#f7e6c6" stroke-width="2">
      <path d="M239 171v-52l28-11h64l25 11v52zM266 109v62m65-62v62M236 123h122"/>
      <path d="M260 108V97h76v11zM261 97Q261 72 298 55Q335 72 335 97Z" fill="currentColor"/>
      <path d="M298 55V37m-5 10h10M276 97Q276 70 298 55M291 97Q290 70 298 55M307 97Q307 70 298 55M321 97Q321 70 298 55" stroke="#f0d7b4" stroke-width="1" fill="none"/>
      <path d="M298 55V37m-4 9h8"/><circle cx="298" cy="50" r="2"/>
      ${repeat(5,i=>`<path d="M${271+i*12} 152v-16q4-11 8 0v16z" fill="currentColor"/>`)}
    </g>
    ${skyline(65,186,8,.95)}${skyline(324,185,10,.88)}
    <path fill="#edc99f" d="M-5 188L120 170H349L520 161L645 176V244H-5Z"/>
    <path fill="url(#${hatch})" d="M-5 198L120 180H349L520 171L645 186V244H-5Z"/>
    ${repeat(7, i=>`<g transform="translate(${i*96+9} ${[172,154,157,157,151,143,156][i]})">
      <path d="M0 0h29v59H0z" fill="#efd5af"/><path d="M0 0h9v59H0zM17 11h2v7h-2z"/>
      <path d="M0-5h5v5h7v-5h5v5h7v-5h5v7H0Z" fill="currentColor"/></g>`)}
    <path d="M-10 241Q121 151 298 231T650 201V320H-10Z" fill="var(--mid)"/>
    ${repeat(8, i=>`<path transform="translate(${[24,62,107,153,428,465,542,584][i]} ${[243,235,211,228,261,236,215,221][i]}) scale(${.8+i%3*.3})" d="M-2 15V0Q-21-19 0-99Q19-12 3 0L3 15Z" fill="currentColor"/>`)}
    <path d="M-10 220Q107 198 304 267Q466 196 650 214V320H-10Z" fill="currentColor"/>
    <path d="M-20 247Q169 187 429 311M642 226Q552 207 399 256M644 247Q502 221 326 307" stroke="var(--far)" stroke-width="2" fill="none"/>
    <path d="M-5 264Q115 207 283 283T645 241V310H-5Z" fill="url(#${hatch})" color="var(--far)"/>`;
  if (id === '02') return `
    ${skyline(403,202,10,.85)}
    <path d="M-5 201H645V310H-5Z" fill="var(--mid)"/>
    <g stroke="#dbe4d9" stroke-width="1.3">${repeat(93,i=>`<path d="M${i*191%692-50} ${204+i*23%96}h${12+i*37%64}"/>`)}</g>
    <path d="M403 220h72l-12 9h-51zM437 215v-52l-29 48zM443 184l25 30h-25zM95 211h41l-6 6h-31zM114 208v-31l-18 29Z" fill="currentColor"/>
    <g stroke-width="2.5">
      <path d="M133 210Q226 246 393 214L360 249Q264 266 172 245Z" fill="currentColor"/>
      <path d="M146 222Q238 252 384 226M176 241Q267 256 364 241" fill="none" stroke="#e5d6b3"/>
      <path d="M258 227L279 42M137 212L278 48L384 217M193 225L276 60L332 226" fill="none"/>
      <path d="M278 53Q191 99 118 188L252 209Z" fill="#fff0cf"/>
      <path d="M278 53Q192 137 183 198L118 188Q191 99 278 53Z" fill="url(#${hatch})" stroke-width=".8"/>
      <path d="M289 85L392 198L278 213Q314 145 289 85Z" fill="#f9e7c2"/>
      <path d="M281 41Q298 30 325 43L281 52Z" fill="#a33b24" stroke="none"/>
      <path d="M247 201L130 183M385 192L288 205" stroke-width="1.2"/>
    </g>
    <path d="M162 259Q216 283 394 255L352 265L384 270L273 276L306 280L237 289L255 278L186 272L201 265Z" fill="currentColor" opacity=".7"/>
    <path d="M-5 293Q33 264 117 248L-5 227ZM647 231Q568 212 501 263L381 304H647Z" fill="currentColor"/>`;
  return `
    ${skyline(22,193,15,1)}
    <g fill="#f7e4b7" stroke-width="2">
      <path d="M198 204V94h27v110zM195 93h33v-6h-33zM201 86V65l11-19l10 19v21zM212 46V30M196 72h31"/>
      <path d="M198 95h11v105h-11zM201 66l11-19l-3 19v19h-8zM214 102h4v11h-4z" fill="currentColor"/>
      <path d="M320 168v-39h106v39zM328 129v-11h88v11zM331 118Q333 80 372 74Q410 80 413 118Z" fill="#ebcf90"/>
      <path d="M331 118Q333 80 372 74Q348 88 355 118Z" fill="currentColor"/>
      <path d="M372 74V57M343 129v-9M351 129v-9M359 129v-9M367 129v-9M375 129v-9M383 129v-9M391 129v-9M399 129v-9"/>
    </g>
    ${skyline(-10,238,16,1.42)}
    <path d="M-5 212L222 247L476 216L645 224V310H-5Z" fill="var(--mid)"/>
    <path d="M-5 231L222 270L476 237L645 241V310H-5Z" fill="url(#${hatch})"/>
    ${palm(63,146,.92)}${palm(532,99,1.22)}${palm(596,169,.76)}
    <path d="M-5 242H153V215H210V275H333V251H390V210H439V235H643V310H-5Z" fill="currentColor"/>
    ${repeat(13, i=>`<path d="M${i*54-33} 310v-17q18-40 36 0v17Z" fill="var(--far)"/>`)}`;
}

export function woodcut(chapter) {
  const id = Object.hasOwn(scenes, chapter.id) ? chapter.id : '03';
  const {sky, far, mid, dark, sun} = scenes[id];
  const hatch = `hatch-${id}`;
  const panel = document.createElement('div');
  panel.className = 'folio-art';
  panel.setAttribute('aria-hidden', 'true');
  panel.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" style="--far:${far};--mid:${mid};color:${dark}" stroke="currentColor" fill="currentColor" stroke-linejoin="round" stroke-linecap="round">
    <defs><pattern id="${hatch}" width="5" height="10" patternTransform="rotate(32)" patternUnits="userSpaceOnUse"><path d="M0 0v10" stroke-width="1.7"/></pattern></defs>
    <rect width="640" height="300" fill="${sky}" stroke="none"/>
    <circle cx="${id==='01'?448:id==='02'?412:137}" cy="92" r="56" fill="${sun}" stroke="none"/>
    <g stroke-width=".8" opacity=".53">${repeat(30,i=>`<path d="M${(i*131)%792-130} ${23+i*47%130}h${i*29%125+20}"/>`)}</g>
    <path fill="${far}" stroke="none" d="M0 130L44 106L95 122L164 101L254 149L312 120L394 146L500 102L546 116L594 92L640 100V300H0Z"/>
    <path fill="url(#${hatch})" opacity=".3" stroke="none" d="M0 139L44 112L95 128L164 106L254 155L312 129L394 152L500 109L546 124L594 100L640 108V300H0Z"/>
    <path fill="${mid}" stroke="none" d="M0 137L48 151L107 143L210 183L335 151L404 174L490 136L531 142L602 112L640 124V300H0Z"/>
    <g transform="translate(${id==='03'?395:93} 54)" stroke-width="2" fill="none"><path d="M0 0q9-2 13 6q6-10 15-9m4-16q6-2 10 5q4-8 12-7M52 5q6-2 10 4q4-8 12-8"/></g>
    ${city(id,hatch)}
  </svg>`;
  return panel;
}

function element(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}

function accent(heading, phrase) {
  const title = heading.textContent;
  if (phrase && title.endsWith(phrase)) {
    heading.replaceChildren(title.slice(0, -phrase.length), element('em', '', phrase));
  }
}

function bookcase(main, chapters) {
  for (const card of main.querySelectorAll('.chapter-card')) {
    const chapter = chapters.find(c => card.hash === `#chapter/${encodeURIComponent(c.id)}`);
    const row = card.querySelector('.chapter-top');
    if (!chapter || !row) continue;
    row.querySelector('.chapter-specimen, .chapter-glyph')?.remove();
    row.append(element('span', 'folio-place', scenes[chapter.id]?.place));
    row.before(woodcut(chapter));
    const heading = card.querySelector('h3');
    if (heading) heading.replaceWith(element('h2', '', heading.textContent));
  }
}

function continuation(main, next, isReading) {
  const link = element('a', 'folio-next');
  link.href = next ? `#${isReading ? 'read' : 'chapter'}/${encodeURIComponent(next.id)}` : '#chapters';
  const caption = next ? (isReading ? 'Next document' : 'Next chapter') : 'Reading room';
  link.append(element('span', 'micro', caption), element('span', '', next?.title || 'All chapters'));
  const arrow = element('span', '', '→');
  arrow.setAttribute('aria-hidden', 'true');
  link.append(arrow);
  main.append(link);
}

function chapterSpread(main, chapter, chapters) {
  const list = main.querySelector('.reading-list');
  if (!list) return;
  const intro = main.querySelector('.intro');
  intro.append(woodcut(chapter));
  const bar = element('div', 'folio-register');
  bar.append(element('h2', '', 'In this chapter'));
  const map = main.querySelector('.mini-atlas');
  if (map) bar.append(map);
  list.before(bar);
  continuation(main, chapters[chapters.indexOf(chapter)+1], false);
}

function manuscript(record, image, inViewer) {
  const figure = element('figure', 'folio-specimen');
  const link = element('a');
  link.href = inViewer ? image.thumbnail : `#read/${encodeURIComponent(record.id)}?tab=images`;
  const img = element('img');
  img.src = image.thumbnail;
  img.alt = `${inViewer ? 'Enlarge preview' : 'View manuscript images'}: ${image.label}`;
  img.width = 1200;
  img.height = 900;
  link.append(img);
  const terms = element('a', '', 'CC BY-NC-SA 4.0');
  terms.href = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
  const caption = element('figcaption', '', image.credit);
  caption.append(' ', terms);
  figure.append(link, caption);
  return figure;
}

function readingTools(main, record) {
  const tools = main.querySelector('.reader-tools');
  if (!tools) return;
  const note = main.querySelector('.reading-note');
  // Keep the scope and the translation warning visible. Put long textual
  // conventions into an expandable note above the transcription.
  if (note && record.edition.note && note.textContent.includes(record.edition.note)) {
    const scope = note.querySelector('strong');
    const details = element('details', 'folio-notes');
    details.append(element('summary', '', 'Transcription & translation notes'), element('p', '', record.edition.note));
    const warning = note.textContent.split(record.edition.note).pop().trim();
    if (scope) {
      note.replaceChildren(scope, ' ', warning);
      note.after(details);
    }
  }
  if (record.passages.length < 3) return;
  const jump = element('select', 'folio-jump');
  jump.setAttribute('aria-label', 'Jump to passage');
  jump.add(new Option('Jump to passage', ''));
  record.passages.forEach((p, i) => jump.add(new Option(`${pad(i+1)}  ${p.label}`, String(i))));
  jump.onchange = () => {
    if (!jump.value) return;
    // The host regenerates #passages on every reading-mode change.
    const section = main.querySelectorAll('.parallel-group')[Number(jump.value)];
    jump.value = '';
    if (!section) return;
    section.tabIndex = -1;
    section.focus({preventScroll:true});
    section.scrollIntoView({block:'start'});
  };
  tools.querySelector('h2').after(jump);
}

function readerSpread(main, record, records, chapters) {
  const banner = main.querySelector('.detail-banner');
  const chapter = chapters.find(c => c.id === record.chapterId);
  if (!banner || !chapter) return;
  const scan = record.images.find(im => /^assets\/03-b4066-(recto|verso)\.jpg$/.test(im.thumbnail));
  const active = main.querySelector('[data-tab][aria-pressed=true]');
  banner.append(scan ? manuscript(record, scan, active?.dataset.tab === 'images') : woodcut(chapter));

  const back = main.querySelector('.back-link');
  if (back && active) {
    const bar = element('div', 'folio-shortcuts');
    const destination = {text:'text', images:'images', evidence:'evidence', sources:'sources'};
    const skip = element('button', '', `Jump to ${destination[active.dataset.tab]} ↓`);
    skip.type = 'button';
    skip.onclick = () => {
      active.focus({preventScroll:true});
      active.parentElement.scrollIntoView({block:'start'});
    };
    back.before(bar);
    bar.append(back, skip);
  }
  readingTools(main, record);
  continuation(main, records[records.indexOf(record)+1], true);
}

/** Call once after the route has populated main, including async indexes. */
export function enhanceInterior(main, part, records, chapters) {
  const accents = {chapters:'chapters', sources:'Geniza', entities:'connections', catalogue:'catalogue', authorities:'catalogue', holdings:'shelves'};
  if (!Object.hasOwn(accents, part) && part !== 'chapter' && part !== 'read') return;
  const title = main.querySelector('.intro h1');
  if (!title || title.dataset.typeset) return;
  title.dataset.typeset = 'true';
  const id = location.hash.split('?')[0].split('/')[1];
  if (part === 'read') {
    const record = records.find(r => encodeURIComponent(r.id) === id);
    if (record) readerSpread(main, record, records, chapters);
  } else if (part === 'chapter') {
    const chapter = chapters.find(c => encodeURIComponent(c.id) === id);
    if (chapter) chapterSpread(main, chapter, chapters);
  } else if (!main.querySelector('.back-link')) {
    accent(title, accents[part]);
    if (part === 'chapters') bookcase(main, chapters);
    if (part === 'sources') {
      const art = element('img', 'folio-vignette');
      art.alt = '';
      art.onerror = () => art.remove();
      art.src = 'assets/cities/fustat.svg';
      title.parentElement.append(art);
    }
  }
}
