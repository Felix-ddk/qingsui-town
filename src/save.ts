import { FarmState, newFarm } from "./world/farm";
import { Weather, seasonIndexToId } from "./world/day";
import { SEASON_ORDER, SeasonId } from "./data/crops";
import { TOOL_IDS } from "./data/items";
import {
  AnimalState, AnimalKind, ANIMAL_KINDS, ANIMALS, SILO_FEED_MAX, PREG_DAYS, BABY_DAYS, ANIMAL_AFF_MAX,
} from "./data/animals";
import { UTENSILS, RECIPES, STARTER_RECIPES } from "./data/cooking";
import { DWARVES } from "./data/dwarves";
import { VILLAGER_BY_ID } from "./data/villagers";
import type { ForageNode } from "./data/forage";
import { defaultDogState, normalizeDogState, DogWorldState } from "./world/dog";

export interface BagSlot { id: string; n: number }
export type Dir = "down" | "up" | "left" | "right";
/** 单个村民的好感记录：a=好感值，t=上次聊天绝对日，g=上次送礼绝对日，n=累计聊天次数，m=已认识 */
export interface NpcState { a: number; t: number; g: number; n: number; m: boolean }

export interface SaveData {
  v: number;
  ts: number;
  money: number;
  year: number;
  season: number; // 0..3
  day: number;    // 1..30
  weather: Weather;
  forecast: Weather;
  minutes: number; // 自 06:00 起的分钟
  stamina: number;
  maxStamina: number;
  water: number;   // 洒水壶剩余水量
  map: string;
  x: number;
  y: number;
  dir: Dir;
  bagSize: number;
  bag: (BagSlot | null)[];
  held: number;
  shipped: BagSlot[];
  backpack20: boolean;
  farm: FarmState;
  flags: Record<string, boolean>;
  stats: { daysPlayed: number; totalEarned: number; totalShipped: number };
  seed: number;
  /** 主角性别：f=女孩（默认）/ m=男孩；只能与异性镇民结缘 */
  gender: "f" | "m";
  // ---- M2：小镇生活 ----
  toolTier: Record<string, number>;  // 工具 id → 档位 0..3（铜/银/金/秘银）
  npc: Record<string, NpcState>;     // 村民 id → 好感记录
  houseLv: number;                   // 农舍等级 1~4（1 小屋 / 2 扩建 / 3 二楼 / 4 别墅）
  kitchen: boolean;                  // 厨房是否加建
  soupDay: number;                   // 上次在厨房做汤的绝对日（每天一次）
  prayDay: number;                   // 上次在教堂祈祷的绝对日（每天一次）
  bookIdx: number;                   // 图书馆读书进度
  // ---- M3：牧场动物 ----
  coopBuilt: boolean;                // 鸡舍（木匠铺建）
  coopLv: number;                    // 鸡舍规格 1~3（扩大后容量 6/9/12）
  barnBuilt: boolean;                // 畜棚
  barnLv: number;                    // 畜棚规格 1~3（扩大后容量 6/9/12）
  siloBuilt: boolean;                // 筒仓（存饲料）
  siloFeed: number;                  // 筒仓饲料存量（0..99）
  animals: AnimalState[];            // 全部动物（鸡/牛/羊/马/狗）
  animalSeq: number;                 // 动物唯一 id 序号
  incubatorEgg: boolean;             // 鸡舍孵化器里是否有鸡蛋
  incubatorDay: number;              // 放入孵化器的绝对日
  // ---- M4：矿洞 / 钓鱼 / 料理 ----
  utensils: string[];                // 已拥有的厨具 id（pot/knife/pan/steamer/oven/mixer）
  recipes: string[];                 // 已学会的配方 id
  collection: Record<string, number>;// 图鉴收集次数：物品 id → 次数（鱼/矿/料理/珍宝）
  powerBerries: number;              // 吃过的力之实数量（每个 +10 体力上限）
  mineBroken: string[];              // 本次下矿已敲掉的石头 key（mine:floor:tx,ty）
  // ---- v0.7：采集 / 狗窝 / 大容量储物箱 ----
  homeStorage: (BagSlot | null)[];   // 农舍储物箱（60 格）
  forageDay: number;                 // forageNodes 对应的绝对日
  forageNodes: ForageNode[];         // 今天地图上刷新的采集物
  dog: DogWorldState;                // 小狗位置 / 是否在狗窝 / 当前行为
  // ---- M5：节日 / 恋爱 / 长线 ----
  married: boolean;                  // 已婚
  spouse: string;                    // 配偶村民 id
  weddingDay: number;                // 结婚的绝对日
  childBorn: number;                 // 孩子出生的绝对日（0 = 还没有）
  childName: string;                 // 孩子名字
  tvOrders: TvOrder[];               // 电视购物待配送的订单
  dwarves: Record<string, DwarfState>; // 小矮人好感
  dwarfHelp: string;                 // 请了哪位小矮人明天帮忙（空 = 没请）
  dwarfHelpDay: number;              // 请求帮忙的绝对日
  goddessOffers: number;             // 向泉之女神献礼的次数
  kappaOffers: number;               // 给河童送黄瓜的次数
  // 每天推进用到的随机状态（LCG）
  rngState: number;
  /** v0.11.0：是否正骑着自己的马（移动更快，进出门 / 睡觉自动下马） */
  riding: boolean;
}

export interface TvOrder { id: string; n: number; day: number }
export interface DwarfState { a: number; t: number; g: number }

export const SAVE_VERSION = 7;
export const BAG_BASE = 9;
export const BAG_UPGRADED = 20;
export const BACKPACK_PRICE = 5000;
export const CAN_CAPACITY = 30;
export const BASE_STAMINA = 100;
export const CHEST_CAPACITY = 60;
/** v0.12.0：出货箱格子数（和储物箱一样 5×4 一页、共 3 页，每格一种物品） */
export const BIN_CAPACITY = 60;

/** 绝对天数（从第 1 年 春 1 日开始计），用于「每天一次」判定 */
export function absDay(s: { year: number; season: number; day: number }): number {
  return (s.year - 1) * 120 + s.season * 30 + s.day;
}

export function newSave(seed = 20261215, gender: "f" | "m" = "f"): SaveData {
  const bag: (BagSlot | null)[] = new Array(BAG_BASE).fill(null);
  TOOL_IDS.forEach((id, i) => (bag[i] = { id, n: 1 }));
  bag[5] = { id: "seed_turnip", n: 9 };
  bag[6] = { id: "tool_rod", n: 1 };
  bag[7] = { id: "bait", n: 10 };
  return {
    v: SAVE_VERSION, ts: 0,
    money: 500, year: 1, season: 0, day: 1,
    weather: "sunny", forecast: "sunny",
    minutes: 0, stamina: BASE_STAMINA, maxStamina: BASE_STAMINA, water: CAN_CAPACITY,
    map: "house", x: 118, y: 118, dir: "down",
    bagSize: BAG_BASE, bag, held: 0,
    shipped: [], backpack20: false,
    farm: newFarm(), flags: {},
    stats: { daysPlayed: 0, totalEarned: 0, totalShipped: 0 },
    seed, gender, rngState: (seed >>> 0) || 1,
    toolTier: {}, npc: {}, houseLv: 1, kitchen: false, soupDay: 0, prayDay: 0, bookIdx: 0,
    coopBuilt: false, coopLv: 1, barnBuilt: false, barnLv: 1, siloBuilt: false, siloFeed: 0, animals: [], animalSeq: 1,
    incubatorEgg: false, incubatorDay: 0,
    utensils: [], recipes: [...STARTER_RECIPES], collection: {}, powerBerries: 0, mineBroken: [],
    homeStorage: new Array(CHEST_CAPACITY).fill(null),
    forageDay: 0, forageNodes: [], dog: defaultDogState(true),
    married: false, spouse: "", weddingDay: 0, childBorn: 0, childName: "",
    tvOrders: [], dwarves: {}, dwarfHelp: "", dwarfHelpDay: 0, goddessOffers: 0, kappaOffers: 0,
    riding: false,
  };
}

/** 简易 LCG，状态存进存档，保证读档后每天天气可复现 */
export function rngNext(s: SaveData): number {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 4294967296;
}

export function seasonOf(s: SaveData): SeasonId {
  return SEASON_ORDER[s.season % 4];
}

export function dateText(s: SaveData): string {
  return `${["春", "夏", "秋", "冬"][s.season % 4]}${s.day}日 ${["周一", "周二", "周三", "周四", "周五", "周六", "周日"][(s.day - 1) % 7]}`;
}

function fixSlot(x: any): BagSlot | null {
  if (!x || typeof x.id !== "string" || !(x.n > 0)) return null;
  return { id: x.id, n: Math.floor(x.n) };
}

/** 读档校验：字段缺失用默认值补，核心字段不合法返回 null */
export function parseSave(text: string | null | undefined): SaveData | null {
  if (!text || typeof text !== "string" || text.length < 10) return null;
  let raw: any;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!raw || typeof raw !== "object") return null;
  if (!raw.farm || typeof raw.farm !== "object" || !Array.isArray(raw.bag)) return null;
  const base = newSave();
  const s: SaveData = { ...base, ...raw } as SaveData;
  s.bagSize = s.bagSize === BAG_UPGRADED ? BAG_UPGRADED : BAG_BASE;
  const bag: (BagSlot | null)[] = new Array(s.bagSize).fill(null);
  for (let i = 0; i < Math.min(s.bagSize, raw.bag.length); i++) bag[i] = fixSlot(raw.bag[i]);
  s.bag = bag;
  s.held = Math.max(0, Math.min(s.bagSize - 1, s.held | 0));
  // v0.12.0：出货箱按「一种物品一格」保存；旧档若有重复 id 顺手并成一格
  const shipped: BagSlot[] = [];
  if (Array.isArray(raw.shipped)) {
    for (const x of raw.shipped) {
      const sl = fixSlot(x); if (!sl) continue;
      const ex = shipped.find((y) => y.id === sl.id);
      if (ex) ex.n += sl.n;
      else if (shipped.length < BIN_CAPACITY) shipped.push(sl);
    }
  }
  s.shipped = shipped;
  s.minutes = Math.max(0, Math.min(1200, s.minutes | 0));
  s.stamina = Math.max(0, Math.min(s.maxStamina || 100, s.stamina | 0));
  s.water = Math.max(0, Math.min(60, s.water | 0)); // 上限 60 = 秘银洒水壶容量，下面按升级档再裁一次
  s.farm.tiles = s.farm.tiles || {};
  s.farm.debris = s.farm.debris || {};
  s.flags = s.flags || {};
  s.stats = { daysPlayed: 0, totalEarned: 0, totalShipped: 0, ...(raw.stats || {}) };
  // ---- M2 字段：旧存档（v1）没有这些字段，补默认值 ----
  const tt: Record<string, number> = {};
  if (raw.toolTier && typeof raw.toolTier === "object") {
    for (const k of Object.keys(raw.toolTier)) {
      const v = Math.floor(+raw.toolTier[k] || 0);
      if (v > 0) tt[k] = Math.max(0, Math.min(3, v));
    }
  }
  s.toolTier = tt;
  const npc: Record<string, NpcState> = {};
  if (raw.npc && typeof raw.npc === "object") {
    for (const k of Object.keys(raw.npc)) {
      const e = raw.npc[k] || {};
      npc[k] = {
        a: Math.max(0, Math.min(120, +e.a || 0)),
        t: +e.t || 0, g: +e.g || 0, n: Math.max(0, +e.n || 0), m: !!e.m,
      };
    }
  }
  s.npc = npc;
  s.gender = raw.gender === "m" ? "m" : "f";
  s.houseLv = Math.max(1, Math.min(4, Math.floor(+raw.houseLv || 1)));
  s.kitchen = !!raw.kitchen;
  s.soupDay = +raw.soupDay || 0;
  s.prayDay = +raw.prayDay || 0;
  s.bookIdx = Math.max(0, +raw.bookIdx || 0);
  s.water = Math.min(s.water, [30, 40, 50, 60][Math.max(0, Math.min(3, tt["tool_can"] | 0))]);
  // ---- M3 字段：旧存档（v1/v2）补默认值 ----
  s.coopBuilt = !!raw.coopBuilt;
  s.coopLv = Math.max(1, Math.min(3, Math.floor(+raw.coopLv || 1)));
  s.barnBuilt = !!raw.barnBuilt;
  s.barnLv = Math.max(1, Math.min(3, Math.floor(+raw.barnLv || 1)));
  s.siloBuilt = !!raw.siloBuilt;
  s.siloFeed = Math.max(0, Math.min(SILO_FEED_MAX, raw.siloFeed | 0));
  const animals: AnimalState[] = [];
  if (Array.isArray(raw.animals)) {
    for (const x of raw.animals) {
      if (!x || typeof x !== "object") continue;
      const kind = x.kind as AnimalKind;
      if (!ANIMAL_KINDS.includes(kind)) continue;
      const name = typeof x.name === "string" && x.name.trim() ? x.name.trim().slice(0, 8) : ANIMALS[kind].label;
      animals.push({
        id: typeof x.id === "string" && x.id ? x.id.slice(0, 24) : kind + "_" + animals.length,
        kind, name,
        aff: Math.max(0, Math.min(ANIMAL_AFF_MAX, +x.aff || 0)),
        fedDay: Math.max(0, +x.fedDay || 0),
        petDay: Math.max(0, +x.petDay || 0),
        productReady: !!x.productReady,
        grazing: !!x.grazing,
        pregnant: !!x.pregnant,
        pregDays: Math.max(0, Math.min(PREG_DAYS, +x.pregDays || 0)),
        babyDays: Math.max(0, Math.min(BABY_DAYS, +x.babyDays || 0)),
        bornDay: Math.max(0, +x.bornDay || 0),
      });
      if (animals.length >= 24) break;
    }
  }
  s.animals = animals;
  s.animalSeq = Math.max(1, raw.animalSeq | 0);
  s.incubatorEgg = !!raw.incubatorEgg;
  s.incubatorDay = Math.max(0, +raw.incubatorDay || 0);
  // ---- M4 字段：旧存档（v1-v3）补默认值 ----
  const utensilIds = new Set(UTENSILS.map((u) => u.id));
  const recipeIds = new Set(RECIPES.map((r) => r.id));
  if (Array.isArray(raw.utensils)) {
    s.utensils = Array.from(new Set(raw.utensils.filter((x: any) => typeof x === "string" && utensilIds.has(x))));
  } else {
    // 老存档：已经加建了厨房的，直接送一套基础厨具
    s.utensils = raw.kitchen ? ["pot", "knife"] : [];
  }
  if (Array.isArray(raw.recipes)) {
    s.recipes = Array.from(new Set(raw.recipes.filter((x: any) => typeof x === "string" && recipeIds.has(x))));
  } else {
    s.recipes = [...STARTER_RECIPES];
  }
  const col: Record<string, number> = {};
  if (raw.collection && typeof raw.collection === "object") {
    for (const k of Object.keys(raw.collection)) {
      const n = Math.floor(+raw.collection[k] || 0);
      if (n > 0) col[k] = Math.min(999999, n);
    }
  }
  s.collection = col;
  s.powerBerries = Math.max(0, Math.min(5, raw.powerBerries | 0));
  s.mineBroken = Array.isArray(raw.mineBroken)
    ? raw.mineBroken.filter((x: any) => typeof x === "string").slice(0, 500) : [];
  // ---- v0.7 字段：旧存档补默认值 / 越界清洗 ----
  s.homeStorage = new Array(CHEST_CAPACITY).fill(null);
  if (Array.isArray(raw.homeStorage)) {
    for (let i = 0; i < Math.min(CHEST_CAPACITY, raw.homeStorage.length); i++) s.homeStorage[i] = fixSlot(raw.homeStorage[i]);
  }
  s.forageDay = Math.max(0, raw.forageDay | 0);
  const forageNodes: ForageNode[] = [];
  if (Array.isArray(raw.forageNodes)) {
    for (const x of raw.forageNodes) {
      if (!x || typeof x !== "object") continue;
      if (typeof x.key !== "string" || typeof x.mapId !== "string" || typeof x.itemId !== "string") continue;
      if (x.kind !== "ground" && x.kind !== "tree" && x.kind !== "honey") continue;
      if (!Number.isFinite(+x.x) || !Number.isFinite(+x.y)) continue;
      forageNodes.push({ key: x.key.slice(0, 100), mapId: x.mapId.slice(0, 32), kind: x.kind, itemId: x.itemId.slice(0, 32), x: +x.x, y: +x.y });
      if (forageNodes.length >= 80) break;
    }
  }
  s.forageNodes = forageNodes;
  s.dog = normalizeDogState(raw.dog);
  // ---- M5 字段：旧存档补默认值 / 越界清洗 ----
  s.married = !!raw.married && typeof raw.spouse === "string" && !!VILLAGER_BY_ID[raw.spouse];
  s.spouse = s.married ? raw.spouse : "";
  s.weddingDay = Math.max(0, +raw.weddingDay || 0);
  s.childBorn = Math.max(0, +raw.childBorn || 0);
  s.childName = typeof raw.childName === "string" ? raw.childName.slice(0, 8) : "";
  const orders: TvOrder[] = [];
  if (Array.isArray(raw.tvOrders)) {
    for (const x of raw.tvOrders) {
      if (!x || typeof x.id !== "string" || !(x.n > 0)) continue;
      orders.push({ id: x.id.slice(0, 40), n: Math.floor(x.n), day: +x.day || 0 });
      if (orders.length >= 50) break;
    }
  }
  s.tvOrders = orders;
  const dw: Record<string, DwarfState> = {};
  const dwarfIds = new Set(DWARVES.map((d) => d.id));
  if (raw.dwarves && typeof raw.dwarves === "object") {
    for (const k of Object.keys(raw.dwarves)) {
      if (!dwarfIds.has(k)) continue;
      const e = raw.dwarves[k] || {};
      dw[k] = { a: Math.max(0, Math.min(100, +e.a || 0)), t: +e.t || 0, g: +e.g || 0 };
    }
  }
  s.dwarves = dw;
  s.dwarfHelp = typeof raw.dwarfHelp === "string" && dwarfIds.has(raw.dwarfHelp) ? raw.dwarfHelp : "";
  s.dwarfHelpDay = Math.max(0, +raw.dwarfHelpDay || 0);
  s.goddessOffers = Math.max(0, raw.goddessOffers | 0);
  s.kappaOffers = Math.max(0, raw.kappaOffers | 0);
  s.riding = !!raw.riding;
  s.v = SAVE_VERSION;
  return s;
}

export function serializeSave(s: SaveData): string {
  s.ts = Date.now();
  return JSON.stringify(s);
}

export { seasonIndexToId };
