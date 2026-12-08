#!/usr/bin/env python3
"""Downspout Hydra (quest 4 boss): 96x96 battle sprites built from Andy's source art.

Run from the repo root:  python3 scripts/art/downspout_hydra.py [--out DIR]

Andy's 1254 px render ("Downspout Hydra_ Clogged Leaf Monster.png") is the reference.
A straight downsample of it turns the leaf texture into speckle and loses the faces, so
this script rebuilds the sprite at 96 px from the same layout: the parts sit where they
sit in the source (coordinates below were measured on a 94 px wide downsample of it),
each part is a few big flat shapes, and the faces are stamped by hand so they read at 1x.

Scenery from the render is left out on purpose (puddle, grass, baseball, can, loose
ground leaves). Kept: the upper downspout, the lower elbow pipe, the root mass, the
three heads.

Phases follow Andy's phase 1/2/3 sprites: 1 = all three heads, 2 = left head knocked
off, 3 = left and right heads knocked off. A lost head leaves a broken pipe collar on
the neck. Any other combination: --heads LMR (letters of the heads to keep).

Colours (12 opaque, all from tools/nes-palette.json): outline, eye white, leaf greens
x3 (B8F818 is the light rim), browns x3, pipe cream + grey, water 3CBCFC (effect hue).
"""
from __future__ import annotations

import argparse
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

S = 96
# material ids -> NES colour
T, K, W, GD, GM, GL, BD, BM, BL, PL, PS, WA = range(12)
COL = {K: "000000", W: "F8F8F8", GD: "005800", GM: "00A800", GL: "B8F818",
       BD: "503000", BM: "AC7C00", BL: "FCA044", PL: "FCE0A8", PS: "BCBCBC", WA: "3CBCFC"}


def rgb(h: str) -> tuple[int, int, int]:
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# ── raster helpers ────────────────────────────────────────────────────────────

def poly_mask(pts) -> np.ndarray:
    im = Image.new("L", (S, S), 0)
    ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=1)
    return np.array(im, bool)


def ellipse_mask(cx, cy, rx, ry, ang=0.0) -> np.ndarray:
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    dx, dy = xx - cx, yy - cy
    c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    u, v = dx * c + dy * s, -dx * s + dy * c
    return (u / rx) ** 2 + (v / ry) ** 2 <= 1.0


def stroke_mask(pts, width) -> np.ndarray:
    """Thick polyline: disks stamped along the segments."""
    m = np.zeros((S, S), bool)
    r = width / 2
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
        for t in np.linspace(0, 1, n):
            m |= ellipse_mask(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r)
    return m


def line_px(x0, y0, x1, y1):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    return {(int(round(x0 + (x1 - x0) * t)), int(round(y0 + (y1 - y0) * t))) for t in np.linspace(0, 1, n)}


def edge(mask: np.ndarray) -> np.ndarray:
    """Pixels of mask that touch (4-neighbour) a pixel outside it."""
    p = np.pad(mask, 1)
    inner = p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return mask & ~inner


class Canvas:
    def __init__(self):
        self.m = np.zeros((S, S), np.uint8)

    def part(self, mask, fill, outline=True):
        """Paint a part on top: fill (a material id or a per-pixel array), black edge."""
        if np.isscalar(fill):
            self.m[mask] = fill
        else:
            self.m[mask] = fill[mask]
        if outline is True:
            outline = K
        if outline is not False and outline is not None:
            self.m[edge(mask)] = outline

    def px(self, pts, mat):
        for x, y in pts:
            if 0 <= x < S and 0 <= y < S:
                self.m[y, x] = mat

    def stamp(self, x0, y0, rows, key):
        for dy, row in enumerate(rows):
            for dx, ch in enumerate(row):
                if ch in key:
                    self.px([(x0 + dx, y0 + dy)], key[ch])


def shade(mask, cx, cy, r, mats, light=(-0.6, -0.8), lo=0.45, hi=0.45):
    """Three-tone fill: light band toward `light`, dark band on the far side."""
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    nx, ny = (xx - cx) / r, (yy - cy) / r
    d = nx * light[0] + ny * light[1]
    out = np.full((S, S), mats[1], np.uint8)
    out[d > lo] = mats[0]
    out[d < -hi] = mats[2]
    return np.where(mask, out, 0).astype(np.uint8)


# ── parts ─────────────────────────────────────────────────────────────────────

def shifted(mask, dx, dy):
    out = np.zeros_like(mask)
    ys, xs = slice(max(dy, 0), S + min(dy, 0)), slice(max(dx, 0), S + min(dx, 0))
    yd, xd = slice(max(-dy, 0), S + min(-dy, 0)), slice(max(-dx, 0), S + min(-dx, 0))
    out[ys, xs] = mask[yd, xd]
    return out


def cylinder(mask, dx=-3, dy=-2):
    """Cream with a grey band along the lower-right side of the shape."""
    fill = np.full((S, S), PL, np.uint8)
    fill[mask & ~shifted(mask, -dx, -dy)] = PS
    return fill


def upper_pipe(c: Canvas):
    # wall bracket with two rivets
    br = poly_mask([(72, 2), (93, 2), (93, 10), (72, 10)])
    # vertical section, then the angled section running down-left to the opening
    v = poly_mask([(75, 10), (91, 10), (91, 23), (75, 23)])
    a = poly_mask([(75, 20), (91, 20), (91, 24), (76, 41), (60, 28)])
    pipe = v | a
    fill = cylinder(pipe)
    c.part(pipe, fill)
    inner = pipe & ~edge(pipe)
    for gx in (80, 85):  # grooves
        c.px({(gx, y) for y in range(11, 21) if inner[y, gx]}, PS)
    for x0, y0, x1, y1 in ((79, 24, 69, 34), (85, 24, 74, 37)):
        c.px({p for p in line_px(x0, y0, x1, y1) if inner[p[1], p[0]]}, PS)
    c.px(line_px(76, 21, 90, 21), PS)  # crimp where the sections meet
    c.part(br, cylinder(br, -1, -2))
    for rx in (75, 89):
        c.stamp(rx, 5, ["PP", "PK"], {"P": PS, "K": K})
    for x, y in ((83, 15), (73, 31), (87, 6)):  # moss
        c.stamp(x, y, ["GG"], {"G": GD})
    # opening: cream rim, dark mouth full of leaf muck
    rim = ellipse_mask(66.5, 35, 9.5, 5.5, 54)
    c.part(rim, PL)
    hole = ellipse_mask(66.5, 35.5, 7.5, 3.8, 54)
    c.m[hole] = K
    c.m[ellipse_mask(65, 38, 5, 3, 54) & hole] = BD


def lower_pipe(c: Canvas):
    # elbow lying in the muck, opening up and to the right
    body = stroke_mask([(70, 70), (67, 80), (60, 87), (50, 89)], 12)
    body &= ~poly_mask([(40, 80), (52, 80), (52, 96), (40, 96)])
    c.part(body, cylinder(body, -3, -3))
    inner = body & ~edge(body)
    c.px({p for p in line_px(66, 74, 60, 86) if inner[p[1], p[0]]}, PS)  # seam
    rim = ellipse_mask(70.5, 68, 7, 4, -15)
    c.part(rim, PL)
    c.m[ellipse_mask(70.5, 68.5, 5, 2.2, -15)] = K
    c.stamp(58, 84, ["GG"], {"G": GD})


def root_mass(c: Canvas):
    pts = [(10, 95), (84, 95), (82, 90), (74, 84), (66, 76), (62, 64), (56, 56), (48, 52),
           (38, 56), (30, 64), (22, 74), (16, 82), (12, 88)]
    m = poly_mask(pts)
    fill = np.full((S, S), BM, np.uint8)
    yy, xx = np.mgrid[0:S, 0:S]
    # wavy root strands, fanning out toward the base
    for k, x0 in enumerate(range(15, 84, 6)):
        for y in range(50, 96):
            x = int(round(x0 + 1.2 * math.sin((y + 9 * k) / 7.0) + (y - 95) * (x0 - 46) / 80))
            if 0 <= x < S:
                fill[y, x] = BD
    fill[yy >= 90] = BD  # damp, dark base
    c.part(m, fill)
    # dead leaves caught in the mass
    leaf(c, 22, 84, -70, 9, 3.5, (BL, BM, BD), outline=BD)
    leaf(c, 33, 80, -110, 8, 3.2, (BL, BM, BD), outline=BD)
    leaf(c, 50, 66, 10, 7, 3.4, (BL, BL, BM), outline=BD)  # the yellow leaf on the trunk
    # twigs
    c.px(line_px(28, 72, 40, 66), BD)
    c.px(line_px(50, 62, 58, 58), BD)


def leaf(c: Canvas, x, y, ang, length, width, mats, outline=True, widest=0.45):
    """Pointed leaf from (x, y) toward angle `ang` (degrees, 0 = right, 90 = down)."""
    a = math.radians(ang)
    dx, dy = math.cos(a), math.sin(a)
    px_, py_ = -dy, dx
    tip = (x + dx * length, y + dy * length)
    mid = (x + dx * length * widest, y + dy * length * widest)
    pts = [(x - dx, y - dy), (mid[0] + px_ * width, mid[1] + py_ * width), tip,
           (mid[0] - px_ * width, mid[1] - py_ * width)]
    m = poly_mask(pts)
    fill = np.full((S, S), mats[1], np.uint8)
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    side = (xx - x) * px_ + (yy - y) * py_
    fill[side < -0.5] = mats[0]
    c.part(m, fill, outline)
    c.px(line_px(x, y, x + dx * (length - 2), y + dy * (length - 2)), mats[2])
    return m


def maple(c: Canvas, x, y, ang, length, mats):
    """Three-lobed dead leaf: a long centre lobe and two side lobes."""
    leaf(c, x, y, ang - 50, length * 0.7, length * 0.32, mats)
    leaf(c, x, y, ang + 50, length * 0.7, length * 0.32, mats)
    leaf(c, x, y, ang, length, length * 0.38, mats)


def neck(c: Canvas, pts, width):
    """Dark leafy column with small leaves hanging off it, alternating sides."""
    m = stroke_mask(pts, width)
    fill = np.full((S, S), GD, np.uint8)
    yy, xx = np.mgrid[0:S, 0:S]
    fill[((xx + (yy // 3)) % 4 == 0)] = BD  # twisted strands of wet leaf and root
    c.part(m, fill)
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 4))
    for i in range(n):
        t = (i + 0.5) / n
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        side = -1 if i % 2 else 1
        mats = (BL, BM, BD) if i % 3 == 2 else (GL, GM, GD)
        leaf(c, x - side * width * 0.2, y - 2, 90 - side * 50, width * 0.6, 2.8, mats, outline=K)
    c.m[edge(m)] = K
    return m


CROWN = [160, 198, 236, 274, 312, 350, 25]  # leaf directions around the top of a head


def head(c: Canvas, cx, cy, r, cap_ang, face, mirror=False):
    """A head is a crown of big overlapping leaves, a flat face plate and a slime beard."""
    union = np.zeros((S, S), bool)
    # crown leaves, back to front, each a kite with a light upper side and a dark vein
    for ang in CROWN:
        union |= leaf(c, cx, cy + 1, ang, r * 1.3, r * 0.48, (GL, GM, GD), outline=GD, widest=0.6)
    # slime beard: drooping leaf tips along the jaw
    drips = []
    beard = np.zeros((S, S), bool)
    for i, dx in enumerate(range(-int(r) + 3, int(r) - 2, 3)):
        L = (4, 7, 3, 6, 8, 4, 6, 3)[i % 8]
        x = cx + dx
        yb = cy + 2 + r * 0.7 * math.sqrt(max(0.0, 1 - (dx / (r * 0.95)) ** 2))
        beard |= poly_mask([(x - 1.6, yb - 3), (x + 1.6, yb - 3), (x + 0.5, yb + L), (x - 0.5, yb + L)])
        drips.append((int(round(x)), int(round(yb + L)) + 1, L))
    c.part(beard, GD, outline=False)
    union |= beard
    # face plate
    plate = ellipse_mask(cx, cy + 2, r * 0.8, r * 0.64)
    fill = np.full((S, S), GM, np.uint8)
    yy, xx = np.mgrid[0:S, 0:S]
    fill[plate & ~ellipse_mask(cx + 1, cy + 3, r * 0.8, r * 0.64)] = GL  # rim light, upper left
    c.part(plate, fill, outline=GD)
    c.m[plate & ~ellipse_mask(cx + 1, cy + 3, r * 0.8, r * 0.64) & edge(plate)] = GL
    union |= plate
    c.m[edge(union)] = K
    # brown leaf cap
    a = math.radians(cap_ang)
    maple(c, cx + math.cos(a) * r * 0.55, cy + math.sin(a) * r * 0.55, cap_ang, r * 0.95, (BL, BM, BD))
    # water drops on some drool tips (effect hue, touching the fringe)
    for i, (x, y, L) in enumerate(drips):
        if L >= 6:
            c.px([(x, y), (x, y + 1)], WA)
    face(c, cx, cy)
    return union


# ── faces (stamped, read at 1x) ───────────────────────────────────────────────

EYE_L = ["KK......",
         ".KKKK...",
         ".WWWKKK.",
         ".WWKKWW.",
         ".WWKKWW.",
         "..KKKK.."]
EYE_R = [r[::-1] for r in EYE_L]
KEY = {"K": K, "W": W, "d": BD, "b": BM, "w": WA, "g": GD}


def eyes(c, cx, cy, gap=3):
    c.stamp(cx - gap - 8, cy - 3, EYE_L, KEY)
    c.stamp(cx + gap, cy - 3, EYE_R, KEY)


def face_roar(c, cx, cy):  # middle head: big open mouth with fangs
    eyes(c, cx, cy - 1)
    c.stamp(cx - 5, cy + 3, ["KKKKKKKKKKK",
                              "KWKWKKKWKWK",
                              "KWKKKKKKKWK",
                              "KKKKddKKKKK",
                              ".KKddddKKK.",
                              ".KWKddKKWK.",
                              "..KKKKKKK.."], KEY)


def face_grimace(c, cx, cy):  # left head: jagged frown, water slopping out
    eyes(c, cx, cy - 1)
    c.stamp(cx - 5, cy + 3, ["..KKKKKKK..",
                              ".KWKWKWKWK.",
                              "KKKKKKKKKKK",
                              "K.KWKWKWK.K",
                              "......w...."], KEY)
    c.px([(cx + 1, cy + 8), (cx + 1, cy + 9)], WA)


def face_stick(c, cx, cy):  # right head: stick clogging the mouth
    eyes(c, cx, cy - 1)
    c.stamp(cx - 5, cy + 3, [".KKKKKKKKK.",
                              "KWKWKKKWKWK",
                              "KKKKKKKKKKK"], KEY)
    stick = line_px(cx - 9, cy + 6, cx + 14, cy + 2)
    c.px(stick, BM)
    c.px({(x, y + 1) for x, y in stick}, BD)
    c.px({(x, y - 1) for x, y in stick if x > cx + 5} | {(x, y + 2) for x, y in stick if x > cx + 5}, K)
    c.px([(cx + 9, cy + 1), (cx + 10, cy), (cx + 11, cy - 1)], BD)  # twig fork


def stub(c, x, y, ang):
    """Broken pipe collar left on a neck when its head is knocked off."""
    c.part(ellipse_mask(x, y, 6, 3.6, ang), PL)
    c.m[ellipse_mask(x, y + 0.5, 4, 2, ang)] = K
    c.px([(x - 3, y + 3), (x + 3, y + 3)], PS)
    c.px([(int(x), int(y) + 4), (int(x), int(y) + 5)], WA)


# ── assembly ──────────────────────────────────────────────────────────────────

HEADS = {
    #       neck path,                         width, head (cx, cy, r, cap angle), face,         stub
    "L": ([(36, 66), (30, 60), (24, 52)], 12, (20, 44, 13, 220), face_grimace, (28, 57, -40)),
    "M": ([(46, 70), (46, 52), (46, 36)], 17, (46, 25, 14, 275), face_roar, (46, 44, 0)),
    "R": ([(58, 66), (64, 60), (72, 52)], 12, (77, 46, 13, 320), face_stick, (66, 58, 40)),
}


def build(keep: str) -> np.ndarray:
    c = Canvas()
    root_mass(c)
    for k in "LMR":
        path, w, *_ = HEADS[k]
        if k in keep:
            neck(c, path, w)
        else:
            neck(c, path[:2], w)
    upper_pipe(c)
    if "R" in keep:  # muck spilling from the downspout into the right head
        neck(c, [(66, 38), (72, 44)], 7)
    lower_pipe(c)
    for k in "RML":
        path, w, (cx, cy, r, cap), face, st = HEADS[k]
        if k in keep:
            head(c, cx, cy, r, cap, face)
        else:
            stub(c, *st)
    # silhouette outline: any opaque pixel next to transparency becomes black (water exempt)
    op = c.m != T
    e = edge(op) & (c.m != WA) & (c.m != W)
    c.m[e] = K
    return c.m


def to_rgba(m: np.ndarray) -> np.ndarray:
    out = np.zeros((S, S, 4), np.uint8)
    for k, h in COL.items():
        out[m == k, :3] = rgb(h)
        out[m == k, 3] = 255
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=Path("public/assets-active/enemies/v14"))
    ap.add_argument("--heads", help="build one sprite with only these heads, e.g. LR")
    a = ap.parse_args()
    sys.path.insert(0, str(Path("tools").resolve()))
    from validate_sprite import save_indexed  # noqa: E402

    jobs = {f"downspout_hydra_{a.heads}": a.heads} if a.heads else {
        "downspout_hydra_p1": "LMR", "downspout_hydra_p2": "MR", "downspout_hydra_p3": "M"}
    outs = []
    for name, keep in jobs.items():
        p = a.out / f"{name}.png"
        save_indexed(to_rgba(build(keep)), p)
        outs.append(str(p))
    return subprocess.run(["python3", "-I", "tools/validate_sprite.py", "check", "--kind", "boss", *outs]).returncode


if __name__ == "__main__":
    sys.exit(main())
