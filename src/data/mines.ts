// M4 矿洞：泉矿 / 湖矿 数据与楼层生成（纯函数）
// 层数用地图 id 编码：springmine:1 .. springmine:20 / lakemine:1 .. lakemine:20
import type { MapDef, MapObjDef } from "./maps";
import { hash2 } from "../core/rng";

export type MineId = "spring" | "lake";

export interface MineDef {
  id: MineId;
  name: string;
  map: string;      // 前缀（mapId = map + ":" + floor）
  floors: number;
  blurb: string;
}

export const MINES: Record<MineId, MineDef> = {
  spring: {
    id: "spring", name: "泉矿", map: "springmine", floors: 20,
    blurb: "温润的泉水矿洞。越往下矿石越值钱，深处还藏着力之实。",
  },
  lake: {
    id: "lake", name: "湖矿", map: "lakemine", floors: 20,
    blurb: "山谷湖底下的旧矿。深处出产稀有矿石，还封存着被诅咒的工具。",
  },
};
export const MINE_IDS: MineId[] = ["spring", "lake"];

export const MINE_W = 20;
export const MINE_H = 10;
/** 进入矿层时的落点（up 梯子旁） */
export const MINE_SPAWN = { x: 40, y: 44 };
/** 下楼梯子所在格 */
export const MINE_DOWN_TILE = { tx: 17, ty: 8 };
/** 上楼梯子所在格 */
export const MINE_UP_TILE = { tx: 1, ty: 1 };

/** 力之实藏身的泉矿层数（每处只能拿一次） */
export const BERRY_FLOORS: { mine: MineId; floor: number; flag: string }[] = [
  { mine: "spring", floor: 5, flag: "berry_spring_5" },
  { mine: "spring", floor: 15, flag: "berry_spring_15" },
];

export const CURSED_IDS = ["cursed_hoe", "cursed_axe", "cursed_hammer", "cursed_sickle"];
export const CURSED_TO_TOOL: Record<string, string> = {
  cursed_hoe: "tool_hoe", cursed_axe: "tool_axe", cursed_hammer: "tool_hammer", cursed_sickle: "tool_sickle",
};
export const BLESS_COST = 1000;

export function mineMapId(mine: MineId, floor: number): string {
  return MINES[mine].map + ":" + Math.max(1, Math.min(MINES[mine].floors, floor | 0));
}

export function parseMineMapId(id: string): { mine: MineId; floor: number } | null {
  const m = /^(spring|lake)mine:(\d+)$/.exec(id || "");
  if (!m) return null;
  const mine = m[1] as MineId;
  const floor = Math.max(1, Math.min(MINES[mine].floors, +m[2] | 0));
  return { mine, floor };
}
export function isMineMapId(id: string): boolean {
  return parseMineMapId(id) !== null;
}
export function rockKey(tx: number, ty: number): string { return tx + "," + ty; }
export function brokenKey(mine: MineId, floor: number, tx: number, ty: number): string {
  return `${mine}:${floor}:${tx},${ty}`;
}

// ---------------- 楼层布局 ----------------
const ROCK_XS = [4, 6, 8, 10, 12, 14, 16];
const ROCK_YS = [2, 4, 6, 8];

function rockPresent(mine: MineId, floor: number, tx: number, ty: number): boolean {
  return hash2(tx, ty, floor * 131 + (mine === "spring" ? 11 : 37)) % 100 < 62;
}

/** 这一层「力之实」藏在哪块石头下（没有则 null） */
export function berryRock(mine: MineId, floor: number): { tx: number; ty: number } | null {
  if (!BERRY_FLOORS.some((b) => b.mine === mine && b.floor === floor)) return null;
  // 固定在靠近中间的某块石头下（按层数轮换位置，保证该位置一定有石头）
  const idx = (floor * 7 + (mine === "spring" ? 3 : 11)) % (ROCK_XS.length * ROCK_YS.length);
  return { tx: ROCK_XS[idx % ROCK_XS.length], ty: ROCK_YS[Math.floor(idx / ROCK_XS.length)] };
}

export function berryFlag(mine: MineId, floor: number): string | null {
  const b = BERRY_FLOORS.find((x) => x.mine === mine && x.floor === floor);
  return b ? b.flag : null;
}

export interface OreEntry { id: string; weight: number }

// ---------------- 矿石大小（v0.9.0）----------------
// 矿石分 4 档大小，与锤子的 4 个等级一一对应：铜锤敲 1 级、银锤 2 级、金锤 3 级、秘银锤 4 级；
// 每升一级锤子解锁开采一种更大的矿石。越往深层，大矿石出现概率越高。
export const ROCK_SIZES = 4;
export const ROCK_NAMES = ["小矿石", "中矿石", "大矿石", "巨型矿石"];
/** 下标 = 大小等级 - 1 */
export const ROCK_SPRITES = ["mine_rock", "mine_rock2", "mine_rock3", "mine_rock4"];
/** 各大小矿石的精灵边长（像素），下标 = 大小等级 */
export const ROCK_PX = [0, 16, 20, 24, 28];

/** 敲开某大小的矿石至少需要的锤子档位（0=铜 1=银 2=金 3=秘银） */
export function hammerTierForSize(size: number): number {
  return Math.max(0, Math.min(ROCK_SIZES - 1, (size | 0) - 1));
}
/** 当前锤子档位能否开采该大小的矿石 */
export function canMineSize(tier: number, size: number): boolean {
  return (tier | 0) >= hammerTierForSize(size);
}
/** 某锤子档位最高能开采的矿石大小（1..4） */
export function maxMineSize(tier: number): number {
  return Math.max(1, Math.min(ROCK_SIZES, (tier | 0) + 1));
}

/** 某块石头的大小（1..4）：越往深层，大矿石出现概率越高（确定性哈希） */
export function rockSizeAt(mine: MineId, floor: number, tx: number, ty: number): number {
  const maxFloor = MINES[mine].floors - 1;
  const d = maxFloor <= 0 ? 0 : Math.max(0, Math.min(1, (floor - 1) / maxFloor));
  // 表层：小 72% / 中 22% / 大 5.5% / 巨型 0.5%；最深层：小 15% / 中 30% / 大 31% / 巨型 24%
  const p1 = 0.72 - 0.57 * d;
  const p2 = 0.22 + 0.08 * d;
  const p3 = 0.055 + 0.255 * d;
  const r = (hash2(tx, ty, floor * 173 + (mine === "spring" ? 23 : 47)) % 10000) / 10000;
  if (r < p1) return 1;
  if (r < p1 + p2) return 2;
  if (r < p1 + p2 + p3) return 3;
  return 4;
}

/** 低级矿：小矿石只会出这些 */
export const LOW_ORES = ["ore_copper", "ore_iron"];
/** 高级矿：只有中 / 大 / 巨型矿石才有概率出 */
export const HIGH_ORES = ["ore_silver", "ore_gold", "ore_mithril", "gem_diamond", "gem_ruby", "gem_emerald"];
export function isHighOre(id: string): boolean { return HIGH_ORES.indexOf(id) >= 0; }

/** 高级矿权重表（按矿洞 / 深度；0 权重 = 该层还不出） */
export function oreTable(mine: MineId, floor: number): OreEntry[] {
  if (mine === "spring") {
    return [
      { id: "ore_silver", weight: floor >= 2 ? 6 + floor * 0.8 : 0 },
      { id: "ore_gold", weight: floor >= 4 ? 1 + floor * 0.6 : 0 },
      { id: "ore_mithril", weight: floor >= 10 ? 1 + Math.floor(floor / 3) : 0 },
      { id: "gem_diamond", weight: floor >= 12 ? 1 : 0 },
    ];
  }
  return [
    { id: "ore_silver", weight: 24 },
    { id: "ore_gold", weight: 18 },
    { id: "ore_mithril", weight: 8 + floor * 0.8 },
    { id: "gem_diamond", weight: 3 + Math.floor(floor * 0.3) },
    { id: "gem_ruby", weight: floor >= 3 ? 4 + Math.floor(floor * 0.3) : 0 },
    { id: "gem_emerald", weight: floor >= 3 ? 4 + Math.floor(floor * 0.3) : 0 },
  ];
}

/** 大矿石出高级矿的概率（大小 1..4；小矿石为 0） */
export function highOreChance(size: number, floor: number): number {
  if (size <= 1) return 0;
  const base = size === 2 ? 0.3 : size === 3 ? 0.55 : 0.8;
  return Math.min(0.95, base + Math.min(0.1, Math.max(0, floor) * 0.005));
}

/** 砸开某块石头会掉什么矿（null = 只有碎石）；size 省略时按位置计算矿石大小 */
export function rollOre(mine: MineId, floor: number, tx: number, ty: number, size?: number): string | null {
  const sz = Math.max(1, Math.min(ROCK_SIZES, size ?? rockSizeAt(mine, floor, tx, ty)));
  const h = hash2(tx, ty, floor * 197 + (mine === "spring" ? 5 : 61)) % 1000;
  const r = h / 1000;
  const lowRoll = (hash2(tx, ty, floor * 313 + 19) % 1000) / 1000;
  const lowPick = () => (lowRoll < 0.12 ? null : lowRoll < 0.6 ? "ore_copper" : "ore_iron");
  if (sz <= 1) return lowPick(); // 小矿石：只出低级矿，也可能只有碎石
  const hi = highOreChance(sz, floor);
  if (r < hi) {
    const table = oreTable(mine, floor).filter((e) => e.weight > 0);
    const total = table.reduce((a, b) => a + b.weight, 0);
    if (total > 0) {
      let x = (r / hi) * total;
      for (const e of table) { x -= e.weight; if (x < 0) return e.id; }
      return table[table.length - 1].id;
    }
  }
  return lowPick();
}

/** 湖矿深处带诅咒工具的石头：返回「理论上的」诅咒工具 id（不看存档） */
export function cursedCandidate(mine: MineId, floor: number, tx: number, ty: number): string | null {
  if (mine !== "lake" || floor < 4) return null;
  const h = hash2(tx, ty, floor * 71 + 29);
  if (h % 100 >= 16) return null;
  return CURSED_IDS[(h >>> 8) % CURSED_IDS.length];
}

/** 生成一层的 MapDef（每次调用返回新对象，maps.ts 会缓存成 MapRT） */
export function buildMineDef(mine: MineId, floor: number): MapDef {
  const w = MINE_W, h = MINE_H;
  const tiles: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    // "m" = 矿洞专用的泥土 / 沙土地面（由 drawWorld 绘成带碎石纹理的暗土色，不再复用地砖）
    for (let x = 0; x < w; x++) row += (x === 0 || x === w - 1 || y === 0 || y === h - 1) ? "#" : "m";
    tiles.push(row);
  }
  const objs: MapObjDef[] = [];
  // 上来的梯子（返回上一层 / 出矿）
  objs.push({ s: "mine_up", x: MINE_UP_TILE.tx * 16, y: MINE_UP_TILE.ty * 16 - 6, hit: [MINE_UP_TILE.tx * 16, MINE_UP_TILE.ty * 16 + 2, 16, 26], inter: { t: "mineUp" } });
  // 下一层的梯子
  objs.push({ s: "mine_down", x: MINE_DOWN_TILE.tx * 16, y: MINE_DOWN_TILE.ty * 16, hit: [MINE_DOWN_TILE.tx * 16, MINE_DOWN_TILE.ty * 16 + 2, 16, 28], inter: { t: "mineDown" } });
  // 石头（含矿石）
  const berry = berryRock(mine, floor);
  for (const tx of ROCK_XS) {
    for (const ty of ROCK_YS) {
      const isBerry = !!berry && berry.tx === tx && berry.ty === ty;
      if (!isBerry && !rockPresent(mine, floor, tx, ty)) continue;
      const size = rockSizeAt(mine, floor, tx, ty);
      const px = ROCK_PX[size];
      const hit: [number, number, number, number] = size === 1 ? [tx * 16 + 1, ty * 16 + 4, 14, 12]
        : size === 2 ? [tx * 16, ty * 16 + 4, 16, 12]
        : size === 3 ? [tx * 16 - 2, ty * 16 + 2, 20, 14]
        : [tx * 16 - 4, ty * 16 + 1, 24, 15];
      objs.push({
        s: ROCK_SPRITES[size - 1], x: tx * 16 + 8 - Math.floor(px / 2), y: ty * 16 + 16 - px,
        hit,
        inter: { t: "mineRock", k: rockKey(tx, ty) },
      });
    }
  }
  return {
    id: mineMapId(mine, floor),
    name: `${MINES[mine].name} ${floor}层`,
    w, h, tiles, objs, warps: [], indoor: true,
  };
}
