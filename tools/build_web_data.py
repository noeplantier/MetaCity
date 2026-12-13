#!/usr/bin/env python3
"""Build the compact data the web viewer (web/) loads, from the app's own district files.

    python3 tools/build_web_data.py

Writes web/data/index.json and, for every district of the five cities, <id>.bin (geometry) and
<id>.json (names, places of interest, landmarks). Run it again after changing a district file.

Binary layout, little endian:
    "MCD1", u32 buildings, u32 roads, u32 greens, f32 metres-per-unit
    building: u8 style, u8 seed, u16 height (dm), u8 landmark, u8 0, u16 n, n x (i16 x, i16 z)
    road/green: u8 kind, u8 0, u16 n, n x (i16 x, i16 z)
"""
import json
import math
import os
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESOURCES = os.path.join(ROOT, "MetaCity", "Resources")
OUTPUT = os.path.join(ROOT, "web", "data")

# The five cities the web viewer ships, in menu order.
CITIES = [("tokyo", "Tokyo"), ("paris", "Paris"), ("newyork", "New York"),
          ("london", "Londres"), ("denpasar", "Bali")]

# Order matters: the shader and the geometry worker index these.
STYLES = ["modernGlass", "modernConcrete", "colonial", "government", "religious", "balinese",
          "javanese", "haussmannien", "medieval", "bordelaisClassical", "londonBrick",
          "madrileño", "romanOchre", "nycBrick", "laStucco"]

# 0 footway, 1 service, 2 residential, 3 tertiary, 4 secondary, 5 primary, 6 trunk, 7 motorway,
# 8 pedestrian street. Indoor, proposed and platform ways are left out.
ROADS = {"footway": 0, "path": 0, "steps": 0, "cycleway": 0, "service": 1, "track": 1,
         "residential": 2, "unclassified": 2, "living_street": 2, "road": 2, "yes": 2,
         "tertiary": 3, "tertiary_link": 3, "secondary": 4, "secondary_link": 4,
         "primary": 5, "primary_link": 5, "trunk": 6, "trunk_link": 6,
         "motorway": 7, "motorway_link": 7, "pedestrian": 8}

GREENS = {"leisure=park": 0, "landuse=forest": 1, "natural=scrub": 2, "landuse=meadow": 3,
          "landuse=farmland": 4, "landuse=orchard": 5, "landuse=allotments": 6,
          "natural=water": 7, "natural=beach": 8}

# (district, OSM name) -> (landmark code understood by web/js/worker.js, label shown in the view)
LANDMARKS = {
    ("Montmartre", "Basilique du Sacré-Cœur"): (1, "Sacré-Cœur"),
    ("LeMarais", "Trésor de Notre-Dame"): (2, "Notre-Dame"),
    ("LaDefense", "Grande Arche de la Défense"): (3, "Grande Arche"),
    ("Westminster", "Big Ben"): (4, "Big Ben"),
    ("CityOfLondon", "St Paul's Cathedral"): (5, "St Paul's"),
    ("CityOfLondon", "30 St Mary Axe"): (6, "The Gherkin"),
    ("CityOfLondon", "The Leadenhall Building"): (7, "Leadenhall"),
    ("MidtownManhattan", "NY Skyride"): (8, "Empire State"),
    ("MidtownManhattan", "Chrysler Building"): (9, "Chrysler"),
    ("MidtownManhattan", "One Vanderbilt"): (10, "One Vanderbilt"),
    ("LowerManhattan", "One World Trade Center"): (11, "One World Trade"),
    ("Asakusa", "五重塔"): (12, "Pagode de Sensō-ji"),
    ("Ueno", "旧寛永寺五重塔"): (12, "Pagode de Kan'ei-ji"),
    ("Asakusa", "雷門"): (13, "Kaminarimon"),
    ("Asakusa", "宝蔵門"): (14, "Hōzōmon"),
    ("Asakusa", "本殿"): (18, "Sensō-ji"),
    ("Ginza", "和光"): (15, "Wako"),
    ("Roppongi", "六本木ヒルズ森タワー"): (16, "Mori Tower"),
    ("Shibuya", "渋谷スクランブルスクエア"): (17, "Scramble Square"),
}

# The landmark a district opens on, and the side it is best seen from (camera bearing in radians,
# 0 = from the south; None = whichever side is least obstructed).
HEROES = {
    "Ginza": ("Wako", None), "Asakusa": ("Sensō-ji", 0.15), "Roppongi": ("Mori Tower", None),
    "Montmartre": ("Sacré-Cœur", 0.15), "LeMarais": ("Notre-Dame", -0.9),
    "LaDefense": ("Grande Arche", 1.12), "CityOfLondon": ("The Gherkin", None),
    "Westminster": ("Big Ben", None), "MidtownManhattan": ("Empire State", None),
    "LowerManhattan": ("One World Trade", None),
}

# Real heights (metres) where OpenStreetMap has none or only a floor count.
LANDMARK_HEIGHTS = {("Asakusa", "五重塔"): 53.0, ("Ueno", "旧寛永寺五重塔"): 36.0,
                    ("Asakusa", "雷門"): 12.0, ("Asakusa", "宝蔵門"): 22.0, ("Asakusa", "本殿"): 30.0}


def fnv(seed):
    """FNV-1a, as DistrictRealityKit.deterministicVariation."""
    value = 2166136261
    for byte in seed.encode("utf-8"):
        value = ((value ^ byte) * 16777619) & 0xFFFFFFFF
    return (value % 1000) / 1000.0


def area(points):
    total = 0.0
    for i, a in enumerate(points):
        b = points[(i + 1) % len(points)]
        total += a["x"] * b["z"] - b["x"] * a["z"]
    return abs(total) / 2


# Estimated heights by footprint area: the same table as DistrictRealityKit.displayHeight, so a
# building stands as tall here as in the app.
TROPICAL = [(40, 3.0, 2.0), (100, 4.0, 2.5), (250, 5.5, 3.0), (600, 7.0, 4.0), (None, 9.0, 6.0)]
HEIGHTS = {
    "balinese": TROPICAL, "colonial": TROPICAL, "javanese": TROPICAL, "medieval": TROPICAL,
    "modernConcrete": [(60, 4.0, 3.0), (150, 6.0, 4.0), (400, 8.5, 5.5), (900, 11.0, 7.0), (None, 14.0, 8.0)],
    "haussmannien": [(80, 12.0, 6.0), (250, 15.0, 6.0), (600, 18.0, 6.0), (None, 20.0, 7.0)],
    "bordelaisClassical": [(60, 10.0, 4.0), (150, 12.0, 6.0), (400, 14.0, 6.0), (None, 16.0, 6.0)],
    "londonBrick": [(60, 7.0, 4.0), (150, 9.0, 5.0), (400, 11.0, 7.0), (None, 14.0, 8.0)],
    "madrileño": [(80, 12.0, 6.0), (200, 16.0, 6.0), (600, 18.0, 6.0), (None, 20.0, 8.0)],
    "romanOchre": [(60, 8.0, 4.0), (150, 10.0, 6.0), (400, 13.0, 6.0), (None, 15.0, 7.0)],
    "nycBrick": [(80, 8.0, 6.0), (200, 10.0, 10.0), (500, 14.0, 16.0), (None, 18.0, 22.0)],
    "government": [(80, 5.0, 5.0), (200, 7.0, 7.0), (500, 10.0, 10.0), (None, 12.0, 13.0)],
    "religious": [(60, 4.0, 4.0), (150, 6.0, 6.0), (400, 8.0, 10.0), (None, 10.0, 14.0)],
}


def display_height(building):
    if not building.get("isHeightEstimated"):
        return building["heightMeters"]
    v = fnv(building["osmID"] + "_h")
    table = HEIGHTS.get(building["style"])
    if table is None:
        return building["heightMeters"] * (0.80 + v * 0.40)
    footprint = area(building["polygon"])
    for limit, base, spread in table:
        if limit is None or footprint < limit:
            return base + v * spread


def open_ring(points):
    if len(points) > 1 and points[0] == points[-1]:
        return points[:-1]
    return points


def pack_points(points, scale):
    out = bytearray(struct.pack("<H", len(points)))
    for p in points:
        out += struct.pack("<hh", round(p["x"] / scale), round(p["z"] / scale))
    return out


def build_district(district):
    with open(os.path.join(RESOURCES, district["dataPath"]), encoding="utf-8") as f:
        data = json.load(f)
    ident = district["id"]

    every_point = [p for b in data["buildings"] for p in b["polygon"]]
    every_point += [p for r in data["roads"] for p in r["points"]]
    every_point += [p for g in data["greenZones"] for p in g["polygon"]]
    reach = max(max(abs(p["x"]), abs(p["z"])) for p in every_point)
    scale = max(0.1, reach / 32000)

    body = bytearray()
    names, landmarks, buildings = [], [], 0
    for building in data["buildings"]:
        points = open_ring(building["polygon"])
        if len(points) < 3:
            continue
        name = building.get("name")
        code, label = LANDMARKS.get((ident, name), (0, None))
        height = LANDMARK_HEIGHTS.get((ident, name)) or display_height(building)
        height = min(max(height, 2.5), 650.0)
        style = STYLES.index(building["style"])
        seed = int(fnv(building["osmID"]) * 256) % 256
        body += struct.pack("<BBHBB", style, seed, round(height * 10), code, 0)
        body += pack_points(points, scale)
        if name:
            names.append([buildings, name])
        if code:
            cx = sum(p["x"] for p in points) / len(points)
            cz = sum(p["z"] for p in points) / len(points)
            landmarks.append({"i": buildings, "label": label, "x": round(cx, 1), "z": round(cz, 1),
                              "h": round(height, 1)})
        buildings += 1

    roads = 0
    for road in data["roads"]:
        kind = ROADS.get(road.get("kind"))
        if kind is None or len(road["points"]) < 2:
            continue
        body += struct.pack("<BB", kind, 0) + pack_points(road["points"], scale)
        roads += 1

    greens = 0
    for green in data["greenZones"]:
        points = open_ring(green["polygon"])
        if len(points) < 3:
            continue
        body += struct.pack("<BB", GREENS.get(green.get("kind"), 0), 0) + pack_points(points, scale)
        greens += 1

    binary = b"MCD1" + struct.pack("<IIIf", buildings, roads, greens, scale) + bytes(body)

    lat, lon = data["anchorLatitude"], data["anchorLongitude"]
    metres_per_lon = 111_320 * math.cos(math.radians(lat))
    pois = []
    poi_path = os.path.join(RESOURCES, f"pois_{ident.lower()}.json")
    if os.path.exists(poi_path):
        with open(poi_path, encoding="utf-8") as f:
            for poi in json.load(f)["pois"]:
                pois.append({"name": poi["name"], "category": poi.get("category"),
                             "featured": poi.get("tier") == "featured",
                             "text": poi.get("description") or "",
                             "x": round((poi["longitude"] - lon) * metres_per_lon, 1),
                             "z": round(-(poi["latitude"] - lat) * 111_320, 1)})

    meta = {"anchor": [lat, lon], "names": names, "pois": pois, "landmarks": landmarks}
    if ident in HEROES:
        label, bearing = HEROES[ident]
        meta["hero"] = next(i for i, mark in enumerate(landmarks) if mark["label"] == label)
        if bearing is not None:
            meta["bearing"] = bearing
    return binary, meta, buildings


def main():
    with open(os.path.join(RESOURCES, "CityManifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    cities = {city["id"]: city for island in manifest["islands"] for city in island["cities"]}
    os.makedirs(OUTPUT, exist_ok=True)

    index, total = [], 0
    for city_id, city_name in CITIES:
        districts = []
        for district in cities[city_id]["districts"]:
            if not district.get("dataBundled"):
                continue
            binary, meta, count = build_district(district)
            ident = district["id"]
            with open(os.path.join(OUTPUT, ident + ".bin"), "wb") as f:
                f.write(binary)
            text = json.dumps(meta, ensure_ascii=False, separators=(",", ":"))
            with open(os.path.join(OUTPUT, ident + ".json"), "w", encoding="utf-8") as f:
                f.write(text)
            size = len(binary) + len(text.encode("utf-8"))
            total += size
            districts.append({"id": ident, "name": district["displayName"],
                              "mood": district["moodKey"], "buildings": count, "bytes": size})
            found = ", ".join(mark["label"] for mark in meta["landmarks"])
            print(f"{city_name:9} {ident:17} {count:5} buildings {size / 1024:7.0f} KB  {found}")
        index.append({"id": city_id, "name": city_name, "districts": districts})

    with open(os.path.join(OUTPUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"cities": index, "bytes": total}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"total {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
