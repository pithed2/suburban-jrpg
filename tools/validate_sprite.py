#!/usr/bin/env python3
"""Validate and snap enemy sprites against the Suburban sprite standard (v1.4).

  python tools/validate_sprite.py check  <png>... [--kind regular|boss|world] [--json]
  python tools/validate_sprite.py snap   <src.png> <out.png> [--kind regular|boss|world]
                                          [--colors N] [--keep RRGGBB,...]
  python tools/validate_sprite.py clean  <src.png> <out.png> [--kind ...]
  python tools/validate_sprite.py preview <png>... --out sheet.png [--scale 3] [--bg 1c2630]
  python tools/validate_sprite.py sheet  <png>... --out sheet.png [--scales 1,4] [--bg 1c2630]

check    measure a sprite and report FAIL/WARN lines. Exit code 1 if any FAIL.
snap     turn a large source render (for example a 1254 px upload) into a
         48/96/32 px indexed PNG: alpha cut, crop, bottom-centre on the canvas,
         per-cell weighted vote over NES colours, black and eye white locked.
clean    for a sprite that is already the right size: optional --map recolours,
         force alpha to 0/255, snap every opaque colour to the NES palette,
         drop lone 1 px specks that touch nothing, write indexed PNG-8.
preview  contact sheet at integer scale on the battle backdrop colour.
sheet    one row per sprite, drawn from the PNG itself at each scale (1x is the
         size it has in battle), with its name and check numbers printed under it.

check also counts lone pixels: opaque pixels whose 8 neighbours all have other
colours. A high share is the "speckle noise" look of a straight downsample.

Kind is guessed from the canvas size when not given (48 regular, 96 boss, 32 world).
Hard ceilings (opaque colours, outline and eye white included): regular 8, boss 12, world 8.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
PALETTE = [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
           for h in dict.fromkeys(json.loads((HERE / "nes-palette.json").read_text())["colors"])]
PAL_SET = set(PALETTE)
BLACK = (0, 0, 0)
WHITE = (0xF8, 0xF8, 0xF8)

KINDS = {
    "regular": {"size": 48, "max_colors": 8},
    "boss": {"size": 96, "max_colors": 12},
    "world": {"size": 32, "max_colors": 8},
}
MIN_OCCUPANCY = 0.75   # body bbox longest side / canvas
MAX_LONE = 0.04        # lone pixels / opaque pixels before a warning
EFFECT_REACH = 1 / 12  # detached bits must sit within this fraction of canvas width of the body


# ── colour helpers ────────────────────────────────────────────────────────────

def _lab(rgb: np.ndarray) -> np.ndarray:
    c = rgb.astype(np.float64) / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


PAL_ARR = np.array(PALETTE, dtype=np.uint8)
PAL_LAB = _lab(PAL_ARR)


def nearest(rgb: np.ndarray, pal: np.ndarray = PAL_ARR, pal_lab: np.ndarray | None = None) -> np.ndarray:
    """Index into `pal` of the nearest colour (CIELAB distance) for each pixel."""
    pal_lab = _lab(pal) if pal_lab is None else pal_lab
    lab = _lab(rgb.reshape(-1, 3))
    d = ((lab[:, None, :] - pal_lab[None, :, :]) ** 2).sum(-1)
    return d.argmin(1).reshape(rgb.shape[:-1])


def hexc(c) -> str:
    return "%02x%02x%02x" % tuple(c)


# ── analysis ──────────────────────────────────────────────────────────────────

def components(mask: np.ndarray) -> list[list[tuple[int, int]]]:
    """8-connected components of a boolean mask, largest first."""
    h, w = mask.shape
    seen = np.zeros_like(mask, bool)
    out = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not seen[y, x]:
                stack, comp = [(y, x)], []
                seen[y, x] = True
                while stack:
                    cy, cx = stack.pop()
                    comp.append((cy, cx))
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                                seen[ny, nx] = True
                                stack.append((ny, nx))
                out.append(comp)
    return sorted(out, key=len, reverse=True)


def guess_kind(size: tuple[int, int]) -> str:
    return {48: "regular", 96: "boss", 32: "world"}.get(max(size), "regular")


def check(path: Path, kind: str | None = None) -> dict:
    img = Image.open(path)
    kind = kind or guess_kind(img.size)
    spec = KINDS[kind]
    rgba = np.array(img.convert("RGBA"))
    a = rgba[..., 3]
    opaque = a > 0
    fails, warns = [], []

    w, h = img.size
    if (w, h) != (spec["size"], spec["size"]):
        fails.append(f"size {w}x{h}, want {spec['size']}x{spec['size']} for {kind}")
    if img.mode != "P":
        warns.append(f"mode {img.mode}, want indexed PNG-8 (P)")
    partial = int(((a > 0) & (a < 255)).sum())
    if partial:
        fails.append(f"{partial} px with partial alpha (want 0/255 only)")
    if opaque[[0, 0, -1, -1], [0, -1, 0, -1]].sum() >= 3:
        fails.append("corners opaque: background not transparent")

    cols: dict[tuple, int] = {}
    for c in map(tuple, rgba[opaque][:, :3]):
        cols[c] = cols.get(c, 0) + 1
    off = {c: n for c, n in cols.items() if c not in PAL_SET}
    if off:
        fails.append(f"{len(off)} colours off the NES palette ({sum(off.values())} px), e.g. "
                     + ", ".join(hexc(c) for c in list(off)[:5]))
    if len(cols) > spec["max_colors"]:
        fails.append(f"{len(cols)} opaque colours, ceiling {spec['max_colors']} for {kind}")
    if BLACK not in cols:
        warns.append("no 000000 outline colour")
    if WHITE not in cols and (0xFC, 0xFC, 0xFC) not in cols:
        warns.append("no eye white (f8f8f8)")
    rare = sorted((hexc(c), n) for c, n in cols.items() if n <= 2)
    if rare:
        more = f" (+{len(rare) - 8} more)" if len(rare) > 8 else ""
        warns.append("colours used on <=2 px (stray?): " + ", ".join(f"{c}x{n}" for c, n in rare[:8]) + more)

    comps = components(opaque) if opaque.any() else []
    occupancy = 0.0
    bbox = None
    if comps:
        ys, xs = np.nonzero(opaque)
        bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
        body = np.array(comps[0])
        by0, bx0 = body.min(0)
        by1, bx1 = body.max(0) + 1
        occupancy = max(bx1 - bx0, by1 - by0) / spec["size"]
        if occupancy < MIN_OCCUPANCY:
            fails.append(f"body longest side {max(bx1 - bx0, by1 - by0)} px = {occupancy:.0%} of canvas, want >= 75%")
        reach = spec["size"] * EFFECT_REACH
        far, specks = [], 0
        bset = {tuple(p) for p in body}
        for comp in comps[1:]:
            if len(comp) <= 1:
                specks += 1
            dist = min(max(abs(y - by), abs(x - bx)) for y, x in comp for by, bx in
                       [(min(max(y, by0), by1 - 1), min(max(x, bx0), bx1 - 1))])
            if dist > reach:
                far.append((len(comp), dist))
        if specks:
            warns.append(f"{specks} lone 1 px speck(s) detached from the body")
        if far:
            warns.append(f"{len(far)} detached bit(s) more than {reach:.0f} px from the body bbox")
        if kind != "world" and (bbox[0] == 0 or bbox[2] == w or bbox[1] == 0):
            warns.append("touches the left/right/top edge (no margin)")

    lone = lone_pixels(rgba)
    n_op = int(opaque.sum())
    lone_share = lone / n_op if n_op else 0.0
    if lone_share > MAX_LONE:
        warns.append(f"{lone} lone pixels = {lone_share:.1%} of the sprite (speckle), want <= {MAX_LONE:.0%}")
    fill = n_op / (w * h)
    bbox_area = ((bbox[2] - bbox[0]) * (bbox[3] - bbox[1]) / (w * h)) if bbox else 0.0

    return {
        "file": str(path), "kind": kind, "fill": round(fill, 3), "bbox_area": round(bbox_area, 3),
        "lone_px": lone, "lone_share": round(lone_share, 4), "size": [w, h], "mode": img.mode,
        "opaque_colors": len(cols), "colors": {hexc(c): n for c, n in sorted(cols.items(), key=lambda kv: -kv[1])},
        "bbox": bbox, "occupancy": round(occupancy, 3), "fails": fails, "warns": warns,
    }


def lone_pixels(rgba: np.ndarray) -> int:
    """Opaque pixels that share their colour with none of their 8 neighbours."""
    op = rgba[..., 3] > 0
    key = np.where(op, (rgba[..., 0].astype(np.int64) << 16) | (rgba[..., 1].astype(np.int64) << 8)
                   | rgba[..., 2], -1)
    p = np.pad(key, 1, constant_values=-2)
    h, w = key.shape
    same = np.zeros(key.shape, bool)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx:
                same |= p[1 + dy:1 + dy + h, 1 + dx:1 + dx + w] == key
    return int((op & ~same).sum())


# ── writers ───────────────────────────────────────────────────────────────────

def save_indexed(rgba: np.ndarray, out: Path) -> None:
    """Write RGBA (alpha 0/255, palette colours only) as PNG-8 with index 0 transparent."""
    opaque = rgba[..., 3] > 0
    cols = list(dict.fromkeys(map(tuple, rgba[opaque][:, :3])))
    lut = {c: i + 1 for i, c in enumerate(cols)}
    idx = np.zeros(rgba.shape[:2], np.uint8)
    for (y, x) in zip(*np.nonzero(opaque)):
        idx[y, x] = lut[tuple(rgba[y, x, :3])]
    im = Image.fromarray(idx, "P")
    pal = [0, 0, 0] + [v for c in cols for v in c]
    im.putpalette(pal + [0] * (768 - len(pal)))
    im.info["transparency"] = 0
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, transparency=0, optimize=False)


def clean(src: Path, out: Path, kind: str | None = None, remap: dict | None = None) -> None:
    rgba = np.array(Image.open(src).convert("RGBA"))
    for frm, to in (remap or {}).items():  # e.g. fold a 1 px stray colour into its neighbour
        hit = (rgba[..., :3] == frm).all(-1)
        rgba[hit, :3] = to
    opaque = rgba[..., 3] >= 128
    snapped = PAL_ARR[nearest(rgba[..., :3])]
    res = np.zeros_like(rgba)
    res[opaque, :3] = snapped[opaque]
    res[opaque, 3] = 255
    for comp in components(opaque)[1:]:
        if len(comp) == 1:
            res[comp[0][0], comp[0][1]] = 0
    save_indexed(res, out)


def snap(src: Path, out: Path, kind: str | None, n_colors: int | None, keep: list[str], margin: int = 1,
         white_l: float | None = None, do_despeckle: bool = False) -> None:
    img = Image.open(src).convert("RGBA")
    kind = kind or "regular"
    size = KINDS[kind]["size"]
    n_colors = n_colors or KINDS[kind]["max_colors"]
    rgba = np.array(img)
    mask = rgba[..., 3] >= 128
    ys, xs = np.nonzero(mask)
    rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    mask = mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    sh, sw = mask.shape
    scale = (size - 2 * margin) / max(sh, sw)
    tw, th = max(1, round(sw * scale)), max(1, round(sh * scale))

    # 1. map every source pixel to the nearest NES colour
    idx_full = nearest(rgba[..., :3])
    counts = np.bincount(idx_full[mask], minlength=len(PALETTE))

    # 2. choose the sprite's palette: locked colours, then the most used
    locked = [PALETTE.index(BLACK), PALETTE.index(WHITE)]
    locked += [PALETTE.index(tuple(int(k[i:i + 2], 16) for i in (0, 2, 4))) for k in keep]
    chosen = list(dict.fromkeys(locked))
    skip = {PALETTE.index((0x78, 0x78, 0x78)), PALETTE.index((0xFC, 0xFC, 0xFC))}  # near-duplicates of 7c7c7c / f8f8f8
    for i in np.argsort(-counts):
        if len(chosen) >= n_colors or counts[i] == 0:
            break
        if i not in chosen and i not in skip:
            chosen.append(int(i))
    sub = PAL_ARR[chosen]
    idx_sub = nearest(rgba[..., :3], sub)
    if white_l is not None:  # light greys in the source are eye whites / rim light: lock them to f8f8f8
        idx_sub[_lab(rgba[..., :3])[..., 0] >= white_l] = 1

    # 3. per target cell: alpha by coverage, colour by weighted vote.
    #    Outline black and eye white get a boost so thin lines and eye whites survive.
    weight = np.ones(len(chosen))
    weight[0] = 1.6  # black
    weight[1] = 1.4  # eye white
    cell = np.zeros((th, tw, 4), np.uint8)
    yb = np.linspace(0, sh, th + 1)
    xb = np.linspace(0, sw, tw + 1)
    for ty in range(th):
        y0, y1 = int(yb[ty]), max(int(yb[ty]) + 1, int(yb[ty + 1]))
        for tx in range(tw):
            x0, x1 = int(xb[tx]), max(int(xb[tx]) + 1, int(xb[tx + 1]))
            m = mask[y0:y1, x0:x1]
            if m.mean() < 0.5:
                continue
            raw = np.bincount(idx_sub[y0:y1, x0:x1][m], minlength=len(chosen))
            votes = raw * weight
            pick = int(votes.argmax())
            if raw[1] >= 0.3 * raw.sum():  # keep eye whites even when an outline crosses the cell
                pick = 1
            cell[ty, tx, :3] = sub[pick]
            cell[ty, tx, 3] = 255

    if do_despeckle:
        cell = despeckle(cell)
    canvas = np.zeros((size, size, 4), np.uint8)
    ox = (size - tw) // 2
    oy = size - th  # stand on the bottom edge like the existing sprites
    canvas[oy:oy + th, ox:ox + tw] = cell
    save_indexed(canvas, out)


def despeckle(rgba: np.ndarray) -> np.ndarray:
    """Replace interior 1 px noise: a pixel no 4-neighbour shares, where 3+ of the 4
    neighbours agree on one other colour. Eye white is left alone (glints)."""
    out = rgba.copy()
    h, w = rgba.shape[:2]
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if rgba[y, x, 3] == 0 or tuple(rgba[y, x, :3]) == WHITE:
                continue
            nb = [tuple(rgba[y + dy, x + dx]) for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1))]
            me = tuple(rgba[y, x])
            if me in nb or any(n[3] == 0 for n in nb):
                continue
            best = max(set(nb), key=nb.count)
            if nb.count(best) >= 3:
                out[y, x] = best
    return out


def preview(paths: list[Path], out: Path, scale: int, bg: str) -> None:
    ims = [Image.open(p).convert("RGBA") for p in paths]
    cell = max(max(i.size) for i in ims) * scale + 8
    sheet = Image.new("RGBA", (cell * len(ims), cell), "#" + bg)
    for n, im in enumerate(ims):
        big = im.resize((im.size[0] * scale, im.size[1] * scale), Image.NEAREST)
        sheet.alpha_composite(big, (n * cell + (cell - big.size[0]) // 2, cell - big.size[1] - 4))
    sheet.save(out)


def sheet(paths: list[Path], out: Path, scales: list[int], bg: str) -> None:
    """Contact sheet built from the PNG files themselves: one row per sprite, one column per scale."""
    from PIL import ImageDraw
    ims = [Image.open(p).convert("RGBA") for p in paths]
    side = max(max(i.size) for i in ims)
    pad, text_h = 12, 28
    col_w = [side * s + pad for s in scales]
    row_h = side * max(scales) + pad + text_h
    W = sum(col_w) + pad + 360
    out_im = Image.new("RGBA", (W, row_h * len(ims) + pad), "#" + bg)
    d = ImageDraw.Draw(out_im)
    for r, (p, im) in enumerate(zip(paths, ims)):
        y = pad + r * row_h
        x = pad
        for s in scales:
            big = im.resize((im.size[0] * s, im.size[1] * s), Image.NEAREST)
            out_im.alpha_composite(big, (x, y + side * max(scales) - big.size[1]))
            d.text((x, y + side * max(scales) + 4), f"{s}x", fill="#bcbcbc")
            x += side * s + pad
        rep = check(p)
        status = "FAIL" if rep["fails"] else ("WARN" if rep["warns"] else "OK")
        lines = [Path(p).name, f"{status}  {rep['size'][0]}x{rep['size'][1]} {rep['mode']}",
                 f"colours {rep['opaque_colors']}  fill {rep['fill']:.0%}",
                 f"bbox {rep['bbox_area']:.0%}  longest side {rep['occupancy']:.0%}",
                 f"lone px {rep['lone_px']} ({rep['lone_share']:.1%})"]
        lines += [("FAIL " + m)[:56] for m in rep["fails"]] + [("warn " + m)[:56] for m in rep["warns"]]
        for i, t in enumerate(lines):
            d.text((x + 8, y + 4 + 14 * i), t, fill="#f8f8f8" if i == 0 else "#bcbcbc")
    out.parent.mkdir(parents=True, exist_ok=True)
    out_im.save(out)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    c = sp.add_parser("check"); c.add_argument("files", nargs="+", type=Path)
    c.add_argument("--kind", choices=KINDS); c.add_argument("--json", action="store_true")
    s = sp.add_parser("snap"); s.add_argument("src", type=Path); s.add_argument("out", type=Path)
    s.add_argument("--kind", choices=KINDS); s.add_argument("--colors", type=int)
    s.add_argument("--keep", default="", help="comma list of NES hex colours to lock")
    s.add_argument("--margin", type=int, default=1)
    s.add_argument("--despeckle", action="store_true", help="smooth interior 1 px noise (can eat small details)")
    s.add_argument("--white-l", type=float, help="source pixels with CIELAB L >= this become eye white f8f8f8")
    k = sp.add_parser("clean"); k.add_argument("src", type=Path); k.add_argument("out", type=Path)
    k.add_argument("--kind", choices=KINDS)
    k.add_argument("--map", action="append", default=[], help="RRGGBB=RRGGBB recolour, repeatable")
    p = sp.add_parser("preview"); p.add_argument("files", nargs="+", type=Path)
    p.add_argument("--out", type=Path, required=True); p.add_argument("--scale", type=int, default=3)
    p.add_argument("--bg", default="1c2630")
    h = sp.add_parser("sheet"); h.add_argument("files", nargs="+", type=Path)
    h.add_argument("--out", type=Path, required=True); h.add_argument("--scales", default="1,4")
    h.add_argument("--bg", default="1c2630")
    a = ap.parse_args()

    if a.cmd == "check":
        reports = [check(f, a.kind) for f in a.files]
        if a.json:
            print(json.dumps(reports, indent=2))
        else:
            for r in reports:
                status = "FAIL" if r["fails"] else ("WARN" if r["warns"] else "OK")
                print(f"{status:4} {Path(r['file']).name}  {r['kind']} {r['size'][0]}x{r['size'][1]} "
                      f"{r['mode']} colours={r['opaque_colors']} occupancy={r['occupancy']:.0%} "
                      f"fill={r['fill']:.0%} lone={r['lone_px']} ({r['lone_share']:.1%})")
                for m in r["fails"]:
                    print("     FAIL", m)
                for m in r["warns"]:
                    print("     warn", m)
        return 1 if any(r["fails"] for r in reports) else 0
    if a.cmd == "snap":
        snap(a.src, a.out, a.kind, a.colors, [k for k in a.keep.split(",") if k], a.margin, a.white_l, a.despeckle)
    elif a.cmd == "clean":
        rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
        clean(a.src, a.out, a.kind, {rgb(m.split("=")[0]): rgb(m.split("=")[1]) for m in a.map})
    elif a.cmd == "preview":
        preview(a.files, a.out, a.scale, a.bg)
    elif a.cmd == "sheet":
        sheet(a.files, a.out, [int(v) for v in a.scales.split(",")], a.bg)
    return 0


if __name__ == "__main__":
    sys.exit(main())
