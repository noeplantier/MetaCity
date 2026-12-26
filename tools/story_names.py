#!/usr/bin/env python3
"""The street names written on the Island Story's map.

    python3 tools/story_names.py            every town
    python3 tools/story_names.py canggu     one
    python3 tools/story_names.py pelabuhan --lines <distilled>/lines.jsonl      a quarter on the island's own ground (`anchor`)

Reads the names the district's own data keeps (MetaCity/Resources/Districts/<Town>.json, or tools/story_grounds/ for a quarter),
which come from OpenStreetMap, and writes web/island/data/cities/<town>/names.json: [[name, class, [x, z, x, z, ...]], ...], in metres,
class 3 for a road that carries through traffic, 2 for a street, 1 for a lane or a path. Nothing is fetched, nothing is made up.
"""
import json
import math
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CITIES = ROOT / 'web' / 'island' / 'data' / 'cities'
MARGIN = 160                                            # metres past the area one plays in: as far as the map is painted
SHORT = 45                                              # metres: a name needs that much street to be written on
CLASS = {**dict.fromkeys(['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], 3), **dict.fromkeys(['residential', 'unclassified', 'living_street'], 2)}


def simplified(points, within):
    """Douglas-Peucker: the fewest points that stay `within` metres of the line."""
    if len(points) < 3:
        return points
    (ax, az), (bx, bz) = points[0], points[-1]
    dx, dz = bx - ax, bz - az
    square = dx * dx + dz * dz or 1e-9
    far, at = 0, 0
    for i, (x, z) in enumerate(points[1:-1], 1):
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / square))
        d = math.hypot(x - ax - dx * t, z - az - dz * t)
        if d > far:
            far, at = d, i
    if far <= within:
        return [points[0], points[-1]]
    return simplified(points[:at + 1], within)[:-1] + simplified(points[at:], within)


def joined(lines):
    """Pieces of one street that meet end to end, as whole lines."""
    lines = [list(line) for line in lines]
    again = True
    while again:
        again = False
        for i, a in enumerate(lines):
            for j, b in enumerate(lines):
                if i == j:
                    continue
                for one, two in ((a, b), (a, b[::-1]), (a[::-1], b)):
                    if math.dist(one[-1], two[0]) < 1.5:
                        lines[i] = one + two[1:]
                        del lines[j]
                        again = True
                        break
                if again:
                    break
            if again:
                break
    return lines


def inside(line, box):
    """The stretches of `line` that lie in `box` (x0, x1, z0, z1), cut at its edges."""
    parts, now = [], []
    for (ax, az), (bx, bz) in zip(line, line[1:]):
        t0, t1 = 0.0, 1.0
        for p, q in ((ax - bx, ax - box[0]), (bx - ax, box[1] - ax), (az - bz, az - box[2]), (bz - az, box[3] - az)):
            if p == 0:
                t1 = t1 if q >= 0 else -1
            elif p < 0:
                t0 = max(t0, q / p)
            else:
                t1 = min(t1, q / p)
        if t0 >= t1:
            continue
        a, b = (ax + (bx - ax) * t0, az + (bz - az) * t0), (ax + (bx - ax) * t1, az + (bz - az) * t1)
        if not now or math.dist(now[-1], a) > 1e-6:
            now = [a]
            parts.append(now)
        now.append(b)
    return parts


# Written on the map by somebody, and not a street's name there.
DOUBTFUL = {'Elvis Presley Boulevard'}


def island_roads(path, anchor, box):
    """The named streets round `anchor`, out of the lines tools/build_bali.mjs reads, in metres from it."""
    lat, lon = anchor
    across = 111320 * math.cos(math.radians(lat))
    for row in open(path, encoding='utf-8'):
        _, kind, tags, flat = json.loads(row)
        name = tags.get('name', '')
        if not kind.startswith('h:') or not (CLASS.get(kind[2:]) or name.startswith(('Jalan', 'Jl', 'Gang', 'Gg'))):
            continue                                    # a path of a hotel's grounds may bear the hotel's name
        points = [{'x': (b / 1e7 - lon) * across, 'z': (lat - a / 1e7) * 111320} for a, b in zip(flat[::2], flat[1::2])]
        if name and name not in DOUBTFUL and any(box[0] < p['x'] < box[1] and box[2] < p['z'] < box[3] for p in points):
            yield {'name': name, 'kind': kind[2:], 'points': points}


def main(town, lines=None):
    folder = CITIES / town
    city = json.loads((folder / 'city.json').read_text())
    if 'anchor' in city and not lines:
        print(f'{town}: left as it is, for want of --lines')
        return
    quarter = ROOT / 'tools' / 'story_grounds' / f"{city['id']}.json"
    area, streets = city['area'], {}
    box = (area['minX'] - MARGIN, area['maxX'] + MARGIN, area['minZ'] - MARGIN, area['maxZ'] + MARGIN)
    roads = island_roads(lines, city['anchor'], box) if 'anchor' in city else json.loads((quarter if quarter.exists() else ROOT / 'MetaCity' / 'Resources' / 'Districts' / f"{city['id']}.json").read_text())['roads']
    for road in roads:
        name, line = (road.get('name') or '').strip(), [(p['x'], p['z']) for p in road['points']]
        for part in inside(line, box) if name else []:
            streets.setdefault((name, CLASS.get(road['kind'], 1)), []).append(part)
    rows = []
    for (name, kind), lines in sorted(streets.items(), key=lambda s: (-s[0][1], s[0][0])):
        for line in joined(lines):
            if sum(math.dist(a, b) for a, b in zip(line, line[1:])) >= SHORT:
                rows.append(json.dumps([name, kind, [round(v) for p in simplified(line, 1.5) for v in p]], ensure_ascii=False, separators=(',', ':')))
    (folder / 'names.json').write_text('[\n' + ',\n'.join(rows) + '\n]\n')
    print(f'{town}: {len(rows)} lines, {len(streets)} streets, {(folder / "names.json").stat().st_size} bytes')


args = sys.argv[1:]
source = args.pop(args.index('--lines') + 1) if '--lines' in args else None
for one in [a for a in args if a != '--lines'] or sorted(p.name for p in CITIES.iterdir() if p.is_dir()):
    main(one.lower(), source)
