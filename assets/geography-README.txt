Local geography for The Geniza Atlas

Source: Natural Earth v5.1.2, 1:50m physical vectors. Public domain.
https://www.naturalearthdata.com/about/terms-of-use/
https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson

geography-land.geojson: worldwide land polygons, ne_50m_land.
geography-rivers.geojson: selected river centerlines (Nile and its major
tributaries, Jordan, Tigris, Euphrates), ne_50m_rivers_lake_centerlines.
Only geometry and selected river names are retained; coordinates rounded to
three decimal places. Rebuild with python3 scripts/build_geography.py.

These are generalized modern physical features, not medieval shorelines,
historical river channels, political borders or evidence of particular journeys.
No remote tiles or mapping service are needed to consult the atlas.

relief, overview and world: original shaded relief rendered by scripts/prepare_relief.py
using Mapzen Terrain Tiles via AWS Open Data (Terrarium), including elevation
sources SRTM, GMTED, ETOPO1 and others. Source credits and license terms:
https://github.com/tilezen/joerd/blob/master/docs/attribution.md
https://registry.opendata.aws/terrain-tiles/
Land and lakes: Natural Earth 1:10m v5.1.2. Relief heights exaggerated.
Colored riparian areas, city miniatures, ships and connections are illustrative;
lines connect locations in a common text, not reconstructed routes.
