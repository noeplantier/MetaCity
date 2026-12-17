#!/usr/bin/env python3
"""Distil the PLATEAU building files (tools/fetch_plateau_heights.py) into tools/plateau_heights.json:
for each building of a Tokyo district whose height is only estimated, the surveyed height of the
PLATEAU building that stands on the same ground. tools/build_web_data.py reads that file.

    python3 -I tools/build_plateau_heights.py <raw-dir> [district ...]

A building of the district is matched when at least half of the points inside its footprint fall in
one PLATEAU building and the two footprints are of a similar size (not a shop inside a tower's podium). The raw files are untrusted: they are only parsed as XML and every value is
checked. The buildings the app already has a surveyed height for (OpenStreetMap tags) are left as
they are, and compared with PLATEAU to say how far the two agree.

Source: Project PLATEAU, Ministry of Land, Infrastructure, Transport and Tourism (MLIT), Japan,
"3D city model of Tokyo 23 wards (2020)". Used under the PLATEAU Site Policy, with credit.
"""
import gzip
import json
import math
import os
import statistics
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESOURCES = os.path.join(ROOT, "MetaCity", "Resources")
OUTPUT = os.path.join(ROOT, "tools", "plateau_heights.json")

BLDG = "{http://www.opengis.net/citygml/building/2.0}"
GML = "{http://www.opengis.net/gml}"
CELL = 40.0                                    # metres: size of the squares of the spatial index
SHARE = 0.5                                    # of a footprint that one PLATEAU building must cover
SIZE = (0.4, 2.5)                              # footprint area of the building against the PLATEAU one: the same building
LOWEST, HIGHEST = 2.0, 300.0                   # metres: what a measured height may be
TRUST = (40, 0.5)                              # a district is kept if, of at least 40 buildings with an OSM-tagged
                                               # height, half agree with PLATEAU (within 3 m or 20%)


def districts():
    with open(os.path.join(RESOURCES, "CityManifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    for island in manifest["islands"]:
        for city in island["cities"]:
            if city["id"] == "tokyo":
                for district in city["districts"]:
                    if district.get("dataBundled"):
                        yield district


def read_buildings(path):
    """[(id, height, ring)] of one file: ring is [(lat, lon), ...], the roof edge as surveyed."""
    found = []
    with gzip.open(path, "rb") as f:
        for _, element in ET.iterparse(f, events=("end",)):
            if element.tag != BLDG + "Building":
                continue
            height = element.find(BLDG + "measuredHeight")
            edge = element.find(BLDG + "lod0RoofEdge")
            try:
                value = float(height.text)
            except (AttributeError, TypeError, ValueError):
                value = None
            if value is not None and LOWEST <= value <= HIGHEST and edge is not None:
                for ring in edge.iter(GML + "posList"):
                    numbers = [float(v) for v in (ring.text or "").split()]
                    if len(numbers) >= 9 and len(numbers) % 3 == 0:
                        points = [(numbers[i], numbers[i + 1]) for i in range(0, len(numbers), 3)]
                        found.append((element.get("{http://www.opengis.net/gml}id"), value, points))
            element.clear()
    return found


def inside(x, z, ring):
    hit = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, zi = ring[i]
        xj, zj = ring[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            hit = not hit
        j = i
    return hit


def area(ring):
    total = 0.0
    for i, (x, z) in enumerate(ring):
        x2, z2 = ring[(i + 1) % len(ring)]
        total += x * z2 - x2 * z
    return abs(total) / 2


def samples(ring):
    """Points inside a footprint, about 36 of them for a medium building, never fewer than one."""
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    step = min(3.0, max(0.7, math.sqrt(area(ring)) / 6))
    out = []
    x = min(xs) + step / 2
    while x < max(xs):
        z = min(zs) + step / 2
        while z < max(zs):
            if inside(x, z, ring):
                out.append((x, z))
            z += step
        x += step
    if not out:
        out.append((sum(xs) / len(xs), sum(zs) / len(zs)))
    return out


def distil(district, files, found):
    with open(os.path.join(RESOURCES, district["dataPath"]), encoding="utf-8") as f:
        data = json.load(f)
    lat0, lon0 = data["anchorLatitude"], data["anchorLongitude"]
    per_lon = 111_320.0 * math.cos(math.radians(lat0))

    def local(points):
        return [(round((lon - lon0) * per_lon, 2), round(-(lat - lat0) * 111_320.0, 2)) for lat, lon in points]

    index, plateau = {}, []
    xs = [p["x"] for b in data["buildings"] for p in b["polygon"]]
    zs = [p["z"] for b in data["buildings"] for p in b["polygon"]]
    box = (min(xs) - 80, max(xs) + 80, min(zs) - 80, max(zs) + 80)
    for ident, height, points in found:
        ring = local(points)
        x0, x1 = min(p[0] for p in ring), max(p[0] for p in ring)
        z0, z1 = min(p[1] for p in ring), max(p[1] for p in ring)
        if x1 < box[0] or x0 > box[1] or z1 < box[2] or z0 > box[3]:
            continue
        number = len(plateau)
        plateau.append((height, ring))
        for i in range(int(x0 // CELL), int(x1 // CELL) + 1):
            for j in range(int(z0 // CELL), int(z1 // CELL) + 1):
                index.setdefault((i, j), []).append(number)

    heights, compared, rows = {}, [], {"buildings": 0, "estimated": 0, "matched": 0}
    for building in data["buildings"]:
        ring = [(p["x"], p["z"]) for p in building["polygon"]]
        if len(ring) > 1 and ring[0] == ring[-1]:
            ring = ring[:-1]
        if len(ring) < 3:
            continue
        rows["buildings"] += 1
        votes, points = {}, samples(ring)
        for x, z in points:
            for number in index.get((int(x // CELL), int(z // CELL)), ()):
                if inside(x, z, plateau[number][1]):
                    votes[number] = votes.get(number, 0) + 1
        best = max(votes, key=votes.get) if votes else None
        matched = best is not None and votes[best] / len(points) >= SHARE
        if matched:
            ratio = area(ring) / max(1.0, area(plateau[best][1]))
            matched = SIZE[0] <= ratio <= SIZE[1]
        if building["isHeightEstimated"]:
            rows["estimated"] += 1
            if matched:
                rows["matched"] += 1
                heights[str(building["osmID"])] = round(plateau[best][0], 1)
        elif matched:
            compared.append((building["heightMeters"], plateau[best][0]))
    return heights, compared, rows


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    raw, wanted = sys.argv[1], set(sys.argv[2:])
    files = sorted(n for n in os.listdir(raw) if n.endswith("_bldg.gml.gz"))
    if not files:
        sys.exit(f"no *_bldg.gml.gz in {raw}")
    found = []
    for name in files:
        found += read_buildings(os.path.join(raw, name))
    print(f"{len(found)} PLATEAU footprints read from {len(files)} files")

    result = {}
    if os.path.exists(OUTPUT):
        with open(OUTPUT, encoding="utf-8") as f:
            result = json.load(f).get("districts", {})
    for district in districts():
        if wanted and district["id"] not in wanted:
            continue
        heights, compared, rows = distil(district, files, found)
        near = sum(1 for a, b in compared if abs(a - b) <= max(3.0, 0.2 * a))
        trusted = len(compared) >= TRUST[0] and near >= TRUST[1] * len(compared)
        result[district["id"]] = dict(sorted(heights.items())) if trusted else {}
        line = (f"{district['id']:<10} {rows['buildings']:>5} buildings, {rows['estimated']:>5} estimated, "
                f"{rows['matched']:>5} given a PLATEAU height ({100 * rows['matched'] / max(1, rows['estimated']):.0f}%)")
        if compared:
            ratios = [b / a for a, b in compared]
            line += (f"; against {len(compared)} OSM-tagged heights: median PLATEAU/OSM {statistics.median(ratios):.2f}, "
                     f"{100 * near / len(compared):.0f}% within 3 m or 20%")
        if not trusted:
            line += "  -> NOT KEPT: the district's footprints do not line up well enough with PLATEAU"
        print(line)
    document = {
        "source": "Project PLATEAU, MLIT Japan: 3D city model of Tokyo 23 wards (2020), bldg:measuredHeight",
        "licence": "PLATEAU Site Policy, section 3 (free use with credit): https://www.mlit.go.jp/plateau/site-policy/",
        "districts": dict(sorted(result.items())),
    }
    with open(OUTPUT, "w", encoding="utf-8") as f:
        json.dump(document, f, ensure_ascii=False, separators=(",", ":"), sort_keys=False)
        f.write("\n")
    print(f"{OUTPUT}: {os.path.getsize(OUTPUT) / 1000:.0f} kB")


if __name__ == "__main__":
    main()
