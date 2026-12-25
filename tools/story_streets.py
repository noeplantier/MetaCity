#!/usr/bin/env python3
"""The plan of a town's streets for the Island Story: which are main roads, shopping streets, beach roads, lanes, gangs.

    python3 tools/story_streets.py canggu

Reads the street names and classes that the district's own data keeps (MetaCity/Resources/Districts/<Town>.json, from
OpenStreetMap) and what the town's city.json says of them (`streets.plan`: which names have which rank), and writes
web/island/data/cities/<town>/streets.json: the lines of each rank, rounded to the metre. Nothing is fetched, nothing is made up:
a street without a rank keeps the class it has on the map.

A gang is a narrow lane: what the map calls a living street, a street named Gang something, or an unnamed residential
street shorter than 350 m that ends nowhere.
"""
import collections
import json
import math
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MARGIN = 120                                            # metres past the area one plays in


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


def main(town):
    folder = ROOT / 'web' / 'island' / 'data' / 'cities' / town.lower()
    city = json.loads((folder / 'city.json').read_text())
    district = json.loads((ROOT / 'MetaCity' / 'Resources' / 'Districts' / f"{city['id']}.json").read_text())
    area, plan = city['area'], city['streets']['plan']
    ranked = {name: rank for rank, spec in plan.items() for name in spec.get('names', [])}
    lines = [(r, [(p['x'], p['z']) for p in r['points']]) for r in district['roads']]
    ends = collections.Counter()
    for _, line in lines:
        for p in line:
            ends[(round(p[0]), round(p[1]))] += 1

    def rank_of(road, line):
        name = road.get('name') or ''
        if name in ranked:
            return ranked[name] if road['kind'] not in ('service', 'footway', 'path', 'steps', 'track') else None
        if 'gang' not in plan:
            return None
        if road['kind'] == 'living_street' or name.startswith('Gang ') and road['kind'] == 'residential':
            return 'gang'
        long = sum(math.dist(a, b) for a, b in zip(line, line[1:]))
        stops = any(ends[(round(p[0]), round(p[1]))] < 2 for p in (line[0], line[-1]))
        return 'gang' if road['kind'] == 'residential' and not name and stops and long < 350 else None

    out, seen = {rank: [] for rank in plan}, set()
    for road, line in lines:
        if not any(area['minX'] - MARGIN < x < area['maxX'] + MARGIN and area['minZ'] - MARGIN < z < area['maxZ'] + MARGIN for x, z in line):
            continue
        rank = rank_of(road, line)
        if rank:
            seen.add(road.get('name'))
            out[rank].append([round(v) for p in simplified(line, 0.6) for v in p])
    missing = sorted(set(ranked) - seen)
    if missing:
        sys.exit(f'No such street in {city["id"]}: {", ".join(missing)}')
    rows = ',\n'.join(f'  {json.dumps(rank)}: [\n' + ',\n'.join('    ' + json.dumps(line, separators=(',', ':')) for line in found) + '\n  ]' for rank, found in out.items())
    (folder / 'streets.json').write_text('{\n' + rows + '\n}\n')
    print(', '.join(f'{len(found)} {rank}' for rank, found in out.items()), '->', (folder / 'streets.json').relative_to(ROOT), (folder / 'streets.json').stat().st_size, 'bytes')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'canggu')
