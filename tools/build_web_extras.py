#!/usr/bin/env python3
"""Distil the raw downloads (tools/fetch_web_extras.py) into tools/web_extras/<id>.json, which
tools/build_web_data.py merges with the app's district files: water and shores, beaches, piers,
bridges and viaducts, 3D building parts, courtyard buildings, surveyed colours and roofs, relief.

    python3 -I tools/build_web_extras.py <raw-dir> [district ...]

The raw files are untrusted: they are only ever parsed as JSON and PNG, and every value is checked.
Coordinates are written as flat [x, z, x, z, ...] lists in decimetres, x east and z south of the
district's anchor. Data © OpenStreetMap contributors (ODbL); elevation: Mapzen terrain tiles.
"""
import json
import math
import os
import struct
import sys
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESOURCES = os.path.join(ROOT, "MetaCity", "Resources")
OUTPUT = os.path.join(ROOT, "tools", "web_extras")
CITIES = ["tokyo", "paris", "newyork", "london", "denpasar", "seoul", "busan"]
ZOOM = 13

# ---------------------------------------------------------------------------------- tag values

COLOURS = {
    "white": (232, 230, 224), "snow": (236, 236, 234), "ivory": (232, 224, 204), "beige": (214, 198, 168),
    "cream": (228, 214, 180), "tan": (196, 170, 132), "sand": (210, 188, 146), "yellow": (214, 188, 112),
    "gold": (206, 166, 76), "orange": (198, 128, 76), "red": (166, 78, 62), "darkred": (130, 56, 48),
    "maroon": (120, 56, 52), "brown": (128, 92, 68), "saddlebrown": (120, 80, 56), "green": (106, 144, 118),
    "darkgreen": (66, 96, 78), "olive": (128, 128, 84), "teal": (78, 128, 128), "blue": (92, 122, 162),
    "lightblue": (150, 180, 204), "darkblue": (60, 76, 116), "navy": (56, 68, 104), "purple": (120, 96, 140),
    "pink": (206, 150, 150), "grey": (150, 150, 150), "gray": (150, 150, 150), "lightgrey": (192, 192, 190),
    "lightgray": (192, 192, 190), "darkgrey": (96, 98, 102), "darkgray": (96, 98, 102), "silver": (184, 188, 194),
    "black": (52, 54, 58), "copper": (112, 158, 140), "bronze": (138, 110, 78), "slategray": (112, 122, 134),
    "slategrey": (112, 122, 134), "terracotta": (178, 100, 72), "brick": (163, 92, 70),
}
MATERIALS = {"glass": 1, "mirror": 1, "stone": 2, "sandstone": 2, "limestone": 2, "granite": 2, "marble": 2,
             "brick": 3, "plaster": 3, "concrete": 3, "cement_block": 3, "render": 3, "stucco": 3,
             "metal": 4, "steel": 4, "aluminium": 4, "aluminum": 4, "wood": 5, "timber": 5, "timber_framing": 5}
MATERIAL_TINT = {"brick": (163, 92, 70), "concrete": (174, 170, 163), "sandstone": (204, 176, 134),
                 "limestone": (214, 202, 172), "granite": (158, 152, 148), "marble": (228, 224, 216)}
ROOF_TINT = {"copper": (112, 158, 140), "lead": (128, 134, 142), "zinc": (140, 150, 164), "slate": (92, 98, 112),
             "roof_tiles": (170, 86, 62), "tile": (170, 86, 62), "tiles": (170, 86, 62), "gold": (214, 170, 72),
             "glass": (132, 164, 184), "metal": (152, 158, 166)}
ROOFS = {"flat": 1, "gabled": 2, "gambrel": 2, "saltbox": 2, "hipped": 3, "half-hipped": 3, "side_hipped": 3,
         "pyramidal": 4, "cone": 4, "conical": 4, "dome": 5, "onion": 6, "skillion": 7, "lean_to": 7,
         "round": 8, "mansard": 9}


def number(value):
    """A length or count from a tag: "12", "12.5 m", "12,5", "40'" (feet). None when unreadable."""
    if not isinstance(value, str):
        return None
    text = value.strip().lower().replace(",", ".")
    feet = text.endswith("'") or text.endswith("ft")
    text = text.rstrip("'").replace("ft", "").replace("meters", "").replace("metres", "").replace("m", "").strip()
    try:
        out = float(text)
    except ValueError:
        return None
    if not math.isfinite(out):
        return None
    out *= 0.3048 if feet else 1.0
    return out if -5 <= out <= 900 else None


def colour(value):
    """[r, g, b] for a colour tag, softened so that no facade glows like a toy."""
    if not isinstance(value, str):
        return None
    text = value.strip().lower().replace(" ", "").replace("_", "")
    rgb = COLOURS.get(text)
    if rgb is None and text.startswith("#"):
        digits = text[1:]
        if len(digits) == 3:
            digits = "".join(c * 2 for c in digits)
        if len(digits) == 6 and all(c in "0123456789abcdef" for c in digits):
            rgb = tuple(int(digits[i:i + 2], 16) for i in (0, 2, 4))
    if rgb is None:
        return None
    mean = sum(rgb) / 3
    return [int(min(238, max(40, c * 0.84 + mean * 0.12 + 6))) for c in rgb]


def surface(tags):
    """The look a building or part is tagged with: wall and roof colours, material, roof shape."""
    out = {}
    material = tags.get("building:material") or tags.get("material")
    wall = colour(tags.get("building:colour") or tags.get("colour"))
    if wall is None and material in MATERIAL_TINT:
        wall = list(MATERIAL_TINT[material])
    if wall:
        out["w"] = wall
    if material in MATERIALS:
        out["t"] = MATERIALS[material]
    roof_material = tags.get("roof:material")
    roof = colour(tags.get("roof:colour")) or (list(ROOF_TINT[roof_material]) if roof_material in ROOF_TINT else None)
    if roof:
        out["c"] = roof
    shape = ROOFS.get(tags.get("roof:shape"))
    if shape:
        out["s"] = shape
    return out


def heights(tags):
    """(height, min height) in metres from the tags; height None when they do not say."""
    top = number(tags.get("height") or tags.get("building:height"))
    if top is None:
        levels = number(tags.get("building:levels"))
        if levels is not None and 0 < levels < 200:
            top = levels * 3.2 + (number(tags.get("roof:height")) or (number(tags.get("roof:levels")) or 0) * 3)
    low = number(tags.get("min_height"))
    if low is None:
        level = number(tags.get("building:min_level"))
        low = level * 3.2 if level else 0.0
    return top, max(0.0, low)


# ---------------------------------------------------------------------------------- plane geometry

def signed_area(ring):
    """Positive when the ring runs clockwise seen from above with north up: inside is on its right."""
    total = 0.0
    for i, a in enumerate(ring):
        b = ring[(i + 1) % len(ring)]
        total += a[0] * b[1] - b[0] * a[1]
    return total / 2


def oriented(ring, positive=True):
    return ring if (signed_area(ring) > 0) == positive else ring[::-1]


def inside(x, z, ring):
    hit = False
    j = len(ring) - 1
    for i, a in enumerate(ring):
        b = ring[j]
        if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]:
            hit = not hit
        j = i
    return hit


def within(x, z, rings):
    """Even-odd: inside the outline and outside its holes."""
    return sum(inside(x, z, r) for r in rings) % 2 == 1


def bbox(points):
    xs, zs = [p[0] for p in points], [p[1] for p in points]
    return min(xs), min(zs), max(xs), max(zs)


def centroid(ring):
    return sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)


def trim(ring):
    """Without repeated points, and without the closing copy of the first one."""
    out = []
    for p in ring:
        if not out or abs(p[0] - out[-1][0]) + abs(p[1] - out[-1][1]) > 0.05:
            out.append(p)
    if len(out) > 1 and abs(out[0][0] - out[-1][0]) + abs(out[0][1] - out[-1][1]) <= 0.05:
        out.pop()
    return out


def simplify(line, tolerance):
    """Douglas-Peucker, without recursion."""
    if len(line) < 3:
        return line
    keep = [False] * len(line)
    keep[0] = keep[-1] = True
    stack = [(0, len(line) - 1)]
    while stack:
        a, b = stack.pop()
        far, at = tolerance, None
        ax, az = line[a]
        dx, dz = line[b][0] - ax, line[b][1] - az
        length = math.hypot(dx, dz)
        for i in range(a + 1, b):
            px, pz = line[i][0] - ax, line[i][1] - az
            d = abs(px * dz - pz * dx) / length if length > 1e-6 else math.hypot(px, pz)
            if d > far:
                far, at = d, i
        if at is not None:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(line, keep) if k]


def simplify_ring(ring, tolerance):
    if len(ring) < 8:
        return ring
    half = len(ring) // 2
    out = simplify(ring[:half + 1], tolerance)[:-1] + simplify(ring[half:] + ring[:1], tolerance)[:-1]
    return out if len(out) >= 3 else ring


def assemble(ways):
    """Joins open ways end to end into closed rings (relation members come in any direction)."""
    rings, open_ways = [], []
    for way in ways:
        if len(way) < 2:
            continue
        (rings if way[0] == way[-1] else open_ways).append(list(way))
    while open_ways:
        chain = open_ways.pop()
        grew = True
        while chain[0] != chain[-1] and grew:
            grew = False
            for i, way in enumerate(open_ways):
                if way[0] == chain[-1]:
                    chain += way[1:]
                elif way[-1] == chain[-1]:
                    chain += way[::-1][1:]
                elif way[-1] == chain[0]:
                    chain[:0] = way[:-1]
                elif way[0] == chain[0]:
                    chain[:0] = way[::-1][:-1]
                else:
                    continue
                open_ways.pop(i)
                grew = True
                break
        rings.append(chain)
    return [t for t in (trim(r) for r in rings) if len(t) >= 3]


def join_directed(ways):
    """Joins ways end to start only, keeping their direction (coastlines)."""
    starts = {}
    for i, way in enumerate(ways):
        starts.setdefault(way[0], []).append(i)
    ends = {way[-1] for way in ways}
    used, chains = set(), []
    order = sorted(range(len(ways)), key=lambda i: ways[i][0] in ends)   # open heads first
    for i in order:
        if i in used:
            continue
        used.add(i)
        chain = list(ways[i])
        while chain[0] != chain[-1]:
            following = next((j for j in starts.get(chain[-1], []) if j not in used), None)
            if following is None:
                break
            used.add(following)
            chain += ways[following][1:]
        chains.append(chain)
    return chains


def join_any(lines):
    """Joins lines sharing an end, whatever their direction, into longer chains (viaducts)."""
    out = [list(line) for line in lines if len(line) >= 2]
    merged = True
    while merged:
        merged = False
        for i in range(len(out)):
            for j in range(len(out)):
                if i == j or not out[i] or not out[j]:
                    continue
                a, b = out[i], out[j]
                if a[-1] == b[0]:
                    out[i], out[j] = a + b[1:], []
                elif a[-1] == b[-1]:
                    out[i], out[j] = a + b[::-1][1:], []
                elif a[0] == b[0]:
                    out[i], out[j] = a[::-1] + b[1:], []
                else:
                    continue
                merged = True
    return [line for line in out if line]


def clip_ring(ring, box):
    """Sutherland-Hodgman against the box; enough for filling by parity."""
    x0, z0, x1, z1 = box
    for axis, limit, keep_less in ((0, x0, False), (0, x1, True), (1, z0, False), (1, z1, True)):
        out = []
        for i, b in enumerate(ring):
            a = ring[i - 1]
            a_in = a[axis] <= limit if keep_less else a[axis] >= limit
            b_in = b[axis] <= limit if keep_less else b[axis] >= limit
            if a_in != b_in:
                t = (limit - a[axis]) / (b[axis] - a[axis])
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            if b_in:
                out.append(b)
        ring = out
        if len(ring) < 3:
            return []
    return trim(ring)


def clip_line(line, box):
    """The stretches of a polyline inside the box, in order."""
    x0, z0, x1, z1 = box
    pieces, current = [], []
    for a, b in zip(line, line[1:]):
        t0, t1 = 0.0, 1.0
        dx, dz = b[0] - a[0], b[1] - a[1]
        visible = True
        for p, q in ((-dx, a[0] - x0), (dx, x1 - a[0]), (-dz, a[1] - z0), (dz, z1 - a[1])):
            if p == 0:
                if q < 0:
                    visible = False
                    break
            else:
                r = q / p
                if p < 0:
                    t0 = max(t0, r)
                else:
                    t1 = min(t1, r)
        if not visible or t0 > t1:
            if current:
                pieces.append(current)
                current = []
            continue
        start = (a[0] + dx * t0, a[1] + dz * t0)
        end = (a[0] + dx * t1, a[1] + dz * t1)
        if not current:
            current = [start]
        current.append(end)
        if t1 < 1.0:
            pieces.append(current)
            current = []
    if current:
        pieces.append(current)
    return pieces


def ocean(coastlines, box):
    """Sea polygons inside the box from coastline ways, which keep the water on their right."""
    x0, z0, x1, z1 = box
    corner = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]     # clockwise from the north-west

    def along(p):                                        # position of a boundary point, 0 to 4
        x, z = p
        side = min((abs(z - z0), 0), (abs(x - x1), 1), (abs(z - z1), 2), (abs(x - x0), 3))[1]
        if side == 0:
            return (x - x0) / (x1 - x0)
        if side == 1:
            return 1 + (z - z0) / (z1 - z0)
        if side == 2:
            return 2 + (x1 - x) / (x1 - x0)
        return 3 + (z1 - z) / (z1 - z0)

    def corners(a, b):
        out, span = [], (b - a) % 4
        k = math.floor(a) + 1
        while k - a < span:
            out.append(corner[k % 4])
            k += 1
        return out

    pieces, islands = [], []
    for chain in join_directed(coastlines):
        closed = chain[0] == chain[-1]
        if closed and all(x0 <= p[0] <= x1 and z0 <= p[1] <= z1 for p in chain):
            island = trim(chain)
            if len(island) >= 3 and signed_area(island) < -150:
                islands.append(island)
            continue
        if closed:
            out = next((i for i, p in enumerate(chain) if not (x0 <= p[0] <= x1 and z0 <= p[1] <= z1)), 0)
            chain = chain[out:-1] + chain[:out + 1]
        pieces += [p for p in clip_line(chain, box) if len(p) >= 2]

    rings = []
    unused = set(range(len(pieces)))
    while unused:
        first = unused.pop()
        ring, at = list(pieces[first]), first
        while True:
            leave = along(pieces[at][-1])
            following = min(unused | {first}, key=lambda i: (along(pieces[i][0]) - leave) % 4)
            ring += corners(leave, along(pieces[following][0]))
            if following == first:
                break
            unused.remove(following)
            ring += pieces[following]
            at = following
        ring = trim(ring)
        if len(ring) >= 3 and abs(signed_area(ring)) > 100:
            rings.append(ring)
    if not rings and islands:
        rings.append(list(corner))
    islands = [i for i in islands if any(inside(i[0][0], i[0][1], r) for r in rings)]
    return rings, islands


class Index:
    """Items by the cells their bounding boxes touch."""

    def __init__(self, size=60):
        self.size, self.cells = size, {}

    def add(self, item, box):
        for i in range(int(box[0] // self.size), int(box[2] // self.size) + 1):
            for j in range(int(box[1] // self.size), int(box[3] // self.size) + 1):
                self.cells.setdefault((i, j), []).append(item)

    def at(self, x, z):
        return self.cells.get((int(x // self.size), int(z // self.size)), [])

    def over(self, box):
        found = {}
        for i in range(int(box[0] // self.size), int(box[2] // self.size) + 1):
            for j in range(int(box[1] // self.size), int(box[3] // self.size) + 1):
                for item in self.cells.get((i, j), []):
                    found[id(item)] = item
        return list(found.values())


def samples(rings, count=140):
    """Points spread over a footprint."""
    x0, z0, x1, z1 = bbox(rings[0])
    step = max(0.8, math.sqrt(max(1.0, abs(signed_area(rings[0]))) / count))
    out = []
    x = x0 + step / 2
    while x < x1:
        z = z0 + step / 2
        while z < z1:
            if within(x, z, rings):
                out.append((x, z))
            z += step
        x += step
    return out or [centroid(rings[0])]


# ---------------------------------------------------------------------------------- elevation

def read_png(path):
    """(width, height, channels, bytes) of an 8-bit RGB or RGBA PNG."""
    with open(path, "rb") as f:
        data = f.read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG: " + path)
    at, packed, width, height, channels = 8, bytearray(), 0, 0, 0
    while at + 8 <= len(data):
        length, kind = struct.unpack(">I4s", data[at:at + 8])
        chunk = data[at + 8:at + 8 + length]
        if kind == b"IHDR":
            width, height, depth, colour_type, _, _, interlace = struct.unpack(">IIBBBBB", chunk)
            if depth != 8 or colour_type not in (2, 6) or interlace or width > 1024 or height > 1024:
                raise ValueError("unexpected PNG layout: " + path)
            channels = 3 if colour_type == 2 else 4
        elif kind == b"IDAT":
            packed += chunk
        elif kind == b"IEND":
            break
        at += 12 + length
    stride = width * channels
    raw = zlib.decompressobj().decompress(bytes(packed), (stride + 1) * height)
    out = bytearray(stride * height)
    for y in range(height):
        mode = raw[y * (stride + 1)]
        line = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        above = out[(y - 1) * stride:y * stride] if y else bytearray(stride)
        for i in range(stride):
            left = line[i - channels] if i >= channels else 0
            up = above[i]
            corner = above[i - channels] if i >= channels else 0
            if mode == 1:
                line[i] = (line[i] + left) & 255
            elif mode == 2:
                line[i] = (line[i] + up) & 255
            elif mode == 3:
                line[i] = (line[i] + (left + up) // 2) & 255
            elif mode == 4:
                p = left + up - corner
                pa, pb, pc = abs(p - left), abs(p - up), abs(p - corner)
                line[i] = (line[i] + (left if pa <= pb and pa <= pc else up if pb <= pc else corner)) & 255
        out[y * stride:(y + 1) * stride] = line
    return width, height, channels, out


class Elevation:
    def __init__(self, folder):
        self.folder, self.tiles = folder, {}

    def pixel(self, px, py):
        key = (px // 256, py // 256)
        if key not in self.tiles:
            path = os.path.join(self.folder, f"{ZOOM}_{key[0]}_{key[1]}.png")
            self.tiles[key] = read_png(path) if os.path.exists(path) else None
        tile = self.tiles[key]
        if tile is None:
            return None
        width, _, channels, data = tile
        o = (py % 256) * width * channels + (px % 256) * channels
        return data[o] * 256 + data[o + 1] + data[o + 2] / 256 - 32768

    def at(self, lat, lon):
        scale = 256 * 2 ** ZOOM
        x = (lon + 180.0) / 360.0 * scale - 0.5
        y = (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * scale - 0.5
        ix, iy = int(math.floor(x)), int(math.floor(y))
        s, t = x - ix, y - iy
        values = [self.pixel(ix + dx, iy + dy) for dy in (0, 1) for dx in (0, 1)]
        if any(v is None for v in values):
            known = [v for v in values if v is not None]
            return sum(known) / len(known) if known else 0.0
        a, b, c, d = values
        return (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t


def sweep(grid, nx, nz, radius, pick):
    """A min or max filter, or any other, run along the rows and then the columns."""
    across = [pick(grid[j * nx + max(0, i - radius):j * nx + min(nx, i + radius + 1)])
              for j in range(nz) for i in range(nx)]
    out = [0.0] * (nx * nz)
    for i in range(nx):
        column = across[i::nx]
        for j in range(nz):
            out[j * nx + i] = pick(column[max(0, j - radius):j + radius + 1])
    return out


def relief(elevation, anchor, bounds, city, bodies):
    """The ground grid where a district is hilly enough for it to show, else None."""
    lat0, lon0 = anchor
    per_lon = 111_320.0 * math.cos(math.radians(lat0))
    step, margin = 12.0, 520.0
    x0, z0 = bounds[0] - margin, bounds[1] - margin
    nx, nz = int((bounds[2] + margin - x0) / step) + 2, int((bounds[3] + margin - z0) / step) + 2
    grid = [elevation.at(lat0 - (z0 + j * step) / 111_320.0, lon0 + (x0 + i * step) / per_lon)
            for j in range(nz) for i in range(nx)]
    # the survey sees roofs too: shave what is narrower than a few blocks, then smooth
    grid = sweep(sweep(grid, nx, nz, 3, min), nx, nz, 3, max)
    for _ in range(2):
        grid = sweep(grid, nx, nz, 3, lambda values: sum(values) / len(values))
    core = sorted(grid[j * nx + i] for j in range(nz) for i in range(nx)
                  if bounds[0] <= x0 + i * step <= bounds[2] and bounds[1] <= z0 + j * step <= bounds[3])
    span = core[int(len(core) * 0.98)] - core[int(len(core) * 0.02)]
    if span < 38:
        return None, span
    floor = 0.0 if city == "denpasar" else core[int(len(core) * 0.04)]
    out = []
    for j in range(nz):
        for i in range(nx):
            x, z = x0 + i * step, z0 + j * step
            edge = min(x - x0, z - z0, x0 + (nx - 1) * step - x, z0 + (nz - 1) * step - z)
            fade = min(1.0, max(0.0, edge / 260.0))
            h = max(0.0, grid[j * nx + i] - floor) * fade * fade * (3 - 2 * fade)
            # water is only mapped to 320 m out: past that, the sea carries on as it was at the limit
            wx = min(bounds[2] + 316, max(bounds[0] - 316, x))
            wz = min(bounds[3] + 316, max(bounds[1] - 316, z))
            if any(within(wx, wz, rings) for rings in bodies):
                h = -1.6
            out.append(int(round(max(-30.0, min(600.0, h)) * 10)))
    return {"x0": round(x0, 1), "z0": round(z0, 1), "step": step, "nx": nx, "nz": nz, "h": out}, span


# ---------------------------------------------------------------------------------- one district

def flat(points):
    return [v for p in points for v in (int(round(p[0] * 10)), int(round(p[1] * 10)))]


def length_of(line):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(line, line[1:]))


def near_line(x, z, line, reach):
    for a, b in zip(line, line[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = max(0.0, min(1.0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz or 1.0)))
        if math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < reach:
            return True
    return False


def densify(line, step):
    out = [line[0]]
    for a, b in zip(line, line[1:]):
        parts = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / step)))
        out += [(a[0] + (b[0] - a[0]) * k / parts, a[1] + (b[1] - a[1]) * k / parts) for k in range(1, parts + 1)]
    return out


BRIDGE_WIDTH = {"motorway": 13, "trunk": 14, "primary": 13, "secondary": 11, "tertiary": 9.5, "residential": 8,
                "unclassified": 8, "living_street": 7, "service": 5, "motorway_link": 7, "trunk_link": 7,
                "primary_link": 7, "secondary_link": 7, "tertiary_link": 6, "pedestrian": 6, "footway": 3.4,
                "cycleway": 3, "path": 3, "steps": 2.6}
SACRED = {"church", "cathedral", "chapel", "basilica", "temple", "shrine", "synagogue", "mosque", "monastery"}


def sacred(tags):
    return tags.get("building") in SACRED or tags.get("amenity") == "place_of_worship"


MAJOR = {"motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "motorway_link",
         "trunk_link", "primary_link", "secondary_link", "tertiary_link"}
RAIL = {"rail", "light_rail", "subway", "monorail", "tram", "narrow_gauge"}


def build(raw, district, city):
    ident = district["id"]
    with open(os.path.join(RESOURCES, district["dataPath"]), encoding="utf-8") as f:
        native = json.load(f)
    with open(os.path.join(raw, "osm", ident + ".json"), encoding="utf-8") as f:
        elements = json.load(f)["elements"]
    tunnels_path = os.path.join(raw, "osm", ident + ".tunnels.json")
    tunnels = set()
    if os.path.exists(tunnels_path):
        with open(tunnels_path, encoding="utf-8") as f:
            tunnels = {str(e["id"]) for e in json.load(f)["elements"] if e.get("type") == "way"}
    else:
        print(f"{ident}: no tunnel list, underground roads stay painted", flush=True)

    lat0, lon0 = native["anchorLatitude"], native["anchorLongitude"]
    per_lon = 111_320.0 * math.cos(math.radians(lat0))

    def project(geometry):
        return [(round((p["lon"] - lon0) * per_lon, 1), round(-(p["lat"] - lat0) * 111_320.0, 1))
                for p in geometry if p]

    buildings = []
    for b in native["buildings"]:
        ring = trim([(p["x"], p["z"]) for p in b["polygon"]])
        if len(ring) >= 3:
            buildings.append({"ring": ring, "id": str(b["osmID"]), "style": b["style"], "box": bbox(ring),
                              "estimated": bool(b.get("isHeightEstimated")), "height": b["heightMeters"]})
    every = [p for b in buildings for p in b["ring"]]
    bounds = bbox(every)
    box = (bounds[0] - 320, bounds[1] - 320, bounds[2] + 320, bounds[3] + 320)
    near = (bounds[0] - 40, bounds[1] - 40, bounds[2] + 40, bounds[3] + 40)

    ways, relations, tags_by_way = {}, {}, {}
    for e in elements:
        tags = e.get("tags") or {}
        if e.get("type") == "way":
            tags_by_way.setdefault(str(e["id"]), tags)
            if e.get("geometry"):
                ways[e["id"]] = (tags, project(e["geometry"]))
        elif e.get("type") == "relation" and e.get("members"):
            relations[e["id"]] = (tags, e["members"])

    def rings_of(members):
        outer, inner = [], []
        for m in members:
            if m.get("type") == "way" and m.get("geometry"):
                (inner if m.get("role") == "inner" else outer).append(project(m["geometry"]))
        return assemble(outer), assemble(inner)

    # ------------------------------------------------ water
    bodies, ponds, shores, coast = [], [], [], []
    water_like = []       # (tags, outer rings, inner rings)
    for tags, points in ways.values():
        if tags.get("natural") == "coastline":
            coast.append(points)
        elif (tags.get("natural") == "water" or tags.get("waterway") == "riverbank") and len(points) > 3 \
                and points[0] == points[-1]:
            water_like.append((tags, [trim(points)], []))
    for tags, members in relations.values():
        if tags.get("natural") == "water" or tags.get("waterway") == "riverbank":
            outer, inner = rings_of(members)
            if outer:
                water_like.append((tags, outer, inner))

    for tags, outer, inner in water_like:
        if tags.get("tunnel") in ("yes", "culvert", "flooded") or tags.get("covered") == "yes" \
                or str(tags.get("layer", "")).startswith("-"):
            continue
        clipped = [c for c in (clip_ring(r, box) for r in outer) if c]
        if not clipped:
            continue
        holes = [c for c in (clip_ring(r, box) for r in inner) if c and abs(signed_area(c)) > 60]
        size = sum(abs(signed_area(r)) for r in clipped)
        kind = tags.get("water")
        flowing = kind in ("river", "canal", "dock", "harbour", "moat", "basin", "lock") \
            or tags.get("waterway") == "riverbank" or (kind is None and size > 30000)
        if flowing and size > 600:
            bodies.append([simplify_ring(r, 0.8) for r in clipped + holes][:255])
            for r in outer:
                shores += clip_line(oriented(r, True) + [oriented(r, True)[0]], box)
            for r in inner:
                shores += clip_line(oriented(r, False) + [oriented(r, False)[0]], box)
        elif size > 25:
            ponds += [simplify_ring(r, 0.5) for r in clipped if abs(signed_area(r)) > 25]

    if coast:
        rings, islands = ocean(coast, box)
        if rings:
            islands.sort(key=lambda r: signed_area(r))
            bodies.append([simplify_ring(r, 1.2) for r in (rings + islands)[:255]])
            for chain in join_directed(coast):
                shores += clip_line(chain, box)

    def wet(x, z):
        return any(within(x, z, rings) for rings in bodies)

    # ------------------------------------------------ beaches and piers
    native_greens = {str(g.get("osmID")) for g in native["greenZones"]}
    beaches, piers, pier_lines = [], [], []
    for way_id, (tags, points) in ways.items():
        if tags.get("natural") == "beach" and str(way_id) not in native_greens and points[0] == points[-1]:
            ring = clip_ring(trim(points), box)
            if ring:
                beaches.append(simplify_ring(ring, 0.6))
        elif tags.get("man_made") == "pier" and not str(tags.get("layer", "")).startswith("-"):
            if points[0] == points[-1] and len(points) > 3:
                ring = clip_ring(trim(points), box)
                if ring:
                    piers.append(ring)
            else:
                pier_lines += [p for p in clip_line(points, box) if len(p) >= 2]
    for way_id, (tags, members) in relations.items():
        if tags.get("natural") == "beach":
            outer, _ = rings_of(members)
            beaches += [c for c in (clip_ring(r, box) for r in outer) if c]

    # ------------------------------------------------ bridges and viaducts
    bridges, raised, rails = [], set(), {}
    for way_id, (tags, points) in ways.items():
        if tags.get("bridge") in (None, "no") or len(points) < 2:
            continue
        highway, railway = tags.get("highway"), tags.get("railway")
        rail = railway in RAIL
        if not rail and highway not in BRIDGE_WIDTH:
            continue
        lines = [p for p in clip_line(points, near) if len(p) >= 2]
        if not lines:
            continue
        width = number(tags.get("width"))
        lanes = number(tags.get("lanes"))
        if width is None:
            width = 4.6 if rail else max(BRIDGE_WIDTH[highway], (lanes or 0) * 3.3)
        width = min(34.0, max(2.4, width))
        over_water = any(wet(x, z) for line in lines for x, z in densify(line, 6))
        if over_water:
            bridges += [(1 if rail else 0, width, simplify(line, 0.4)) for line in lines]
            continue
        layer = number(tags.get("layer")) or 0
        if not (layer >= 1 or tags.get("bridge") == "viaduct"):
            continue
        if not rail and highway not in MAJOR and sum(length_of(line) for line in lines) < 24:
            continue
        level = int(min(4, max(1, layer)))
        raised.add(str(way_id))
        if rail:
            rails.setdefault((level, round(width, 1)), []).extend(lines)
        else:
            bridges += [(level * 2, width, simplify(line, 0.4)) for line in lines]
    for (level, width), lines in rails.items():
        bridges += [(level * 2 + 1, width, simplify(line, 0.4)) for line in join_any(lines)]

    # quay walls must not run across the roads that cross the water
    crossings = [(line, width) for kind, width, line in bridges if kind < 2]
    cut = []
    if city != "denpasar":
        for line in shores:
            run = []
            for a, b in zip(densify(line, 3), densify(line, 3)[1:]):
                x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                if any(near_line(x, z, deck, width / 2 + 0.8) for deck, width in crossings):
                    if len(run) > 1:
                        cut.append(run)
                    run = []
                else:
                    if not run:
                        run = [a]
                    run.append(b)
            if len(run) > 1:
                cut.append(run)
    shores = [s for s in (simplify(line, 0.8) for line in cut) if len(s) >= 2 and length_of(s) > 3]

    # ------------------------------------------------ 3D parts
    solid = Index()
    for b in buildings:
        solid.add(b, b["box"])
    parts = []
    for source, items in (("way", ways), ("relation", relations)):
        for key, value in items.items():
            tags = value[0]
            if tags.get("building:part") in (None, "no") or tags.get("location") == "underground":
                continue
            if str(tags.get("layer", "")).startswith("-"):
                continue
            if source == "way":
                if value[1][0] != value[1][-1]:
                    continue
                shapes = [[trim(value[1])]]
            else:
                outer, inner = rings_of(value[1])
                shapes = [[o] + [i for i in inner if inside(i[0][0], i[0][1], o)] for o in outer]
            for rings in shapes:
                if len(rings[0]) < 3:
                    continue
                c = centroid(rings[0])
                top, low = heights(tags)
                if not (near[0] <= c[0] <= near[2] and near[1] <= c[1] <= near[3]):
                    continue
                if top is not None and top <= low:
                    top = low + 1.0
                parts.append({"rings": rings, "top": top, "low": low, "tags": tags, "box": bbox(rings[0]),
                              "area": abs(signed_area(rings[0]))})

    # A tower that is all spire (the Shard) is mapped both as one tall pyramid and as separate
    # sloping blades: keep the pyramid, which holds together from every side.
    for tags, points in ways.values():
        height, rise = number(tags.get("height")) or 0, number(tags.get("roof:height")) or 0
        if tags.get("roof:shape") != "pyramidal" or height < 200 or rise < height * 0.9 or points[0] != points[-1]:
            continue
        ring = trim(points)
        c = centroid(ring)
        if len(ring) < 3 or not (box[0] <= c[0] <= box[2] and box[1] <= c[1] <= box[3]):
            continue
        parts = [p for p in parts if not inside(*centroid(p["rings"][0]), ring) or (p["top"] or 0) < 60]
        parts.append({"rings": [ring], "top": height, "low": 0.0, "box": bbox(ring), "area": abs(signed_area(ring)),
                      "tags": {**tags, "building:material": "glass"}})

    part_index = Index()
    for p in parts:
        part_index.add(p, p["box"])
        x, z = centroid(p["rings"][0])
        p["host"] = next((b for b in solid.at(x, z) if inside(x, z, b["ring"])), None)

    replaced = set()
    for b in buildings:
        candidates = part_index.over(b["box"])
        if not candidates:
            continue
        points = samples([b["ring"]])
        covered = sum(any(within(x, z, p["rings"]) for p in candidates) for x, z in points) / len(points)
        if covered >= 0.55:
            replaced.add(b["id"])

    # outlines of places of worship: their parts get pointed windows rather than office ones
    holy = [b["ring"] for b in buildings if b["style"] == "religious" or sacred(tags_by_way.get(b["id"], {}))]
    for tags, members in relations.values():
        if sacred(tags):
            holy += rings_of(members)[0]
    for tags, points in ways.values():
        if sacred(tags) and len(points) > 3 and points[0] == points[-1]:
            holy.append(trim(points))

    styles_near = Index(150)
    for b in buildings:
        styles_near.add(b, b["box"])

    def style_at(x, z):
        votes = {}
        for b in styles_near.at(x, z):
            votes[b["style"]] = votes.get(b["style"], 0) + 1
        return max(votes, key=votes.get) if votes else "modernConcrete"

    out_parts = []
    for p in parts:
        host = p["host"]
        top = p["top"]
        if host and host["id"] not in replaced and (top is None or top <= host["height"] + 1.0):
            continue                                       # hidden inside the building we keep
        if top is None:
            top = host["height"] if host else 9.0
        if p["area"] < 3 and top - p["low"] < 6:
            continue
        x, z = centroid(p["rings"][0])
        entry = {"r": [flat(simplify_ring(r, 0.25)) for r in p["rings"] if len(r) >= 3],
                 "h": round(min(640.0, top), 1), "m": round(min(p["low"], top - 0.5), 1),
                 "y": "religious" if any(inside(x, z, ring) for ring in holy) else host["style"] if host else style_at(x, z)}
        if host:
            entry["host"] = host["id"]
        look = surface(p["tags"])
        entry.update(look)
        shape = look.get("s", 0)
        if shape > 1:
            rise = number(p["tags"].get("roof:height"))
            if rise is None:
                levels = number(p["tags"].get("roof:levels"))
                width = math.sqrt(p["area"])
                factor = {2: 0.24, 3: 0.24, 4: 0.55, 5: 0.5, 6: 0.7, 7: 0.14, 8: 0.3, 9: 0.2}[shape]
                rise = levels * 3 if levels else width * factor
            entry["sh"] = round(max(0.0, min(rise, entry["h"] - entry["m"])), 1)
        if p["tags"].get("name"):
            entry["name"] = p["tags"]["name"][:80]
        out_parts.append(entry)

    # ------------------------------------------------ courtyard buildings the app's extraction left out
    extras = []
    for relation_id, (tags, members) in relations.items():
        if tags.get("building") in (None, "no") or str(tags.get("layer", "")).startswith("-"):
            continue
        outer, inner = rings_of(members)
        for ring in outer:
            c = centroid(ring)
            size = abs(signed_area(ring))
            if size < 20 or not (near[0] <= c[0] <= near[2] and near[1] <= c[1] <= near[3]):
                continue
            rings = [ring] + [i for i in inner if inside(i[0][0], i[0][1], ring) and abs(signed_area(i)) > 8]
            points = samples(rings)
            covering = solid.over(bbox(ring))
            if sum(any(inside(x, z, b["ring"]) for b in covering) for x, z in points) / len(points) > 0.3:
                continue
            candidates = part_index.over(bbox(ring))
            if sum(any(within(x, z, p["rings"]) for p in candidates) for x, z in points) / len(points) >= 0.55:
                continue
            top, low = heights(tags)
            style = "religious" if sacred(tags) else style_at(*c)
            entry = {"r": [flat(simplify_ring(r, 0.3)) for r in rings][:64], "y": style, "osm": f"r{relation_id}",
                     "h": round(top, 1) if top else None, "m": round(low, 1) if top and low < top else 0}
            look = surface(tags)
            entry.update(look)
            if look.get("s", 0) > 1:
                entry["sh"] = round(number(tags.get("roof:height")) or 3.0, 1)
            if tags.get("name"):
                entry["name"] = tags["name"][:80]
            extras.append(entry)

    # ------------------------------------------------ surveyed looks and heights of the app's buildings
    looks = {}
    for b in buildings:
        tags = tags_by_way.get(b["id"])
        if not tags or b["id"] in replaced:
            continue
        look = surface(tags)
        if b["estimated"]:
            top, _ = heights(tags)
            if top and top > 2:
                look["h"] = round(min(640.0, top), 1)
        if look.get("s", 0) > 1:
            look["sh"] = round(number(tags.get("roof:height")) or 0, 1)
        if look:
            looks[b["id"]] = look

    drop = sorted((tunnels | raised) & {str(r.get("osmID")) for r in native["roads"]})
    ground, span = relief(Elevation(os.path.join(raw, "terrain")), (lat0, lon0), bounds, city, bodies)

    out = {
        "water": [[flat(r) for r in rings] for rings in bodies],
        "shores": [flat(line) for line in shores],
        "ponds": [flat(r) for r in ponds],
        "beaches": [flat(r) for r in beaches],
        "piers": [flat(r) for r in piers],
        "pierLines": [flat(line) for line in pier_lines],
        "bridges": [{"k": kind, "w": round(width, 1), "p": flat(line)} for kind, width, line in bridges],
        "dropRoads": drop,
        "replaced": sorted(replaced),
        "parts": out_parts,
        "extras": extras,
        "looks": looks,
        "terrain": ground,
    }
    os.makedirs(OUTPUT, exist_ok=True)
    text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUTPUT, ident + ".json"), "w", encoding="utf-8") as f:
        f.write(text)

    drowned = sum(wet(*centroid(b["ring"])) for b in buildings) / len(buildings)
    print(f"{ident:17} water {len(bodies):3} ponds {len(ponds):3} shores {len(shores):4} beaches {len(beaches):2} "
          f"bridges {len(bridges):4} parts {len(out_parts):5} (replace {len(replaced):3}) courtyards {len(extras):3} "
          f"looks {len(looks):4} drop {len(drop):4} relief {span:4.0f} m{' *' if ground else '  '} "
          f"drowned {drowned:5.1%} {len(text) / 1024:6.0f} KB", flush=True)


def main():
    raw, wanted = sys.argv[1], sys.argv[2:]
    with open(os.path.join(RESOURCES, "CityManifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    cities = {city["id"]: city for island in manifest["islands"] for city in island["cities"]}
    for city in CITIES:
        for district in cities[city]["districts"]:
            if district.get("dataBundled") and (not wanted or district["id"] in wanted):
                build(raw, district, city)


if __name__ == "__main__":
    main()
