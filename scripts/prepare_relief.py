#!/usr/bin/env python3
"""Rebuild the atlas relief illustration. Requires pillow, numpy, scipy.

AWS Open Data terrain tiles (Mapzen) in Terrarium format. The map is a
modern geographic reference, not a reconstruction of medieval hydrology.
"""
import concurrent.futures
import io
import json
import math
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/terrain"
CACHE.mkdir(exist_ok=True, parents=True)
ASSETS = ROOT / "assets"
PLATES = {"overview": (6, 33, 22, 11, 10), "relief": (8, 143, 98, 16, 16), "world": (4, 5, 1, 11, 11)}


def fetch(t):
    z, x, y = t
    target = CACHE / f"{z}-{x}-{y}.png"
    if not target.is_file():
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
        with urllib.request.urlopen(url,timeout=45) as r:
            data = r.read()
        Image.open(io.BytesIO(data)).verify()
        target.write_bytes(data)
    return target


def mosaic(z, x0, y0, nx, ny):
    tasks = [(z,x,y) for y in range(y0,y0+ny) for x in range(x0,x0+nx)]
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        paths = list(pool.map(fetch,tasks))
    dem = np.zeros((ny*256, nx*256), dtype=np.float32)
    for (_,x,y),p in zip(tasks,paths):
        x,y=(x-x0)*256,(y-y0)*256
        rgb=np.array(Image.open(p).convert("RGB"),dtype=np.float32)
        dem[y:y+256,x:x+256]=rgb[:,:,0]*256+rgb[:,:,1]+rgb[:,:,2]/256-32768
    return dem


def xy(lon,lat,z,x0,y0,*_):
    n=2**z
    return (n*(lon+180)/360-x0)*256, (n*.5*(1-math.asinh(math.tan(math.radians(lat)))/math.pi)-y0)*256


def prepare():
    for name,args in PLATES.items():
        dem=mosaic(*args)
        np.save(CACHE/f"{name}.npy",dem)
        print(name,dem.shape,dem.min(),dem.max())


def geodata(name):
    dest=ROOT/".cache"/(name+".geojson")
    if not dest.is_file():
        src=f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_{name}.geojson"
        with urllib.request.urlopen(src,timeout=60) as r: dest.write_bytes(r.read())
    return json.loads(dest.read_bytes())["features"]


def water_maps(args,shape):
    h,w=shape
    mask=Image.new("L",(w,h),255)
    paint=ImageDraw.Draw(mask)
    for kind in ("land","lakes"):
        for f in geodata(kind):
            g=f["geometry"]
            if not g: continue
            polys=[g["coordinates"]] if g["type"]=="Polygon" else g["coordinates"]
            for rings in polys:
                for i,ring in enumerate(rings):
                    if args[0]!=4 and not any(-10<p[0]<81 and -10<p[1]<62 for p in ring): continue
                    paint.polygon([xy(lon,max(-85,min(85,lat)),*args) for lon,lat,*_ in ring],fill=255 if (kind=="land")==bool(i) else 0)
    rivers=Image.new("L",(w,h))
    draw=ImageDraw.Draw(rivers)
    for f in json.loads((ASSETS/"geography-rivers.geojson").read_bytes())["features"]:
        g=f["geometry"]
        lines=[g["coordinates"]] if g["type"]=="LineString" else g["coordinates"]
        for line in lines:
            draw.line([xy(lon,lat,*args) for lon,lat in line],fill=255,width=3 if args[0]==8 else 1)
    return np.array(mask)>127, np.asarray(rivers,dtype=np.float32)/255


def render(name,args):
    rng=np.random.default_rng(1081)
    src=CACHE/f"{name}.npy"
    dem=np.load(src) if src.is_file() else mosaic(*args)
    h,w=dem.shape
    scale=2**(args[0]-8)
    def blur(a,s):return nd.gaussian_filter(a,max(.55,s*scale))
    def noise(s):
        x=rng.normal(size=(math.ceil(h/s),math.ceil(w/s))).astype(np.float32)
        return np.asarray(Image.fromarray(x).resize((w,h),Image.Resampling.BICUBIC))
    sea,rivers=water_maps(args,dem.shape)
    shore=nd.distance_transform_edt(sea).astype(np.float32)/scale
    inland=nd.distance_transform_edt(~sea).astype(np.float32)/scale
    z=np.where(sea,0,np.maximum(dem,0))
    # Relief in three scales: a raking northwest light with ochre shadow and a
    # burnished ridgeline. Keep the altitude asset separate for the 3D camera.
    illumination=np.zeros_like(z)
    for size,weight in [(.75,.49),(3,.33),(10,.18)]:
        layer=blur(z,size)
        dy,dx=np.gradient(layer)
        gain=.016*scale if name!="world" else .003
        shade=(dx*.86+dy*.69)*gain
        illumination+=weight*(shade+.77)/np.sqrt(1+(dx*gain)**2+(dy*gain)**2)
    illumination-=.77
    shadow=np.clip(-illumination,0,1.3)
    loam=np.clip(np.sqrt(z/2900),0,1)
    granules=noise(1)*2.6+noise(4)*1.1+noise(20)*1.35+noise(111)*2.8+noise(321)*2.0
    life=np.clip(blur(rivers,9)*6+blur(rivers,25)*9,0,1)
    # Indicate the low-lying delta and riparian belt illustratively, without
    # assigning agricultural boundaries to any particular historical period.
    delta=Image.new("L",(w,h))
    ImageDraw.Draw(delta).polygon([xy(x,y,*args) for x,y in [
        (29.76,31.28),(30.29,31.57),(31.90,31.61),(32.4,31.15),
        (31.77,30.68),(31.45,30.15),(31.23,30.06),(30.76,30.52)]],fill=255)
    life=np.clip(life+blur(np.asarray(delta,dtype=np.float32)/255,18)*np.clip((55-z)/50,0,1),0,1)
    elevation=np.clip(z/3300,0,1)
    life=np.clip(life+np.clip((elevation-.10)*.65,0,.35),0,1)
    marine=noise(44)*2.2+noise(231)*3.1+noise(1)*2.9
    depth=np.clip(-dem/2000,0,1)
    foam=np.exp(-shore/21)
    # Fine light engraved bathymetric bands skirting the coast.
    coast=(np.exp(-shore/2.5)*.8+np.exp(-shore/34)*.21*np.maximum(0,np.cos(shore*.85))**6)
    edge=np.clip(1-inland/4,0,1)
    rgb=np.empty((h,w,3),dtype=np.uint8)
    for i in range(3):
        land=(np.float32([239,224,190][i])+granules
            -loam*[23,40,47][i]+illumination*[91,99,102][i]
            -shadow*[12,18,16][i]-life*[72,53,58][i]+edge*[14,12,10][i])
        land=land*(1-rivers*.83)+rivers*.83*[32,107,117][i]
        water=([74,151,154][i]+marine-depth*[34,37,29][i]+foam*[37,26,15][i])
        water=water*(1-coast)+[245,234,201][i]*coast
        rgb[:,:,i]=np.clip(np.where(sea,water,land),0,255)
    if name=="world":
        # Equirectangular inset: 67.5 W to 180 E, 82 N to 65 S.
        ys=np.array([xy(0,lat,*args)[1] for lat in np.linspace(82,-65,1673)])
        image=np.stack([nd.map_coordinates(rgb[:,:,i],np.broadcast_arrays(ys[:,None],np.arange(w)[None,:]),order=1) for i in range(3)],axis=2)
        Image.fromarray(image).save(ASSETS/"world.webp",quality=82,method=5)
        return
    Image.fromarray(rgb).save(ASSETS/f"{name}.webp",quality=86,method=5)
    Image.fromarray(np.uint8(elevation*255)).resize((w//3,h//3),Image.Resampling.BILINEAR).save(ASSETS/f"{name}-height.png",optimize=True)
    print("Baked",name)


if __name__=="__main__":
    for plate,args in PLATES.items():render(plate,args)
