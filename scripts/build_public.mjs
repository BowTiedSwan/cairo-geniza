// Only these atlas resources belong on the public web. Private research
// materials and offline readers are managed separately from the static site.
import { copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const out = resolve(root, "dist");
const files = [
  "index.html", "style.css", "app.js", "archive-map.css", "archive-map.js",
  "corpus.js", "discovery.js", "document-desk.js", "facsimile.css",
  "facsimile.js", "map.css", "map.js", "reports/guide.html",
  "atlas.css", "plate.js", "terrain.js", "time.js", "interior.js", "interiors.css", "search.js", "search.css",
  "assets/geniza-atlas.jpg", "assets/dhow.svg", "assets/grain.png", "assets/world.webp", "assets/relief.webp", "assets/overview.webp",
  "assets/relief-height.png", "assets/overview-height.png",
  ...["fustat","alexandria","antioch","jerusalem","town","port"].map(city=>`assets/cities/${city}.svg`),
  ...["dm-sans","dm-sans-ext","instrument-serif","instrument-serif-italic","instrument-serif-ext","instrument-serif-ext-italic"].map(f=>`assets/fonts/${f}.woff2`),
  "assets/fonts/dmsans-OFL.txt", "assets/fonts/instrumentserif-OFL.txt",
  "assets/mark.svg", "assets/geography-land.geojson", "assets/geography-rivers.geojson",
  "assets/geography-README.txt", "assets/03-b4066-recto.jpg", "assets/03-b4066-verso.jpg",
  "assets/fonts/frank-ruhl-OFL.txt", "assets/fonts/frank-ruhl-hebrew.woff2",
  "assets/fonts/fraunces-OFL.txt", "assets/fonts/fraunces-latin.woff2",
  "data/authorities-meta.json", "data/authorities-people.json", "data/authorities-places.json",
  "data/cambridge-genizah-index.json.gz", "data/catalog-meta.json",
  "data/catalog.json", "data/catalog.json.gz", "data/oxford-bodleian-genizah-tei-inventory.json",
  "data/sources.json", "data/chapters/index.json",
];
for (const name of JSON.parse(await readFile(join(root,"data/chapters/index.json"),"utf8"))) {
  if (!/^[\w-]+\.json$/.test(name)) throw new Error("Invalid chapter filename: "+name);
  files.push("data/chapters/"+name);
}
await rm(out, { recursive: true, force: true });
for (const name of files) {
  await mkdir(dirname(join(out, name)), { recursive: true });
  await copyFile(join(root, name), join(out, name));
}
console.log(`Built ${files.length} public atlas files in dist/`);
