#!/usr/bin/env python3
"""Build the grounds that only the Island Story uses: places that are not districts of the app, so not in web/data/index.json.

    python3 tools/build_story_grounds.py                  writes web/island/data/story/<id>.bin and <id>.json
    python3 -I tools/build_story_grounds.py --extras <raw-dir> <id>     first distils <raw-dir>/osm/<id>.json into tools/web_extras/<id>.json

Same formats and same code as the districts (tools/build_web_data.py, tools/build_web_extras.py); a ground's source is
tools/story_grounds/<id>.json, written by tools/fetch_district_data.py. Data © OpenStreetMap contributors (ODbL).

Where OpenStreetMap has the shore but no beach, STRANDS lays one: a strip behind the shoreline, typical and not surveyed.
"""
import glob
import json
import math
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_web_data
import build_web_extras

GROUNDS = os.path.join(HERE, "story_grounds")
OUTPUT = os.path.join(build_web_data.ISLAND, "story")

# How many metres of sand there are behind the shore, where nothing stands in the way.
STRANDS = {"Biaung": 64}
ROAD_ROOM = {"footway": None, "path": None, "steps": None, "cycleway": None, "track": 3.0, "service": 4.0}     # None: a path over the sand


def shoreline(extras):
    """The sea's outline without the edge of the map that closes it; the sea is on its right."""
    ring = max(([(body[0][i] / 10, body[0][i + 1] / 10) for i in range(0, len(body[0]) - 1, 2)] for body in extras["water"]),
               key=lambda r: build_web_data.area([{"x": x, "z": z} for x, z in r]))
    sides = [f(p[k] for p in ring) for k in (0, 1) for f in (min, max)]
    on = [{i for i, s in enumerate(sides) if abs(p[i // 2] - s) < 0.2} for p in ring]
    first = next(i for i in range(len(ring)) if on[i - 1] & on[i] and not on[i] & on[(i + 1) % len(ring)])
    out = []
    for k in range(len(ring)):
        i = (first + k) % len(ring)
        out.append(ring[i])
        if k and on[i] & on[(i + 1) % len(ring)]:
            break
    return out


def strand(data, extras, wide, step=6.0):
    """The beach: rings of sand between the shore and `wide` metres inland, short of the streets, the houses and the rivers."""
    shore, walk = shoreline(extras), []
    for a, b in zip(shore, shore[1:]):
        n = max(1, round(math.dist(a, b) / step))
        walk += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    walls = [(p, q, 2.5) for b in data["buildings"] for p, q in zip(b["polygon"], b["polygon"][1:] + b["polygon"][:1])]
    walls += [(p, q, ROAD_ROOM.get(r["kind"], 5.0)) for r in data["roads"] if ROAD_ROOM.get(r["kind"], 5.0) for p, q in zip(r["points"], r["points"][1:])]
    walls = [w for w in walls if min(w[0]["x"], w[1]["x"]) < max(p[0] for p in walk) + wide and max(w[0]["x"], w[1]["x"]) > min(p[0] for p in walk) - wide]
    rivers = [build_web_data.unpack(ring) for body in extras["water"] for ring in body if (body[0][0] / 10, body[0][1] / 10) not in shore]
    deep = []
    for i, (x, z) in enumerate(walk):
        (ax, az), (bx, bz) = walk[max(0, i - 5)], walk[min(len(walk) - 1, i + 5)]
        long = math.hypot(bx - ax, bz - az)
        nx, nz = (bz - az) / long, -(bx - ax) / long           # inland: the sea is on the right
        d = 0.0
        while d < wide:
            px, pz = x + nx * (d + 1), z + nz * (d + 1)
            if any(build_web_data.contains(r, px, pz) for r in rivers) or any(build_web_data.segment_distance(px, pz, a, b) < room for a, b, room in walls):
                break
            d += 1
        deep.append((d, nx, nz))
    least = [min(deep[k][0] for k in range(max(0, i - 1), min(len(deep), i + 2))) for i in range(len(deep))]
    even = [min(least[i], sum(least[max(0, i - 3):i + 4]) / len(least[max(0, i - 3):i + 4])) for i in range(len(deep))]
    rings, run = [], []
    for i in range(len(walk) + 1):
        if i < len(walk) and even[i] >= 4:
            run.append(i)
        elif run:
            if len(run) > 3:
                back = [(walk[k][0] + deep[k][1] * even[k], walk[k][1] + deep[k][2] * even[k]) for k in run]
                rings.append([walk[k] for k in run] + back[::-1])
            run = []
    return [[{"x": round(x, 1), "z": round(z, 1)} for x, z in ring] for ring in rings]


def ground(path):
    """What the builders call a district; the paths they join to the app's resources may be absolute."""
    return {"id": os.path.splitext(os.path.basename(path))[0], "dataPath": path}


def main():
    if sys.argv[1:2] == ["--extras"]:
        raw, ident = sys.argv[2:4]
        build_web_extras.build(raw, ground(os.path.join(GROUNDS, ident + ".json")), "denpasar")
        return
    os.makedirs(OUTPUT, exist_ok=True)
    for path in sorted(glob.glob(os.path.join(GROUNDS, "*.json"))):
        ident = ground(path)["id"]
        if os.path.exists(os.path.join(build_web_data.ISLAND, ident + ".bin")):
            continue                                          # a town, not a quarter: its ground is build_island_towns.mjs's
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        data["greenZones"] = [g for g in data["greenZones"] if g["kind"] != "natural=water"]      # banks, some of them open lines: the water is in the extras
        if ident in STRANDS:
            sand = strand(data, build_web_data.read_extras(ident), STRANDS[ident])
            data["greenZones"] += [{"name": None, "kind": "natural=beach", "polygon": ring} for ring in sand]
        with tempfile.TemporaryDirectory() as folder:
            whole = os.path.join(folder, ident + ".json")
            with open(whole, "w", encoding="utf-8") as f:
                json.dump(data, f)
            binary, meta, count = build_web_data.build_district(ground(whole))
        with open(os.path.join(OUTPUT, ident + ".bin"), "wb") as f:
            f.write(binary)
        with open(os.path.join(OUTPUT, ident + ".json"), "w", encoding="utf-8") as f:
            f.write(json.dumps(meta, ensure_ascii=False, separators=(",", ":")))
        print(f"{ident:17} {count:5} buildings {len(binary) / 1024:7.0f} KB")


if __name__ == "__main__":
    main()
