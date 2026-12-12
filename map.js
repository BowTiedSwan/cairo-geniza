const LAND_URL = new URL("./assets/geography-land.geojson", import.meta.url);
const NS = "http://www.w3.org/2000/svg";
const COLORS = {
  sea: "#b9d1c9",
  land: "#eee4ca",
  ink: "#252e2b",
  red: "#ad4938",
  muted: "#68756d",
};

let landPromise;
let riverPromise;
function landData() {
  return (landPromise ??= fetch(LAND_URL).then((r) => {
    if (!r.ok) throw new Error("Unable to load local Natural Earth geography.");
    return r.json();
  }));
}

function svg(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function wrapLon(lon, center) {
  let x = lon;
  while (x - center > 180) x -= 360;
  while (x - center < -180) x += 360;
  return x;
}

function getPlaces(records) {
  return records.flatMap((record) =>
    (record.places ?? []).flatMap((place) => {
      if (place.lat == null || place.lon == null || place.lat === "" || place.lon === "") return [];
      const lat = Number(place.lat), lon = Number(place.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return [];
      return [{ record, place, lat, lon }];
    }),
  );
}

function boundsFor(places) {
  if (!places.length) return { west: 25, east: 55, south: 10, north: 42 };
  const lons = places.map((p) => p.lon).sort((a, b) => a - b);
  let west = lons[0], east = lons.at(-1);
  // Use the narrow side of the antimeridian when points span it.
  if (east - west > 180) {
    const shifted = lons.map((x) => x < 0 ? x + 360 : x).sort((a, b) => a - b);
    west = shifted[0]; east = shifted.at(-1);
    if (west > 180) west -= 360;
    if (east > 180) east -= 360;
    if (east < west) east += 360;
  }
  const south = Math.min(...places.map((p) => p.lat));
  const north = Math.max(...places.map((p) => p.lat));
  const lonPad = Math.max(2.4, (east - west) * 0.10);
  const latPad = Math.max(1.7, (north - south) * 0.09);
  return {
    west: west - lonPad, east: east + lonPad,
    south: Math.max(-80, south - latPad), north: Math.min(84, north + latPad),
  };
}

function geoPath(geometry, project, width) {
  const parts = [];
  const ringPath = (ring) => {
    let d = "", previousX = null, broken = false;
    for (const [lon, lat] of ring) {
      const [x, y] = project(lon, lat);
      if (previousX !== null && Math.abs(x - previousX) > width * .55) {
        d += "Z"; broken = true;
      }
      d += `${previousX !== null && Math.abs(x - previousX) <= width * .55 ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
      previousX = x;
    }
    return d + (broken ? "" : "Z");
  };
  const polygon = (rings) => rings.map(ringPath).join("");
  if (geometry.type === "Polygon") parts.push(polygon(geometry.coordinates));
  else if (geometry.type === "MultiPolygon") geometry.coordinates.forEach((p) => parts.push(polygon(p)));
  return parts.join("");
}

/**
 * Draw a local, interactive atlas map of the supplied records' place mentions.
 * The container should have a definite height. Call again when records/filter
 * state changes; onSelect receives the record id.
 */
export async function renderMap(container, records, { onSelect, selectedId, targetsOnly=false } = {}) {
  if (!container) throw new TypeError("renderMap requires a container element.");
  const places = getPlaces(records ?? []);
  const bounds = boundsFor(places);
  const midLon = (bounds.west + bounds.east) / 2;
  const midLat = (bounds.south + bounds.north) / 2;
  // Equirectangular projection with latitude correction, suitable for regional atlas views.
  const cosLat = Math.max(0.35, Math.cos(midLat * Math.PI / 180));
  const width = Math.max(1, (bounds.east - bounds.west) * cosLat);
  const height = Math.max(1, bounds.north - bounds.south);
  const rect = container.getBoundingClientRect();
  const aspect = Math.max(.45, Math.min(4, rect.width > 0 && rect.height > 0 ? rect.width / rect.height : 2.25));
  const spanW = width * 1.14, spanH = height * 1.14;
  const viewW = Math.max(spanW, spanH * aspect);
  const viewH = viewW / aspect;
  const box = { x: -viewW / 2, y: -viewH / 2, w: viewW, h: viewH };
  const screenUnit = box.w / Math.max(1, rect.width || 900);
  const project = (lon, lat) => [
    (wrapLon(lon, midLon) - midLon) * cosLat,
    midLat - lat,
  ];

  const root = document.createElement("section");
  root.className = targetsOnly?"geniza-map is-corpus":"geniza-map";
  root.setAttribute("aria-label", "Interactive map of document place mentions");
  const svgEl = svg("svg", {
    viewBox: `${box.x} ${box.y} ${box.w} ${box.h}`,
    role: "group",
    "aria-label": "Map. Use plus and minus to zoom; select a numbered place to open its document.",
    preserveAspectRatio: "xMidYMid meet",
  });
  svgEl.classList.add("geniza-map__canvas");
  svgEl.append(svg("rect", { x: box.x, y: box.y, width: box.w, height: box.h, fill: COLORS.sea }));

  // Fine graticule: quiet reference marks, not implied borders or routes.
  const grid = svg("g", { class: "geniza-map__grid", "aria-hidden": "true" });
  const lonStep = width > 100 ? 20 : width > 38 ? 10 : 5;
  const latStep = height > 80 ? 20 : height > 35 ? 10 : 5;
  for (let lon = Math.ceil(bounds.west / lonStep) * lonStep; lon <= bounds.east; lon += lonStep) {
    const x = project(lon, midLat)[0];
    grid.append(svg("path", { d: `M${x} ${box.y - 2}V${box.y + box.h + 2}` }));
  }
  for (let lat = Math.ceil(bounds.south / latStep) * latStep; lat <= bounds.north; lat += latStep) {
    const y = project(midLon, lat)[1];
    grid.append(svg("path", { d: `M${box.x - 2} ${y}H${box.x + box.w + 2}` }));
  }
  svgEl.append(grid);
  const graticuleLabels = svg("g", { class: "geniza-map__graticule-labels", "aria-hidden": "true" });
  for (let lon = Math.ceil(bounds.west / lonStep) * lonStep; lon <= bounds.east; lon += lonStep) {
    const [x] = project(lon, midLat);
    const t = svg("text", { x, y: box.y + box.h - 1.8, "text-anchor": "middle", "font-size": 9 * screenUnit });
    t.textContent = `${Math.abs(lon)}°${lon < 0 ? "W" : "E"}`;
    graticuleLabels.append(t);
  }
  for (let lat = Math.ceil(bounds.south / latStep) * latStep; lat <= bounds.north; lat += latStep) {
    const [, y] = project(midLon, lat);
    const t = svg("text", { x: box.x + 1.8, y: y - 1.2, "text-anchor": "start", "font-size": 9 * screenUnit });
    t.textContent = `${Math.abs(lat)}°${lat < 0 ? "S" : "N"}`;
    graticuleLabels.append(t);
  }
  svgEl.append(graticuleLabels);

  const geography = svg("g", { class: "geniza-map__land", "aria-label": "Natural Earth land outlines" });
  try {
    const data = await landData();
    for (const feature of data.features) {
      const path = geoPath(feature.geometry, project, 360 * cosLat);
      if (path) geography.append(svg("path", { d: path, "fill-rule": "evenodd" }));
    }
  } catch (error) {
    console.warn(error);
    root.classList.add("geniza-map--geography-error");
  }
  svgEl.append(geography);
  if(targetsOnly){
    const [x,y]=project(-67.5,82);
    svgEl.append(svg('image',{href:'assets/world.webp',x,y,width:247.5*cosLat,height:147,preserveAspectRatio:'none','pointer-events':'none'}));
  }

  try{
    const rivers=await (riverPromise??=fetch(new URL("./assets/geography-rivers.geojson",import.meta.url)).then(r=>r.json()));
    const layer=svg("g",{class:"geniza-map__rivers","aria-hidden":"true"});
    for(const f of rivers.features){
      const g=f.geometry,lines=g.type==="LineString"?[g.coordinates]:g.coordinates;
      const d=lines.map(points=>points.map(([lon,lat],i)=>{const [x,y]=project(lon,lat);return `${i?'L':'M'}${x.toFixed(3)},${y.toFixed(3)}`}).join('')).join('');
      layer.append(svg("path",{d}));
    }
    svgEl.append(layer);
  }catch{/* Land and evidence remain usable without the river overlay. */}
  // Subtle engraved coast edge and chart marginalia.
  const frame = svg("rect", { x: box.x, y: box.y, width: box.w, height: box.h, class: "geniza-map__frame", "aria-hidden": "true" });
  svgEl.append(frame);
  const compass = svg("g", {
    class: "geniza-map__compass",
    transform: `translate(${box.x + 18 * screenUnit} ${box.y + 54 * screenUnit}) scale(${screenUnit})`,
    "aria-label": "North",
  });
  compass.append(svg("path", { d: "M0 10L4 0L8 10L4 7Z", class: "geniza-map__north" }));
  const northText = svg("text", { x: 4, y: -2, "text-anchor": "middle" });
  northText.textContent = "N";
  compass.append(northText);
  svgEl.append(compass);
  const scaleLength = 100 / 111;
  const scaleBar = svg("g", {
    class: "geniza-map__scale",
    transform: `translate(${box.x + box.w - 100 * screenUnit - scaleLength} ${box.y + 26 * screenUnit})`,
    "aria-hidden": "true",
  });
  scaleBar.append(svg("path", { d: `M0 0H${scaleLength} M0 ${-3*screenUnit}V${3*screenUnit} M${scaleLength} ${-3*screenUnit}V${3*screenUnit}` }));
  const scaleText = svg("text", { x: scaleLength / 2, y: -5*screenUnit, "text-anchor": "middle", "font-size": 9 * screenUnit });
  scaleText.textContent = "100 km";
  scaleBar.append(scaleText);
  svgEl.append(scaleBar);
  const grouped = new Map();
  places.forEach((item) => {
    // Rounding differences between editions should not split the same named city.
    const key = `${item.place.name}|${item.lat.toFixed(2)},${item.lon.toFixed(2)}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  });
  const marks = svg("g", { class: "geniza-map__marks" });
  const seaLabels = svg("g", { class: "geniza-map__sea-labels", "aria-hidden": "true" });
  for (const [name, lon, lat] of [
    ["MEDITERRANEAN SEA", 29, 34],
    ["RED SEA", 38, 21],
    ["BLACK SEA", 35, 43],
    ["ARABIAN SEA", 59, 16],
  ]) {
    if (lon < bounds.west || lon > bounds.east || lat < bounds.south || lat > bounds.north) continue;
    const [x, y] = project(lon, lat);
    const t = svg("text", { x, y, class: "geniza-map__sea-label", "text-anchor": "middle", "font-size": 11 * screenUnit });
    t.textContent = name;
    seaLabels.append(t);
  }
  svgEl.append(seaLabels);
  const regionLabels=svg("g",{class:"geniza-map__region-labels","aria-hidden":"true"});
  for(const [name,lon,lat] of [["EGYPT",27.5,26.8],["ARABIA",44.7,26.5],["ANATOLIA",33.2,38.8],["MAGHREB",2.5,31.9]]){
    const [x,y]=project(lon,lat);
    if(x>box.x+box.w*.08&&x<box.x+box.w*.92&&y>box.y+box.h*.11&&y<box.y+box.h*.92){
      const t=svg("text",{x,y,"font-size":10.5*screenUnit,"letter-spacing":2*screenUnit,"text-anchor":"middle"});t.textContent=name;regionLabels.append(t)
    }
  }
  svgEl.append(regionLabels);
  const occupied = [];
  const markerScale = screenUnit;
  const groups=[...grouped.values()];
  if(targetsOnly)groups.sort((a,b)=>a[0].record.count-b[0].record.count);
  const anchors=[];
  groups.forEach((items, index) => {
    const [x, y] = project(items[0].lon, items[0].lat);
    const sx = (x - box.x) / box.w * (rect.width || 900);
    const sy = (y - box.y) / box.h * (rect.height || 400);
    const label = items[0].place.name || "Unspecified place";
    const labelWidth = Math.max(40, Math.min(190, label.length * 6.4 + 8));
    const candidates = [
      { dx: 13, dy: -7, anchor: "start" },
      { dx: 13, dy: 16, anchor: "start" },
      { dx: -13, dy: -7, anchor: "end" },
      { dx: -13, dy: 16, anchor: "end" },
      { dx: 0, dy: -24, anchor: "middle" },
    ];
    let chosen;
    for (const c of candidates) {
      const left = c.anchor === "end" ? sx - labelWidth - 14 : c.anchor === "middle" ? sx - labelWidth / 2 : sx + 14;
      const top = sy + c.dy - 11;
      const candidate = { left, right: left + labelWidth, top, bottom: top + 15 };
      if (candidate.left > 4 && candidate.right < (rect.width || 900) - 4 &&
          candidate.top > 4 && candidate.bottom < (rect.height || 400) - 28 &&
          occupied.every((o) => candidate.right + 4 < o.left || candidate.left - 4 > o.right || candidate.bottom + 3 < o.top || candidate.top - 3 > o.bottom)) {
        chosen = { ...c, box: candidate };
        occupied.push(candidate);
        break;
      }
    }
    const marker = svg("g", { transform: `translate(${x} ${y}) scale(${markerScale})` });
    const group = svg("g", {
      class: `geniza-map__marker${items.some((i) => i.record.id === selectedId) ? " is-selected" : ""}`,
      tabindex: "0",
      role: "button",
      "aria-label": targetsOnly?`Browse documents at ${items[0].place.name}`:`${index + 1}. ${items[0].place.name}; ${items.length} ${items.length === 1 ? "document" : "documents"}`,
    });
    const count=items[0].record.count||1;
    const radius=targetsOnly?1.8+Math.log10(count)*1.25:6.2;
    group.append(svg("circle", { class: "geniza-map__halo", r: targetsOnly?radius+1:9 }));
    group.append(svg("circle", { class: "geniza-map__dot", r: radius }));
    const text = svg("text", { x: 0, y: 3, "text-anchor": "middle", class: "geniza-map__number", "font-size": 8 });
    text.textContent = String(index + 1);
    if(!targetsOnly)group.append(text);
    const select = () => {
      if(!targetsOnly||items.length!==1)return showPlaceChoice(container,items,onSelect);
      marks.querySelector('.is-selected')?.classList.remove('is-selected');
      group.classList.add('is-selected');marks.append(marker);onSelect?.(items[0].record.id);
    };
    group.addEventListener("click", select);
    group.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(); }
    });
    const title = svg("title");
    title.textContent = targetsOnly?`${label} · ${count} documents`:`${items[0].place.name} · ${items.length} ${items.length === 1 ? "record" : "records"}`;
    group.append(title);
    marker.append(group);
    if(targetsOnly){
      anchors.push({marker,group,x,y,id:items[0].record.id});
      const tip=svg('text',{class:'corpus-tip',y:-12,'text-anchor':'middle','font-size':13});
      tip.textContent=`${label} · ${count}`;
      marker.append(tip);
      group.addEventListener('pointerenter',()=>{if(marks.lastElementChild!==marker)marks.append(marker)});
    }
    if (chosen&&!targetsOnly) {
      const tx = x + chosen.dx * markerScale, ty = y + chosen.dy * markerScale;
      marks.append(svg("path", {
        d: `M${x + Math.sign(chosen.dx) * 7 * markerScale} ${y}L${tx} ${ty}`,
        class: "geniza-map__leader",
      }));
      const placeLabel = svg("text", {
        x: tx, y: ty, "text-anchor": chosen.anchor, class: "geniza-map__place-label", "font-size": 12 * markerScale,"stroke-width":2.5*markerScale,
      });
      placeLabel.textContent = label;
      placeLabel.addEventListener("click",select);
      marks.append(placeLabel);
    }
    marks.append(marker);
  });
  svgEl.append(marks);
  if(targetsOnly){
    const updateScale=()=>{
      const width=Number(svgEl.getAttribute('viewBox').split(' ')[2]);
      for(const a of anchors)a.marker.setAttribute('transform',`translate(${a.x} ${a.y}) scale(${screenUnit*width/box.w})`);
    };
    new MutationObserver(updateScale).observe(svgEl,{attributes:true,attributeFilter:['viewBox']});
    const selectAnchor=(id,focus)=>{
      const a=anchors.find(a=>a.id===id);
      marks.querySelector('.is-selected')?.classList.remove('is-selected');
      if(!a)return;
      a.group.classList.add('is-selected');marks.append(a.marker);
      if(focus)svgEl.setAttribute('viewBox',`${a.x-box.w/12} ${a.y-box.h/12} ${box.w/6} ${box.h/6}`);
    };
    root.selectAnchor=selectAnchor;
    selectAnchor(selectedId,false);
  }
  root.append(svgEl);

  const tools = document.createElement("div");
  tools.className = "geniza-map__tools";
  tools.setAttribute("aria-label", "Map controls");
  const resetView = () => svgEl.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);
  const zoom = (factor) => {
    const [x, y, w, h] = svgEl.getAttribute("viewBox").split(/\s+/).map(Number);
    const nw = Math.max(box.w * (targetsOnly?.009:0.45), Math.min(box.w * (targetsOnly?1.25:5), w * factor));
    const nh = nw * box.h / box.w;
    svgEl.setAttribute("viewBox", `${x + (w - nw) / 2} ${y + (h - nh) / 2} ${nw} ${nh}`);
  };
  // Pan after zooming, including with a keyboard. Leave touch scrolling native.
  svgEl.setAttribute("tabindex","0");
  svgEl.setAttribute("aria-label","Geographic map. Select a place for evidence. Use the controls to zoom, arrow keys or mouse drag to pan, and Home to reset.");
  const pan=(fx,fy)=>{const [x,y,w,h]=svgEl.getAttribute("viewBox").split(/\s+/).map(Number);svgEl.setAttribute("viewBox",`${x+fx*w} ${y+fy*h} ${w} ${h}`)};
  svgEl.addEventListener("keydown",ev=>{
    const arrows={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};
    if(arrows[ev.key]){ev.preventDefault();pan(...arrows[ev.key])}
    else if(ev.key==="Home"){ev.preventDefault();resetView()}
    else if(ev.key==="+"||ev.key==="="||ev.key==="-"){ev.preventDefault();zoom(ev.key==="-"?1.28:.78)}
  });
  let drag=null;
  svgEl.addEventListener("pointerdown",ev=>{
    if((ev.pointerType!=="mouse"&&!targetsOnly)||ev.button!==0||ev.target.closest(".geniza-map__marker,.geniza-map__place-label"))return;
    drag=[ev.clientX,ev.clientY];svgEl.setPointerCapture(ev.pointerId);
  });
  svgEl.addEventListener("pointermove",ev=>{if(!drag)return;const b=svgEl.getBoundingClientRect();pan((drag[0]-ev.clientX)/b.width,(drag[1]-ev.clientY)/b.height);drag=[ev.clientX,ev.clientY]});
  svgEl.addEventListener("lostpointercapture",()=>{drag=null});
  for (const [label, name, action] of [
    ["+", "Zoom in", () => zoom(targetsOnly?.62:.78)],
    ["−", "Zoom out", () => zoom(targetsOnly?1.62:1.28)],
    ["↺", "Reset map view", resetView],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "geniza-map__control";
    button.setAttribute("aria-label", name);
    button.title = name;
    button.textContent = label;
    button.addEventListener("click", action);
    tools.append(button);
  }
  root.append(tools);
  if (grouped.size) {
    const index = document.createElement("details");
    index.className = "geniza-map__index";
    const summary = document.createElement("summary");
    summary.textContent = "Place index";
    index.append(summary);
    const list = document.createElement("ol");
    [...grouped.values()].forEach((items, i) => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${items[0].place.name || "Unspecified place"}${items.length > 1 ? ` · ${items.length} records` : ""}`;
      button.setAttribute("aria-label", `Location ${i + 1}: ${button.textContent}`);
      button.addEventListener("click", () => {if(targetsOnly&&items.length===1){index.open=false;root.selectAnchor(items[0].record.id,true);onSelect?.(items[0].record.id)}else showPlaceChoice(container,items,onSelect)});
      li.value = i + 1;
      li.append(button);
      list.append(li);
    });
    index.append(list);
    root.append(index);
  }
  const attribution = document.createElement("p");
  attribution.className = "geniza-map__attribution";
  attribution.innerHTML = `${targetsOnly?'<a href="#sources">Mapzen terrain</a> · ':'Coastlines &amp; land · '}<a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>`;
  root.append(attribution);
  const note = document.createElement("p");
  note.className = "geniza-map__note";
  note.textContent = targetsOnly?`${grouped.size} gazetteer locations`:(places.length ? `${places.length} place mention${places.length === 1 ? "" : "s"} · ${grouped.size} mapped location${grouped.size === 1 ? "" : "s"}` : "No geocoded place mentions in these records");
  root.append(note);
  container.replaceChildren(root);
  return root;
}

function showPlaceChoice(container, items, onSelect) {
  const prior = container.querySelector(".geniza-map__choice");
  prior?.remove();
  const previous = document.activeElement;
  const panel = document.createElement("div");
  panel.className = "geniza-map__choice";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", `Documents mentioning ${items[0].place.name}`);
  const heading = document.createElement("strong");
  heading.textContent = items[0].place.name;
  panel.append(heading);
  items.forEach(({ record, place }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "geniza-map__record";
    button.textContent = record.title || record.id;
    const role = place.role ? ` · ${place.role}` : "";
    if(place.role){const evidence=document.createElement("small");evidence.textContent=place.role;button.append(evidence)}
    button.setAttribute("aria-label", `${record.title || record.id}${role}`);
    button.addEventListener("click", () => onSelect?.(record.id));
    panel.append(button);
  });
  const close = document.createElement("button");
  close.type = "button";
  close.className = "geniza-map__close";
  close.setAttribute("aria-label", "Close place records");
  close.textContent = "×";
  const dismiss = () => { panel.remove(); if(previous instanceof Element && previous.isConnected)previous.focus() };
  close.addEventListener("click", dismiss);
  panel.addEventListener("keydown",ev=>{if(ev.key==="Escape"){ev.preventDefault();dismiss()}});
  panel.append(close);
  container.querySelector(".geniza-map")?.append(panel);
  panel.querySelector("button")?.focus();
}
