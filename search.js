import {loadCatalog} from './corpus.js';

const paths = {
  search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15.5 15.5 21 21',
  close: 'M6 6l12 12M18 6 6 18',
  enter: 'M20 5v8H4m5-5-5 5 5 5',
  atlas: 'M3 4l6 2 6-2 6 2v14l-6-2-6 2-6-2ZM9 6v14m6-16v14',
  time: 'M2 12h20M5 8v8m5-12v16m5-13v10m4-8v6',
  map: 'M5 10a7 7 0 1 1 14 0q0 4-7 11-7-7-7-11Zm10 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  book: 'M12 6Q8 3 2 4v14q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v14',
  page: 'M5 2.5h10l4 4v15H5Zm10 0V7h4M8.5 11h7m-7 3.5h7m-7 3.5h4',
  person: 'M16 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 20a8 7 0 0 1 16 0',
  topic: 'M3 4h9l9 9-8 8-10-10ZM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
  catalogue: 'M3 4h18v7H3Zm0 9h18v7H3ZM10 7.5h4m-4 9h4',
  library: 'M2 8l10-5 10 5ZM5 11v6m4.5-6v6m5-6v6m4.5-6v6M3 20h18',
};
const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const encode = value => encodeURIComponent(String(value).replace(/[\ud800-\udfff]/gu, '\ufffd'));
const catalogueURL = q => `#catalogue?q=${encode(q)}`;
const recentKey = 'geniza-search-recent';

// Keep word boundaries, but allow unpointed Hebrew and plain Latin transliteration.
const fold = value => String(value ?? '').normalize('NFKD').toLowerCase()
  .replace(/[\p{M}\p{Cf}ʿʾʻʼ‘’'״׳"]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const compact = value => fold(value).replaceAll(' ', '');
const includesAll = (text, terms) => terms.every(term => text.includes(term));
function query(raw) {
  const text = fold(raw);
  const id = /^(?:pgp\s*(?:id)?[\s:#-]*|#\s*)?(\d+)$/i.exec(raw)?.[1];
  const idOnly = !!id && raw !== id;
  return {raw, text, terms: idOnly ? [id] : text.split(' '), mark: text.replaceAll(' ', ''), id, idOnly};
}

function atlasIndex(records, chapters) {
  const entries = [];
  function add(url, symbol, title, kind, detail = '', keywords = '', extra = {}) {
    entries.push({url, symbol, title, kind, detail, name: fold(title),
      text: fold([title, kind, detail, keywords].join(' ')), ...extra});
  }
  add('#chapters', 'book', 'Reading room', 'Chapters', '', 'edited documents readings translations');
  add('#atlas?view=time', 'time', 'Timeline', 'Atlas', '', 'chronology dates history');
  add('#archive-map', 'map', 'Map the wider catalogue', 'Map', '', 'archive documentary map geography');
  add('#catalogue', 'catalogue', 'Documentary catalogue', 'Index', '', 'catalog shelfmarks pgp princeton geniza project');
  add('#entities', 'person', 'People & places', 'Index', '', 'connections names');
  add('#holdings', 'library', 'Library holdings', 'Inventories', '', 'shelves cambridge oxford manuscripts');
  add('#sources', 'page', 'Sources & editorial method', 'Guide', '', 'credits finding aids');
  add('#atlas', 'atlas', 'Field atlas', 'Map', '', 'home cairo geniza');
  add('#authorities', 'person', 'Authority index', 'Catalogue', '', 'authorities people places names');
  add('#entities/places', 'map', 'Places', 'Index');
  add('#entities/topics', 'topic', 'Topics', 'Index');
  add('#entities/events', 'time', 'Events', 'Index');
  chapters.forEach((c, i) => add(`#chapter/${encode(c.id)}`, 'book', c.title,
    `Chapter ${String(i + 1).padStart(2, '0')}`, c.description, `chapter ${i + 1}`));

  const entities = new Set();
  for (const r of records) {
    for (const [key, symbol, kind] of [['people','person','Person'], ['places','map','Place'],
      ['topics','topic','Topic'], ['events','time','Event']]) {
      for (const entity of r[key] || []) {
        const name = entity.name || entity;
        const url = `#entities/${key}/${encode(name)}`;
        if (!entities.has(url)) add(url, symbol, name, kind);
        entities.add(url);
      }
    }
    const passages = [];
    for (const [i,p] of (r.passages || []).entries()) {
      for (const [key, label] of [['original','Original'], ['he','Hebrew'], ['en','English']]) {
        if (p[key]) passages.push({label, key, number:i+1, value: p[key], text: fold(p[key])});
      }
    }
    const keywords = [r.summary, r.genre, r.language, r.date?.label, ...(r.topics || []),
      ...(r.people || []).map(p => p.name), ...(r.places || []).map(p => p.name)].join(' ');
    add(`#read/${encode(r.id)}`, 'page', r.title, 'Reading', r.shelfmark, keywords,
      {mark: compact(r.shelfmark), pgp: String(r.pgpid), passages});
  }
  return entries;
}

function atlasMatches(entries, q) {
  const results = [];
  for (const item of entries) {
    let score = 0;
    let passage;
    if ((q.id && item.pgp === q.id) || item.mark === q.mark) score = 100;
    else if (q.idOnly) continue;
    else if (item.mark?.includes(q.mark)) score = 95;
    else if (item.name === q.text) score = 90;
    else if (item.name.startsWith(q.text)) score = 80;
    else if (includesAll(item.name, q.terms)) score = 70;
    else if (includesAll(item.text, q.terms)) score = 60;
    if (item.passages && score < 70) {
      passage = item.passages.find(p => p.text.includes(q.text))
        || item.passages.find(p => includesAll(p.text, q.terms));
      if (passage) score ||= 50;
    }
    if (score) results.push(passage
      ? {...item, score, detail: passage.value, kind: passage.label,passage}
      : {...item, score});
  }
  return results.sort((a,b) => b.score - a.score).slice(0, 10);
}

let catalogue;
async function buildCatalogue() {
  const rows = await loadCatalog();
  const index = [];
  let start = performance.now();
  for (const row of rows) {
    const {id, shelfmark, description, type, topics, places, languages} = row;
    index.push({row, mark: compact(shelfmark),
      text: fold([id, shelfmark, type, description, topics, places, languages].join(' '))});
    // Let typing and navigation through the edited records continue during indexing.
    if (index.length % 256 === 0 && performance.now() - start > 10) {
      await new Promise(resolve => setTimeout(resolve, 0));
      start = performance.now();
    }
  }
  return index;
}

function catalogueItem(id, title, detail) {
  return {url: catalogueURL(`PGP ${id}`), symbol: 'catalogue', title: title || `Document ${id}`,
    kind: `PGP ${id}`, detail, catalogId: id};
}
function catalogueMatches(index, q) {
  // Bounded buckets avoid sorting thousands of matches for common words.
  const buckets = [[], [], [], []];
  let total = 0;
  for (const {row, mark, text} of index) {
    const rank = q.id === String(row.id) ? 0 : q.idOnly ? -1 : mark === q.mark ? 1 :
      mark.includes(q.mark) ? 2 : includesAll(text, q.terms) ? 3 : -1;
    if (rank < 0) continue;
    total++;
    if (buckets[rank].length < 6) buckets[rank].push(row);
  }
  const items = buckets.flat().slice(0, 6).map(row => catalogueItem(row.id, row.shelfmark,
    row.description?.replace(/<[^>]{1,2048}>/g, '').replace(/&amp;/g, '&') || row.type));
  if (total > items.length) items.push({url: catalogueURL(q.raw), symbol: 'search',
    title: 'Search the full catalogue', kind: 'Catalogue', detail: q.raw});
  return {items, exact: !!(buckets[0].length || buckets[1].length)};
}

function element(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = `gs-${cls}`;
  if (text) node.textContent = text;
  return node;
}

// Locate the excerpt in the source string so highlights preserve vowel points and accents.
function excerpt(node, value, terms, clip) {
  const text = String(value).replace(/\s+/g, ' ').trim();
  const hits = [];
  if (terms.length) {
    for (const m of text.matchAll(/[\p{L}\p{N}\p{M}’'״׳]+/gu)) {
      const word = fold(m[0]);
      if (terms.some(t => word.includes(t))) hits.push(m);
    }
  }
  const longest = terms.reduce((a,b) => a.length >= b.length ? a : b, '');
  const anchor = hits.find(m => fold(m[0]).includes(longest)) || hits[0];
  let offset = clip ? Math.max(0, (anchor?.index || 0) - 32) : 0;
  if (offset) offset = text.lastIndexOf(' ', offset) + 1 || offset;
  const end = clip ? offset + 125 : text.length;
  if (offset) node.append('…');
  for (const hit of hits) {
    if (hit.index < offset) continue;
    if (hit.index >= end) break;
    node.append(text.slice(offset, hit.index), element('mark', 'hit', hit[0]));
    offset = hit.index + hit[0].length;
  }
  node.append(text.slice(offset, end) + (end < text.length ? '…' : ''));
}

export function mountSearch(trigger, {records, chapters}) {
  const entries = atlasIndex(records, chapters);
  const dialog = element('dialog', 'dialog');
  dialog.id = 'geniza-search';
  dialog.setAttribute('aria-label', 'Search the Geniza Atlas');
  dialog.innerHTML = `
    <div class="gs-panel">
      <div class="gs-bar">
        ${icon('search')}
        <input type="text" role="combobox" aria-label="Search the Geniza Atlas" autofocus
          dir="auto" maxlength="200"
          autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"
          aria-autocomplete="list" aria-expanded="true" aria-controls="gs-results">
        <button type="button" class="gs-clear" aria-label="Clear search" hidden>${icon('close')}</button>
        <button type="button" class="gs-close" aria-label="Close search"><kbd>Esc</kbd><span>Close</span></button>
      </div>
      <div class="gs-scroll">
        <div role="listbox" id="gs-results" aria-label="Search results"></div>
        <div class="gs-note" hidden></div>
      </div>
      <div class="gs-foot" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span>
        <span>English <i></i> <bdi lang="he">עברית</bdi></span>
      </div>
      <div class="gs-live" role="status" aria-atomic="true"></div>
    </div>`;
  document.body.append(dialog);
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', dialog.id);
  trigger.setAttribute('aria-keyshortcuts', 'Meta+k Control+k');
  const input = dialog.querySelector('input');
  const clear = dialog.querySelector('.gs-clear');
  const scroll = dialog.querySelector('.gs-scroll');
  const list = dialog.querySelector('[role=listbox]');
  const note = dialog.querySelector('.gs-note');
  const live = dialog.querySelector('.gs-live');
  let recent = [], choices = [], active = -1, timer, opener, openedAt, current;
  try {
    const saved = JSON.parse(sessionStorage.getItem(recentKey) || '[]');
    recent = saved.slice(0, 3).map(item => /^\d+$/.test(item.catalogId)
      ? catalogueItem(item.catalogId, item.title)
      : entries.find(e => e.url === item.url)).filter(Boolean);
  } catch {}

  function openItem(item) {
    if (!item) return;
    const destination = item.catalogId ? catalogueItem(item.catalogId, item.title) : entries.find(e => e.url === item.url);
    if (destination) {
      recent = [destination, ...recent.filter(e => e.url !== item.url)].slice(0, 3);
      try {
        sessionStorage.setItem(recentKey, JSON.stringify(recent.map(({url, catalogId, title}) =>
          catalogId ? {catalogId, title} : {url})));
      } catch {}
    }
    dialog.close();
    location.hash = item.url + (item.passage?`?passage=${item.passage.number}&layer=${item.passage.key}`:'');
  }

  function select(index, reveal = true, manual = false) {
    if (current && manual) current.navigated = true;
    choices[active]?.node.setAttribute('aria-selected', 'false');
    active = index;
    const node = choices[index]?.node;
    if (!node) return input.removeAttribute('aria-activedescendant');
    node.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', node.id);
    if (reveal) node.scrollIntoView({block: 'nearest', behavior: 'instant'});
  }

  function render(groups, message = '', preserve = false) {
    const selected = preserve && choices[active]?.item.url;
    list.replaceChildren();
    choices = [];
    active = -1;
    for (const [label, items] of groups) {
      if (!items.length) continue;
      const group = element('div', 'group');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', label);
      const heading = element('div', 'heading', label);
      heading.setAttribute('aria-hidden', 'true');
      group.append(heading);
      for (const item of items) {
        const node = element('div', 'option');
        const i = choices.length;
        choices.push({node, item});
        node.id = `gs-option-${i}`;
        node.setAttribute('role', 'option');
        node.setAttribute('aria-selected', 'false');
        node.innerHTML = `${icon(item.symbol)}<div class="gs-copy"></div>${icon('enter')}`;
        const copy = node.querySelector('.gs-copy');
        const title = element('bdi', 'title');
        const terms = current?.terms || [];
        excerpt(title, item.title, terms, false);
        copy.append(title);
        if (item.detail) {
          const detail = element('bdi', 'detail');
          excerpt(detail, item.detail, terms, true);
          copy.append(detail);
        }
        node.insertBefore(element('span', 'kind', item.kind), node.lastChild);
        node.onmousedown = e => e.preventDefault();
        node.onclick = () => openItem(item);
        node.onpointermove = e => {
          if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && active !== i) select(i, false, true);
        };
        group.append(node);
      }
      list.append(group);
    }
    const index = choices.findIndex(c => c.item.url === selected);
    if (index < 0) scroll.scrollTop = 0;
    select(choices.length ? Math.max(0, index) : -1, index >= 0);
    note.hidden = !message;
    note.textContent = message;
    live.textContent = `${choices.length} ${choices.length === 1 ? 'option' : 'options'}. ${message}`;
  }

  function update() {
    clearTimeout(timer);
    const raw = input.value.trim();
    clear.hidden = !input.value;
    current = null;
    if (!raw) {
      const suggested = entries.slice(0, 8).filter(e => !recent.some(r => r.url === e.url));
      render([['Recently opened', recent], ['Suggested', suggested.slice(0, 6 - recent.length)]]);
      return;
    }
    const q = current = query(raw);
    if (!q.text) return render([], 'Try a name, passage, shelfmark or PGP number.');
    const local = atlasMatches(entries, q);
    const edited = ['In the atlas', local];
    render([edited], 'Searching the wider catalogue…');
    timer = setTimeout(async () => {
      try {
        catalogue ??= buildCatalogue().catch(error => { catalogue = null; throw error; });
        const index = await catalogue;
        if (current !== q || !dialog.open) return;
        const {items, exact} = catalogueMatches(index, q);
        const wider = ['Wider catalogue', items];
        const first = exact && local[0]?.score !== 100 && !q.navigated;
        render(first ? [wider, edited] : [edited, wider],
          local.length || items.length ? '' : 'No matches. Try a shorter name or part of a shelfmark.', !first);
        if (q.submitted && document.activeElement === input) openItem(choices[active]?.item);
      } catch {
        if (current === q && dialog.open) render([edited], 'Wider catalogue unavailable. Edit your search to retry.', true);
      }
    }, 140);
  }

  function size() {
    if (window.visualViewport) dialog.style.setProperty('--gs-height', `${visualViewport.height}px`);
  }
  function open() {
    if (dialog.open) { input.focus(); input.select(); return; }
    opener = document.activeElement === document.body ? trigger : document.activeElement;
    openedAt = location.hash;
    input.value = '';
    input.placeholder = window.innerWidth < 440 ? 'Search the archive…' : 'Search texts, names, shelfmarks…';
    size();
    window.visualViewport?.addEventListener('resize', size);
    dialog.showModal();
    input.focus({preventScroll: true});
    update();
  }
  dialog.onclose = () => {
    if (dialog.open) return;
    clearTimeout(timer);
    current = null;
    window.visualViewport?.removeEventListener('resize', size);
    if (document.activeElement === document.body) opener?.focus({preventScroll: true});
  };
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.querySelector('.gs-close').onclick = () => dialog.close();
  clear.onclick = () => { input.value = ''; input.focus(); update(); };
  input.oninput = update;
  input.onkeydown = e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (choices.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      select((active + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length, true, true);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (choices.length) openItem(choices[active].item);
      else if (current) current.submitted = true;
    }
  };
  trigger.addEventListener('click', open);
  document.addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.isComposing || e.key.toLowerCase() !== 'k') return;
    e.preventDefault();
    if (!e.repeat) open();
  });
  window.addEventListener('hashchange', () => {
    if (dialog.open && location.hash !== openedAt) dialog.close();
  });
}
