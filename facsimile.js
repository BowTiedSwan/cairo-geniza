/**
 * Mount an accessible, dependency-free facsimile reader.
 *
 * Entry schema: { label, url (institution viewer page), manifest (IIIF URL),
 * thumbnail (local curated preview), directImageUrl (optional actual scan URL),
 * credit, reuseTerms, allowExternalManifest }. `url` is never treated as image data.
 * External manifests are fetched only after a click and only when permitted with
 * allowExternalManifest: true on the entry or record.
 *
 * @param {Element} container Empty element in which to mount the reader.
 * @param {{images?: Array<{label?:string,url?:string,manifest?:string,thumbnail?:string,directImageUrl?:string,credit?:string,reuseTerms?:string,allowExternalManifest?:boolean}>, thumbnails?: Array<{label?:string,url?:string,thumbnail?:string}>}} record
 * @returns {{ element: HTMLElement, destroy(): void }}
 */
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = String(text);
  return node;
};

function safeURL(value, { external = true } = {}) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, document.baseURI);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (!external && url.origin !== location.origin) return null;
    return url.href;
  } catch { return null; }
}

function link(label, href, cls = '') {
  if (!href) return null;
  const a = el('a', cls, label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function languageLabel(value, fallback) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const first = Object.values(value).find(Array.isArray)?.[0];
    if (typeof first === 'string') return first;
    if (typeof value['@value'] === 'string') return value['@value'];
  }
  return fallback;
}

function getCanvases(manifest) {
  const canvases = Array.isArray(manifest?.items) ? manifest.items
    : Array.isArray(manifest?.sequences?.[0]?.canvases) ? manifest.sequences[0].canvases : [];
  return canvases.map((canvas, index) => {
    const body = canvas.items?.[0]?.items?.[0]?.body;
    const resource = body || canvas.images?.[0]?.resource;
    const services = resource?.service;
    const service = Array.isArray(services) ? services[0] : services;
    const serviceId = service?.id || service?.['@id'];
    const imageId = resource?.id || resource?.['@id'];
    const source = serviceId ? `${String(serviceId).replace(/\/$/, '')}/full/1800,/0/default.jpg` : imageId;
    const thumbData = canvas.thumbnail;
    const thumb = typeof thumbData === 'string' ? thumbData : thumbData?.id || thumbData?.['@id'];
    return {
      label: languageLabel(canvas.label, `Canvas ${index + 1}`),
      source: safeURL(source),
      thumbnail: safeURL(thumb),
    };
  }).filter(canvas => canvas.source);
}

export function mountFacsimiles(container, record = {}) {
  if (!(container instanceof Element)) throw new TypeError('container must be a DOM Element');
  const root = el('section', 'facsimile-reader');
  root.setAttribute('aria-label', 'Archival facsimiles');
  const images = Array.isArray(record.images) ? record.images.filter(Boolean) : [];
  const chapterThumbs = Array.isArray(record.thumbnails) ? record.thumbnails : [];
  const entries = images.filter(item => safeURL(item.url) || safeURL(item.manifest) || safeURL(item.thumbnail, { external: false }) || safeURL(item.directImageUrl));

  if (!images.length && !chapterThumbs.length) {
    root.append(el('p', 'facsimile-empty', 'No digitised images are attached to this record.'));
    container.replaceChildren(root);
    return { element: root, destroy() { root.remove(); } };
  }

  root.append(el('header', 'facsimile-heading'));
  root.querySelector('.facsimile-heading').append(el('span', 'facsimile-kicker', 'THE MANUSCRIPT'), el('h2', '', 'Facsimile'));
  if (!entries.length) {
    const section = el('div', 'facsimile-unavailable');
    section.append(el('p', '', 'No preview is available for this record.'));
    const links = el('div', 'facsimile-links');
    images.forEach(item => {
      const viewer = link(item.label ? `Open ${item.label} at institution ↗` : 'Open institutional viewer ↗', safeURL(item.url) || safeURL(item.viewerUrl));
      const manifest = link('IIIF manifest ↗', safeURL(item.manifest));
      [viewer, manifest].filter(Boolean).forEach(a => links.append(a));
      if (item.credit) links.append(el('small', 'facsimile-credit', `Credit: ${item.credit}`));
      if (item.reuseTerms) links.append(el('small', 'facsimile-terms', item.reuseTerms));
    });
    section.append(links);
    root.append(section);
    container.replaceChildren(root);
    return { element: root, destroy() { root.remove(); } };
  }

  const layout = el('div', 'facsimile-layout');
  const main = el('div', 'facsimile-main');
  const controls = el('div', 'facsimile-controls');
  const select = el('select', 'facsimile-select');
  select.setAttribute('aria-label', 'Choose image or canvas');
  const stage = el('div', 'facsimile-stage');
  const image = el('img', 'facsimile-image');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  const status = el('p', 'facsimile-status');
  stage.append(image, status);
  const footer = el('div', 'facsimile-caption');
  main.append(controls, stage, footer);
  const rail = el('nav', 'facsimile-rail');
  rail.setAttribute('aria-label', 'Available manuscript images');
  layout.append(main, rail);
  root.append(layout);
  container.replaceChildren(root);

  let selectedItem = 0;
  let selectedCanvas = 0;
  let canvases = [];
  let requestToken = 0;
  const item = () => entries[selectedItem];
  const itemLabel = (entry, index) => entry.label || `Image ${index + 1}`;
  const currentLabel = () => canvases.length ? canvases[selectedCanvas].label : itemLabel(item(), selectedItem);

  function setSource(source) {
    image.hidden = true;
    status.hidden = false;
    status.textContent = 'Loading preview…';
    image.onload = () => { status.hidden = true; image.hidden = false; };
    image.onerror = () => {
      image.hidden = true;
      status.hidden = false;
      status.textContent = 'Preview unavailable. Use the institutional viewer or manifest link below.';
    };
    image.src = source;
  }

  function render() {
    const entry = item();
    const localThumb = safeURL(entry.thumbnail, { external: false });
    const directImage = safeURL(entry.directImageUrl);
    const source = canvases.length ? canvases[selectedCanvas]?.source : localThumb;
    controls.replaceChildren();

    if (canvases.length > 1) {
      select.replaceChildren();
      const options = canvases.map((canvas, index) => {
        const option = el('option', '', canvas.label);
        option.value = String(index);
        return option;
      });
      options.forEach(option => select.append(option));
      select.value = String(selectedCanvas);
      controls.append(select);
    } else {
      select.replaceChildren();
    }

    const canLoad = safeURL(entry.manifest) && (entry.allowExternalManifest === true || record.allowExternalManifest === true);
    if (canLoad) {
      const load = el('button', 'facsimile-load', canvases.length ? 'Reload IIIF manifest' : 'Load from institution');
      load.type = 'button';
      load.addEventListener('click', async () => {
        const token = ++requestToken;
        load.disabled = true;
        status.hidden = false;
        status.textContent = 'Requesting manifest…';
        try {
          const response = await fetch(safeURL(entry.manifest), { mode: 'cors', credentials: 'omit', headers: { Accept: 'application/ld+json, application/json' } });
          if (!response.ok) throw new Error('Manifest request failed');
          const found = getCanvases(await response.json());
          if (!found.length) throw new Error('No supported image canvases');
          if (token !== requestToken) return;
          canvases = found;
          selectedCanvas = 0;
          render();
          status.textContent = '';
        } catch {
          if (token !== requestToken) return;
          canvases = [];
          render();
          status.hidden = false;
          status.textContent = 'The institution preview could not be loaded. The institutional viewer and manifest links remain available.';
        } finally { load.disabled = false; }
      });
      controls.append(load);
    }

    if (source) setSource(source);
    else {
      image.removeAttribute('src');
      image.hidden = true;
      status.hidden = false;
      status.textContent = 'No local preview is available. Open the facsimile at the holding institution.';
    }
    footer.replaceChildren(el('strong', '', currentLabel()));
    if (entry.credit) footer.append(el('span', 'facsimile-credit', `Credit: ${entry.credit}`));
    if (entry.reuseTerms) footer.append(el('span', 'facsimile-terms', entry.reuseTerms));
    const viewer = link('Open institutional viewer ↗', safeURL(entry.url) || safeURL(entry.viewerUrl));
    const manifestLink = link('IIIF manifest ↗', safeURL(entry.manifest));
    const direct = link('Open direct scan ↗', directImage);
    const enlarge = source && link('Enlarge preview ↗', source, 'facsimile-enlarge');
    [viewer, manifestLink, direct, enlarge].filter(Boolean).forEach(a => footer.append(a));

    rail.replaceChildren();
    entries.forEach((candidate, index) => {
      const button = el('button', `facsimile-thumb${index === selectedItem ? ' is-active' : ''}`);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(index === selectedItem));
      button.setAttribute('aria-label', `Show ${itemLabel(candidate, index)}`);
      const thumb = safeURL(candidate.thumbnail, { external: false });
      if (thumb) { const pic = el('img'); pic.src = thumb; pic.alt = ''; pic.loading = 'lazy'; button.append(pic); }
      button.append(el('span', '', itemLabel(candidate, index)));
      button.addEventListener('click', () => {
        requestToken++;
        selectedItem = index;
        selectedCanvas = 0;
        canvases = [];
        render();
      });
      rail.append(button);
    });
    chapterThumbs.forEach(entry => {
      const thumb = safeURL(entry.thumbnail || entry.url, { external: false });
      if (!thumb) return;
      const figure = el('figure', 'facsimile-chapter-thumb');
      const pic = el('img');
      pic.src = thumb;
      pic.alt = entry.label ? `Chapter image: ${entry.label}` : 'Chapter image';
      pic.loading = 'lazy';
      figure.append(pic);
      if (entry.label) figure.append(el('figcaption', '', entry.label));
      rail.append(figure);
    });
  }

  select.addEventListener('change', () => {
    selectedCanvas = Number(select.value);
    render();
  });
  render();
  return { element: root, destroy() { requestToken++; root.remove(); } };
}
