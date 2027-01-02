#!/usr/bin/env python3
"""Turn two of MakeHuman's CC0 skins into what the Island Story lays over its own skin colours.

  python3 tools/make_skin.py <folder holding base.obj> <folder of skins: young_caucasian_male, young_caucasian_female2>

Writes web/island/assets/human/skin.bin (where each point of human.bin lies on the map, and how much of it may be
seen there: nothing where the map is cut, so that no seam shows) and skin-man.webp, skin-woman.webp. In the corner they
leave free lies a lock of hair (../hair/long01), as how much lighter or darker each strand is. The maps hold no
skin colour: each point is how much redder, yellower, darker than the rest the skin is there, 0.5 meaning no different.
Everyone keeps a colour and features of their own. The head has the full resolution, the body less than half of it.
"""
import glob, os, struct, sys
from collections import defaultdict
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'web', 'island', 'assets', 'human')
SIDE, FULL = 1408, 2048
HEAD, BODY = (1296, 352, 2048, 1760), (0, 0, 1600, 2048)      # x0, y0, x1, y1 on the source
HEAD_AT, BODY_AT = (0, 0, 752, 1408), (752, 0, 1408, 840)     # where they go


def points(folder):
    vt, faces, lash, V, g = [], [], [], [], None
    with open(os.path.join(folder, 'base.obj')) as f:
        for line in f:
            if line.startswith('v '): V.append(float(line.split()[2]))
            elif line.startswith('vt '): vt.append([float(t) for t in line.split()[1:3]])
            elif line.startswith('g '): g = line.split()[1]
            elif line.startswith('f ') and g == 'body': faces.append([tuple(int(t) - 1 for t in c.split('/')[:2]) for c in line.split()[1:]])
    up = list(range(len(vt)))
    def root(a):
        while up[a] != a: up[a] = up[up[a]]; a = up[a]
        return a
    at = defaultdict(set); near = defaultdict(set)
    for f in faces:
        for v, t in f: at[v].add(t); up[root(t)] = root(f[0][1]); near[v] |= {w for w, _ in f}
    keep = sorted(at); crown = max(keep, key=lambda v: V[v]); head = root(next(iter(at[crown])))      # the same order as make_human.py
    cut = {v for v in keep if len(at[v]) > 1}; out = []
    for v in keep:
        t = min(at[v]); x, y = vt[t][0] * FULL, (1 - vt[t][1]) * FULL
        src, dst = (HEAD, HEAD_AT) if root(t) == head else (BODY, BODY_AT)
        u = (dst[0] + (x - src[0]) / (src[2] - src[0]) * (dst[2] - dst[0])) / SIDE; w = (dst[1] + (y - src[1]) / (src[3] - src[1]) * (dst[3] - dst[1])) / SIDE
        out.append((u, w, 0.0 if v in cut else 0.5 if near[v] & cut else 1.0))
    return out


def blur(a, r):
    for axis in (0, 1, 0, 1):                          # a box, twice each way
        pad = [(0, 0)] * 3; pad[axis] = (r + 1, r); c = np.cumsum(np.pad(a.astype(np.float64), pad, 'edge'), axis)
        a = (np.take(c, range(2 * r + 1, c.shape[axis]), axis) - np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis)) / (2 * r + 1)
    return a.astype(np.float32)


def lock(path):
    a = np.asarray(Image.open(path).convert('L').crop((170, 820, 590, 1480))).astype(np.float32)[..., None].repeat(3, -1) + 2
    a = np.clip((a / blur(a, 30) - 1) * 1.7 + 1, 0.25, 1.75) * 0.5
    im = Image.fromarray((a * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS); a = np.pad(np.asarray(im), ((32, 32), (48, 48), (0, 0)), 'symmetric')
    return Image.fromarray(a)


def skin(path, plain):
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32) / 255
    for x, y, r in plain: a[y - r:y + r, x - r:x + r] = a[y - 3 * r:y - r, x - r:x + r]      # a chest without detail
    mean = np.median(a[900:1200, 1700:1840].reshape(-1, 3), 0)                  # a cheek, the bridge of a nose
    low = blur(a, 14); tone = low / mean; light = tone @ np.array([0.3, 0.5, 0.2], np.float32)
    lips = np.clip(((tone[..., 0] / np.maximum(tone[..., 1], 0.05)) - 1.10) / 0.16, 0, 1)[..., None]       # lips have a colour of each one's own
    scalp = np.clip((0.80 - light) / 0.10, 0, 1)[..., None]                     # nor is anybody's hair shaved
    keep = np.clip(tone, 0.74, 1.14) ** 0.9; keep = keep * (1 - np.maximum(lips * 0.85, scalp)) + np.maximum(lips * 0.85, scalp)
    fine = np.clip(a / np.maximum(low, 0.04), 0.45, 1.5)
    both = np.clip(keep * fine * 0.5, 0, 1); im = Image.fromarray((both * 255 + 0.5).astype(np.uint8))
    sheet = Image.new('RGB', (SIDE, SIDE), (128, 128, 128))
    for src, dst in ((BODY, BODY_AT), (HEAD, HEAD_AT)): sheet.paste(im.crop(src).resize((dst[2] - dst[0], dst[3] - dst[1]), Image.LANCZOS), dst[:2])
    sheet.paste(lock(glob.glob(os.path.join(sys.argv[2], '..', 'hair', 'long01', '*diffuse.png'))[0]), (760, 840))      # its middle, 512 a side, starts at 808, 872
    return sheet


if __name__ == '__main__':
    pts = points(sys.argv[1])
    with open(os.path.join(OUT, 'skin.bin'), 'wb') as f: f.write(struct.pack('<%dH' % (3 * len(pts)), *[max(0, min(65535, round(c * 65535))) for p in pts for c in p]))
    for who, name in (('man', 'young_caucasian_male'), ('woman', 'young_caucasian_female2')):
        skin(glob.glob(os.path.join(sys.argv[2], name, '*.png'))[0], [(662, 620, 26), (898, 620, 26)] if who == 'woman' else []).save(os.path.join(OUT, 'skin-%s.webp' % who), quality=82, method=6)
    print('points', len(pts), 'not on a cut', sum(p[2] > 0 for p in pts))
