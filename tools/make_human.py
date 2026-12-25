#!/usr/bin/env python3
"""Turn MakeHuman's CC0 base mesh into the bodies the Island Story's player characters wear.

    python3 tools/make_human.py <folder with base.obj and the four *-young.target files>

Reads MakeHuman 1.x `makehuman/data/3dobjs/base.obj` and `makehuman/data/targets/macrodetails/{asian,caucasian}-
{male,female}-young.target` (all CC0 1.0, released by Data Collection AB in September 2020; see web/island/assets/LICENSES.txt).
Only the mesh and those shape targets are used: not MakeHuman's skeleton, code or textures.

For each of four builds it:
  - keeps the `body` group (the skin), and the eyelashes;
  - ties every vertex to one or two of the game's 13 bones (characters.js skeleton()), by its distance to each bone
    measured in that limb's own thickness, in the A pose the mesh comes in, where the arms are clear of the body;
  - brings the arms down and the legs together, then stretches each limb so that its shoulder, elbow, hip, knee and
    ankle fall where the game's skeleton bends;
  - writes metres, standing on y = 0, facing +z.

Writes web/island/assets/human/human.bin (topology and bones, shared) and web/island/assets/human/<build>.bin (positions), with
web/island/assets/human/human.json saying where the eyes, the mouth and the brows of each build are.
"""
import json, math, os, struct, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'web', 'island', 'assets', 'human')
BUILDS = {'man-asian': 'asian-male-young', 'woman-asian': 'asian-female-young',
          'man-caucasian': 'caucasian-male-young', 'woman-caucasian': 'caucasian-female-young'}

# the game's skeleton (characters.js skeleton(), slim 1): where each bone turns
SHOULDER, ELBOW, WRIST = (0.19, 1.38), (0.212, 1.11), (0.218, 0.83)
HIP, KNEE, ANKLE = (0.095, 0.9), (0.095, 0.5), (0.095, 0.08)
# chained bones: who may share a vertex with whom
NEXT = {(0, 1), (1, 2), (1, 3), (3, 4), (1, 5), (5, 6), (0, 7), (7, 8), (8, 11), (0, 9), (9, 10), (10, 12)}


def sub(a, b): return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
def add(a, b): return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
def mul(a, s): return [a[0] * s, a[1] * s, a[2] * s]
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def norm(a):
    l = math.sqrt(dot(a, a)) or 1.0
    return [a[0] / l, a[1] / l, a[2] / l]


def turn(frm, to):
    """The rotation (as a function on points about the origin) taking direction frm onto direction to."""
    f, t = norm(frm), norm(to)
    axis, c = cross(f, t), dot(f, t)
    s = math.sqrt(dot(axis, axis))
    if s < 1e-9: return lambda p: p
    k = mul(axis, 1 / s)
    def rot(p):                                       # Rodrigues
        return add(add(mul(p, c), mul(cross(k, p), s)), mul(k, dot(k, p) * (1 - c)))
    return rot


def about(rot, centre):
    return lambda p: add(rot(sub(p, centre)), centre)


def seg(p, a, b):
    ab = sub(b, a)
    t = max(0.0, min(1.0, dot(sub(p, a), ab) / (dot(ab, ab) or 1)))
    return math.dist(p, add(a, mul(ab, t)))


def read(folder):
    V, groups, g = [], defaultdict(list), None
    with open(os.path.join(folder, 'base.obj')) as f:
        for line in f:
            if line.startswith('v '): V.append([float(t) for t in line.split()[1:4]])
            elif line.startswith('g '): g = line.split()[1]
            elif line.startswith('f '): groups[g].append([int(t.split('/')[0]) - 1 for t in line.split()[1:]])
    return V, groups


def target(folder, name, n):
    d = [[0.0, 0.0, 0.0] for _ in range(n)]
    with open(os.path.join(folder, name + '.target')) as f:
        for line in f:
            if line.startswith('#') or not line.strip(): continue
            i, x, y, z = line.split()
            d[int(i)] = [float(x), float(y), float(z)]
    return d


def main(folder):
    V0, groups = read(folder)
    body_faces = groups['body']
    lash_faces = [f for name, fs in groups.items() if 'eyelashes' in name for f in fs]
    keep = sorted({i for f in body_faces for i in f})
    lash_keep = sorted({i for f in lash_faces for i in f})
    index = {v: n for n, v in enumerate(keep)}
    lash_index = {v: n for n, v in enumerate(lash_keep)}
    def joint(V, name):
        ids = {i for f in groups['joint-' + name] for i in f}
        return [sum(V[i][k] for i in ids) / len(ids) for k in range(3)]
    def metres(V):                                     # decimetres → metres, on the ground, the spine at z = 0
        g, p, sh = joint(V, 'ground'), joint(V, 'pelvis'), joint(V, 'l-shoulder')
        s = (SHOULDER[1] + 0.012) / (sh[1] - g[1])     # every build the skeleton's size; the game makes each one taller or shorter
        return [[x * s, (y - g[1]) * s, (z - p[2]) * s] for x, y, z in V]

    # bones from the androgynous base, in its own A pose; shared by every build
    B = metres(V0)
    J = {n: joint(B, n) for n in ['pelvis', 'spine-3', 'neck', 'head-2', 'l-shoulder', 'l-elbow', 'l-hand', 'r-shoulder', 'r-elbow',
                                  'r-hand', 'l-upper-leg', 'l-knee', 'l-ankle', 'l-foot-2', 'r-upper-leg', 'r-knee', 'r-ankle', 'r-foot-2']}
    def ahead(a, b, more): return add(b, mul(norm(sub(b, a)), more))
    bones = [  # bone: (from, to, thickness)
        (sub(J['pelvis'], [0, 0.06, 0]), J['spine-3'], 0.13), (J['spine-3'], J['neck'], 0.13), (J['neck'], J['head-2'], 0.085),
        (J['l-shoulder'], J['l-elbow'], 0.045), (J['l-elbow'], ahead(J['l-elbow'], J['l-hand'], 0.07), 0.035),
        (J['r-shoulder'], J['r-elbow'], 0.045), (J['r-elbow'], ahead(J['r-elbow'], J['r-hand'], 0.07), 0.035),
        (J['l-upper-leg'], J['l-knee'], 0.075), (J['l-knee'], J['l-ankle'], 0.05), (J['r-upper-leg'], J['r-knee'], 0.075),
        (J['r-knee'], J['r-ankle'], 0.05), (J['l-ankle'], J['l-foot-2'], 0.04), (J['r-ankle'], J['r-foot-2'], 0.04)]
    tie = []
    for v in keep + lash_keep:
        p = B[v]
        score = sorted((seg(p, a, b) / r, i) for i, (a, b, r) in enumerate(bones))
        s1, b1 = score[0]
        other, w = b1, 0.0
        for s2, b2 in score[1:4]:
            if (min(b1, b2), max(b1, b2)) in NEXT:
                other, w = b2, min(0.5, 1 / (1 + math.exp((s2 - s1) / 0.12)))      # half each where both are as near
                break
        ny = J['neck'][1]
        if b1 in (0, 1, 2) and p[1] > ny + 0.035:      # the head turns as one: all of it above the neck's middle
            b1, other, w = 2, 2, 0.0
        elif b1 in (0, 1, 2) and p[1] > ny - 0.015:     # the neck between chest and head
            b1, other, w = 2, 1, max(0.0, min(1.0, (ny + 0.035 - p[1]) / 0.05))
        tie.append((b1, other, w))

    meta, positions = {}, {}
    for build, tname in BUILDS.items():
        D = target(folder, tname, len(V0))
        V = metres([[V0[i][k] + D[i][k] for k in range(3)] for i in range(len(V0))])
        j = lambda n: joint(V, n)
        # arms down along the sides, legs together: each limb turned about its upper joint, then its lower part about the next
        moves = {}
        for side, (sh, el, ha, hp, kn, an) in {1: ('l-shoulder', 'l-elbow', 'l-hand', 'l-upper-leg', 'l-knee', 'l-ankle'),
                                               -1: ('r-shoulder', 'r-elbow', 'r-hand', 'r-upper-leg', 'r-knee', 'r-ankle')}.items():
            up, fore, thigh, shin, foot = (3, 4, 7, 8, 11) if side > 0 else (5, 6, 9, 10, 12)
            S, E, H = j(sh), j(el), j(ha)
            r1 = about(turn(sub(E, S), [side * (ELBOW[0] - SHOULDER[0]), ELBOW[1] - SHOULDER[1], 0]), S)
            E1, H1 = r1(E), r1(H)
            r2 = about(turn(sub(H1, E1), [side * (WRIST[0] - ELBOW[0]), WRIST[1] - ELBOW[1], 0.02]), E1)
            P, K, A = j(hp), j(kn), j(an)
            r3 = about(turn(sub(K, P), [0, -1, 0]), P)
            K1, A1 = r3(K), r3(A)
            r4 = about(turn(sub(A1, K1), [0, -1, 0]), K1)
            moves[up], moves[fore] = r1, (lambda p, r1=r1, r2=r2: r2(r1(p)))
            moves[thigh] = r3
            moves[shin] = moves[foot] = (lambda p, r3=r3, r4=r4: r4(r3(p)))
            # where the limb's joints now are, and where the game wants them
            moves[('arm', side)] = (S[1], E1[1], r2(H1)[1], S[0] * side)
            moves[('leg', side)] = (P[1], K1[1], r4(A1)[1], P[0] * side)
        def pose(p, b, o, w):
            a = moves.get(b, lambda q: q)(p)
            c = moves.get(o, lambda q: q)(p)
            return [a[k] * (1 - w) + c[k] * w for k in range(3)]
        def stretch(p, b, o, w):
            x, y, z = p
            for limb, (bs, tx, ty, my, ly) in {'arm': ((3, 4, 5, 6), SHOULDER[0], SHOULDER[1], ELBOW[1], WRIST[1]),
                                               'leg': ((7, 8, 9, 10, 11, 12), HIP[0], HIP[1], KNEE[1], ANKLE[1])}.items():
                share = (1 - w if b in bs else 0) + (w if o in bs else 0)
                if share <= 0: continue
                side = 1 if (b if b in bs else o) in (3, 4, 7, 8, 11) else -1
                y0, y1, y2, x0 = moves[(limb, side)]       # upper joint, middle joint, lower joint heights; upper joint x
                pts = [(y2, ly), (y1, my), (y0, ty)] if limb == 'arm' else [(0.0, 0.0), (y2, ly), (y1, my), (y0, ty)]
                if y < pts[0][0]:
                    a, b2 = pts[0], pts[1]
                elif y > pts[-1][0]:
                    a, b2 = pts[-2], pts[-1]
                else:
                    i = max(n for n in range(len(pts) - 1) if pts[n][0] <= y)
                    a, b2 = pts[i], pts[i + 1]
                ny = a[1] + (y - a[0]) * (b2[1] - a[1]) / ((b2[0] - a[0]) or 1)
                y = y + (ny - y) * share
                x = x + side * (tx - x0) * share
            return [x, y, z]
        out = []
        for n, v in enumerate(keep + lash_keep):
            b, o, w = tie[n]
            out.append(stretch(pose(V[v], b, o, w), b, o, w))
        positions[build] = out
        # what characters.js puts on the face: eyeballs, brows, the line of the mouth, the hair's cap
        sk = out[:len(keep)]
        def eye(name):
            ids = {i for f in groups[name] for i in f}
            c = [sum(V[i][k] for i in ids) / len(ids) for k in range(3)]
            return [round(c[0], 4), round(c[1], 4), round(c[2], 4)]
        def front(x, y, r=0.004):                       # how far forward the skin is at (x, y)
            near = [p[2] for p in sk if abs(p[0] - x) < r and abs(p[1] - y) < r and p[1] > 1.3]
            return round(max(near), 4) if near else None
        eL, eR = eye('helper-l-eye'), eye('helper-r-eye')
        ids = {i for f in groups['helper-l-eye'] for i in f}
        eyeR = 0.0118                                  # an adult eyeball; set back so that its front is where MakeHuman's is
        front_z = max(V[i][2] for i in ids)
        for e in (eL, eR): e[2] = round(front_z - eyeR - 0.0004, 4)
        crown = [p for p in sk if p[1] > eL[1] + 0.03]
        zf, zb = max(p[2] for p in crown), min(p[2] for p in sk if p[1] > eL[1] - 0.02)
        line, over, below = sk[537], sk[455], sk[492]   # on the midline: where the lips meet, the top of the upper one, the foot of the lower one
        top = max(p[1] for p in sk)
        head = [p for p in sk if p[1] > eL[1] - 0.02]
        meta[build] = {
            'eyes': [eL, eR], 'eyeR': round(eyeR, 4),
            # an ellipsoid round the skull, for the hair's cap: centre and radii
            'skullFit': [[0, round(eL[1] + 0.004, 4), round((zf + zb) / 2, 4)],
                         [round(max(abs(p[0]) for p in crown) + 0.004, 4), round(top - eL[1] - 0.004 + 0.004, 4), round((zf - zb) / 2 + 0.004, 4)]],
            'brows': [[[round(s * (abs(eL[0]) - 0.019 + 0.036 * t / 5), 4), round(eL[1] + 0.0185 + 0.004 * math.sin(t / 5 * math.pi) - 0.002 * (t / 5) ** 2, 4),
                        front(s * (abs(eL[0]) - 0.019 + 0.036 * t / 5), eL[1] + 0.0185 + 0.004 * math.sin(t / 5 * math.pi))] for t in range(6)] for s in (1, -1)],
            'mouth': [0, round(line[1], 4), round(sk[466][2], 4), round(over[1] - line[1], 4), round(line[1] - below[1], 4)],   # x, y, how far forward, height of each lip
            'top': round(top, 4),
            'skull': [round(min(p[2] for p in head), 4), round(max(abs(p[0]) for p in head), 4)],
        }

    os.makedirs(OUT, exist_ok=True)
    tris = []
    for f in body_faces:
        f = [index[i] for i in f]
        tris += [f[0], f[1], f[2]] + ([f[0], f[2], f[3]] if len(f) == 4 else [])
    lash_tris = []
    for f in lash_faces:
        f = [lash_index[i] + len(keep) for i in f]
        lash_tris += [f[0], f[1], f[2]] + ([f[0], f[2], f[3]] if len(f) == 4 else [])
    nv = len(keep) + len(lash_keep)
    with open(os.path.join(OUT, 'human.bin'), 'wb') as f:
        f.write(struct.pack('<4I', nv, len(keep), len(tris) // 3, len(lash_tris) // 3))
        f.write(bytes(t[0] for t in tie)); f.write(bytes(t[1] for t in tie)); f.write(bytes(round(t[2] * 255) for t in tie))
        if nv % 2: f.write(b'\0')
        f.write(struct.pack('<%dH' % len(tris), *tris)); f.write(struct.pack('<%dH' % len(lash_tris), *lash_tris))
    for build, pts in positions.items():
        with open(os.path.join(OUT, build + '.bin'), 'wb') as f:
            f.write(struct.pack('<%dh' % (3 * len(pts)), *[max(-32768, min(32767, round(c * 10000))) for p in pts for c in p]))
    with open(os.path.join(OUT, 'human.json'), 'w') as f:
        json.dump({'source': 'MakeHuman 1.x base mesh and macro targets, CC0 1.0', 'builds': meta}, f, indent=1)
    print('vertices', nv, 'triangles', (len(tris) + len(lash_tris)) // 3)


if __name__ == '__main__':
    main(sys.argv[1])
