#!/usr/bin/env python3
"""Palette-swapped enemy variants (replaces Phaser tints, which break the NES palette lock).

Run from the repo root:  python scripts/art/enemy_variants.py
Each variant is a base v14 sprite with an explicit NES-colour remap, then checked
with tools/validate_sprite.py. Eye white f8f8f8 and outline 000000 are never remapped.
"""
import subprocess
import sys
from pathlib import Path

D = Path("public/assets-active/enemies/v14")
TOOL = ["python3", "-I", "tools/validate_sprite.py"]

VARIANTS = {
    # out name: (base, {from: to})
    "rusty_spider": ("icky_spider", {"7c7c7c": "881400", "bcbcbc": "e45c10", "f83800": "f8b800"}),
    "damp_spider": ("icky_spider", {"7c7c7c": "0058f8", "bcbcbc": "a4e4fc", "f83800": "00e8d8"}),
    "lint_lord": ("dust_bunny", {"7c7c7c": "9878f8", "bcbcbc": "d8b8f8"}),
    "sump_slime": ("toothpaste_slime", {"0078f8": "00a800", "a4e4fc": "58d854", "bcbcbc": "d8f878"}),
    "black_mold": ("mold_patch", {"005800": "004058", "007800": "7c7c7c", "58d854": "bcbcbc"}),
}

for out, (base, remap) in VARIANTS.items():
    args = TOOL + ["clean", str(D / f"{base}.png"), str(D / f"{out}.png")]
    for a, b in remap.items():
        args += ["--map", f"{a}={b}"]
    subprocess.run(args, check=True)

sys.exit(subprocess.run(TOOL + ["check"] + [str(D / f"{o}.png") for o in VARIANTS]).returncode)
