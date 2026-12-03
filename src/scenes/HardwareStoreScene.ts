import Phaser from "phaser";
import { KEY, SCREEN, setFieldBounds } from "../game/screen";
import { CharacterSprite } from "../game/CharacterSprite";
import { DAD_DEF, CLERK_DEF } from "../game/characterDefs";
import { getArea, items } from "../game/content";
import { describeGear, equipGear, isGear, ownsGear } from "../game/gear";
import { FieldKit } from "../game/FieldKit";
import { GridMover } from "../game/GridMover";
import { STORE } from "../game/storeTiles";
import { addPixelText, setPixelText } from "../game/uiText";

const TILE = 16;
const SHOP_LIST_TOP = 28;
const SHOP_VISIBLE = 10;

const FLOOR   = 0;
const WALL    = 1;
const EXIT    = 2;
const SHELF   = 3;
const COUNTER = 4;


const W = WALL;
const _ = FLOOR;
const X = EXIT;
const S = SHELF;
const C = COUNTER;

/* prettier-ignore */
const MAP: number[][] = [
  [W,W,W,W,W,W,W,W,W,W,W,W,W,X,X,W,W,W,W,W,W,W,W,W,W,W,W,W], //  0  entrance wall
  [W,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,W], //  1  entry row
  [W,S,S,_,S,S,_,S,S,_,_,_,_,_,_,_,_,_,S,S,_,S,S,_,S,S,_,W], //  2  back shelves
  [W,S,S,_,S,S,_,S,S,_,_,_,_,_,_,_,_,_,S,S,_,S,S,_,S,S,_,W], //  3
  [W,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,W], //  4  aisle 1
  [W,S,S,_,S,S,_,S,S,_,_,_,_,_,_,_,_,_,S,S,_,S,S,_,S,S,_,W], //  5  mid shelves
  [W,S,S,_,S,S,_,S,S,_,_,_,_,_,_,_,_,_,S,S,_,S,S,_,S,S,_,W], //  6
  [W,_,_,_,_,_,_,_,_,_,C,C,C,C,C,C,_,_,_,_,_,_,_,_,_,_,_,W], //  7  service counter row
  [W,S,S,_,S,S,_,_,_,_,_,_,_,_,_,_,_,_,S,S,_,S,S,_,S,S,_,W], //  8  front shelves
  [W,S,S,_,S,S,_,_,_,_,_,_,_,_,_,_,_,_,S,S,_,S,S,_,S,S,_,W], //  9
  [W,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,W], // 10  main floor
  [W,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,W], // 11
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W], // 12  bottom wall
];

const ROWS    = MAP.length;
const COLS    = MAP[0].length;
const WORLD_W = COLS * TILE;
const WORLD_H = ROWS * TILE;

// Clerk stands just above the service counter in the open middle corridor
const CLERK_COL = 13;
const CLERK_ROW =  6;
const SPAWN_COL = 13;
const SPAWN_ROW =  1;

/** Stock comes from src/data/areas/homedepot.json -> shop. */
const SHOP_ITEMS: string[] = getArea("homedepot").shop ?? [];

// Shelf departments by the left column of each 2-wide shelf unit.
const DEPARTMENTS: [number, keyof typeof STORE.shelf][] = [
  [1, "lumber"], [4, "pipe"], [7, "hardware"],
  [18, "paint"], [21, "tools"], [24, "electrical"],
];
const COUNTER_COL = 10; // service counter runs cols 10-15 on row 7

// Floor props that block walking: lumber pallets and a stray cart.
const PROPS: [number, number, number][] = [
  [1, 11, STORE.pallet], [2, 11, STORE.pallet], [26, 11, STORE.cart],
];


export class HardwareStoreScene extends Phaser.Scene {
  private escapeKey!: Phaser.Input.Keyboard.Key;
  private mover!: GridMover;
  private kit!: FieldKit;
  private clerkChar!: CharacterSprite;
  private shopOpen = false;

  // Shop UI elements
  private shopPanel!: Phaser.GameObjects.Rectangle;
  private shopHeaderRect!: Phaser.GameObjects.Rectangle;
  private shopTitleText!: Phaser.GameObjects.BitmapText;
  private shopItemsText!: Phaser.GameObjects.BitmapText;
  private shopPriceText!: Phaser.GameObjects.BitmapText;
  private shopDetailText!: Phaser.GameObjects.BitmapText;
  private shopHintText!: Phaser.GameObjects.BitmapText;
  private shopBalanceText!: Phaser.GameObjects.BitmapText;
  private shopSelected = 0;
  /** Gear just bought: A puts it on, anything else keeps it in the bag. */
  private pendingEquip?: string;
  /** Showing the Dome Hepot app (reviews and a side-by-side) instead of the blurb. */
  private appView = false;
  private readonly blocked = new Set<string>();

  constructor() {
    super("HardwareStoreScene");
  }

  create(): void {
    this.kit = new FieldKit(this, {
      areaId: "homedepot",
      mover: () => this.mover,
      statsPanel: true,
      onHotspot: (id) => {
        if (id !== "clerk") return false;
        this.openShop();
        return true;
      },
    });
    this.shopOpen = false;
    this.escapeKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    this.drawTiles();
    this.placeDecorations();
    this.placeClerk();
    this.placePlayer();
    this.kit.create();
    this.createUi();

    setFieldBounds(this.cameras.main, WORLD_W, WORLD_H);
    this.cameras.main.startFollow(this.mover.phaserSprite, true, 0.1, 0.1);

    this.kit.enter();
  }

  update(_time: number, delta: number): void {
    if (this.shopOpen) {
      this.handleShopInput();
      return;
    }

    if (!this.kit.update(delta)) return;

    this.mover.update(
      this.kit.cursors,
      delta,
      (col, row) => this.canWalkTo(col, row),
      (col, row) => this.onPlayerLand(col, row),
    );
  }

  // ── Tiles ──────────────────────────────────────────────────────────────────

  private tile(col: number, row: number, frame: number): Phaser.GameObjects.Image {
    return this.add.image(col * TILE + TILE / 2, row * TILE + TILE / 2, "store-tiles", frame);
  }

  private drawTiles(): void {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const tileId = MAP[row][col];
        if (tileId === WALL) {
          const below = MAP[row + 1]?.[col];
          this.tile(col, row, below !== undefined && below !== WALL ? STORE.wallFace : STORE.wallTop);
        } else if (tileId === EXIT) {
          this.tile(col, row, STORE.glassDoor);
        } else if (tileId === SHELF) {
          const dept = DEPARTMENTS.find(([c]) => col === c || col === c + 1)?.[1] ?? "hardware";
          const top = MAP[row - 1]?.[col] !== SHELF;
          this.tile(col, row, STORE.shelf[dept][top ? 0 : 1]);
        } else if (tileId === COUNTER) {
          this.tile(col, row, STORE.counter[col - COUNTER_COL]);
        } else {
          this.tile(col, row, row === 10 ? STORE.stripeFloor : STORE.floor);
        }
      }
    }
  }

  // ── Decorations ────────────────────────────────────────────────────────────

  private placeDecorations(): void {
    this.tile(13, 1, STORE.mat);
    this.tile(14, 1, STORE.mat);
    this.tile(12, 7, STORE.register);
    for (const [col, row, frame] of PROPS) {
      this.tile(col, row, frame);
      this.blocked.add(`${col},${row}`);
    }
  }

  // ── Clerk ──────────────────────────────────────────────────────────────────

  private placeClerk(): void {
    this.clerkChar = new CharacterSprite(
      this,
      CLERK_COL * TILE + TILE / 2,
      CLERK_ROW * TILE + TILE / 2,
      CLERK_DEF,
    );
    this.clerkChar.face("down");
  }

  private placePlayer(): void {
    const char = new CharacterSprite(this, 0, 0, DAD_DEF);
    this.mover = new GridMover(this, char, TILE, SPAWN_COL, SPAWN_ROW);
  }

  // ── Collision ──────────────────────────────────────────────────────────────

  private canWalkTo(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (col === CLERK_COL && row === CLERK_ROW) return false;
    if (this.blocked.has(`${col},${row}`)) return false;
    const t = MAP[row][col];
    return t === FLOOR || t === EXIT;
  }

  private onPlayerLand(col: number, row: number): void {
    if (MAP[row][col] === EXIT) {
      void this.kit.run("exit");
    }
  }

  // ── Shop ───────────────────────────────────────────────────────────────────

  private openShop(): void {
    this.shopOpen = true;
    this.shopSelected = 0;
    this.pendingEquip = undefined;
    this.appView = false;
    this.setShopVisible(true);
    this.renderShop();
  }

  private closeShop(): void {
    this.shopOpen = false;
    this.input.keyboard?.resetKeys();
    this.setShopVisible(false);
  }

  private setShopVisible(v: boolean): void {
    this.shopPanel.setVisible(v);
    this.shopHeaderRect.setVisible(v);
    this.shopTitleText.setVisible(v);
    this.shopItemsText.setVisible(v);
    this.shopPriceText.setVisible(v);
    this.shopDetailText.setVisible(v);
    this.shopHintText.setVisible(v);
    this.shopBalanceText.setVisible(v);
  }

  private handleShopInput(): void {
    if (this.pendingEquip) {
      this.handleEquipPrompt();
      if (!this.pendingEquip) setPixelText(this.shopHintText, `${KEY.confirm} BUY ${KEY.cancel} CLOSE <> APP`);
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.escapeKey)) {
      this.closeShop();
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.kit.cursors.up)) {
      this.shopSelected = Phaser.Math.Wrap(this.shopSelected - 1, 0, SHOP_ITEMS.length + 1);
      this.renderShop();
    }
    if (Phaser.Input.Keyboard.JustDown(this.kit.cursors.down)) {
      this.shopSelected = Phaser.Math.Wrap(this.shopSelected + 1, 0, SHOP_ITEMS.length + 1);
      this.renderShop();
    }
    if (Phaser.Input.Keyboard.JustDown(this.kit.cursors.left) || Phaser.Input.Keyboard.JustDown(this.kit.cursors.right)) {
      this.appView = !this.appView;
      this.renderShop();
    }
    if (Phaser.Input.Keyboard.JustDown(this.kit.interactKey)) {
      if (this.shopSelected === SHOP_ITEMS.length) {
        this.closeShop();
        return;
      }
      this.buyItem(SHOP_ITEMS[this.shopSelected]);
    }
  }

  /** After buying gear: A equips it now, B keeps it in the bag. */
  private handleEquipPrompt(): void {
    const itemId = this.pendingEquip!;
    const item = items.find((i) => i.id === itemId);
    if (Phaser.Input.Keyboard.JustDown(this.kit.interactKey)) {
      equipGear(this.kit.state, itemId);
      this.kit.save();
      this.pendingEquip = undefined;
      this.renderShop();
      setPixelText(this.shopDetailText, `DAD PUTS ON ${item?.name ?? itemId}.\n\n${describeGear(this.kit.state, itemId)}`);
      return;
    }
    const cursors = this.kit.cursors;
    if (Phaser.Input.Keyboard.JustDown(this.escapeKey)
      || Phaser.Input.Keyboard.JustDown(cursors.up)
      || Phaser.Input.Keyboard.JustDown(cursors.down)) {
      this.pendingEquip = undefined;
      this.renderShop();
      setPixelText(this.shopDetailText, `${item?.name ?? itemId} GOES IN THE BAG.\n${KEY.menu} > EQUIP TO PUT IT ON LATER.`);
    }
  }

  private buyItem(itemId: string): void {
    const state = this.kit.state;
    const item = items.find((i) => i.id === itemId);
    if (!item || item.price === undefined) return;

    const isConsumable = item.kind === "consumable";

    if (!isConsumable && ownsGear(state, itemId)) {
      const where = state.player.shed.includes(itemId) ? "IT'S IN THE SHED." : "DAD DOESN'T NEED TWO.";
      setPixelText(this.shopDetailText, `ALREADY OWNED.\n${where}`);
      return;
    }
    if (state.player.cash < item.price) {
      setPixelText(this.shopDetailText, `NOT ENOUGH LOVE POINTS.\n\nNEED ${item.price - state.player.cash} MORE.\nGO FIGHT SOMETHING.`);
      return;
    }

    state.player.cash -= item.price;
    state.player.inventory.push(itemId);
    let resultLine = `PURCHASED.\n\n"${item.description}"`;

    if (isGear(itemId)) {
      // Dad equips it himself. Ask now, while the numbers are on screen.
      this.pendingEquip = itemId;
      setPixelText(this.shopHintText, `${KEY.confirm} PUT ON  ${KEY.cancel} LATER`);
      resultLine = `PURCHASED.\n${describeGear(state, itemId)}\n\n${KEY.confirm}=PUT IT ON NOW\n${KEY.cancel}=KEEP IT IN THE BAG`;
    }

    // Quest hooks such as "buying a plunger completes the step" live in data.
    void this.kit.run(`buy:${itemId}`).then(() => this.kit.save());
    this.kit.save();
    this.renderShop();
    setPixelText(this.shopDetailText, resultLine);
  }

  private renderShop(): void {
    // Item list
    const lines = SHOP_ITEMS.map((id, i) => {
      const item = items.find((it) => it.id === id);
      const owned   = item?.kind !== "consumable" && ownsGear(this.kit.state, id);
      const cursor  = i === this.shopSelected ? ">" : " ";
      const priceTag = owned ? "OWNED" : `${item?.price} ♥`;
      // Leave room for the price column: about 36 px on the right.
      const maxChars = Math.floor((SCREEN.w - 8 - 12 - 40) / 6);
      const name = item?.name ?? id;
      const shortName = name.length > maxChars ? `${name.slice(0, maxChars - 1).trimEnd()}.` : name;
      return { name: `${cursor}${shortName}`, price: priceTag };
    });
    const exitCursor = this.shopSelected === SHOP_ITEMS.length ? ">" : " ";
    lines.push({ name: `${exitCursor}LEAVE`, price: "" });
    // Scroll the list so the cursor stays visible.
    const VISIBLE = SHOP_VISIBLE;
    const first = Phaser.Math.Clamp(this.shopSelected - VISIBLE + 2, 0, Math.max(0, lines.length - VISIBLE));
    const shown = lines.slice(first, first + VISIBLE);
    if (first > 0) shown[0] = { ...shown[0], price: `^ ${shown[0].price}` };
    if (first + VISIBLE < lines.length) shown[VISIBLE - 1] = { ...shown[VISIBLE - 1], price: `▼ ${shown[VISIBLE - 1].price}` };
    setPixelText(this.shopItemsText, shown.map((line) => line.name).join("\n"));
    setPixelText(this.shopPriceText, shown.map((line) => line.price).join("\n"));

    // Balance
    setPixelText(this.shopBalanceText, `BALANCE: ${this.kit.state.player.cash} ♥`);

    // Detail for selected item
    if (this.shopSelected < SHOP_ITEMS.length) {
      const itemId = SHOP_ITEMS[this.shopSelected];
      const item = items.find((it) => it.id === itemId);
      // Gear: what it would change against what Dad wears now, then the blurb.
      const gear = isGear(itemId) ? `${describeGear(this.kit.state, itemId)}\n\n` : "";
      setPixelText(this.shopDetailText, this.appView && item
        ? this.appText(item)
        : `${gear}${item?.description ?? ""}`);
    } else {
      setPixelText(this.shopDetailText, "");
    }
  }

  /**
   * Dad pulls out the Dome Hepot app: stars, a customer review, and every item
   * of the same kind in this store side by side (stat and price).
   */
  private appText(item: (typeof items)[number]): string {
    const review = item.review;
    const stars = review ? `RATED ${review.stars}/5` : "NO REVIEWS YET";
    const quote = review ? `"${review.text}"\n - ${review.by}` : "";
    let compare = "";
    if (isGear(item.id)) {
      const stat = item.kind === "weapon" ? "ATK" : "DEF";
      const rows = SHOP_ITEMS
        .map((id) => items.find((candidate) => candidate.id === id))
        .filter((other): other is (typeof items)[number] => other?.kind === item.kind)
        .map((other) => {
          const value = item.kind === "weapon" ? other.power ?? 0 : other.defense ?? 0;
          const name = other.name.length > 14 ? `${other.name.slice(0, 13).trimEnd()}.` : other.name;
          return `${other.id === item.id ? ">" : " "}${name} +${value} ${other.price}`;
        });
      compare = `\n\nCOMPARE (${stat} / PRICE):\n${rows.join("\n")}`;
    }
    return `DOME HEPOT APP\n${stars}\n${quote}${compare}`;
  }

  // ── UI ─────────────────────────────────────────────────────────────────────

  private createUi(): void {

    // Portrait: the shop fills the screen. List on top (names left, prices right),
    // the selected item's details under it, balance and controls at the bottom.
    const { w, h } = SCREEN;
    const LEFT = 4, TOP = 4, PW = w - 8, PH = h - 8;

    this.shopPanel = this.add.rectangle(LEFT, TOP, PW, PH, 0x06090F, 0.97)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, 0xF96302, 1)
      .setScrollFactor(0)
      .setVisible(false)
      .setDepth(100);

    // Orange header bar
    this.shopHeaderRect = this.add.rectangle(LEFT, TOP, PW, 18, 0xF96302)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setVisible(false)
      .setDepth(101);

    this.shopTitleText = addPixelText(this, Math.floor(w / 2), TOP + 6, "THEE DOME HEPOT", 8)
      .setOrigin(0.5, 0)
      .setTint(0xFFFFFF)
      .setScrollFactor(0)
      .setVisible(false)
      .setDepth(102);

    // Item list: names and prices as two columns (the font is proportional).
    this.shopItemsText = addPixelText(this, LEFT + 6, SHOP_LIST_TOP, "", 6)
      .setTint(0xF9C74F)
      .setScrollFactor(0)
      .setVisible(false)
      .setDepth(102);
    this.shopPriceText = addPixelText(this, LEFT + PW - 6, SHOP_LIST_TOP, "", 6)
      .setOrigin(1, 0)
      .setTint(0xF9C74F)
      .setScrollFactor(0)
      .setVisible(false)
      .setDepth(102);

    // Detail / feedback
    this.shopDetailText = addPixelText(this, LEFT + 6, SHOP_LIST_TOP + SHOP_VISIBLE * 7 + 8, "", 6)
      .setMaxWidth(PW - 12)
      .setTint(0xAAAAAA)
      .setScrollFactor(0)
      .setVisible(false)
      .setDepth(102);

    // Balance
    this.shopBalanceText = addPixelText(this, LEFT + 6, TOP + PH - 24, "", 7)
      .setTint(0xF96302)
      .setScrollFactor(0)
      .setVisible(false)
      .setDepth(102);

    // Controls hint
    this.shopHintText = addPixelText(this, LEFT + 6, TOP + PH - 12, `${KEY.confirm} BUY ${KEY.cancel} CLOSE <> APP`, 6)
      .setTint(0x556677)
      .setScrollFactor(0)
      .setVisible(false)
      .setDepth(102);
  }
}
