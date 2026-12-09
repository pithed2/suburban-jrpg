"""
Original pixel art for quest 5 (Bring Back Hot Water).

Run:  python3 scripts/art/quest5_art.py
Writes:
  public/assets-active/tilesets/mechanical_16x16.png   map tiles (Mechanical Room, Crawlspace Archive, basement door)
  public/assets-active/enemies/placeholder/*.png       PLACEHOLDER enemy cards until Andy's v1.4 art arrives

Frame numbers are in src/game/mechanicalTiles.ts. Keep FRAMES below in the same order.
Colors come from the NES palette (tools/nes-palette.json), same slots as quest4_art.py.
"""
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from quest4_art import PALETTE, fill, grid, hline, over, speckle, vline  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TILESETS = ROOT / "public/assets-active/tilesets"
PLACEHOLDERS = ROOT / "public/assets-active/enemies/placeholder"


def px(img: Image.Image, x: int, y: int, color: str) -> None:
    img.putpixel((x, y), PALETTE[color] + (255,))


def rect(img: Image.Image, x0: int, y0: int, x1: int, y1: int, color: str) -> Image.Image:
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px(img, x, y, color)
    return img


# ── Mechanical Room ─────────────────────────────────────────────────────────
mech_floor = speckle("D", "dK", 51, 0.12)
mech_floor_stain = mech_floor.copy()
for x, y in [(5, 6), (6, 6), (7, 6), (4, 7), (5, 7), (6, 7), (7, 7), (8, 7), (5, 8), (6, 8), (7, 8), (9, 9), (10, 9)]:
    px(mech_floor_stain, x, y, "b")
mech_floor_drain = over(mech_floor, """
................
................
................
................
.....KKKKKK.....
....KdKdKdKK....
....KKdKdKdK....
....KdKdKdKK....
....KKdKdKdK....
.....KKKKKK.....
................
................
................
................
................
................
""")

# Wall: dark cinder block with a copper pipe across it.
mech_wall = fill("K")
for y in (3, 7, 11, 15):
    hline(mech_wall, y, "n")
for row, y0 in enumerate((0, 4, 8, 12)):
    for x in range(0 if row % 2 == 0 else 4, 16, 8):
        vline(mech_wall, x, "n", y0, y0 + 2)
mech_wall_pipe = mech_wall.copy()
rect(mech_wall_pipe, 0, 5, 15, 9, "o")
hline(mech_wall_pipe, 5, "O"); hline(mech_wall_pipe, 9, "b")
for x in (3, 11):
    vline(mech_wall_pipe, x, "B", 5, 9)
mech_wall_vpipe = mech_wall.copy()
rect(mech_wall_vpipe, 6, 0, 9, 15, "e")
vline(mech_wall_vpipe, 6, "W"); vline(mech_wall_vpipe, 9, "d")
for y in (4, 12):
    hline(mech_wall_vpipe, y, "d", 6, 9)
mech_duct = fill("e")
for y in range(0, 16, 4):
    hline(mech_duct, y, "d")
for y in range(2, 16, 4):
    hline(mech_duct, y, "W", 2, 13)

furnace = over(fill("D"), """
KKKKKKKKKKKKKKKK
KeeeeeeeeeeeeeeK
KeWWWWWWWWWWWWeK
KeWddddddddddWeK
KeWdKKKKKKKKdWeK
KeWdKoOyyOoKdWeK
KeWdKOyWWyOKdWeK
KeWdKoOyyOoKdWeK
KeWdKKKKKKKKdWeK
KeWddddddddddWeK
KeWWWWWWWWWWWWeK
KeeeeeeeeeeeeeeK
KeddddddddddddeK
KedKdKdKdKdKddeK
KeeeeeeeeeeeeeeK
KKKKKKKKKKKKKKKK
""")
hatch = over(mech_floor, """
................
.KKKKKKKKKKKKKK.
.KbbbbbbbbbbbbK.
.KbBBBBBBBBBBbK.
.KbBbbbbbbbbBbK.
.KbBbKKKKKKbBbK.
.KbBbKKKKKKbBbK.
.KbBbKKeeKKbBbK.
.KbBbKKeeKKbBbK.
.KbBbKKKKKKbBbK.
.KbBbKKKKKKbBbK.
.KbBbbbbbbbbBbK.
.KbBBBBBBBBBBbK.
.KbbbbbbbbbbbbK.
.KKKKKKKKKKKKKK.
................
""")
stairs_up = fill("K")
for i, y in enumerate(range(1, 16, 3)):
    rect(stairs_up, 1 + i, y, 14 - i, y + 1, "e" if i % 2 == 0 else "d")
gauge = over(mech_wall_pipe, """
................
.....KKKKKK.....
....KwwwwwwK....
...KwwwwwwRwK...
...KwwwwwRwwK...
...KwwKKRwwwK...
...KwwwKwwwwK...
....KwwwwwwK....
.....KKKKKK.....
.......KK.......
................
................
................
................
................
................
""")
puddle = over(mech_floor, """
................
................
................
................
.....nnnnn......
...nnsssssnnn...
..nsssaasssssn..
..nssssssssssn..
...nnsssssssn...
.....nnnnnnn....
................
................
................
................
................
................
""")
valve = over(mech_floor, """
................
................
.....RRRRRR.....
....RR....RR....
...RR..RR..RR...
...R...RR...R...
...RRRRRRRRRR...
...R...RR...R...
...RR..RR..RR...
....RR....RR....
.....RRRRRR.....
.......ee.......
.......ee.......
......dddd......
................
................
""")

# Basement door to the Mechanical Room (drawn on the basement's brick).
door_closed = over(fill("K"), """
.dddddddddddddd.
.dKKKKKKKKKKKKd.
.dKeeeeeeeeeeKd.
.dKeWyyyyyyWeKd.
.dKeWyKKKKyWeKd.
.dKeWyyyyyyWeKd.
.dKeeeeeeeeeeKd.
.dKeeeeeeeeeeKd.
.dKeeeeeeeeyeKd.
.dKeeeeeeeeyeKd.
.dKeeeeeeeeeeKd.
.dKeeeeeeeeeeKd.
.dKeeeeeeeeeeKd.
.dKeeeeeeeeeeKd.
.dKKKKKKKKKKKKd.
.dddddddddddddd.
""")
door_open = over(fill("K"), """
.dddddddddddddd.
.dKKKKKKKKKKKKd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dK..........Kd.
.dddddddddddddd.
""")

# ── Crawlspace Archive ──────────────────────────────────────────────────────
# Dark plywood so the light boxes stand out from the aisles.
plywood = fill("b")
for y in (0, 8):
    hline(plywood, y, "K")
for x in (5, 12):
    vline(plywood, x, "K", 1, 7)
for x in (2, 9):
    vline(plywood, x, "K", 9, 15)
for x, y in [(3, 3), (10, 5), (7, 12), (14, 11)]:
    px(plywood, x, y, "B")
dirt = speckle("K", "b", 52, 0.2)


def box(top: str, side: str, tape: str, seed: int) -> Image.Image:
    img = fill("K")
    rect(img, 1, 1, 14, 5, top)
    rect(img, 1, 6, 14, 14, side)
    hline(img, 6, "b", 1, 14)
    vline(img, 7, tape, 1, 5)
    vline(img, 8, tape, 1, 5)
    rng = random.Random(seed)
    for _ in range(4):
        px(img, rng.randint(2, 13), rng.randint(8, 13), "b")
    return img


box_wall = box("T", "t", "e", 53)
box_wall_b = box("t", "B", "T", 54)
important_box = box("T", "t", "e", 55)
for x in range(2, 14):
    px(important_box, x, 9, "R")
for x in (3, 5, 7, 9, 11):
    px(important_box, x, 10, "R")
for x in range(2, 14):
    px(important_box, x, 11, "R")
bulb = over(plywood, """
.......KK.......
.......dd.......
.......dd.......
......yyyy......
.....yWWWWy.....
.....yWWWWy.....
......yyyy......
.......ee.......
.......e........
.......e........
.......e........
.......K........
................
................
................
................
""")
manual_shelf = fill("b")
rect(manual_shelf, 0, 7, 15, 8, "B")
rect(manual_shelf, 0, 15, 15, 15, "B")
for i, c in enumerate("RuGyWRuyGW"):
    x = 1 + i * 3 // 2
    if x < 15:
        vline(manual_shelf, x, c, 1, 6)
        vline(manual_shelf, x, c, 9, 14)
ladder_up = over(dirt, """
...dd......dd...
...deeeeeeeed...
...dd......dd...
...dd......dd...
...deeeeeeeed...
...dd......dd...
...dd......dd...
...deeeeeeeed...
...dd......dd...
...dd......dd...
...deeeeeeeed...
...dd......dd...
...dd......dd...
...deeeeeeeed...
...dd......dd...
...dd......dd...
""")
xmas_box = box("G", "g", "R", 56)
pipe_floor = mech_floor.copy()
rect(pipe_floor, 0, 6, 15, 9, "o")
hline(pipe_floor, 6, "O"); hline(pipe_floor, 9, "b")

hose_reel = over(plywood, """
................
...KKKKKKKKKK...
..KddddddddddK..
..KdGGGGGGGGdK..
..KdGgGGGGgGdK..
..KdGGgggGGGdK..
..KdGGgKgGGGdK..
..KdGGgggGGGdK..
..KdGgGGGGgGdK..
..KdGGGGGGGGdK..
..KddddddddddK..
...KKKKKKKKKKGG.
....dd....dd..G.
....dd....dd..GG
...dddd..dddd...
................
""")

FRAMES = [
    mech_floor,        # 0
    mech_floor_stain,  # 1
    mech_floor_drain,  # 2
    mech_wall,         # 3
    mech_wall_pipe,    # 4
    mech_wall_vpipe,   # 5
    mech_duct,         # 6
    furnace,           # 7
    hatch,             # 8
    stairs_up,         # 9
    gauge,             # 10
    puddle,            # 11
    valve,             # 12
    door_closed,       # 13
    door_open,         # 14
    plywood,           # 15
    dirt,              # 16
    box_wall,          # 17
    box_wall_b,        # 18
    important_box,     # 19
    bulb,              # 20
    manual_shelf,      # 21
    ladder_up,         # 22
    xmas_box,          # 23
    pipe_floor,        # 24
    hose_reel,         # 25
]

# ── PLACEHOLDER enemy cards ─────────────────────────────────────────────────
# Not art. A magenta frame, a dark card and the name, so nobody mistakes them
# for Andy's sprites. Replace each file with Andy's v1.4 PNG of the same size.
FONT = {
    "A": "010101111101101", "B": "110101110101110", "C": "011100100100011", "D": "110101101101110",
    "E": "111100110100111", "F": "111100110100100", "G": "011100101101011", "H": "101101111101101",
    "I": "111010010010111", "K": "101101110101101", "L": "100100100100111", "M": "101111111101101",
    "N": "110101101101101", "O": "010101101101010", "P": "110101110100100", "R": "110101110101101",
    "S": "011100010001110", "T": "111010010010010", "U": "101101101101111", "V": "101101101101010",
    "W": "101101111111101", "Y": "101101010010010", "?": "110001010000010", " ": "000000000000000",
}


def text(img: Image.Image, x: int, y: int, word: str, color: str) -> None:
    for i, ch in enumerate(word):
        bits = FONT.get(ch, FONT["?"])
        for b, on in enumerate(bits):
            if on == "1":
                px(img, x + i * 4 + b % 3, y + b // 3, color)


def card(size: int, words: list[str], seed: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rect(img, 1, 1, size - 2, size - 2, "n")
    draw = ImageDraw.Draw(img)
    magenta = (0xF8, 0x78, 0xF8, 255)
    draw.rectangle([0, 0, size - 1, size - 1], outline=magenta)
    draw.rectangle([1, 1, size - 2, size - 2], outline=magenta)
    # Dashed inner line every other 2 px: "this is a placeholder".
    for i in range(3, size - 3, 4):
        px(img, i, 3, "K"); px(img, i, size - 4, "K")
    text(img, 4, 5, "TBD", "y")
    y = size // 2 - (len(words) * 7) // 2
    for word in words:
        w = len(word) * 4 - 1
        text(img, (size - w) // 2, y, word, "W")
        y += 7
    return img


CARDS = [
    ("pilot_light_imp", 48, ["PILOT", "LIGHT", "IMP"]),
    ("flue_backdraft", 48, ["FLUE", "BACK", "DRAFT"]),
    ("rotten_egg_wisp", 48, ["ROTTEN", "EGG", "WISP"]),
    ("anode_rod_wyrm", 48, ["ANODE", "WYRM"]),
    ("warm_spot", 48, ["WARM", "SPOT"]),
    ("sediment_golem", 64, ["SEDIMENT", "GOLEM"]),
    ("corroded_drain_valve", 64, ["DRAIN", "VALVE"]),
    ("the_tank", 96, ["THE TANK"]),
    ("the_tank_hot", 96, ["THE TANK", "BOILING"]),
    ("the_tank_world", 32, ["TANK"]),
]


def main() -> None:
    sheet = Image.new("RGBA", (16 * len(FRAMES), 16), (0, 0, 0, 0))
    for i, frame in enumerate(FRAMES):
        sheet.alpha_composite(frame, (16 * i, 0))
    sheet.save(TILESETS / "mechanical_16x16.png")
    PLACEHOLDERS.mkdir(parents=True, exist_ok=True)
    for i, (name, size, words) in enumerate(CARDS):
        card(size, words, i).save(PLACEHOLDERS / f"{name}.png")
    print(f"wrote {len(FRAMES)} tiles and {len(CARDS)} placeholder cards")


if __name__ == "__main__":
    main()
