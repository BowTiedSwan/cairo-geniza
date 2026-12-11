#!/usr/bin/env python3
"""Prepare local, generalized coastlines and selected rivers from Natural Earth 5.1.2."""
import json
import urllib.request
from pathlib import Path

ASSETS=Path(__file__).resolve().parents[1]/"assets"
BASE="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/"


def fetch(stem):
    with urllib.request.urlopen(BASE+stem+".geojson",timeout=60) as response:
        return json.load(response)["features"]


def compact(coords):
    if isinstance(coords[0],(int,float)):
        return [round(n,3) for n in coords[:2]]
    return [compact(c) for c in coords]


def save(name,features):
    (ASSETS/name).write_text(json.dumps({"type":"FeatureCollection","features":features},separators=(",",":"))+"\n")


def feature(f,props):
    return {"type":"Feature","properties":props,"geometry":{"type":f["geometry"]["type"],"coordinates":compact(f["geometry"]["coordinates"])}}


if __name__=="__main__":
    save("geography-land.geojson",[feature(f,{}) for f in fetch("ne_50m_land")])
    rivers={"Nile","Blue Nile","White Nile","Jordan","Euphrates","Tigris"}
    save("geography-rivers.geojson",[feature(f,{"name":f["properties"]["name_en"]}) for f in fetch("ne_50m_rivers_lake_centerlines") if f["properties"].get("name_en") in rivers])
