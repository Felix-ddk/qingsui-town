import { CROPS, SeasonId } from "../data/crops";

export type DebrisType = "weed" | "branch" | "stone";
export interface CropState { id: string; growth: number }
/** idle：已开垦但没有作物的连续天数；到 IDLE_RESTORE_DAYS 天就长回草地（恢复未开垦） */
export interface TileState { watered: boolean; crop: CropState | null; idle?: number }
/** 已开垦的空地连续多少天不种东西会恢复成未开垦 */
export const IDLE_RESTORE_DAYS = 5;
export interface FarmState {
  tiles: Record<string, TileState>;
  debris: Record<string, DebrisType>;
}
export interface FieldRect { x0: number; y0: number; x1: number; y1: number } // 含端点，单位=格

export const tkey = (tx: number, ty: number) => tx + "," + ty;

export function newFarm(): FarmState {
  return { tiles: {}, debris: {} };
}

export function cloneFarm(f: FarmState): FarmState {
  return JSON.parse(JSON.stringify(f));
}

export function cropMature(crop: CropState): boolean {
  const d = CROPS[crop.id];
  return !!d && crop.growth >= d.days;
}

export type CropStage = "seed" | "s1" | "s2" | "mature";
export function cropStage(crop: CropState): CropStage {
  const d = CROPS[crop.id];
  if (!d) return "seed";
  if (crop.growth >= d.days) return "mature";
  if (crop.growth <= 0) return "seed";
  return crop.growth / d.days < 0.34 ? "s1" : "s2";
}

export function inField(field: FieldRect, tx: number, ty: number): boolean {
  return tx >= field.x0 && tx <= field.x1 && ty >= field.y0 && ty <= field.y1;
}

export function tileAt(farm: FarmState, tx: number, ty: number): TileState | undefined {
  return farm.tiles[tkey(tx, ty)];
}

/** 锄地：必须没有杂物且未开垦 */
export function tillTile(farm: FarmState, tx: number, ty: number): boolean {
  const k = tkey(tx, ty);
  if (farm.debris[k] || farm.tiles[k]) return false;
  farm.tiles[k] = { watered: false, crop: null, idle: 0 };
  return true;
}

/** 清理杂物，工具必须匹配 */
export function clearDebris(farm: FarmState, tx: number, ty: number, tool: "tool_hoe" | "tool_can" | "tool_axe" | "tool_hammer" | "tool_sickle"): { ok: boolean; what?: DebrisType } {
  const k = tkey(tx, ty);
  const d = farm.debris[k];
  if (!d) return { ok: false };
  const need: Record<DebrisType, string> = { weed: "tool_sickle", branch: "tool_axe", stone: "tool_hammer" };
  if (need[d] !== tool) return { ok: false, what: d };
  delete farm.debris[k];
  return { ok: true, what: d };
}

/** 播种：必须已开垦、无作物、当季作物 */
export function plantSeed(farm: FarmState, tx: number, ty: number, cropId: string, season: SeasonId): { ok: boolean; reason?: string } {
  const t = farm.tiles[tkey(tx, ty)];
  if (!t) return { ok: false, reason: "untilled" };
  if (t.crop) return { ok: false, reason: "occupied" };
  const d = CROPS[cropId];
  if (!d) return { ok: false, reason: "bad" };
  if (d.season !== season) return { ok: false, reason: "season" };
  t.crop = { id: cropId, growth: 0 };
  t.idle = 0;
  return { ok: true };
}

export function waterTile(farm: FarmState, tx: number, ty: number): boolean {
  const t = farm.tiles[tkey(tx, ty)];
  if (!t) return false;
  t.watered = true;
  return true;
}

/** 收获：成熟才可收；再生作物收后回到 (days - regrow) 重新生长 */
export function harvestTile(farm: FarmState, tx: number, ty: number): { ok: boolean; cropId?: string; regrow?: boolean } {
  const t = farm.tiles[tkey(tx, ty)];
  if (!t || !t.crop) return { ok: false };
  const d = CROPS[t.crop.id];
  if (!d || t.crop.growth < d.days) return { ok: false };
  const cropId = t.crop.id;
  if (d.regrow > 0) {
    t.crop.growth = d.days - d.regrow;
    return { ok: true, cropId, regrow: true };
  }
  t.crop = null;
  t.idle = 0;
  return { ok: true, cropId, regrow: false };
}

/**
 * 过夜生长：下雨自动浇湿；浇过水的作物成长 +1；换季时非当季作物枯死。
 * v0.11.0：空着的已开垦田连续 IDLE_RESTORE_DAYS（5）天不种东西，就会长回草地、恢复成未开垦（restored 计数）。
 */
export function advanceDay(farm: FarmState, newSeason: SeasonId, seasonChanged: boolean, rained: boolean): { grown: number; removed: number; restored: number } {
  let grown = 0, removed = 0, restored = 0;
  for (const k of Object.keys(farm.tiles)) {
    const t = farm.tiles[k];
    if (rained) t.watered = true;
  }
  for (const k of Object.keys(farm.tiles)) {
    const t = farm.tiles[k];
    if (t.crop) {
      const d = CROPS[t.crop.id];
      if (!d) { continue; }
      t.idle = 0;
      if (t.watered && t.crop.growth < d.days) {
        t.crop.growth += 1;
        grown++;
      }
      t.watered = false;
      if (seasonChanged && d.season !== newSeason) {
        t.crop = null;
        removed++;
      }
    } else {
      t.watered = false;
      t.idle = (t.idle || 0) + 1;
      if (t.idle >= IDLE_RESTORE_DAYS) {
        delete farm.tiles[k];
        restored++;
      }
    }
  }
  return { grown, removed, restored };
}

/** 每日随机长出杂物：只落在未开垦且无杂物、无作物的格子 */
export function spawnDebris(farm: FarmState, rng: () => number, field: FieldRect, count: number, cap = 48): number {
  let added = 0;
  const total = field.x1 - field.x0 + 1;
  const totalY = field.y1 - field.y0 + 1;
  for (let i = 0; i < count; i++) {
    if (Object.keys(farm.debris).length >= cap) break;
    const tx = field.x0 + Math.floor(rng() * total);
    const ty = field.y0 + Math.floor(rng() * totalY);
    const k = tkey(tx, ty);
    if (farm.tiles[k] || farm.debris[k]) continue;
    const r = rng();
    farm.debris[k] = r < 0.5 ? "weed" : r < 0.78 ? "branch" : "stone";
    added++;
  }
  return added;
}

export function debrisToolHint(d: DebrisType): string {
  return d === "weed" ? "杂草用镰刀割掉" : d === "branch" ? "枯枝用斧头砍掉" : "石块用锤子敲碎";
}
