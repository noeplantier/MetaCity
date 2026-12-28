#!/usr/bin/env python3
"""Build the compact data the web viewer (web/) loads, from the app's own district files and, when
they are there, the extras distilled by tools/build_web_extras.py (tools/web_extras/<id>.json).

    python3 tools/build_web_data.py

Writes web/data/index.json and, for every district of the five cities, <id>.bin (geometry) and
<id>.json (names, places of interest, landmarks). Run it again after changing a district file.

Binary layout, little endian; a ring is u16 n, n x (i16 x, i16 z):
    "MCD2", u32 buildings, roads, greens, waters, shores, bridges, f32 metres-per-unit
    building: u8 style, u8 seed, u16 height (dm), u8 landmark, u8 flags, u16 min height (dm),
              u8 roof shape, u8 wall material, u16 roof height (dm), [u8 r g b wall if flags&1],
              [u8 r g b roof if flags&2], u8 rings, rings (outline first, then courtyards)
    road, green: u8 kind, u8 0, ring
    water: u8 rings, u8 0, rings (filled by parity)        shore: ring (water on its right)
    bridge: u8 level*2 + rail, u8 width (half metres), ring
    u8 has terrain; if 1: u8 0, u16 nx, u16 nz, f32 x0, f32 z0, f32 step, nx*nz x i16 (dm)
"""
import json
import math
import os
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESOURCES = os.path.join(ROOT, "MetaCity", "Resources")
OUTPUT = os.path.join(ROOT, "web", "data")
ISLAND = os.path.join(ROOT, "web", "island", "data")      # the Island Story shares no file with the viewer: Bali is written there too
EXTRAS = os.path.join(ROOT, "tools", "web_extras")

# Hand-shaped landmarks whose own look matters more than the surveyed volumes (clock faces, the
# spiral of the Gherkin, temple roofs and lanterns). The others give way to detailed 3D parts.
KEEP_SHAPE = {4, 6, 12, 13, 14, 15, 18, 19, 20, 21, 22, 23, 24, 28}
# stone and roof colours of landmarks drawn from surveyed parts that carry none
LANDMARK_LOOK = {1: {"w": [236, 232, 220], "c": [232, 228, 218]},          # Sacré-Cœur's white travertine
                 3: {"w": [230, 230, 226], "c": [222, 224, 224]},          # the arch's white marble
                 5: {"w": [222, 216, 202], "c": [140, 150, 160], "t": 7},  # Portland stone under a lead dome
                 8: {"w": [212, 202, 182]}}                                # Empire State limestone
WALL_COLOUR, ROOF_COLOUR, PART = 1, 2, 4
# Hand-shaped additions to surveyed parts: the parts stay, the shape draws what they lack (Tower Bridge's chains).
ADD_SHAPE = {30}
# roof rise as a share of the footprint's width, when a roof shape is mapped without its height
RISE = {2: 0.24, 3: 0.24, 4: 0.55, 5: 0.5, 6: 0.7, 7: 0.14, 8: 0.3, 9: 0.2}

# The cities the web viewer ships, in menu order.
CITIES = [("tokyo", "Tokyo"), ("paris", "Paris"), ("newyork", "New York"),
          ("london", "Londres"), ("denpasar", "Bali"), ("seoul", "Séoul"), ("busan", "Busan")]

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

# (district, OSM name) -> (landmark code understood by web/js/worker.js, label shown in the view).
# No label: the shape only; its place of interest keeps its own label and card.
LANDMARKS = {
    ("LeMarais", "Tour Saint-Jacques"): (19, None),
    ("LeMarais", "Centre Georges Pompidou"): (20, None),
    ("Odaiba", "RX-0 ユニコーンガンダム Version Tokyo Water Front City"): (21, None),
    ("Ueno", "日本館"): (38, None),
    ("Ueno", "国立西洋美術館"): (37, None),
    ("Ueno", "国立科学博物館"): (40, None),
    ("Ikebukuro", "自由学園明日館"): (36, None),
    ("Shibuya", "Shibuya 109"): (22, None),
    ("LowerManhattan", "World Trade Center Transportation Hub - Oculus"): (23, None),
    ("Montmartre", "Moulin de la Galette"): (24, None),
    ("SaintGermain", "Musée d'Orsay"): (34, "Musée d'Orsay"),
    ("Montmartre", "La Machine du Moulin Rouge"): (35, "Moulin Rouge"),
    ("Montmartre", "Basilique du Sacré-Cœur"): (1, "Sacré-Cœur"),
    ("LeMarais", "Trésor de Notre-Dame"): (2, "Notre-Dame"),
    ("LaDefense", "Grande Arche de la Défense"): (3, "Grande Arche"),
    ("Westminster", "Big Ben"): (4, "Big Ben"),
    ("Westminster", "London Eye"): (28, "London Eye"),
    ("CityOfLondon", "St Paul's Cathedral"): (5, "St Paul's"),
    ("CityOfLondon", "30 St Mary Axe"): (6, "The Gherkin"),
    ("CityOfLondon", "The Leadenhall Building"): (7, "Leadenhall"),
    ("CityOfLondon", "Tower Bridge North Tower"): (30, None),
    ("MidtownManhattan", "NY Skyride"): (8, "Empire State"),
    ("MidtownManhattan", "Chrysler Building"): (9, "Chrysler"),
    ("MidtownManhattan", "One Vanderbilt"): (10, "One Vanderbilt"),
    ("LowerManhattan", "One World Trade Center"): (11, "One World Trade"),
    ("MidtownManhattan", "Grand Central Terminal"): (39, "Grand Central"),
    ("Asakusa", "五重塔"): (12, "Pagode de Sensō-ji"),
    ("Ueno", "旧寛永寺五重塔"): (12, "Pagode de Kan'ei-ji"),
    ("Asakusa", "雷門"): (13, "Kaminarimon"),
    ("Asakusa", "宝蔵門"): (14, "Hōzōmon"),
    ("Asakusa", "本殿"): (18, "Sensō-ji"),
    ("Asakusa", "拝殿"): (18, None),
    ("Asakusa", "影向堂"): (18, None),
    ("Akihabara", "随神門"): (14, None),
    ("Shinjuku", "花園神社 拝殿"): (18, None),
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
LANDMARK_HEIGHTS = {("LeMarais", "Tour Saint-Jacques"): 62.0, ("LeMarais", "Centre Georges Pompidou"): 45.0,
                    ("Odaiba", "RX-0 ユニコーンガンダム Version Tokyo Water Front City"): 20.0, ("Shibuya", "Shibuya 109"): 47.0,
                    ("LowerManhattan", "World Trade Center Transportation Hub - Oculus"): 36.0,
                    ("Montmartre", "Moulin de la Galette"): 17.0, ("Asakusa", "五重塔"): 53.0, ("Ueno", "旧寛永寺五重塔"): 36.0,
                    ("Asakusa", "雷門"): 12.0, ("Asakusa", "宝蔵門"): 22.0, ("Asakusa", "本殿"): 30.0,
                    ("Westminster", "London Eye"): 135.0}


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


# Seoul's and Busan's monuments (landmark codes 60 to 68, drawn by web/js/korea.js). Each stands on the OpenStreetMap
# building of that name; the ones with a label open their district and get a card of their own.
KEEP_SHAPE |= set(range(60, 69))
LANDMARKS.update({
    ("Gyeongbokgung", "근정전"): (60, "Geunjeongjeon"),
    ("Gyeongbokgung", "경회루"): (61, None),
    ("Gyeongbokgung", "광화문"): (62, None),
    ("Gyeongbokgung", "대웅전"): (63, None),
    ("Myeongdong", "명동대성당 본당"): (64, "Myeongdong Cathedral"),
    ("Myeongdong", "1139745172"): (68, None),                 # its bell tower, an unnamed building of its own
    ("Nampo", "부산타워"): (65, "Busan Tower"),
    ("Nampo", "Jalgachi Market"): (66, None),
    ("Nampo", "팔각정"): (67, None),
})
HEROES.update({"Gyeongbokgung": ("Geunjeongjeon", 0.0), "Myeongdong": ("Myeongdong Cathedral", None),
               "Nampo": ("Busan Tower", None)})
LANDMARK_HEIGHTS.update({("Gyeongbokgung", "근정전"): 24.0, ("Gyeongbokgung", "경회루"): 18.5,
                         ("Gyeongbokgung", "광화문"): 21.5, ("Gyeongbokgung", "대웅전"): 16.6,
                         ("Myeongdong", "명동대성당 본당"): 46.0, ("Nampo", "부산타워"): 120.0,
                         ("Nampo", "Jalgachi Market"): 37.4, ("Nampo", "팔각정"): 13.8})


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


def unpack(flat):
    """A ring of the extras: flat [x, z, x, z, ...] in decimetres."""
    return [{"x": flat[i] / 10, "z": flat[i + 1] / 10} for i in range(0, len(flat) - 1, 2)]


def middle(points):
    return sum(p["x"] for p in points) / len(points), sum(p["z"] for p in points) / len(points)


# The London Eye (landmark 28) is drawn by web/js/worker.js. OpenStreetMap maps its wheel, capsules and
# A-frame as 3D parts, stepped and without spokes; these are the ones that give way to it.
EYE_HUB, EYE_REACH = 69.9, 68.0            # height of the axle, and how far from it the capsules go (metres)
EYE_LEGS = [228, 226, 221]                 # the A-frame's colour in the surveyed parts


def wheel_parts(points, parts):
    """The indices of the surveyed parts that stand for the Eye's wheel, capsules and A-frame: those on
    the wheel's plane within reach of the axle, and the pale legs that lean back from it."""
    edges = [(points[i - 1], points[i]) for i in range(len(points))]
    a, b = max(edges, key=lambda e: math.hypot(e[1]["x"] - e[0]["x"], e[1]["z"] - e[0]["z"]))
    length = math.hypot(b["x"] - a["x"], b["z"] - a["z"]) or 1.0
    ux, uz = (b["x"] - a["x"]) / length, (b["z"] - a["z"]) / length
    cx, cz = middle(points)
    found = []
    for i, p in enumerate(parts):
        x, z = p["at"]
        u, w = (x - cx) * ux + (z - cz) * uz, (x - cx) * uz - (z - cz) * ux
        y = ((p.get("m") or 0) + p["h"]) / 2
        if abs(w) <= 4.6 and math.hypot(u, y - EYE_HUB) <= EYE_REACH:
            found.append(i)
        elif p.get("c") == EYE_LEGS and abs(u) <= 30 and abs(w) <= 45:
            found.append(i)
    return found


def contains(points, x, z):
    hit = False
    for i, a in enumerate(points):
        b = points[i - 1]
        if (a["z"] > z) != (b["z"] > z) and x < (b["x"] - a["x"]) * (z - a["z"]) / (b["z"] - a["z"]) + a["x"]:
            hit = not hit
    return hit


def building_record(item, scale):
    flags = (PART if item.get("part") else 0) | (WALL_COLOUR if item.get("w") else 0) | (ROOF_COLOUR if item.get("c") else 0)
    height = min(max(item["h"], 0.5 if item.get("part") else 2.5), 650.0)
    roof = item.get("s", 0)
    rise = item.get("sh") or 0
    if roof > 1 and not rise:
        rise = min(math.sqrt(area(item["rings"][0])) * RISE.get(roof, 0.2), height * 0.4)
    out = bytearray(struct.pack("<BBHBBHBBH", item["style"], item["seed"], round(height * 10), item.get("code", 0), flags,
                                round(max(0, min(item.get("m", 0), height - 0.5)) * 10), roof, item.get("t", 0),
                                round(max(0, min(rise, height)) * 10)))
    if flags & WALL_COLOUR:
        out += bytes(item["w"])
    if flags & ROOF_COLOUR:
        out += bytes(item["c"])
    rings = [r for r in item["rings"] if len(r) >= 3][:255]
    out.append(len(rings))
    for ring in rings:
        out += pack_points(ring, scale)
    return out


def read_extras(ident):
    path = os.path.join(EXTRAS, ident + ".json")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        return json.load(f)


PLATEAU = os.path.join(ROOT, "tools", "plateau_heights.json")
_plateau = None


def read_surveyed(ident):
    """Surveyed heights in metres, by OpenStreetMap id, for the buildings of a district that have only
    an estimate: Project PLATEAU (MLIT Japan) for Tokyo, matched by tools/build_plateau_heights.py."""
    global _plateau
    if _plateau is None:
        _plateau = {}
        if os.path.exists(PLATEAU):
            with open(PLATEAU, encoding="utf-8") as f:
                _plateau = json.load(f).get("districts", {})
    return _plateau.get(ident, {})


def estimated(style, footprint, seed):
    table = HEIGHTS.get(style)
    if table is None:
        return 9.0 + fnv(seed + "_h") * 8.0
    for limit, base, spread in table:
        if limit is None or footprint < limit:
            return base + fnv(seed + "_h") * spread


TEMPLES = os.path.join(ROOT, "tools", "web_temples.json")
GROUND_CODE, MERU_CODE, GATE_CODE = 25, 26, 27        # LANDMARKS 25 to 27 of web/js/worker.js
TIERS = {1: 2.6, 3: 3.6, 5: 4.4}                     # roofs of a meru tower -> width of its foot


def segment_distance(x, z, a, b):
    dx, dz = b["x"] - a["x"], b["z"] - a["z"]
    t = max(0.0, min(1.0, ((x - a["x"]) * dx + (z - a["z"]) * dz) / ((dx * dx + dz * dz) or 1.0)))
    return math.hypot(a["x"] + dx * t - x, a["z"] + dz * t - z)


def ring_distance(x, z, ring):
    return min(segment_distance(x, z, ring[i], ring[(i + 1) % len(ring)]) for i in range(len(ring)))


def square(x, z, long, wide, ux, uz):
    return [{"x": x + ux * a - uz * b, "z": z + uz * a + ux * b}
            for a, b in ((-long / 2, -wide / 2), (long / 2, -wide / 2), (long / 2, wide / 2), (-long / 2, wide / 2))]


def temple_sites(ident):
    if not os.path.exists(TEMPLES):
        return []
    with open(TEMPLES, encoding="utf-8") as f:
        return json.load(f)["districts"].get(ident, [])


def temples(data, ident):
    """Balinese temple compounds on their surveyed grounds. The wall follows the real outline; the
    split gate faces the nearest street; the towers inside are laid out as such temples usually
    are, not surveyed. Returns (items, marks)."""
    sites = temple_sites(ident)
    if not sites:
        return [], []
    items, marks = [], []
    grounds = {str(site["osm"]) for site in sites}
    built = [open_ring(b["polygon"]) for b in data["buildings"]
             if len(b["polygon"]) >= 3 and str(b["osmID"]) not in grounds]
    streets = [(r["points"][i], r["points"][i + 1]) for r in data["roads"] for i in range(len(r["points"]) - 1)]
    for site in sites:
        ring = unpack(site["r"])
        turn = sum(a["x"] * b["z"] - b["x"] * a["z"] for a, b in zip(ring, ring[1:] + ring[:1]))
        if turn < 0:
            ring.reverse()                                # the winding the viewer expects

        def length(i):
            a, b = ring[i], ring[(i + 1) % len(ring)]
            return math.hypot(b["x"] - a["x"], b["z"] - a["z"])

        def midway(i):
            a, b = ring[i], ring[(i + 1) % len(ring)]
            return (a["x"] + b["x"]) / 2, (a["z"] + b["z"]) / 2

        wide = [i for i in range(len(ring)) if length(i) >= 9] or [max(range(len(ring)), key=length)]
        gate = min(wide, key=lambda i: min(segment_distance(*midway(i), a, b) for a, b in streets))
        ring = ring[gate:] + ring[:gate]                  # the gate stands on the first edge
        (gx, gz), span = midway(0), length(0)
        ux, uz = (ring[1]["x"] - ring[0]["x"]) / span, (ring[1]["z"] - ring[0]["z"]) / span

        seed = int(fnv(str(site["osm"])) * 256) % 256
        common = {"style": STYLES.index("balinese"), "seed": seed,
                  "w": [208, 202, 184] if ident == "Uluwatu" else [190, 112, 84]}
        items.append(dict(common, rings=[ring], h=2.6, code=GROUND_CODE, name=site["name"]))
        items.append(dict(common, rings=[square(gx, gz, min(8.4, span), 2.4, ux, uz)], h=7.4, code=GATE_CODE))

        xs, zs = [p["x"] for p in ring], [p["z"] for p in ring]
        small = area(ring) < 400
        items[-1]["rings"] = [square(gx, gz, min(5.9 if small else 8.4, span), 2.4, ux, uz)]
        items[-1]["h"] = 5.2 if small else 7.4
        grid = [(min(xs) + 1.5 * i, min(zs) + 1.5 * j) for i in range(int((max(xs) - min(xs)) / 1.5) + 1)
                for j in range(int((max(zs) - min(zs)) / 1.5) + 1)]
        grid = [p for p in grid if contains(ring, *p)]
        deepest = sorted(grid, key=lambda p: -math.hypot(p[0] - gx, p[1] - gz))
        wanted = [3, 1] if small else ([3, 1, 1] if ident == "Uluwatu" else [5, 3, 3, 1])
        placed, tallest = [], items[-1]["h"]
        for tiers in wanted:
            side = TIERS[tiers]
            for x, z in deepest:
                room = side / 2 + 1.0
                if (ring_distance(x, z, ring) >= room and all(math.hypot(x - a, z - b) >= side + 2.5 for a, b in placed)
                        and not any(contains(other, x, z) or ring_distance(x, z, other) < side / 2 + 0.5 for other in built)):
                    height = 3.4 + tiers * 1.3
                    items.append(dict(common, rings=[square(x, z, side, side, ux, uz)], h=height, code=MERU_CODE))
                    placed.append((x, z))
                    tallest = max(tallest, height)
                    break
        marks.append((None, [{"rings": [ring], "h": tallest}]))
    return items, marks


# Surveyed parts that a hand-drawn shape of web/js/lct.js takes over: (district, name of the part) -> landmark code.
PART_SHAPES = {("Haeundae", "랜드마크타워"): 69}


def merge(data, ident, extras):
    """Every building to draw: the app's own (with surveyed looks), the 3D parts that stand in for
    some of them, and the courtyard buildings the app lacks. Returns (items, landmarks)."""
    replaced, looks = set(extras.get("replaced", [])), extras.get("looks", {})
    surveyed = read_surveyed(ident)
    parts = []
    for p in extras.get("parts", []):
        rings = [unpack(r) for r in p["r"]]
        if rings and len(rings[0]) >= 3:
            parts.append(dict(p, rings=rings, part=True, style=STYLES.index(p["y"]),
                              seed=int(fnv(str(p.get("host") or middle(rings[0]))) * 256) % 256,
                              at=middle(rings[0])))

    for part in parts:
        if (ident, part.get("name")) in PART_SHAPES:
            part["code"] = PART_SHAPES[(ident, part["name"])]

    items, marks = [], []
    taken = set()                                         # parts that a hand-shaped landmark hides
    grounds = {str(site["osm"]) for site in temple_sites(ident)}      # yards, drawn by temples()
    for building in data["buildings"]:
        points = open_ring(building["polygon"])
        if len(points) < 3 or str(building["osmID"]) in grounds:
            continue
        osm, name = str(building["osmID"]), building.get("name")
        code, label = LANDMARKS.get((ident, name)) or LANDMARKS.get((ident, osm), (0, None))
        look = looks.get(osm, {})
        height = LANDMARK_HEIGHTS.get((ident, name)) or look.get("h") or surveyed.get(osm) or display_height(building)
        if code:
            x, z = middle(points)
            within = [i for i, p in enumerate(parts) if p.get("host") == osm or contains(points, *p["at"])]
            if code == 28:
                within = wheel_parts(points, parts)
            if code == 2:        # the app has the cathedral's treasury, not the cathedral: find the surveyed one
                around = [i for i, p in enumerate(parts) if math.hypot(p["at"][0] - x, p["at"][1] - z) < 140 and p["h"] > 25]
                if len(around) >= 3:
                    marks.append((label, [parts[i] for i in around]))
                    code = 0
            elif code in ADD_SHAPE:
                pass                                      # the parts stay; the shape adds to them
            elif code not in KEEP_SHAPE and len(within) >= 5 and max(parts[i]["h"] for i in within) > height * 0.6:
                for i in within:
                    for key, value in LANDMARK_LOOK.get(code, {}).items():
                        parts[i].setdefault(key, value)
                marks.append((label, [parts[i] for i in within]))
                if name:
                    max((parts[i] for i in within), key=lambda p: p["h"])["name"] = name
                continue
            else:
                taken.update(within)
        if osm in replaced and not code:
            if name:
                inside = [p for p in parts if p.get("host") == osm]
                if inside:
                    max(inside, key=lambda p: p["h"])["name"] = name
            continue
        item = dict(look, style=STYLES.index(building["style"]), seed=int(fnv(osm) * 256) % 256, h=height,
                    rings=[points], code=code, name=name)
        if code:
            if code not in ADD_SHAPE:                 # an addition keeps the building's surveyed look
                item = {k: v for k, v in item.items() if k not in ("s", "sh", "w", "c", "t")}
            marks.append((label, [item]))
        items.append(item)

    items += [p for i, p in enumerate(parts) if i not in taken]

    for extra in extras.get("extras", []):
        rings = [unpack(r) for r in extra["r"]]
        if not rings or len(rings[0]) < 3:
            continue
        height = extra.get("h") or estimated(extra["y"], area(rings[0]), extra["osm"])
        items.append(dict(extra, rings=rings, h=height, style=STYLES.index(extra["y"]),
                          seed=int(fnv(extra["osm"]) * 256) % 256))
    sacred_items, sacred_marks = temples(data, ident)
    return items + sacred_items, marks + sacred_marks


# Gwangan Bridge (Busan), the one great bridge the web viewer draws in full (web/js/gwangan.js).
# In OpenStreetMap it is flat lines on the sea. Here the lines get heights, in the bridge's own coding: a
# crossing with a level of 20 to 119 is a deck (level - 19) * 0.6 m above the sea, and 125 and 126 are the lower
# and the upper deck of the suspended span, which carries the pylons, cables and truss. Heights are typical
# (a double deck 49.2 and 56.4 m above the quays over the span, ramps of 3.5 % to the district's edge), not surveyed.
GWANGAN_ROAD = "광안대로"
DECK_STEP, DECK_STACK, DECK_GRADE, DECK_FLOOR = 0.6, 7.2, 0.035, 14.0
SPAN_LEVELS, SPAN_HEIGHTS, SPAN_WIDTH, PIECE = (125, 126), (49.2, 56.4), 24.0, 26.0


def _arc(line):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(line, line[1:]))


def _near(a, b, within=12.0):
    return math.hypot(a[0] - b[0], a[1] - b[1]) < within


def _away(p, line):
    """Distance from a point to a polyline."""
    best = 1e9
    for a, b in zip(line, line[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1.0)))
        best = min(best, math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t))
    return best


def great_bridges(ident, data, extras):
    """Gives the crossings of a suspension bridge their heights. Nothing changes where there is none: the
    suspended span is the longest crossing, straight, over 800 m, with a twin running the other way."""
    crossings = extras.get("bridges") or []
    lines = [[(p["p"][i] / 10, p["p"][i + 1] / 10) for i in range(0, len(p["p"]) - 1, 2)] for p in crossings]
    if not lines:
        return extras
    main = max(range(len(lines)), key=lambda i: _arc(lines[i]))
    if _arc(lines[main]) < 800 or len(lines[main]) != 2:
        return extras
    b, a = lines[main]                                       # the main runs from b to a; the twin from a to b
    twin = next((i for i, line in enumerate(lines) if i != main and _arc(line) > 800
                 and _near(line[0], a, 15) and _near(line[-1], b, 15)), None)
    if twin is None:
        return extras
    length = _arc([a, b])
    ux, uz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
    along = lambda p: (p[0] - a[0]) * ux + (p[1] - a[1]) * uz
    across = lambda p: (p[0] - a[0]) * -uz + (p[1] - a[1]) * ux
    pylons = []
    for building in data["buildings"]:
        pts = [(q["x"], q["z"]) for q in building["polygon"]]
        c = (sum(q[0] for q in pts) / len(pts), sum(q[1] for q in pts) / len(pts))
        if building["heightMeters"] >= 90 and abs(across(c)) < 30 and 0.1 * length < along(c) < 0.9 * length:
            pylons.append((along(c), str(building["osmID"])))
    if len(pylons) != 2:
        return extras
    pylons.sort()
    axis = [a] + [(a[0] + ux * t, a[1] + uz * t) for t, _ in pylons] + [b]

    old = {"a": lines[twin][0], "b": lines[twin][-1]}
    for line in lines:                                       # the decks meet the span on one axis
        for end in (0, -1):
            for name, target in (("a", a), ("b", b)):
                if _near(line[end], old[name]) or _near(line[end], target):
                    line[end] = target
    lines[main], lines[twin] = list(reversed(axis)), list(axis)

    # which crossings carry the lower deck and which the upper one, and how far each is from the span
    chains, reach, side, near = {main: "low", twin: "high"}, {main: (0.0, 0.0), twin: (0.0, 0.0)}, {}, {}
    todo = [("low", 1, a, 0.0), ("low", -1, b, 0.0), ("high", 1, b, 0.0), ("high", -1, a, 0.0)]
    while todo:
        chain, way, node, dist = todo.pop()
        for i, line in enumerate(lines):
            leaves = way > 0 and _near(line[0], node, 1.0)         # a deck that leaves the node goes on forwards,
            arrives = way < 0 and _near(line[-1], node, 1.0)       # one that arrives at it comes from behind
            if i in chains or not (leaves or arrives):
                continue
            chains[i], side[i], near[i] = chain, way, dist
            reach[i] = (dist, dist + _arc(line)) if leaves else (dist + _arc(line), dist)
            todo.append((chain, way, line[-1] if leaves else line[0], dist + _arc(line)))

    lower = [lines[i] for i in chains if chains[i] == "low"]

    def deck(i, line):
        """The pieces of one crossing: each a level of its own, from the grade of the ramp."""
        s0, s1 = reach[i]
        total = _arc(line)
        pieces, run = [], 0.0
        for p, q in zip(line, line[1:]):
            l = math.hypot(q[0] - p[0], q[1] - p[1])
            parts = max(1, math.ceil(l / PIECE))
            for k in range(parts):
                u0, u1 = k / parts, (k + 1) / parts
                pa = (p[0] + (q[0] - p[0]) * u0, p[1] + (q[1] - p[1]) * u0)
                pb = (p[0] + (q[0] - p[0]) * u1, p[1] + (q[1] - p[1]) * u1)
                mid = run + l * (u0 + u1) / 2
                s = s0 + (s1 - s0) * mid / total
                height = max(DECK_FLOOR, SPAN_HEIGHTS[0] - DECK_GRADE * s)
                if chains[i] == "high":                      # above the lower deck where the two run together
                    gap = min(_away(((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2), road) for road in lower)
                    height += DECK_STACK * max(0.0, min(1.0, (22.0 - gap) / 10.0))
                level = max(20, min(119, 19 + round(height / DECK_STEP)))
                pieces.append((level, [pa, pb]))
            run += l
        return pieces

    out, order = [], ["low", "high"]
    for name in order:                                       # in the way the traffic runs: towards the span, over it, away
        mine = [i for i in chains if chains[i] == name]
        sequence = (sorted((i for i in mine if side.get(i) == -1), key=lambda i: -near[i])
                    + [i for i in mine if i in (main, twin)]
                    + sorted((i for i in mine if side.get(i) == 1), key=lambda i: near[i]))
        for i in sequence:
            if i in (main, twin):
                out.append({"k": SPAN_LEVELS[order.index(name)] * 2, "w": SPAN_WIDTH,
                            "p": [round(c * 10) for point in lines[i] for c in point]})
                continue
            width = max(crossings[i]["w"], 18) if crossings[i]["w"] > 7 else crossings[i]["w"]
            for level, (pa, pb) in deck(i, lines[i]):
                out.append({"k": level * 2, "w": width, "p": [round(c * 10) for point in (pa, pb) for c in point]})
    for i, crossing in enumerate(crossings):
        if i not in chains:
            out.append(crossing)

    gone = {osm for _, osm in pylons}
    data["buildings"] = [b for b in data["buildings"] if str(b["osmID"]) not in gone]
    drop = list(extras.get("dropRoads", [])) + [str(r["osmID"]) for r in data["roads"] if r.get("name") == GWANGAN_ROAD]
    return {**extras, "bridges": out, "dropRoads": drop}


def build_district(district):
    with open(os.path.join(RESOURCES, district["dataPath"]), encoding="utf-8") as f:
        data = json.load(f)
    ident = district["id"]
    extras = read_extras(ident)
    extras = great_bridges(ident, data, extras)
    items, marks = merge(data, ident, extras)

    dropped = set(extras.get("dropRoads", []))
    roads = [(ROADS[r["kind"]], r["points"]) for r in data["roads"]
             if r.get("kind") in ROADS and len(r["points"]) >= 2 and str(r.get("osmID")) not in dropped]
    roads += [(9, unpack(line)) for line in extras.get("pierLines", [])]
    greens = [(GREENS.get(g.get("kind"), 0), open_ring(g["polygon"])) for g in data["greenZones"]]
    greens += [(7, unpack(r)) for r in extras.get("ponds", [])]
    greens += [(8, unpack(r)) for r in extras.get("beaches", [])]
    greens += [(9, unpack(r)) for r in extras.get("piers", [])]
    greens = [(kind, points) for kind, points in greens if len(points) >= 3]
    waters = [[unpack(r) for r in rings][:255] for rings in extras.get("water", [])]
    shores = [unpack(line) for line in extras.get("shores", [])]
    bridges = [(b["k"], b["w"], unpack(b["p"])) for b in extras.get("bridges", [])]
    terrain = extras.get("terrain")

    every_point = [p for item in items for ring in item["rings"] for p in ring]
    every_point += [p for _, points in roads + greens for p in points]
    every_point += [p for rings in waters for ring in rings for p in ring]
    reach = max(max(abs(p["x"]), abs(p["z"])) for p in every_point)
    scale = max(0.1, reach / 32000)

    body = bytearray()
    names, named, numbers = [], set(), {}
    for number, item in enumerate(items):
        numbers[id(item)] = number
        body += building_record(item, scale)
    for item in sorted(items, key=lambda i: -i["h"]):             # one entry per name: the tallest
        if item.get("name") and item["name"] not in named:
            named.add(item["name"])
            names.append([numbers[id(item)], item["name"]])
    names.sort()

    landmarks, shapes = [], []
    for label, group in marks:
        if not label:                                     # redrawn, but not a labelled monument
            shapes.append((middle(group[0]["rings"][0]), group[0]["h"]))
            continue
        best = max(group, key=lambda i: i["h"])
        x, z = middle([p for item in group for p in item["rings"][0]])
        landmarks.append({"i": numbers[id(best)], "label": label, "x": round(x, 1), "z": round(z, 1),
                          "h": round(min(650.0, best["h"]), 1)})

    for kind, points in roads + greens:
        body += struct.pack("<BB", kind, 0) + pack_points(points, scale)
    for rings in waters:
        body += struct.pack("<BB", len(rings), 0)
        for ring in rings:
            body += pack_points(ring, scale)
    for line in shores:
        body += pack_points(line, scale)
    for kind, width, line in bridges:
        body += struct.pack("<BB", kind, min(255, round(width * 2))) + pack_points(line, scale)
    if terrain:
        body += struct.pack("<BBHHfff", 1, 0, terrain["nx"], terrain["nz"], terrain["x0"], terrain["z0"], terrain["step"])
        body += struct.pack(f"<{len(terrain['h'])}h", *terrain["h"])
    else:
        body += b"\x00"

    binary = b"MCD2" + struct.pack("<IIIIIIf", len(items), len(roads), len(greens), len(waters), len(shores),
                                   len(bridges), scale) + bytes(body)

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

    for (x, z), height in shapes:                         # the monument's own label clears its top
        near = min(pois, key=lambda p: math.hypot(p["x"] - x, p["z"] - z), default=None)
        if near and math.hypot(near["x"] - x, near["z"] - z) < 40:
            near["top"] = height
    meta = {"anchor": [lat, lon], "names": names, "pois": pois, "landmarks": landmarks}
    if ident in HEROES:
        label, bearing = HEROES[ident]
        meta["hero"] = next(i for i, mark in enumerate(landmarks) if mark["label"] == label)
        if bearing is not None:
            meta["bearing"] = bearing
    return binary, meta, len(items)


def lie_of(data):
    """The relief at the end of a town's ground file (tools/build_relief.mjs), or nothing where the town is level."""
    for at in range(len(data) - 18):
        if data[at] == 1 and data[at + 1] == 0:
            wide, high = struct.unpack_from("<HH", data, at + 2)
            if wide > 1 and high > 1 and at + 18 + wide * high * 2 == len(data):
                return data[at:]
    return b""


def give(source, target):
    """The Island Story's own copy: the same ground, and the relief it has been given stays under it."""
    with open(source, "rb") as f:
        data = f.read()
    if target.endswith(".bin") and not lie_of(data) and os.path.exists(target):
        with open(target, "rb") as f:
            data = data[:-1] + (lie_of(f.read()) or b"\0")
    with open(target, "wb") as f:
        f.write(data)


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
    bali = next(city for city in index if city["id"] == "denpasar")
    for name in (district["id"] + end for district in bali["districts"] for end in (".bin", ".json")):
        give(os.path.join(OUTPUT, name), os.path.join(ISLAND, name))
    with open(os.path.join(ISLAND, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"cities": [bali]}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"total {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
