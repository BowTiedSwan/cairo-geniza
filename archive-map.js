import { renderMap } from "./map.js";

const ROLES = [
  ["origin", "Origin"],
  ["destination", "Destination"],
  ["location", "Location (PGP)"],
  ["mentioned", "Mentioned"],
  ["possibly_mentioned", "Possibly mentioned"],
  ["formerly_believed_to_be_mentioned", "Formerly believed mentioned"],
];
const EXCLUDED_BY_DEFAULT = new Set(["possibly_mentioned", "formerly_believed_to_be_mentioned"]);
const PAGE_SIZE = 25;
const stylesheetUrl = new URL("./archive-map.css", import.meta.url).href;

function installStylesheet() {
  if (document.querySelector(`link[data-archive-map-style="${stylesheetUrl}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = stylesheetUrl;
  link.dataset.archiveMapStyle = stylesheetUrl;
  document.head.append(link);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}

function normalize(value) {
  return String(value ?? "").normalize("NFKD").replace(/\p{M}+/gu, "").trim().toLocaleLowerCase();
}

function roleNames(value) {
  if (value == null) return [];
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap(item => {
    if (typeof item === "string") return [item.trim()].filter(Boolean);
    if (item && typeof item === "object") {
      const name = item.name ?? item.place ?? item.label;
      return typeof name === "string" ? [name.trim()].filter(Boolean) : [];
    }
    return [];
  });
}

function recordRoles(record) {
  const fields = record.placeRoles;
  if (!fields || typeof fields !== "object") return [];
  return ROLES.flatMap(([key]) => roleNames(fields[key]).map(name => ({ name, role: key })));
}

function dateSpan(value) {
  if (Number.isFinite(value)) return [value, value];
  if (!Array.isArray(value) || value.length < 2) return null;
  const asYear = item => typeof item === "number" ? item
    : typeof item === "string" && item.trim() ? Number(item) : NaN;
  const a = asYear(value[0]), b = asYear(value[1]);
  return Number.isFinite(a) && Number.isFinite(b) ? [Math.min(a, b), Math.max(a, b)] : null;
}

function validCoordinates(place) {
  const coords = place?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lat = Number(coords[0]), lon = Number(coords[1]);
  return Number.isFinite(lat) && Number.isFinite(lon) &&
    Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lat, lon] : null;
}

function indexAuthorities(authorities) {
  const grouped = new Map();
  for (const authority of authorities ?? []) {
    const key = normalize(authority?.name);
    if (!key) continue;
    const matches = grouped.get(key) ?? [];
    matches.push(authority);
    grouped.set(key, matches);
  }
  const unique = new Map();
  for (const [key, matches] of grouped) if (matches.length === 1) unique.set(key, matches[0]);
  return { unique, ambiguousNames: new Set([...grouped].filter(([, values]) => values.length !== 1).map(([key]) => key)) };
}

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function safeHref(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value, document.baseURI);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

function externalLink(label, href, className = "") {
  const url = safeHref(href);
  if (!url) return null;
  const anchor = el("a", className, label);
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  return anchor;
}

function dateLabel(value) {
  if (Number.isFinite(value)) return `${value} CE`;
  const span = dateSpan(value);
  return span ? (span[0] === span[1] ? `${span[0]} CE` : `${span[0]}–${span[1]} CE`) : "No machine-readable date bounds";
}

function descriptionExcerpt(value, maxLength = 260) {
  if (!value) return "";
  const parsed = new DOMParser().parseFromString(String(value), "text/html");
  parsed.querySelectorAll("script, style, noscript, template, iframe, object").forEach(node => node.remove());
  const text = cleanText(parsed.body.textContent);
  if (text.length <= maxLength) return text;
  const prefix = text.slice(0, maxLength);
  const lastSpace = prefix.lastIndexOf(" ");
  return `${prefix.slice(0, lastSpace > maxLength * 0.65 ? lastSpace : maxLength).trimEnd()}…`;
}

function evidenceLinks(record) {
  const links = [];
  const primary = externalLink("PGP record ↗", record.url || `https://geniza.princeton.edu/en/documents/${encodeURIComponent(record.id)}/`);
  if (primary) links.push(primary);

  const curated = record.curatedReaderUrl || record.readerUrl;
  const reader = externalLink("Curated reader ↗", curated);
  if (reader) links.push(reader);

  const editions = Array.isArray(record.editions) ? record.editions : [];
  const firstEdition = editions.find(item => typeof item === "string" && item.trim());
  if (firstEdition) {
    // Older catalog rows may carry an editorial anchor in the edition string.
    const parsed = new DOMParser().parseFromString(firstEdition, "text/html");
    const citedLink = parsed.querySelector("a[href]");
    const href = citedLink?.getAttribute("href");
    const link = externalLink("Edition / scholarship ↗", href);
    if (link) links.push(link);
    else links.push(el("span", "archive-map__edition", cleanText(parsed.body.textContent)));
  }
  const digitalEdition = (record.texts ?? []).find(item => item && (item.format === "html" || item.format === "txt"));
  const digitalLink = externalLink("PGP digital edition ↗", digitalEdition?.url);
  if (digitalLink) links.push(digitalLink);
  return links;
}

function makeDocumentRow(record, matches, pageNumber, pageCount) {
  const article = el("article", "archive-map__document");
  const header = el("div", "archive-map__document-head");
  const shelfmark = cleanText(record.shelfmark) || `PGPID ${record.id}`;
  const title = cleanText(record.title) || `PGPID ${record.id}`;
  header.append(el("span", "archive-map__shelfmark", shelfmark));
  if (!dateSpan(record.year)) {
    header.append(el("span", "archive-map__date archive-map__date--undated", "No machine date bounds"));
  } else {
    header.append(el("span", "archive-map__date", dateLabel(record.year)));
  }
  article.append(header, el("h3", "archive-map__document-title", title));
  if (record.type) article.append(el("p", "archive-map__document-type", cleanText(record.type)));
  const roleTerms = [...new Set(matches.map(match => ROLES.find(([key]) => key === match.role)?.[1]).filter(Boolean))];
  article.append(el("p", "archive-map__document-evidence", `PGP place-role field: ${roleTerms.join(", ")}`));
  if (!record.curatedReaderUrl && !record.readerUrl) {
    const excerpt = descriptionExcerpt(record.description);
    if (excerpt) article.append(el("p", "archive-map__description", excerpt));
  }
  const links = el("div", "archive-map__document-links");
  evidenceLinks(record).forEach(link => links.append(link));
  if (links.childElementCount) article.append(links);
  return article;
}

/**
 * Mount the wider documentary map. Only exact, unique matches against PGP's
 * canonical place names are mapped; place variants and flat legacy `places`
 * values are intentionally not used as typed evidence.
 *
 * @param {Element} container
 * @param {{records?: Array<object>}} options
 * @returns {Promise<HTMLElement>}
 */
export async function renderArchiveMap(container, { records } = {}) {
  if (!(container instanceof Element)) throw new TypeError("renderArchiveMap requires a DOM Element.");
  installStylesheet();

  let authorities = [];
  try {
    const response = await fetch(new URL("./data/authorities-places.json", import.meta.url));
    if (!response.ok) throw new Error(`Authority data request failed (${response.status}).`);
    authorities = await response.json();
  } catch (error) {
    const failure = el("p", "archive-map__error", `The place authority index could not be loaded. ${error.message}`);
    container.replaceChildren(failure);
    return failure;
  }

  const authorityIndex = indexAuthorities(authorities);
  const rawRecords = Array.isArray(records) ? records : [];
  const noMachineDateIds = new Set(rawRecords
    .filter(record => !dateSpan(record.year))
    .map(record => String(record.id)));
  const matchedByPlace = new Map();
  let roleEvidenceCount = 0;
  let ambiguousMentionCount = 0;
  for (const record of rawRecords) {
    const evidence = recordRoles(record);
    roleEvidenceCount += evidence.length;
    for (const item of evidence) {
      const key = normalize(item.name);
      if (authorityIndex.ambiguousNames.has(key)) {
        ambiguousMentionCount++;
        continue;
      }
      const place = authorityIndex.unique.get(key);
      if (!place || !validCoordinates(place)) continue;
      const matches = matchedByPlace.get(place.id) ?? { place, documents: new Map() };
      const documentMatches = matches.documents.get(String(record.id)) ?? { record, roles: [] };
      if (!documentMatches.roles.some(role => role.role === item.role && normalize(role.name) === key)) {
        documentMatches.roles.push(item);
      }
      matches.documents.set(String(record.id), documentMatches);
      matchedByPlace.set(place.id, matches);
    }
  }
  const defaultEligibleIds = new Set();
  for (const group of matchedByPlace.values()) {
    for (const { record, roles } of group.documents.values()) {
      if (roles.some(item => !EXCLUDED_BY_DEFAULT.has(item.role))) defaultEligibleIds.add(String(record.id));
    }
  }

  const topics = [...new Set(rawRecords.flatMap(record => Array.isArray(record.topics) ? record.topics : []))]
    .map(cleanText).filter(Boolean).sort((a, b) => a.localeCompare(b));
  const types = [...new Set(rawRecords.map(record => cleanText(record.type)).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  const shell = el("section", "archive-map");
  shell.setAttribute("aria-label", "Wider documentary map");
  const intro = el("header", "archive-map__intro");
  intro.append(
    el("span", "archive-map__eyebrow", "PGP DOCUMENTARY MAP"),
    el("h2", "", "Places named in the records"),
    el("p", "", "A marker is one PGP gazetteer target, not one document or a claim that the document was written there. Click a target to browse matching records."),
  );
  shell.append(intro);

  const filterForm = el("form", "archive-map__filters");
  filterForm.addEventListener("submit", event => event.preventDefault());
  const typeSelect = el("select", "archive-map__select");
  typeSelect.setAttribute("aria-label", "Filter by document type");
  typeSelect.append(new Option("All document types", ""));
  types.forEach(type => typeSelect.append(new Option(type, type)));
  const topicSelect = el("select", "archive-map__select");
  topicSelect.setAttribute("aria-label", "Filter by topic");
  topicSelect.append(new Option("All topics", ""));
  topics.forEach(topic => topicSelect.append(new Option(topic, topic)));
  const typeLabel = el("label", "archive-map__filter-control", "Document type");
  typeLabel.append(typeSelect);
  const topicLabel = el("label", "archive-map__filter-control", "Topic");
  topicLabel.append(topicSelect);
  filterForm.append(typeLabel, topicLabel);

  const roleField = el("fieldset", "archive-map__role-field");
  roleField.append(el("legend", "", "Place role"));
  const roleInputs = new Map();
  ROLES.forEach(([key, label]) => {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = key;
    input.checked = !EXCLUDED_BY_DEFAULT.has(key);
    input.dataset.archiveRole = key;
    roleInputs.set(key, input);
    const wrapper = el("label", "archive-map__role-option");
    wrapper.append(input, el("span", "", label));
    roleField.append(wrapper);
  });
  filterForm.append(roleField);

  const dateField = el("fieldset", "archive-map__date-field");
  dateField.append(el("legend", "", "Writing date · CE"));
  const dateStart = document.createElement("input");
  dateStart.type = "number";
  dateStart.placeholder = "From";
  dateStart.setAttribute("aria-label", "Writing date from year CE");
  const dateEnd = document.createElement("input");
  dateEnd.type = "number";
  dateEnd.placeholder = "To";
  dateEnd.setAttribute("aria-label", "Writing date to year CE");
  const dateInputs = el("div", "archive-map__date-inputs");
  dateInputs.append(dateStart, dateEnd);
  const undatedLabel = el("label", "archive-map__undated");
  const includeUndated = document.createElement("input");
  includeUndated.type = "checkbox";
  includeUndated.checked = false;
  undatedLabel.append(includeUndated, el("span", "", "Include records without machine date bounds"));
  dateField.append(dateInputs, undatedLabel);
  filterForm.append(dateField);
  shell.append(filterForm);

  const metrics = el("div", "archive-map__metrics");
  metrics.setAttribute("aria-live", "polite");
  const placePickerLabel = el("label", "archive-map__place-picker", "Jump to a place with matching documents");
  const placePicker = document.createElement("select");
  placePicker.setAttribute("aria-label", "Choose a mapped gazetteer place");
  placePicker.append(new Option("Select a mapped place…", ""));
  placePickerLabel.append(placePicker);
  const mapLayout = el("div", "archive-map__layout");
  const mapHost = el("div", "archive-map__map-host");
  mapHost.setAttribute("aria-label", "Map of matched PGP gazetteer targets");
  const listPanel = el("section", "archive-map__list");
  listPanel.setAttribute("aria-label", "Documents at selected place");
  listPanel.append(el("div", "archive-map__list-empty", "Select a mapped place to see its documents."));
  mapLayout.append(mapHost, listPanel);
  shell.append(metrics, placePickerLabel, mapLayout);
  container.replaceChildren(shell);

  const placeQuery = new URLSearchParams(location.hash.split('?')[1]).get('place');
  let activePlaceId = [...matchedByPlace].find(([,group])=>group.place.name===(placeQuery||'Fustat'))?.[0]??null;
  let renderToken = 0;
  let page = 1;
  let filteredPlaces = [];
  let filteredDocs = new Map();

  function getFilters() {
    let start = dateStart.value === "" ? null : Number(dateStart.value);
    let end = dateEnd.value === "" ? null : Number(dateEnd.value);
    if (start != null && !Number.isFinite(start)) start = null;
    if (end != null && !Number.isFinite(end)) end = null;
    if (start != null && end != null && start > end) [start, end] = [end, start];
    return {
      type: typeSelect.value,
      topic: topicSelect.value,
      roles: new Set([...roleInputs].filter(([, input]) => input.checked).map(([key]) => key)),
      start,
      end,
      dateActive: dateStart.value !== "" || dateEnd.value !== "",
      includeUndated: includeUndated.checked,
    };
  }

  function matchingDocuments(filters) {
    const matching = new Map();
    for (const [placeId, group] of matchedByPlace) {
      const docs = [];
      for (const { record, roles } of group.documents.values()) {
        if (filters.type && record.type !== filters.type) continue;
        if (filters.topic && !(record.topics ?? []).includes(filters.topic)) continue;
        const roleMatches = roles.filter(item => filters.roles.has(item.role));
        if (!roleMatches.length) continue;
        if (filters.dateActive) {
          const span = dateSpan(record.year);
          if (!span) {
            if (!filters.includeUndated) continue;
          } else if ((filters.start != null && span[1] < filters.start) ||
                     (filters.end != null && span[0] > filters.end)) continue;
        }
        docs.push({ record, roles: roleMatches });
      }
      if (docs.length) {
        docs.sort((a, b) => {
          const ad = dateSpan(a.record.year), bd = dateSpan(b.record.year);
          return (ad?.[0] ?? Infinity) - (bd?.[0] ?? Infinity) ||
            cleanText(a.record.shelfmark).localeCompare(cleanText(b.record.shelfmark)) ||
            String(a.record.id).localeCompare(String(b.record.id), undefined, { numeric: true });
        });
        matching.set(placeId, docs);
      }
    }
    return matching;
  }

  function renderSelectedList() {
    if (!activePlaceId || !filteredDocs.has(activePlaceId)) {
      listPanel.replaceChildren(
        el("div", "archive-map__list-empty", "Select a mapped place to see its documents. Filtered-out places have no current matches."),
      );
      return;
    }
    const group = matchedByPlace.get(activePlaceId);
    const docs = filteredDocs.get(activePlaceId) ?? [];
    const maxPage = Math.max(1, Math.ceil(docs.length / PAGE_SIZE));
    page = Math.min(page, maxPage);
    const start = (page - 1) * PAGE_SIZE;
    const heading = el("header", "archive-map__list-head");
    heading.append(
      el("span", "archive-map__eyebrow", "GAZETTEER TARGET"),
      el("h3", "", `Browse documents at ${group.place.name}`),
      el("p", "", `${docs.length.toLocaleString()} matching documents in this filtered view. This is a named-place match, not a claim of presence at precise coordinates.`),
    );
    const rows = el("div", "archive-map__document-list");
    docs.slice(start, start + PAGE_SIZE).forEach(({ record, roles }) => rows.append(makeDocumentRow(record, roles, page, maxPage)));
    const pagination = el("nav", "archive-map__pagination");
    pagination.setAttribute("aria-label", "Document result pages");
    const prev = document.createElement("button");
    prev.type = "button";
    prev.textContent = "← Previous";
    prev.disabled = page <= 1;
    prev.addEventListener("click", () => { page--; renderSelectedList(); });
    const next = document.createElement("button");
    next.type = "button";
    next.textContent = "Next →";
    next.disabled = page >= maxPage;
    next.addEventListener("click", () => { page++; renderSelectedList(); });
    pagination.append(prev, el("span", "", `Page ${page} of ${maxPage}`), next);
    listPanel.replaceChildren(heading, rows, pagination);
    rows.scrollTop = 0;
  }

  async function update() {
    const token = ++renderToken;
    const filters = getFilters();
    filteredDocs = matchingDocuments(filters);
    filteredPlaces = [...filteredDocs.keys()]
      .map(id => matchedByPlace.get(id).place)
      .sort((a, b) => a.name.localeCompare(b.name));
    if (activePlaceId && !filteredDocs.has(activePlaceId)) activePlaceId = null;
    page = 1;

    const mappedIds = new Set([...filteredDocs.values()].flatMap(docs => docs.map(item => String(item.record.id))));
    const filteredNoBoundsIds = new Set([...filteredDocs.values()].flat()
      .filter(item => !dateSpan(item.record.year)).map(item => String(item.record.id)));
    let excludedNoBounds = new Set();
    if (filters.dateActive && !filters.includeUndated) {
      const beforeDate = matchingDocuments({ ...filters, dateActive: false, includeUndated: true });
      excludedNoBounds = new Set([...beforeDate.values()].flat()
        .filter(item => !dateSpan(item.record.year)).map(item => String(item.record.id)));
    }
    const includedCountLabel = `${filteredNoBoundsIds.size.toLocaleString()} matching record${filteredNoBoundsIds.size === 1 ? "" : "s"} without machine-readable date bounds`;
    const excludedCountLabel = `${excludedNoBounds.size.toLocaleString()} matching record${excludedNoBounds.size === 1 ? "" : "s"} without machine-readable date bounds`;
    metrics.replaceChildren(
      el("strong", "", `${defaultEligibleIds.size.toLocaleString()} eligible`),
      el("span", "", `of ${rawRecords.length.toLocaleString()} catalog records · ${mappedIds.size.toLocaleString()} mapped after filters · ${filteredPlaces.length.toLocaleString()} gazetteer targets`),
      el("span", "archive-map__metric-note", filters.dateActive
        ? `${filters.includeUndated ? includedCountLabel + " included" : excludedCountLabel + " excluded"}; records lacking a usable bound are not necessarily historically undated. Date ranges overlap inclusively.`
        : `${noMachineDateIds.size.toLocaleString()} catalog records lack machine-readable date bounds; that does not mean they are historically undated.`),
    );
    placePicker.replaceChildren(new Option("Select a mapped place…", ""));
    filteredPlaces.forEach(place => {
      const option = new Option(`${place.name} · ${(filteredDocs.get(place.id) ?? []).length.toLocaleString()}`, place.id);
      placePicker.append(option);
    });
    placePicker.value = activePlaceId && filteredDocs.has(activePlaceId) ? activePlaceId : "";
    mapHost.replaceChildren();
    const mapRecords = filteredPlaces.map(place => ({
      id: `authority:${place.id}`,
      count: filteredDocs.get(place.id)?.length||0,
      title: `Browse documents at ${place.name}`,
      places: [{ name: place.name, lat: validCoordinates(place)[0], lon: validCoordinates(place)[1] }],
    }));
    try {
      await renderMap(mapHost, mapRecords, {
        targetsOnly: true,
        selectedId: activePlaceId ? `authority:${activePlaceId}` : null,
        onSelect: pseudoId => {
          if (token !== renderToken) return;
          activePlaceId = String(pseudoId).replace(/^authority:/, "");
          mapHost.querySelector(".geniza-map__choice")?.remove();
          placePicker.value = activePlaceId;
          page = 1;
          renderSelectedList();
          if(innerWidth<=920) listPanel.scrollIntoView({block:'start'});
        },
      });
    } catch (error) {
      if (token !== renderToken) return;
      mapHost.replaceChildren(el("p", "archive-map__error", `The map could not be drawn. ${error.message}`));
    }
    if (token !== renderToken) return;
    renderSelectedList();
    const note = el("p", "archive-map__honesty", `${roleEvidenceCount.toLocaleString()} role-labelled place mentions scanned · ${ambiguousMentionCount.toLocaleString()} ambiguous canonical authority-name matches withheld · unmatched or unlocated names are not mapped. Every dot is one gazetteer target.`);
    mapLayout.after(note);
    shell.querySelectorAll('.archive-map__honesty').forEach(n=>{if(n!==note)n.remove()});
  }

  filterForm.addEventListener("change", update);
  placePicker.addEventListener("change", () => {
    activePlaceId = placePicker.value || null;
    mapHost.querySelector('.geniza-map')?.selectAnchor?.(`authority:${activePlaceId}`,true);
    page = 1;
    renderSelectedList();
  });
  await update();
  if(placeQuery&&activePlaceId)mapHost.querySelector('.geniza-map')?.selectAnchor?.(`authority:${activePlaceId}`,true);
  return shell;
}
