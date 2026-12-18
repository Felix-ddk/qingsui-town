// 牧场动物系统（M3）：纯函数，直接读写 SaveData
// 覆盖：木匠铺建造（鸡舍/畜棚/筒仓）、订购动物、筒仓饲料、喂食、抚摸/梳毛、
//       收集蛋/奶/毛、放牧与回棚、繁育怀孕与幼崽成长、小狗看家。
import type { SaveData } from "../save";
import { ITEMS } from "../data/items";
import {
  ANIMALS, AnimalKind, AnimalState,
  COOP_COST, BARN_COST, SILO_COST, COOP_MAX, BARN_MAX, SILO_FEED_MAX,
  COOP_CAPS, BARN_CAPS, BUILDING_MAX_LV, COOP_UP_COST, BARN_UP_COST, RIDE_AFF,
  BREED_COST, BREED_AFF, PREG_DAYS, BABY_DAYS, INCUBATE_DAYS, ANIMAL_AFF_MAX, FEED_PACKS,
  INTERIOR_SLOTS, PASTURE_SLOTS,
} from "../data/animals";

// =====================================================================
// 棚舍建造
// =====================================================================
export type BuildingKind = "coop" | "barn" | "silo";
export const BUILD_COSTS: Record<BuildingKind, number> = { coop: COOP_COST, barn: BARN_COST, silo: SILO_COST };
export const BUILD_LABELS: Record<BuildingKind, string> = { coop: "鸡舍", barn: "畜棚", silo: "筒仓" };

export function isBuildingKind(k: string): k is BuildingKind {
  return k === "coop" || k === "barn" || k === "silo";
}
export function buildingBuilt(s: SaveData, b: BuildingKind): boolean {
  return b === "coop" ? s.coopBuilt : b === "barn" ? s.barnBuilt : s.siloBuilt;
}
/** 棚舍规格（1~3）：旧存档没有 coopLv/barnLv 时按 1 级算 */
export function buildingLv(s: SaveData, b: "coop" | "barn"): number {
  const lv = b === "coop" ? s.coopLv : s.barnLv;
  return Math.max(1, Math.min(BUILDING_MAX_LV, Math.floor(lv || 1)));
}
/** 容量：鸡舍 / 畜棚按规格 1..3 依次为 6 / 9 / 12 只 */
export function buildingCapacity(b: BuildingKind, lv = 1): number {
  if (b === "coop") return COOP_CAPS[Math.max(0, Math.min(COOP_CAPS.length - 1, lv - 1))];
  if (b === "barn") return BARN_CAPS[Math.max(0, Math.min(BARN_CAPS.length - 1, lv - 1))];
  return 0;
}
export function coopCap(s: SaveData): number { return buildingCapacity("coop", buildingLv(s, "coop")); }
export function barnCap(s: SaveData): number { return buildingCapacity("barn", buildingLv(s, "barn")); }
export function animalsInBuilding(s: SaveData, b: "coop" | "barn"): AnimalState[] {
  return s.animals.filter((a) => ANIMALS[a.kind]?.building === b);
}
export function buildingCount(s: SaveData, b: "coop" | "barn"): number {
  return animalsInBuilding(s, b).length;
}
export function buildingFull(s: SaveData, b: "coop" | "barn"): boolean {
  return buildingCount(s, b) >= buildingCapacity(b, buildingLv(s, b));
}

// 扩大鸡舍 / 畜棚（木匠铺翻修）：1→2 级、2→3 级，每级容量 +3
export type UpgradeFail = "bad" | "max" | "noBuilding" | "poor";
export function upgradeCost(s: SaveData, b: "coop" | "barn"): number {
  const lv = buildingLv(s, b);
  if (lv >= BUILDING_MAX_LV) return 0;
  return (b === "coop" ? COOP_UP_COST : BARN_UP_COST)[lv - 1];
}
export function upgradeCheck(s: SaveData, b: "coop" | "barn"): { ok: boolean; reason?: UpgradeFail; cost: number; lv: number; toLv: number } {
  if (b !== "coop" && b !== "barn") return { ok: false, reason: "bad", cost: 0, lv: 0, toLv: 0 };
  const lv = buildingLv(s, b);
  if (!buildingBuilt(s, b)) return { ok: false, reason: "noBuilding", cost: 0, lv, toLv: lv };
  if (lv >= BUILDING_MAX_LV) return { ok: false, reason: "max", cost: 0, lv, toLv: lv };
  const cost = upgradeCost(s, b);
  if (s.money < cost) return { ok: false, reason: "poor", cost, lv, toLv: lv + 1 };
  return { ok: true, cost, lv, toLv: lv + 1 };
}
export function upgradeBuilding(s: SaveData, b: "coop" | "barn"): { ok: boolean; reason?: UpgradeFail; toLv?: number; cap?: number; cost?: number } {
  const c = upgradeCheck(s, b);
  if (!c.ok) return { ok: false, reason: c.reason };
  s.money -= c.cost;
  if (b === "coop") s.coopLv = c.toLv; else s.barnLv = c.toLv;
  return { ok: true, toLv: c.toLv, cap: buildingCapacity(b, c.toLv), cost: c.cost };
}

/** 马：成年且好感达到 RIDE_AFF（40）即可骑乘 */
export function canRide(s: SaveData, a: AnimalState): boolean {
  void s;
  return a.kind === "horse" && a.babyDays === 0 && a.aff >= RIDE_AFF;
}

export type BuildFail = "bad" | "owned" | "poor";
export function buildCheck(s: SaveData, b: BuildingKind): { ok: boolean; reason?: BuildFail; cost: number } {
  if (!isBuildingKind(b)) return { ok: false, reason: "bad", cost: 0 };
  const cost = BUILD_COSTS[b];
  if (buildingBuilt(s, b)) return { ok: false, reason: "owned", cost };
  if (s.money < cost) return { ok: false, reason: "poor", cost };
  return { ok: true, cost };
}
export function buildBuilding(s: SaveData, b: BuildingKind): { ok: boolean; reason?: BuildFail; cost?: number } {
  const c = buildCheck(s, b);
  if (!c.ok) return { ok: false, reason: c.reason };
  s.money -= c.cost;
  if (b === "coop") s.coopBuilt = true;
  else if (b === "barn") s.barnBuilt = true;
  else s.siloBuilt = true;
  return { ok: true, cost: c.cost };
}

// =====================================================================
// 订购动物（木匠铺代办）
// =====================================================================
export type BuyFail = "bad" | "owned" | "noBuilding" | "noSilo" | "full" | "poor";
export function buyCheck(s: SaveData, kind: AnimalKind): { ok: boolean; reason?: BuyFail; cost: number } {
  const def = ANIMALS[kind];
  if (!def) return { ok: false, reason: "bad", cost: 0 };
  if (kind === "dog") {
    if (dogOwned(s)) return { ok: false, reason: "owned", cost: 0 };
    return { ok: true, cost: 0 };
  }
  if (def.building === "coop" && !s.coopBuilt) return { ok: false, reason: "noBuilding", cost: def.price };
  if (def.building === "barn" && !s.barnBuilt) return { ok: false, reason: "noBuilding", cost: def.price };
  if (!s.siloBuilt) return { ok: false, reason: "noSilo", cost: def.price };
  if (def.building && buildingFull(s, def.building)) return { ok: false, reason: "full", cost: def.price };
  if (s.money < def.price) return { ok: false, reason: "poor", cost: def.price };
  return { ok: true, cost: def.price };
}
export function buyAnimal(s: SaveData, kind: AnimalKind, today = 0): { ok: boolean; reason?: BuyFail; animal?: AnimalState } {
  const c = buyCheck(s, kind);
  if (!c.ok) return { ok: false, reason: c.reason };
  const def = ANIMALS[kind];
  const used = new Set(s.animals.filter((a) => a.kind === kind).map((a) => a.name));
  const same = s.animals.filter((a) => a.kind === kind).length;
  const name = def.names.find((n) => !used.has(n)) || def.names[same % def.names.length];
  s.money -= c.cost;
  const animal: AnimalState = {
    id: kind + "_" + (s.animalSeq++), kind, name,
    aff: kind === "dog" ? 10 : 0, fedDay: 0, petDay: 0,
    productReady: false, grazing: false, pregnant: false, pregDays: 0, babyDays: 0,
    bornDay: today,
  };
  s.animals.push(animal);
  return { ok: true, animal };
}
export function dogOwned(s: SaveData): boolean {
  return s.animals.some((a) => a.kind === "dog");
}

// =====================================================================
// 筒仓饲料
// =====================================================================
export function buyFeed(s: SaveData, packId: string): { ok: boolean; reason?: "bad" | "poor" | "full"; n?: number; left?: number } {
  const p = FEED_PACKS.find((x) => x.id === packId);
  if (!p) return { ok: false, reason: "bad" };
  if (s.siloFeed + p.n > SILO_FEED_MAX) return { ok: false, reason: "full" };
  if (s.money < p.price) return { ok: false, reason: "poor" };
  s.money -= p.price;
  s.siloFeed += p.n;
  return { ok: true, n: p.n, left: s.siloFeed };
}

// =====================================================================
// 喂食（食槽）：从筒仓扣饲料，每只每天 1 份
// =====================================================================
export interface FeedResult {
  ok: boolean; reason?: "bad" | "empty" | "grazing" | "done" | "noFeed";
  n?: number; need?: number; have?: number; left?: number;
}
export function feedBuilding(s: SaveData, b: "coop" | "barn", today: number): FeedResult {
  if (b !== "coop" && b !== "barn") return { ok: false, reason: "bad" };
  const list = animalsInBuilding(s, b);
  if (!list.length) return { ok: false, reason: "empty" };
  const pending = list.filter((a) => !a.grazing && a.fedDay !== today);
  if (!pending.length) return { ok: false, reason: list.every((a) => a.grazing) ? "grazing" : "done" };
  if (s.siloFeed < pending.length) return { ok: false, reason: "noFeed", need: pending.length, have: s.siloFeed };
  s.siloFeed -= pending.length;
  for (const a of pending) a.fedDay = today;
  return { ok: true, n: pending.length, left: s.siloFeed };
}

// =====================================================================
// 互动：收产品（奶/毛）→ 抚摸/梳毛（每天一次 +1 好感）
// 鸡蛋在鸡窝统一收（见下）
// =====================================================================
export interface AnimalAct { act: "collect" | "pet" | "already"; item?: string; n?: number; msg: string; }
export function interactAnimal(s: SaveData, a: AnimalState, today: number): AnimalAct {
  void s;
  const def = ANIMALS[a.kind];
  if (!def) return { act: "already", msg: "……" };
  if (a.productReady && def.product && a.kind !== "chicken") {
    a.productReady = false;
    const verb = a.kind === "cow" ? `从${a.name}那里挤了 1 份` : `从${a.name}身上剪了 1 份`;
    return { act: "collect", item: def.product, n: 1, msg: `${verb}${ITEMS[def.product].name}。` };
  }
  const brush = a.kind === "cow" || a.kind === "sheep" || a.kind === "horse";
  if (a.petDay !== today) {
    a.petDay = today;
    a.aff = Math.min(ANIMAL_AFF_MAX, a.aff + 1);
    const msg = a.kind === "dog" ? `摸了摸${a.name}的头，它开心地摆着尾巴。（好感 +1）`
      : brush ? `给${a.name}梳了梳毛，它舒服地喷了个响鼻。（好感 +1）`
      : `摸了摸${a.name}，它咕咕叫着蹭了蹭你。（好感 +1）`;
    return { act: "pet", msg };
  }
  return { act: "already", msg: `${a.name}今天已经和你亲近过了。` };
}

/** 鸡窝里今天有几个蛋（= 昨日喂饱的成年鸡数量） */
export function readyEggs(s: SaveData): number {
  return s.animals.filter((a) => a.kind === "chicken" && a.productReady).length;
}
/** 收走全部鸡蛋标记（返回收走数量；背包容量由调用方先检查） */
export function collectEggs(s: SaveData): number {
  let n = 0;
  for (const a of s.animals) if (a.kind === "chicken" && a.productReady) { a.productReady = false; n++; }
  return n;
}

/** 孵化器：放入背包里 1 个鸡蛋（鸡舍 6 只封顶），3 天后夜里孵出小鸡 */
export function useIncubator(s: SaveData, today: number): { ok: boolean; reason?: "full" | "busy" | "noEgg"; left?: number } {
  const chickens = s.animals.filter((a) => a.kind === "chicken").length;
  if (s.incubatorEgg) {
    const left = INCUBATE_DAYS - (today - s.incubatorDay);
    if (left > 0) return { ok: false, reason: "busy", left };
    return { ok: false, reason: "full" }; // 到日子了但鸡舍满员，没孵出来
  }
  if (chickens >= coopCap(s)) return { ok: false, reason: "full" };
  let idx = -1;
  for (let i = 0; i < s.bagSize; i++) {
    const sl = s.bag[i];
    if (sl && sl.id === "egg" && sl.n > 0) { idx = i; break; }
  }
  if (idx < 0) return { ok: false, reason: "noEgg" };
  const sl = s.bag[idx]!;
  sl.n -= 1; if (sl.n <= 0) s.bag[idx] = null;
  s.incubatorEgg = true; s.incubatorDay = today;
  return { ok: true };
}

// =====================================================================
// 放牧
// =====================================================================
export function setGrazing(s: SaveData, b: "coop" | "barn", on: boolean): number {
  let n = 0;
  for (const a of s.animals) if (ANIMALS[a.kind]?.building === b) { a.grazing = on; n++; }
  return n;
}
export function anyGrazing(s: SaveData): boolean {
  return s.animals.some((a) => a.grazing);
}
export function recallAll(s: SaveData): number {
  let n = 0;
  for (const a of s.animals) if (a.grazing) { a.grazing = false; n++; }
  return n;
}

// =====================================================================
// 繁育（牛 / 羊）：需成年、未怀孕、好感 ≥ 40、畜棚有空位、付 500G
// =====================================================================
export type BreedFail = "bad" | "kind" | "notAdult" | "pregnant" | "aff" | "full" | "poor";
export function breedCheck(s: SaveData, a: AnimalState): { ok: boolean; reason?: BreedFail } {
  if (!a || !ANIMALS[a.kind]) return { ok: false, reason: "bad" };
  if (a.kind !== "cow" && a.kind !== "sheep") return { ok: false, reason: "kind" };
  if (a.babyDays > 0) return { ok: false, reason: "notAdult" };
  if (a.pregnant) return { ok: false, reason: "pregnant" };
  if (a.aff < BREED_AFF) return { ok: false, reason: "aff" };
  if (buildingFull(s, "barn")) return { ok: false, reason: "full" };
  if (s.money < BREED_COST) return { ok: false, reason: "poor" };
  return { ok: true };
}
export function breed(s: SaveData, a: AnimalState): { ok: boolean; reason?: BreedFail } {
  const c = breedCheck(s, a);
  if (!c.ok) return c;
  s.money -= BREED_COST;
  a.pregnant = true; a.pregDays = 0; a.productReady = false;
  return { ok: true };
}

// =====================================================================
// 过夜结算：喂食→产品 / 放牧加好感 / 怀孕生产 / 幼崽长大 / 饿肚子掉好感
// =====================================================================
export interface AnimalEvent { type: "born" | "grown" | "hatched"; name: string; kind: AnimalKind; babyName?: string; }
export function advanceAnimals(s: SaveData, oldToday: number, newToday: number): { events: AnimalEvent[]; hungry: number } {
  const events: AnimalEvent[] = [];
  let hungry = 0;
  const snapshot = s.animals.slice();
  for (const a of snapshot) {
    const def = ANIMALS[a.kind];
    if (!def) continue;
    const wasGrazing = a.grazing;
    a.grazing = false;
    if (a.kind === "dog") continue;
    const fed = a.fedDay === oldToday || wasGrazing;
    if (wasGrazing) a.aff = Math.min(ANIMAL_AFF_MAX, a.aff + 1);
    if (!fed) { a.aff = Math.max(0, a.aff - 2); hungry++; }
    const wasPregnant = a.pregnant;
    if (a.pregnant) {
      a.pregDays = Math.min(PREG_DAYS, a.pregDays + 1);
      if (a.pregDays >= PREG_DAYS && buildingCount(s, "barn") < barnCap(s)) {
        const used = new Set(s.animals.filter((x) => x.kind === a.kind).map((x) => x.name));
        const bn = def.names.find((n) => !used.has(n)) || def.names[(s.animals.length) % def.names.length];
        const baby: AnimalState = {
          id: a.kind + "_" + (s.animalSeq++), kind: a.kind, name: bn, aff: 10,
          fedDay: newToday, petDay: 0, productReady: false, grazing: false,
          pregnant: false, pregDays: 0, babyDays: BABY_DAYS, bornDay: newToday,
        };
        s.animals.push(baby);
        a.pregnant = false; a.pregDays = 0;
        a.aff = Math.min(ANIMAL_AFF_MAX, a.aff + 5);
        events.push({ type: "born", name: a.name, kind: a.kind, babyName: bn });
      }
    }
    if (a.babyDays > 0) {
      a.babyDays = Math.max(0, a.babyDays - 1);
      if (a.babyDays === 0) events.push({ type: "grown", name: a.name, kind: a.kind });
    }
    const adult = a.babyDays === 0;
    if (def.product) {
      if (a.kind === "chicken") a.productReady = fed && adult;
      else a.productReady = fed && adult && !a.pregnant && !wasPregnant; // 怀孕与生产当天不产奶
    } else a.productReady = false;
  }
  // 孵化器：到日子且鸡舍有空位 → 孵出一只小鸡（幼崽）
  if (s.incubatorEgg && newToday - s.incubatorDay >= INCUBATE_DAYS
      && s.animals.filter((x) => x.kind === "chicken").length < coopCap(s)) {
    const used = new Set(s.animals.filter((x) => x.kind === "chicken").map((x) => x.name));
    const bn = ANIMALS.chicken.names.find((n) => !used.has(n)) || ANIMALS.chicken.names[s.animals.length % ANIMALS.chicken.names.length];
    const chick: AnimalState = {
      id: "chicken_" + (s.animalSeq++), kind: "chicken", name: bn, aff: 10,
      fedDay: newToday, petDay: 0, productReady: false, grazing: false,
      pregnant: false, pregDays: 0, babyDays: BABY_DAYS, bornDay: newToday,
    };
    s.animals.push(chick);
    s.incubatorEgg = false; s.incubatorDay = 0;
    events.push({ type: "hatched", name: "鸡蛋", kind: "chicken", babyName: bn });
  }
  return { events, hungry };
}

// =====================================================================
// 场景摆位（农场放牧 / 棚内 / 小狗）
// =====================================================================
export interface PlacedAnimal { a: AnimalState; x: number; y: number; }
export function animalsOnFarm(s: SaveData): PlacedAnimal[] {
  const out: PlacedAnimal[] = [];
  const dog = s.animals.find((a) => a.kind === "dog");
  if (dog) {
    if (!s.dog.inside) out.push({ a: dog, x: s.dog.x, y: s.dog.y });
  }
  const counter: Record<"coop" | "barn", number> = { coop: 0, barn: 0 };
  for (const a of s.animals) {
    const def = ANIMALS[a.kind];
    if (!def || !def.building || !a.grazing) continue;
    if (a.kind === "horse" && s.riding) continue; // 正骑着它时不再单独画在牧场里
    const b = def.building;
    const slots = PASTURE_SLOTS[b];
    const p = slots[counter[b] % slots.length];
    counter[b]++;
    out.push({ a, x: p.x, y: p.y });
  }
  return out;
}
export function animalsIndoors(s: SaveData, b: "coop" | "barn"): PlacedAnimal[] {
  const out: PlacedAnimal[] = [];
  let k = 0;
  for (const a of s.animals) {
    if (ANIMALS[a.kind]?.building !== b || a.grazing) continue;
    const slots = INTERIOR_SLOTS[b];
    const p = slots[k % slots.length];
    k++;
    out.push({ a, x: p.x, y: p.y });
  }
  return out;
}
