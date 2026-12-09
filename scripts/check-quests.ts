/**
 * Headless quest walkthrough. Drives the real event scripts from src/data with
 * a fake host and checks each beat of quests 1 to 5. Run: npm run check
 *
 * It does not draw anything. Battles resolve to the outcome the test picks.
 */
import { areas } from "../src/game/areaData";
import { BattleManager, resolveEnemy } from "../src/game/BattleManager";
import { enemies, getEnemy, items } from "../src/game/content";
import { matches, type Condition } from "../src/game/engine/conditions";
import { ScriptRunner, type Action, type BattleOutcome, type DialogueLine, type Rule, type ScriptHost } from "../src/game/engine/script";
import { quests, repairQuestProgress } from "../src/game/quests";
import { CodeMatcher, gestureToken, KEYBOARD_CODE, TOUCH_CODE, type CodeToken } from "../src/game/devCode";
import { applyQuestsDone, buildQuestJumpState, jumpableQuestNumbers } from "../src/game/devJump";
import { createInitialGameState, type GameState } from "../src/game/state";
import { getUnlockedDadSkills } from "../src/game/dadSkills";
import { carriedGear, describeGear, equipGear, gearSpecials, normalizeGear, ownsGear, stashSpareGear } from "../src/game/gear";
import { checkMaps } from "./check-maps";
import { validateContent } from "./validate-data";

let failures = 0;
function check(label: string, ok: boolean, detail = ""): void {
  if (ok) {
    console.log(`  ok   ${label}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${label} ${detail}`);
  }
}

class FakeHost implements ScriptHost {
  areaId = "house";
  lines: DialogueLine[] = [];
  battles: string[] = [];
  gotos: string[] = [];
  hud: string | null = null;
  shedVisits = 0;
  nextOutcome: BattleOutcome = "victory";
  constructor(readonly state: GameState) {}
  async say(lines: DialogueLine[]): Promise<void> { this.lines.push(...lines); }
  async battle(enemyId: string): Promise<BattleOutcome> { this.battles.push(enemyId); return this.nextOutcome; }
  goto(scene: string, spawn?: string): void { this.gotos.push(spawn ? `${scene}:${spawn}` : scene); }
  setHud(prefix: string | null): void { this.hud = prefix; }
  async openShed(): Promise<void> { this.shedVisits += 1; stashSpareGear(this.state); }
  refresh(): void {}
  save(): void {}
}

const state = createInitialGameState();
state.player.name = "DAD";
const host = new FakeHost(state);
const runner = new ScriptRunner(host);

async function at(areaId: string, key: string): Promise<FakeHost> {
  host.areaId = areaId;
  host.lines = [];
  host.battles = [];
  host.gotos = [];
  const found = await runner.runEvent(key);
  if (!found) check(`${areaId}:${key} exists`, false);
  return host;
}

/** State when each quest starts in the walkthrough, keyed by quest number. */
const snapshots = new Map<number, GameState>();
const snap = (questNumber: number) => snapshots.set(questNumber, structuredClone(state));

const said = (text: string) => host.lines.some((line) => line.text.includes(text));
const step = () => state.quest.activeStepId;
/** The bathroom door hotspot's lock condition, as the field reads it. */
const bathroomLocked = () => {
  const door = areas.find((area) => area.id === "bathroom")?.hotspots?.find((spot) => spot.id === "door:bathroom");
  return Boolean(door?.door && matches(state, door.when));
};

/** A locked-door hotspot's lock condition, as the field reads it. */
const doorLocked = (areaId: string, id: string) => {
  const door = areas.find((area) => area.id === areaId)?.hotspots?.find((spot) => spot.id === id);
  return Boolean(door?.door && matches(state, door.when));
};
const mechDoorLocked = () => doorLocked("basement", "door:mechanical");

async function main(): Promise<void> {
  console.log("Data references");
  const problems = validateContent();
  problems.forEach((problem) => check(problem, false));
  check(`${quests.length} quests, ${areas.length} areas, ${enemies.length} enemies, ${items.length} items load`, problems.length === 0);

  console.log("Maps");
  const mapProblems = checkMaps();
  mapProblems.forEach((problem) => check(problem, false));
  check("dungeon maps: every hotspot reachable, solids on floor", mapProblems.length === 0);

  console.log("Save repair");
  {
    const bad = createInitialGameState();
    bad.quest = { questId: "fix-bathroom", activeStepId: "inspect-dryer", completedStepIds: ["talk-to-wife-bathroom", "talk-to-wife", "visit-home-depot"] };
    repairQuestProgress(bad);
    check("quest 2 save with a quest 1 step repairs to the next open step", bad.quest.activeStepId === "find-plunger" && !bad.quest.completedStepIds.includes("talk-to-wife"), JSON.stringify(bad.quest));
    const good = createInitialGameState();
    good.quest = { questId: "fix-dryer", activeStepId: "flip-breaker", completedStepIds: ["talk-to-wife", "inspect-dryer", "find-wrench"] };
    check("valid save is left alone", !repairQuestProgress(good) && good.quest.activeStepId === "flip-breaker");
  }

  console.log("Quest 1: Fix the Dryer");
  // StoryIntroScene completes talk-to-wife and sets inspect-dryer.
  state.flags.talkedToWife = true;
  state.quest.completedStepIds.push("talk-to-wife");
  state.quest.activeStepId = "inspect-dryer";
  snap(1);

  await at("house", "dryer");
  check("dryer inspect sets step defeat-heating-coil", step() === "defeat-heating-coil" && state.flags.inspectedDryer);

  await at("bathroom", "door:bathroom");
  check("quest 1: bathroom door is locked, no quest change", bathroomLocked() && said("future Dad") && step() === "defeat-heating-coil" && !state.flags.bathroomLockSeen);

  await at("basement", "coil");
  check("coil without wrench sends Dad home", host.gotos[0] === "NeighborhoodScene:basement" && step() === "find-wrench");
  check("coil without wrench: no battle", host.battles.length === 0);

  await at("garage", "enter");
  check("garage intro plays before wrench", said("quiet hostility"));
  await at("garage", "toolbox");
  check("toolbox gives the wrench but does not equip it", state.flags.foundWrench && state.player.inventory.includes("adjustable-wrench") && state.player.equipment.weaponId === "two-hands");
  check("toolbox says how to equip", said("EQUIP"));
  check("Dad equips the wrench himself", equipGear(state, "adjustable-wrench") && state.player.equipment.weaponId === "adjustable-wrench");
  check("toolbox sets step flip-breaker", step() === "flip-breaker");
  await at("garage", "toolbox");
  check("toolbox second time is empty", said("toolbox is empty"));
  await at("garage", "enter");
  check("garage intro silent after wrench", host.lines.length === 0);

  await at("basement", "chest:first-aid");
  check("first-aid gives ibuprofen once", state.player.inventory.filter((id) => id === "ibuprofen").length === 1);
  await at("basement", "chest:first-aid");
  check("first-aid second time is empty", said("echo of Dad's previous curiosity"));

  const cashBefore = state.player.cash;
  const bagBefore = state.player.inventory.length;
  await at("garage", "chest:workshop");
  check("loot chest pays cash or an item", said("YOU FOUND") && (state.player.cash > cashBefore || state.player.inventory.length > bagBefore));
  await at("garage", "chest:workshop");
  check("loot chest second time is empty", said("Empty."));
  await at("garage", "chest:gloves");
  check("gloves chest gives the gloves, cardigan stays on", said("YOU FOUND GARDEN GLOVES!") && state.player.inventory.includes("garden-gloves") && state.player.equipment.armorId === "dads-cardigan");
  equipGear(state, "garden-gloves");
  check("swapping armor keeps the cardigan in the bag", state.player.equipment.armorId === "garden-gloves" && state.player.inventory.includes("dads-cardigan"));

  host.nextOutcome = "defeat";
  await at("basement", "coil");
  check("coil with breaker on warns about the zap", said("Certified Zap"));
  check("coil defeat wakes Dad in the living room", host.gotos[0] === "NeighborhoodScene:recliner" && !state.flags.bossDefeated);

  await at("basement", "breaker");
  check("breaker flips off, step defeat-heating-coil", state.flags.circuitBreakerOff && step() === "defeat-heating-coil");

  host.nextOutcome = "victory";
  await at("basement", "coil");
  check("coil fight starts with breaker off, no zap warning", host.battles[0] === "evil-heating-coil" && !said("Certified Zap"));
  check("coil victory: bossDefeated, step restore-power", state.flags.bossDefeated && step() === "restore-power");
  check("coil victory reminds about breaker and goes home", said("still off") && host.gotos[0] === "NeighborhoodScene:basement");

  await at("house", "wife");
  check("wife says power is out", said("nothing works") && host.hud === "POWER OUT");
  check("wife check-in heals and hints XP", said("XP before your next level") || said("peak Dad"));

  await at("basement", "breaker");
  check("breaker back on, step return-to-wife", !state.flags.circuitBreakerOff && step() === "return-to-wife");

  await at("house", "wife");
  check("wife finishes quest 1", state.flags.dryerFixed && state.completedQuestIds.includes("fix-dryer"));
  check("quest 2 starts at visit-home-depot", state.quest.questId === "fix-bathroom" && step() === "visit-home-depot");
  check("talk-to-wife-bathroom is complete", state.quest.completedStepIds.includes("talk-to-wife-bathroom"));
  snap(2);

  console.log("Quest 2: Unclog the Bathroom");
  await at("house", "wife");
  check("wife asks about the toilet", said("looked at the toilet"));

  await at("house", "junk-drawer");
  check("junk drawer before the lock: flavor only", said("Nothing I need") && !state.player.inventory.includes("bathroom-key"));
  await at("bathroom", "door:bathroom");
  check("bathroom door locked: step find-bathroom-key", bathroomLocked() && state.flags.bathroomLockSeen && step() === "find-bathroom-key" && said("junk drawer"));
  await at("bathroom", "door:bathroom");
  check("locked door second time is short", said("Still locked") && !said("dead moth"));
  await at("house", "junk-drawer");
  check("junk drawer gives the bathroom key", state.player.inventory.includes("bathroom-key") && said("YOU FOUND BATHROOM KEY!"));
  await at("bathroom", "door:bathroom");
  check("key unlocks the door, key is used up, step back to the store", !bathroomLocked() && state.flags.bathroomUnlocked && !state.player.inventory.includes("bathroom-key") && step() === "visit-home-depot" && state.quest.completedStepIds.includes("find-bathroom-key"));
  await at("house", "junk-drawer");
  check("junk drawer after the key", said("will not give up anything else"));

  await at("bathroom", "toilet");
  check("toilet inspect without plunger", state.flags.toiletInspected && step() === "defeat-clogged-toilet" && said("bare hands"));
  check("no toilet battle without plunger", host.battles.length === 0);

  await at("bathroom", "linen");
  const cashAfterLinen = state.player.cash;
  await at("bathroom", "linen");
  check("linen closet pays once", state.flags.toiletPaperFound && state.player.cash === cashAfterLinen);

  const xpBefore = state.player.xp;
  await at("bathroom", "shower");
  check("rubber duck gives 3 XP", state.flags.rubberDuckFound && state.player.xp === xpBefore + 3);

  await at("homedepot", "enter");
  check("store visit does not move step past defeat-clogged-toilet", step() === "defeat-clogged-toilet" && state.flags.visitedHomeDepot);
  check("store visit still ticks visit-home-depot", state.quest.completedStepIds.includes("visit-home-depot"));

  await at("homedepot", "buy:plunger-of-the-gods");
  check("buying plunger sets ownsPlunger", state.flags.ownsPlunger === true);

  await at("bathroom", "toilet");
  check("toilet fight starts", host.battles[0] === "clogged-toilet");
  check("toilet victory: step mop-up, goes home", state.flags.clogBossDefeated && step() === "mop-up" && host.gotos[0] === "NeighborhoodScene:bathroom");

  await at("house", "wife");
  check("wife finishes quest 2", state.flags.bathroomFixed && state.completedQuestIds.includes("fix-bathroom"));
  check("quest 3 starts at inspect-lawn after quest 2", state.quest.questId === "reclaim-lawn" && step() === "inspect-lawn" && said("walk around the property"));
  snap(3);

  console.log("Quest 3: Reclaim the Lawn");
  await at("house", "backdoor");
  check("back door goes to the backyard", host.gotos[0] === "BackyardScene:house");
  await at("backyard", "enter");
  check("backyard intro sets step find-spade without a spade", step() === "find-spade" && said("mole FOYER"));
  await at("backyard", "enter");
  check("backyard intro plays once", !said("mole FOYER"));

  await at("tunnels", "enter");
  check("tunnel intro sets enteredTunnels", state.flags.enteredTunnels === true);
  await at("tunnels", "burrow:1");
  check("burrow needs a spade", !state.flags.burrowPlugged1 && said("real shovel"));
  await at("tunnels", "moleking");
  check("Mole King escapes while burrows are open", host.battles.length === 0 && said("drops into a burrow"));

  await at("homedepot", "buy:flat-edge-spade");
  check("buying the spade sets step plug-burrows", state.flags.ownsSpade && step() === "plug-burrows");

  await at("tunnels", "burrow:1");
  await at("tunnels", "burrow:2");
  check("two burrows plugged, step still plug-burrows", state.flags.burrowPlugged2 && step() === "plug-burrows");
  await at("tunnels", "burrow:2");
  check("plugged burrow says so", said("Plugged. Packed."));
  await at("tunnels", "burrow:3");
  check("third burrow sets step defeat-mole-king", step() === "defeat-mole-king" && said("All 3"));

  await at("backyard", "okafor");
  check("Mrs. Okafor asks about her cat", state.flags.okaforAsked && said("Biscuit"));
  host.nextOutcome = "escape";
  await at("tunnels", "biscuit");
  check("running from the vole leaves the cat", host.battles[0] === "vole-lieutenant" && !state.flags.foundBiscuit);
  host.nextOutcome = "victory";
  await at("tunnels", "biscuit");
  check("beating the vole frees Biscuit", state.flags.foundBiscuit === true);
  await at("backyard", "okafor");
  check("Okafor gives the castor oil pellets", state.flags.hasCastorOil && state.player.inventory.includes("castor-oil-pellets"));
  await at("backyard", "okafor");
  check("Okafor reward is given once", state.player.inventory.filter((id) => id === "castor-oil-pellets").length === 1);

  const hpBefore = state.player.hp;
  state.player.hp = 1;
  await at("backyard", "shed");
  check("shed restores HP", state.player.hp === state.player.maxHp && hpBefore > 0);

  host.nextOutcome = "defeat";
  await at("tunnels", "moleking");
  check("Mole King defeat wakes Dad in the living room, not the backyard", host.gotos[0] === "NeighborhoodScene:recliner" && !state.flags.moleKingDefeated);
  host.nextOutcome = "victory";
  await at("tunnels", "moleking");
  check("Mole King fight starts with castor oil line", host.battles[0] === "mole-king" && said("castor oil pellets"));
  check("Mole King victory: step return-to-wife-lawn, back to the backyard", state.flags.moleKingDefeated && step() === "return-to-wife-lawn" && host.gotos[0] === "BackyardScene:tunnels");

  await at("house", "wife");
  check("wife finishes quest 3", state.flags.lawnFixed && state.completedQuestIds.includes("reclaim-lawn"));
  check("quest 4 starts at check-gutters", state.quest.questId === "clean-gutters" && step() === "check-gutters" && said("waterfall"));
  snap(4);

  console.log("Quest 4: Clean the Gutters");
  await at("house", "wife");
  check("wife asks about the gutters", said("You can't miss it"));
  await at("house", "frontdoor");
  check("quest 4: front door opens on the front yard", host.gotos[0] === "FrontYardScene:house");
  await at("frontyard", "enter");
  check("front yard intro sets step get-ladder", step() === "get-ladder" && said("Since 2019"));
  await at("frontyard", "enter");
  check("front yard intro plays once", !said("Since 2019"));
  await at("frontyard", "ladder");
  check("no ladder yet: cannot climb", host.gotos.length === 0 && said("Ladder. Ours is at Dave's"));
  await at("frontyard", "dave-garage");
  check("Dave's garage is shut before Dave says so", host.gotos.length === 0);
  await at("frontyard", "dave");
  check("Dave opens his garage", state.flags.daveGarageOpen === true && said("2019"));
  await at("frontyard", "dave-garage");
  check("Dave's garage door leads in", host.gotos[0] === "DaveGarageScene");
  await at("davesgarage", "enter");
  check("garage intro", said("CASSEROLE DISH"));
  await at("davesgarage", "chest:casserole");
  check("casserole chest gives pizza and Love Points once", state.player.inventory.includes("leftover-pizza") && said("YOU FOUND LEFTOVER PIZZA!"));
  await at("davesgarage", "chest:casserole");
  check("casserole chest second time is empty", said("A clean spot"));
  await at("davesgarage", "ladder-rack");
  check("ladder rack gives the ladder, step climb-roof", state.player.inventory.includes("extension-ladder") && step() === "climb-roof");
  await at("frontyard", "ladder");
  check("ladder goes up and Dad climbs", state.flags.ladderPlaced && host.gotos[0] === "RoofScene");
  await at("frontyard", "ladder");
  check("placed ladder: straight up, no lines", host.gotos[0] === "RoofScene" && host.lines.length === 0);
  await at("roof", "enter");
  check("roof intro sets step scoop-leaves", state.flags.enteredRoof && step() === "scoop-leaves");
  await at("roof", "leaves:gutter-west");
  check("no scoop: leaves stay put", !state.flags.leavesGutterWest && said("not putting my hand in that"));
  await at("roof", "hydra");
  check("Hydra will not fight while the gutters are full", host.battles.length === 0 && said("not hungry yet"));
  await at("frontyard", "car");
  check("the car still drives to Dome Hepot", host.gotos[0] === "HDCutScene");

  await at("frontyard", "son");
  check("Dave's son asks about the drone", state.flags.droneAsked && said("chimney"));
  await at("roof", "drone");
  check("drone found on the chimney peak", state.flags.foundDrone && state.player.inventory.includes("teen-drone"));
  await at("frontyard", "dave");
  check("Dave trades the drone for the Gutter Scoop", state.flags.hasGutterScoop && state.player.inventory.includes("gutter-scoop") && !state.player.inventory.includes("teen-drone") && said("ladder was yours"));
  await at("frontyard", "son");
  check("reward is given once", state.player.inventory.filter((id) => id === "gutter-scoop").length === 1 && said("400 pictures"));

  await at("roof", "leaves:gutter-west");
  check("scoop clears a leaf pile", state.flags.leavesGutterWest && said("More leaves down the line") && step() === "scoop-leaves");
  await at("roof", "leaves:gutter-east");
  await at("roof", "leaves:downspout");
  await at("roof", "hydra");
  check("one pile left: still no Hydra", host.battles.length === 0 && said("not hungry yet"));
  await at("roof", "leaves:eave");
  check("last pile clears the gutters, step defeat-hydra", state.flags.guttersCleaned && said("last pile") && step() === "defeat-hydra" && state.quest.completedStepIds.includes("scoop-leaves"));

  host.nextOutcome = "defeat";
  await at("roof", "hydra");
  check("Hydra defeat wakes Dad in the living room", host.battles[0] === "downspout-hydra" && host.gotos[0] === "NeighborhoodScene:recliner" && !state.flags.hydraDefeated);
  host.nextOutcome = "victory";
  await at("roof", "hydra");
  check("Hydra fight starts with the scoop line", said("Gutter Scoop. All three heads flinch"));
  check("Hydra victory: step return-to-wife-gutters, back to the yard", state.flags.hydraDefeated && state.flags.guttersCleaned && step() === "return-to-wife-gutters" && host.gotos[0] === "FrontYardScene:roof");
  await at("house", "wife");
  check("wife finishes quest 4", state.flags.guttersFixed && state.completedQuestIds.includes("clean-gutters") && said("water heater"));
  check("quest 5 starts at open-mechanical", state.quest.questId === "hot-water" && step() === "open-mechanical" && said("I can do it myself"));
  snap(5);
  await at("house", "wife");
  check("wife points at the MECHANICAL door", said("Behind the door that says MECHANICAL"));
  await at("house", "frontdoor");
  check("after quest 4 the front door still opens on the yard", host.gotos[0] === "FrontYardScene:house");

  console.log("Quest 5: Bring Back Hot Water");
  await at("basement", "enter");
  check("basement revisit intro names the door and the headlamp", said("MECHANICAL") && said("headlamp") && state.flags.seenBasementQ5);
  check("MECHANICAL door is shut before Dad tries it", mechDoorLocked());
  await at("basement", "door:mechanical");
  check("door was painted shut: opens, step defeat-tank", !mechDoorLocked() && step() === "defeat-tank" && said("painted shut"));
  await at("mechanical", "enter");
  check("dark room intro, no headlamp yet", state.flags.seenMechanical && said("camping bin"));
  await at("mechanical", "tank");
  check("no headlamp: Dad cannot find the Tank, no battle", host.battles.length === 0 && said("forehead"));
  await at("basement", "chest:camping-bin");
  check("camping bin gives the headlamp once", state.player.inventory.includes("headlamp") && state.openedChestIds.includes("basement:camping-bin"));
  await at("basement", "chest:camping-bin");
  check("camping bin second time", said("no stakes") && state.player.inventory.filter((id) => id === "headlamp").length === 1);

  host.nextOutcome = "defeat";
  await at("mechanical", "tank");
  check("first look at the Tank asks for the manual and the drain", state.flags.tankSeen && state.flags.manualAsked && said("always a manual") && said("drain it first"));
  check("Tank defeat wakes Dad in the living room", host.battles[0] === "the-tank" && host.gotos[0] === "NeighborhoodScene:recliner" && !state.flags.tankDefeated);
  host.nextOutcome = "victory";

  await at("house", "wife");
  check("wife hints at the crawlspace boxes", said("crawlspace"));
  await at("archive", "enter");
  check("archive intro", state.flags.seenArchive && said("archive"));
  await at("archive", "important-box");
  check("IMPORTANT box gives the Owner's Manual", state.flags.foundManual && state.player.inventory.includes("owners-manual"));
  await at("archive", "important-box");
  check("IMPORTANT box once", state.player.inventory.filter((id) => id === "owners-manual").length === 1 && said("Zip drive"));
  await at("mechanical", "drain-valve");
  check("drain valve: 10 feet of hose is not enough, no battle", host.battles.length === 0 && said("Thirty feet") && state.flags.drainAsked);
  await at("basement", "coffee-can");
  check("coffee can gives the hose coupler once asked", state.player.inventory.includes("hose-coupler") && said("Female to female"));
  await at("mechanical", "drain-valve");
  check("coupler but no long hose: still no battle", host.battles.length === 0 && said("Archive"));
  await at("archive", "hose-reel");
  check("hose reel gives the old garden hose", state.player.inventory.includes("old-garden-hose") && state.flags.foundOldHose);
  await at("archive", "hose-reel");
  check("hose reel once", state.player.inventory.filter((id) => id === "old-garden-hose").length === 1 && said("empty hose reel"));
  host.nextOutcome = "defeat";
  await at("mechanical", "drain-valve");
  check("drain valve defeat: not drained", host.battles[0] === "corroded-drain-valve" && !state.flags.tankDrained);
  host.nextOutcome = "victory";
  await at("mechanical", "drain-valve");
  check("drain valve beaten: the Tank is drained", state.flags.tankDrained && said("runs clear"));
  await at("mechanical", "drain-valve");
  check("drained: no second valve fight", host.battles.length === 0 && said("Righty tighty"));

  await at("mechanical", "tank");
  check("Tank fight opens the manual and sloshes hollow", host.battles[0] === "the-tank" && said("opens the Owner's Manual") && said("Hollow") && !said("always a manual"));
  check("Tank victory: step return-to-wife-water", state.flags.tankDefeated && step() === "return-to-wife-water");
  await at("mechanical", "tank");
  check("after the Tank: no second fight", host.battles.length === 0 && said("Hot water"));
  await at("house", "wife");
  check("wife finishes quest 5", state.flags.hotWaterFixed && state.completedQuestIds.includes("hot-water") && said("WiFi"));
  snap(6);
  await at("house", "wife");
  check("wife after quest 5 just checks in", said("forty-minute shower"));

  console.log("Quest 3 from an old save that finished quest 2");
  {
    Object.assign(state, createInitialGameState());
    state.flags.bathroomFixed = true;
    state.completedQuestIds = ["fix-dryer", "fix-bathroom"];
    state.quest = { questId: "fix-bathroom", activeStepId: "return-to-wife-bathroom", completedStepIds: ["mop-up", "return-to-wife-bathroom"] };
    await at("house", "backdoor");
    check("back door opens once quest 2 is done", host.gotos[0] === "BackyardScene:house");
    check("old save past quest 2: bathroom door is open", !bathroomLocked());
    await at("house", "wife");
    check("wife starts quest 3 on an old save", state.quest.questId === "reclaim-lawn" && step() === "inspect-lawn");
    state.flags.ownsSpade = true;
    await at("backyard", "enter");
    check("spade bought early skips find-spade", step() === "plug-burrows");
  }

  console.log("Quest 4 from an old save that finished quest 3");
  {
    Object.assign(state, createInitialGameState());
    state.flags.lawnFixed = true;
    state.flags.moleKingDefeated = true;
    state.completedQuestIds = ["fix-dryer", "fix-bathroom", "reclaim-lawn"];
    state.quest = { questId: "reclaim-lawn", activeStepId: "return-to-wife-lawn", completedStepIds: ["return-to-wife-lawn"] };
    await at("house", "frontdoor");
    check("quest 3 save: front door still drives to Dome Hepot", host.gotos[0] === "HDCutScene");
    await at("house", "wife");
    check("wife starts quest 4 on an old save", state.quest.questId === "clean-gutters" && step() === "check-gutters");
  }

  console.log("Quest 5 from an old save that finished quest 4");
  {
    Object.assign(state, createInitialGameState());
    state.flags.guttersFixed = true;
    state.flags.hydraDefeated = true;
    state.completedQuestIds = ["fix-dryer", "fix-bathroom", "reclaim-lawn", "clean-gutters"];
    state.quest = { questId: "clean-gutters", activeStepId: "return-to-wife-gutters", completedStepIds: ["return-to-wife-gutters"] };
    await at("house", "wife");
    check("wife starts quest 5 on an old save", state.quest.questId === "hot-water" && step() === "open-mechanical" && said("socks"));
  }

  console.log("MECHANICAL door before quest 5");
  {
    Object.assign(state, createInitialGameState());
    await at("basement", "door:mechanical");
    check("door stays shut during quest 1", mechDoorLocked() && said("not going to start today"));
    await at("basement", "chest:camping-bin");
    check("camping bin gives nothing before quest 5", !state.player.inventory.includes("headlamp") && said("Not today"));
    await at("basement", "coffee-can");
    check("coffee can gives nothing before quest 5", !state.player.inventory.includes("hose-coupler"));
  }

  console.log("Back door before quest 3");
  {
    Object.assign(state, createInitialGameState());
    await at("house", "backdoor");
    check("back door is shut during quest 1", host.gotos.length === 0 && said("future Dad"));
  }

  console.log("Gear: manual equip, the Shed, stat info");
  {
    const g = createInitialGameState();
    g.player.inventory.push("adjustable-wrench", "rubber-mallet", "garden-gloves", "ibuprofen");
    check("new game: cardigan in the bag and on", g.player.inventory.includes("dads-cardigan") && g.player.equipment.armorId === "dads-cardigan");
    check("carried gear lists Two Hands, weapons first", carriedGear(g)[0].kind === "weapon" && carriedGear(g).some((item) => item.id === "two-hands"));
    check("cannot equip what Dad does not have", !equipGear(g, "plunger-of-the-gods"));
    equipGear(g, "rubber-mallet");
    const moved = stashSpareGear(g).map((item) => item.id).sort().join(",");
    check("home: spare gear goes to the Shed", moved === "adjustable-wrench,garden-gloves", moved);
    check("home: worn gear and consumables stay", g.player.inventory.includes("rubber-mallet") && g.player.inventory.includes("ibuprofen") && !g.player.inventory.includes("adjustable-wrench"));
    check("shed gear is still owned (shop says OWNED)", ownsGear(g, "adjustable-wrench"));
    check("Equip page cannot reach Shed gear", !equipGear(g, "adjustable-wrench"));
    check("Shed swap: wrench on, mallet into the Shed", equipGear(g, "adjustable-wrench", true) && g.player.equipment.weaponId === "adjustable-wrench" && g.player.shed.includes("rubber-mallet") && !g.player.inventory.includes("rubber-mallet"));
    check("Two Hands never go in the Shed", equipGear(g, "two-hands", true) && !g.player.shed.includes("two-hands") && g.player.shed.includes("adjustable-wrench"));
    check("stat line shows the change", describeGear(g, "rubber-mallet").startsWith(`ATK ${g.player.strength + 2}>${g.player.strength + 9} +7`), describeGear(g, "rubber-mallet"));
    check("worn gear says ON", describeGear(g, "two-hands").includes("(ON)"));
    check("wrench is GOOD VS the Heating Coil", gearSpecials("adjustable-wrench").some((line) => line.includes("GOOD VS") && line.includes("Heating Coil")), gearSpecials("adjustable-wrench").join(" | "));
    check("plunger is GOOD VS the toilet", gearSpecials("plunger-of-the-gods").some((line) => line.includes("GOOD VS") && /toilet/i.test(line)), gearSpecials("plunger-of-the-gods").join(" | "));
    check("Two Hands are BAD VS the Mole King", gearSpecials("two-hands").some((line) => line.includes("BAD VS") && /mole king/i.test(line)), gearSpecials("two-hands").join(" | "));

    const old = createInitialGameState();
    old.player.inventory = ["adjustable-wrench", "garden-gloves", "adjustable-wrench"];
    old.player.equipment = { weaponId: "adjustable-wrench", armorId: "garden-gloves" };
    delete (old.player as Partial<typeof old.player>).shed;
    normalizeGear(old);
    check("old save: Shed created, lost cardigan returned, duplicates dropped", old.player.shed.includes("dads-cardigan") && old.player.inventory.filter((id) => id === "adjustable-wrench").length === 1);

    host.shedVisits = 0;
    const saveState = { ...state.player };
    Object.assign(state.player, { inventory: ["adjustable-wrench", "rubber-mallet"], equipment: { weaponId: "rubber-mallet", armorId: "dads-cardigan" }, shed: [] });
    state.completedQuestIds = [];
    await at("house", "backdoor");
    check("back door before quest 3: rest and the Shed", host.shedVisits === 1 && said("problem for future Dad") && state.player.shed.includes("adjustable-wrench"));
    Object.assign(state.player, saveState);
  }

  console.log("Quest 2 alternate order: store before toilet");
  const fresh = createInitialGameState();
  Object.assign(state, fresh);
  state.quest = { questId: "fix-bathroom", activeStepId: "visit-home-depot", completedStepIds: ["talk-to-wife-bathroom"] };
  await at("homedepot", "enter");
  check("store sets step find-plunger", step() === "find-plunger");
  await at("homedepot", "buy:plumbing-snake");
  check("snake also counts as a plunger (original behavior)", state.flags.ownsPlunger && step() === "inspect-toilet");
  await at("bathroom", "door:bathroom");
  check("plunger first, then the locked door: step find-bathroom-key", step() === "find-bathroom-key" && bathroomLocked());
  await at("house", "junk-drawer");
  await at("bathroom", "door:bathroom");
  check("unlocking with the plunger in hand goes to inspect-toilet", !bathroomLocked() && step() === "inspect-toilet" && state.quest.completedStepIds.includes("find-plunger"));

  checkBossPhases();
  checkTank();
  checkDevJump();
  checkDevCode();

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

/**
 * The dev quest jump must match the real walkthrough at the start of each
 * quest: same story flags, quest progress, key items and event chests.
 * Quest N+1 (not built yet) checks quest N's "done" block alone.
 */
function checkDevJump(): void {
  console.log("Dev quest jump");
  const trueFlags = (s: GameState) => Object.keys(s.flags).filter((flag) => s.flags[flag] && !flag.startsWith("dev")).sort();
  const keyItems = (s: GameState) => s.player.inventory.filter((id) => items.find((item) => item.id === id)?.kind === "key").sort();
  const eventChests = new Set(areas.flatMap((area) => (area.hotspots ?? []).filter((spot) => spot.chest && !spot.chest.loot).map((spot) => spot.chest!.id)));
  const diff = (want: string[], got: string[]) => {
    const missing = want.filter((id) => !got.includes(id));
    const extra = got.filter((id) => !want.includes(id));
    return missing.length + extra.length === 0 ? "" : `missing [${missing.join(", ")}] extra [${extra.join(", ")}]`;
  };

  check(`quests 1-${quests.length} all have devJump.start`, jumpableQuestNumbers().length === quests.length, `only ${jumpableQuestNumbers().join(", ")}`);

  for (const [questNumber, real] of snapshots) {
    const label = questNumber <= quests.length ? `jump to quest ${questNumber}` : `quests 1-${questNumber - 1} done`;
    let jumped: GameState | undefined;
    if (questNumber <= quests.length) {
      jumped = buildQuestJumpState(questNumber);
    } else {
      jumped = createInitialGameState();
      applyQuestsDone(jumped, questNumber - 1);
    }
    if (!jumped) {
      check(`${label}: builds`, false);
      continue;
    }
    // "seen*" flags only stop intros from replaying. The walkthrough skips
    // some intros, so a jump may set more of them than it did.
    const flagDiff = diff(trueFlags(real), trueFlags(jumped).filter((flag) => !flag.startsWith("seen") || real.flags[flag]));
    check(`${label}: story flags match the walkthrough`, !flagDiff, flagDiff);
    check(`${label}: completed quests match`, !diff(real.completedQuestIds, jumped.completedQuestIds), diff(real.completedQuestIds, jumped.completedQuestIds));
    const itemDiff = diff(keyItems(real), keyItems(jumped));
    check(`${label}: key items match`, !itemDiff, itemDiff);
    const missingChests = real.openedChestIds.filter((id) => eventChests.has(id) && !jumped!.openedChestIds.includes(id));
    check(`${label}: event chests the walkthrough opened are open`, missingChests.length === 0, missingChests.join(", "));
    if (questNumber <= quests.length) {
      check(`${label}: quest progress matches`, JSON.stringify(real.quest) === JSON.stringify(jumped.quest), `${JSON.stringify(real.quest)} vs ${JSON.stringify(jumped.quest)}`);
      check(`${label}: stats match the level row`, jumped.player.hp === jumped.player.maxHp && jumped.player.dadPoints === jumped.player.maxDadPoints);
    }
  }

  const keep = createInitialGameState();
  keep.flags.devRandomEncountersDisabled = true;
  check("jump keeps the no-randoms toggle", buildQuestJumpState(2, "DAD", keep)?.flags.devRandomEncountersDisabled === true);
  check("jump to a quest with no data returns nothing", buildQuestJumpState(quests.length + 1) === undefined);
}

/** Mid-fight phases: the Hydra loses its left head, then its right head (and drinks 40 HP). */
function checkBossPhases(): void {
  console.log("Boss phases");
  const hydra = { ...getEnemy("downspout-hydra"), dodgeChance: 0 };
  const s = createInitialGameState();
  Object.assign(s.player, { level: 12, strength: 56, agility: 32, maxHp: 999, hp: 999 });
  const battle = new BattleManager();
  battle.start(hydra, s);
  const seen: string[] = [];
  let healed = false;
  for (let i = 0; i < 60; i++) {
    const before = battle.getSnapshot(s).enemyHp;
    const result = battle.useFight(s);
    for (const phase of result.phases ?? []) {
      seen.push(`${phase.texture ?? "-"}${phase.heal ? "+heal" : ""}`);
      if (phase.heal) healed = battle.getSnapshot(s).enemyHp > result.enemyHp && result.enemyHp < before;
    }
    if (result.victory) break;
    s.player.hp = 999;
  }
  check("Hydra loses the left head, then the right head, once each, with the phase art", seen.join(",") === "downspout-hydra-p2,downspout-hydra-p3+heal", seen.join(","));
  check("losing the right head heals the Hydra", healed);
  check("Hydra attacks name the head", hydra.attackPattern.every((attack) => attack.actor?.includes("Head")));
}

/** The dev menu code: exact sequence, time window, gestures. */
/** The Tank: pressure counter, the manual, the boiling phase, and Call Dave. */
function checkTank(): void {
  console.log("The Tank and Call Dave");
  const tank = { ...getEnemy("the-tank"), dodgeChance: 0 };
  const blast = tank.pressure!.attack.message;
  const turns = (s: GameState, n: number) => {
    const battle = new BattleManager();
    battle.start({ ...tank, initiative: { ...tank.initiative, baseAmbushChance: 0, maxAmbushChance: 0 } }, s);
    const out: string[] = [];
    for (let i = 0; i < n; i++) { s.player.hp = 999; out.push(battle.useEnemyTurn(s).message); }
    return { out, battle };
  };
  const s = createInitialGameState();
  Object.assign(s.player, { level: 14, maxHp: 999, hp: 999 });
  const plain = turns(s, 10).out;
  check("relief valve blast on turns 5 and 10 only", plain.map((m, i) => (m.includes(blast) ? i + 1 : 0)).filter(Boolean).join(",") === "5,10", plain.join(" | "));
  check("warning line the turn before the blast", plain[3].includes("whistle") && !plain[2].includes("whistle"));
  const gauge = turns(s, 3).battle.pressureGauge;
  check("enemy panel shows the counter", gauge === "PRESSURE 3/5", String(gauge));

  const m = createInitialGameState();
  Object.assign(m.player, { level: 14, maxHp: 999, hp: 999 });
  m.player.inventory.push("owners-manual");
  const read = turns(m, 12);
  check("with the manual: no blast and no counter", read.out.every((msg) => !msg.includes(blast)) && read.battle.pressureGauge === undefined);
  const drained = createInitialGameState();
  drained.flags.tankDrained = true;
  const softer = resolveEnemy(tank, drained);
  check("drained: softer Tank, blast still on", softer.defenseScale < 1 && softer.heroDamageScale > 1 && softer.pressure !== undefined);

  // Boiling phase at 40%: the blast comes every 4 turns from then on.
  const b = createInitialGameState();
  Object.assign(b.player, { level: 25, strength: 400, maxHp: 999, hp: 999 });
  const battle = new BattleManager();
  battle.start({ ...tank, hp: 1000, initiative: { ...tank.initiative, baseAmbushChance: 0, maxAmbushChance: 0 } }, b);
  let phase: string | undefined;
  for (let i = 0; i < 40 && !phase; i++) phase = battle.useFight(b).phases?.[0]?.texture;
  const after: number[] = [];
  for (let i = 1; i <= 8; i++) { b.player.hp = 999; if (battle.useEnemyTurn(b).message.includes(blast)) after.push(i); }
  check("boiling phase swaps the art and speeds up the blast", phase === "the-tank-hot" && after.join(",") === "4,8", `${phase} ${after.join(",")}`);

  const dave = createInitialGameState();
  Object.assign(dave.player, { level: 13 });
  check("Call Dave needs Dave's favor (the drone)", !getUnlockedDadSkills(13, dave).some((skill) => skill.id === "call-dave"));
  dave.flags.droneReturned = true;
  check("Call Dave at LV13 after the drone", getUnlockedDadSkills(13, dave).some((skill) => skill.id === "call-dave") && !getUnlockedDadSkills(12, dave).some((skill) => skill.id === "call-dave"));
  const hit = new BattleManager();
  dave.player.dadPoints = 50;
  hit.start({ ...tank, initiative: { ...tank.initiative, baseAmbushChance: 0, maxAmbushChance: 0 } }, dave);
  check("Call Dave uses its own lines", /Dave/.test(hit.useDadSkill(dave, "call-dave").message));
}

function checkDevCode(): void {
  console.log("Dev menu code");
  const feed = (code: CodeToken[], tokens: CodeToken[], gap = 200) => {
    const matcher = new CodeMatcher(code);
    return tokens.some((token, index) => matcher.push(token, index * gap));
  };
  check("Konami code opens", feed(KEYBOARD_CODE, KEYBOARD_CODE));
  check("touch code opens", feed(TOUCH_CODE, TOUCH_CODE));
  check("extra Up before the code still opens", feed(KEYBOARD_CODE, ["U", ...KEYBOARD_CODE]));
  check("wrong order does not open", !feed(KEYBOARD_CODE, ["U", "D", "U", "D", "L", "R", "L", "R", "B", "A"]));
  check("too slow (3 s between inputs) does not open", !feed(KEYBOARD_CODE, KEYBOARD_CODE, 3000));
  check("walking the pattern without B A does not open", !feed(KEYBOARD_CODE, KEYBOARD_CODE.slice(0, 8)));
  check("swipe up, swipe right, tap", gestureToken(0, -60, 200) === "U" && gestureToken(60, 5, 200) === "R" && gestureToken(2, 3, 100) === "T");
  check("diagonal, slow drag and long press are ignored", gestureToken(50, 45, 200) === null && gestureToken(0, 80, 2000) === null && gestureToken(0, 0, 900) === null);
}

// Keep the type imports honest.
export type { Action, Condition, Rule };

void main();
