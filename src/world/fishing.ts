// M4 钓鱼：钓点判定、按季节抽鱼、时机小游戏状态机（纯函数）。
// v0.7：每次抛竿消耗 1 个鱼饵；必须连续 3 次命中绿区才能上鱼；
// 每命中一次绿区会换位置，失误会让连击清零并消耗 1 次失误机会。
import { FISH_DEFS, FISH_BY_ID, FishDef, FishSpot, fishAvailable } from "../data/fishing";
import type { SeasonId } from "../data/crops";
import type { SaveData } from "../save";
import { ITEMS } from "../data/items";

/** 地图 → 钓点 */
export function spotForMap(mapId: string): FishSpot | null {
  if (mapId === "farm") return "pond";
  if (mapId === "beach") return "sea";
  if (mapId === "valley") return "lake";
  return null;
}

export function fishCandidates(spot: FishSpot, season: SeasonId): FishDef[] {
  return FISH_DEFS.filter((f) => f.spots.includes(spot) && fishAvailable(f, season));
}

export function rollFish(spot: FishSpot, season: SeasonId, rnd: () => number): FishDef | null {
  const list = fishCandidates(spot, season);
  if (!list.length) return null;
  const total = list.reduce((a, b) => a + b.weight, 0);
  let r = rnd() * total;
  for (const f of list) { r -= f.weight; if (r < 0) return f; }
  return list[list.length - 1];
}

// ---------------- 抛竿后等待咬钩（v0.9.0） ----------------
/** 抛竿后鱼咬钩的最短 / 最长等待时间（现实秒） */
export const BITE_MIN_S = 2;
export const BITE_MAX_S = 20;

/** 本次抛竿到鱼咬钩的随机等待秒数：2~20 秒之间均匀随机 */
export function rollBiteDelay(rnd: () => number = Math.random): number {
  const r = Math.max(0, Math.min(1, rnd()));
  return BITE_MIN_S + r * (BITE_MAX_S - BITE_MIN_S);
}

export interface FishGame {
  fishId: string;
  t: number;
  marker: number;   // 0..1
  dir: 1 | -1;
  speed: number;    // 每秒走过的比例
  zoneStart: number;
  zoneEnd: number;
  /** 连续命中次数（0..needed） */
  streak: number;
  needed: number;
  /** 还可以失误的次数；失误会清零连击 */
  chances: number;
  maxChances: number;
  status: "active" | "caught" | "escaped";
}

export function newFishGame(fish: FishDef, rnd: () => number): FishGame {
  const price = Math.max(40, fish.price);
  // 越贵的鱼：绿区越窄、指针越快
  const width = Math.max(0.11, 0.34 - (price / 1500) * 0.2);
  const zoneStart = 0.12 + rnd() * (0.76 - width);
  const speed = Math.min(1.25, 0.62 + (price / 1500) * 0.55);
  return {
    fishId: fish.id, t: 0,
    marker: rnd() < 0.5 ? 0 : 1, dir: rnd() < 0.5 ? 1 : -1,
    speed, zoneStart, zoneEnd: zoneStart + width,
    streak: 0, needed: 3, chances: 3, maxChances: 3, status: "active",
  };
}

export function updateFishGame(g: FishGame, dt: number) {
  if (g.status !== "active") return;
  g.t += dt;
  g.marker += g.dir * g.speed * dt;
  if (g.marker >= 1) { g.marker = 2 - g.marker; g.dir = -1; }
  if (g.marker <= 0) { g.marker = -g.marker; g.dir = 1; }
}

/** 命中后把绿区换到一个明显不同的位置；宽度/速度保持不变，手感不乱飘。 */
export function rerollZone(g: FishGame, rnd: () => number = Math.random): void {
  const width = g.zoneEnd - g.zoneStart;
  const lo = 0.12, hi = 0.88 - width;
  let ns = lo + rnd() * Math.max(0, hi - lo);
  if (Math.abs(ns - g.zoneStart) < 0.06) {
    ns = g.zoneStart < (lo + hi) / 2 ? Math.min(hi, g.zoneStart + 0.18) : Math.max(lo, g.zoneStart - 0.18);
  }
  g.zoneStart = ns; g.zoneEnd = ns + width;
}

export type FishTryResult = "hit" | "caught" | "miss" | "escaped" | "idle";

/**
 * 按下确认键：命中则连击 +1；连击满 3 次才算钓到，否则立刻把绿区换位置。
 * 没命中：连击清零，并消耗 1 次失误机会；失误机会用完鱼就跑了。
 */
export function tryFish(g: FishGame, rnd: () => number = Math.random): FishTryResult {
  if (g.status !== "active") return "idle";
  if (g.marker >= g.zoneStart && g.marker <= g.zoneEnd) {
    g.streak += 1;
    if (g.streak >= g.needed) {
      g.status = "caught";
      return "caught";
    }
    rerollZone(g, rnd);
    return "hit";
  }
  g.streak = 0;
  g.chances -= 1;
  if (g.chances <= 0) { g.status = "escaped"; return "escaped"; }
  return "miss";
}

export function fishById(id: string): FishDef | undefined {
  return FISH_BY_ID[id];
}

// ---------------------------------------------------------------------
// 鱼饵：背包里的 bait 物品，每次抛竿消耗 1 个
// ---------------------------------------------------------------------
export function baitCount(s: SaveData): number {
  let n = 0;
  for (const sl of s.bag) if (sl && sl.id === "bait") n += sl.n;
  return n;
}

export function consumeBait(s: SaveData): boolean {
  for (let i = 0; i < s.bagSize; i++) {
    const sl = s.bag[i];
    if (!sl || sl.id !== "bait" || sl.n <= 0) continue;
    sl.n -= 1;
    if (sl.n <= 0) s.bag[i] = null;
    return true;
  }
  return false;
}

export function addBait(s: SaveData, n: number): boolean {
  if (!(n > 0)) return true;
  let left = n;
  for (let i = 0; i < s.bagSize && left > 0; i++) {
    const sl = s.bag[i];
    if (sl && sl.id === "bait") { sl.n += left; left = 0; }
  }
  for (let i = 0; i < s.bagSize && left > 0; i++) {
    if (!s.bag[i]) { s.bag[i] = { id: "bait", n: left }; left = 0; }
  }
  return left === 0;
}

/** 种苗铺的鱼饵加工：用背包里任意 2 份作物换 5 个鱼饵。成功才扣作物，失败完整回滚。 */
export function craftBaitFromCrops(s: SaveData): { ok: boolean; reason?: "noCrop" | "bagFull"; used?: string[] } {
  let crops = 0;
  for (let i = 0; i < s.bagSize; i++) {
    const sl = s.bag[i];
    if (sl && ITEMS[sl.id]?.kind === "crop") crops += sl.n;
  }
  if (crops < 2) return { ok: false, reason: "noCrop" };
  const backup = s.bag.map((sl) => sl ? { ...sl } : null);
  let need = 2;
  const used: string[] = [];
  for (let i = 0; i < s.bagSize && need > 0; i++) {
    const sl = s.bag[i];
    if (!sl || ITEMS[sl.id]?.kind !== "crop") continue;
    while (need > 0 && sl.n > 0) {
      sl.n -= 1; need -= 1; used.push(ITEMS[sl.id]?.name || sl.id);
    }
    if (sl.n <= 0) s.bag[i] = null;
  }
  if (!addBait(s, 5)) {
    s.bag = backup;
    return { ok: false, reason: "bagFull" };
  }
  return { ok: true, used };
}
