#!/usr/bin/env python3
"""Download what the web viewer draws beyond the app's district files: water, coastlines, bridges,
multipolygon buildings, 3D building parts and building tags (OpenStreetMap), and elevation tiles.

    python3 -I tools/fetch_web_extras.py <raw-dir> [district ...]

Nothing is downloaded twice. The raw files are untrusted: keep <raw-dir> away from the code, then
distil them with tools/build_web_extras.py.
"""
import gzip
import json
import math
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESOURCES = os.path.join(ROOT, "MetaCity", "Resources")

OVERPASS = "https://overpass-api.de/api/interpreter"
TERRAIN = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
AGENT = "map-extract/1.0"
ZOOM = 13
LIMIT = {"osm": 40_000_000, "terrain": 10_000_000}

CITIES = ["tokyo", "paris", "newyork", "london", "denpasar", "seoul", "busan"]

QUERY = """[out:json][timeout:180][maxsize:536870912];
(way["building:part"]({b}); relation["building:part"]({b}); relation["building"]({b}););
out geom qt;
(way["natural"~"^(water|coastline|beach)$"]({b}); relation["natural"~"^(water|beach)$"]({b});
 way["waterway"="riverbank"]({b}); relation["waterway"="riverbank"]({b}); way["man_made"="pier"]({b});
 way["bridge"]["bridge"!="no"]["highway"]({b}); way["bridge"]["bridge"!="no"]["railway"]({b}););
out geom qt;
(way["building"]["height"]({b}); way["building"]["building:levels"]({b});
 way["building"]["building:colour"]({b}); way["building"]["building:material"]({b});
 way["building"]["roof:colour"]({b}); way["building"]["roof:shape"]({b}););
out tags qt;
"""

# Ways the viewer must not paint on the ground: roads running under it, or under water.
TUNNELS = """[out:json][timeout:120];
(way["highway"]["tunnel"]["tunnel"!="no"]({b}); way["highway"]["covered"="yes"]({b});
 way["highway"]["layer"~"^-"]({b}););
out ids;
"""


def districts():
    with open(os.path.join(RESOURCES, "CityManifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    cities = {city["id"]: city for island in manifest["islands"] for city in island["cities"]}
    for city in CITIES:
        for district in cities[city]["districts"]:
            if district.get("dataBundled"):
                yield district


def box(district, margin=350.0):
    """(south, west, north, east) around the district's buildings and its nearby places."""
    with open(os.path.join(RESOURCES, district["dataPath"]), encoding="utf-8") as f:
        data = json.load(f)
    lat, lon = data["anchorLatitude"], data["anchorLongitude"]
    per_lat, per_lon = 111_320.0, 111_320.0 * math.cos(math.radians(lat))
    xs = [p["x"] for b in data["buildings"] for p in b["polygon"]]
    zs = [p["z"] for b in data["buildings"] for p in b["polygon"]]
    path = os.path.join(RESOURCES, f"pois_{district['id'].lower()}.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            for poi in json.load(f)["pois"]:
                x, z = (poi["longitude"] - lon) * per_lon, -(poi["latitude"] - lat) * per_lat
                if math.hypot(x, z) < 1600:
                    xs.append(x)
                    zs.append(z)
    west, east = lon + (min(xs) - margin) / per_lon, lon + (max(xs) + margin) / per_lon
    south, north = lat - (max(zs) + margin) / per_lat, lat - (min(zs) - margin) / per_lat
    return south, west, north, east


def tile(lat, lon):
    n = 2 ** ZOOM
    return (int((lon + 180.0) / 360.0 * n),
            int((1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * n))


def fetch(url, body, budget):
    """(content, bytes transferred), refused past `budget` bytes. Waits when asked to slow down."""
    for attempt in range(6):
        request = urllib.request.Request(url, data=body, headers={"User-Agent": AGENT, "Accept-Encoding": "gzip"})
        try:
            with urllib.request.urlopen(request, timeout=240) as response:
                out = bytearray()
                while chunk := response.read(1 << 16):
                    out += chunk
                    if len(out) > budget:
                        sys.exit(f"stopped: the next file would pass the size limit ({url})")
                packed = response.headers.get("Content-Encoding") == "gzip"
                return (gzip.decompress(bytes(out)) if packed else bytes(out)), len(out)
        except urllib.error.HTTPError as error:
            if error.code not in (429, 502, 503, 504) or attempt == 5:
                raise
        except OSError:                             # a dropped or stalled connection (Mac asleep, say)
            if attempt == 5:
                raise
        time.sleep(20 * (attempt + 1))


class Ledger:
    """What has been downloaded so far, as transferred: the limits are on that."""

    def __init__(self, raw):
        self.raw, self.path = raw, os.path.join(raw, "transferred.json")
        self.sizes = {}
        if os.path.exists(self.path):
            with open(self.path, encoding="utf-8") as f:
                self.sizes = json.load(f)

    def total(self, folder):
        names = os.listdir(os.path.join(self.raw, folder))
        return sum(self.sizes.get(f"{folder}/{n}", os.path.getsize(os.path.join(self.raw, folder, n))) for n in names)

    def save(self, folder, name, content, transferred):
        path = os.path.join(self.raw, folder, name)
        with open(path + ".part", "wb") as f:
            f.write(content)
        os.replace(path + ".part", path)
        self.sizes[f"{folder}/{name}"] = transferred
        with open(self.path, "w", encoding="utf-8") as f:
            json.dump(self.sizes, f)


def main():
    raw, wanted = sys.argv[1], sys.argv[2:]
    osm, terrain = os.path.join(raw, "osm"), os.path.join(raw, "terrain")
    os.makedirs(osm, exist_ok=True)
    os.makedirs(terrain, exist_ok=True)
    ledger = Ledger(raw)
    for district in districts():
        ident = district["id"]
        if wanted and ident not in wanted:
            continue
        south, west, north, east = box(district)
        x0, y0 = tile(north, west)
        x1, y1 = tile(south, east)
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                name = f"{ZOOM}_{x}_{y}.png"
                if not os.path.exists(os.path.join(terrain, name)):
                    url = TERRAIN.format(z=ZOOM, x=x, y=y)
                    ledger.save("terrain", name, *fetch(url, None, LIMIT["terrain"] - ledger.total("terrain")))
        path = os.path.join(osm, ident + ".json")
        for target, template in ((path, QUERY), (os.path.join(osm, ident + ".tunnels.json"), TUNNELS)):
            if os.path.exists(target):
                continue
            query = template.replace("{b}", f"{south:.6f},{west:.6f},{north:.6f},{east:.6f}")
            body = urllib.parse.urlencode({"data": query}).encode()
            content, transferred = fetch(OVERPASS, body, LIMIT["osm"] - ledger.total("osm"))
            remark = json.loads(content).get("remark")
            if remark:
                print(f"{ident}: not saved, the server reported: {remark[:200]}", flush=True)
            else:
                ledger.save("osm", os.path.basename(target), content, transferred)
            time.sleep(4)
        if os.path.exists(path):
            print(f"{ident:17} {os.path.getsize(path) / 1e6:6.2f} MB   (downloaded so far: "
                  f"osm {ledger.total('osm') / 1e6:.2f} MB, terrain {ledger.total('terrain') / 1e6:.2f} MB)", flush=True)


if __name__ == "__main__":
    main()
