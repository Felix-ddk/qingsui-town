// 铁匠铺 / 木匠铺 / 自家厨房：纯函数，直接读写 SaveData
import type { SaveData } from "../save";
import { TOOL_COST, MAX_TIER, UPGRADE_COST, tierOf, canCapAt, tierName, toolCostAt } from "../data/tools";
import { ROCK_NAMES } from "../data/mines";

export const EXPAND_COST = 3000;   // 农舍扩建（Lv1 → Lv2）
export const KITCHEN_COST = 2000;  // 厨房加建
export const EXPAND2_COST = 6000;  // 加建二楼（Lv2 → Lv3）
export const EXPAND3_COST = 12000; // 改造为别墅（Lv3 → Lv4）
export const SOUP_STAMINA = 25;    // 一碗热汤恢复的体力
export const HOUSE_MAX_LV = 4;

// ---------------- 铁匠铺：工具升级 ----------------
export interface UpgradeOffer { id: string; fromTier: number; toTier: number; cost: number }

/** 铁匠铺货架：尚未满级的工具 */
export function forgeOffers(s: SaveData): UpgradeOffer[] {
  const out: UpgradeOffer[] = [];
  for (const id of Object.keys(TOOL_COST)) {
    const cur = tierOf(s, id);
    if (cur >= MAX_TIER) continue;
    out.push({ id, fromTier: cur, toTier: cur + 1, cost: UPGRADE_COST[cur + 1] });
  }
  return out;
}

export function upgradeTool(s: SaveData, id: string): { ok: boolean; reason?: "bad" | "max" | "poor"; toTier?: number } {
  if (!(id in TOOL_COST)) return { ok: false, reason: "bad" };
  const cur = tierOf(s, id);
  if (cur >= MAX_TIER) return { ok: false, reason: "max" };
  const cost = UPGRADE_COST[cur + 1];
  if (s.money < cost) return { ok: false, reason: "poor" };
  s.money -= cost;
  s.toolTier[id] = cur + 1;
  if (id === "tool_can") s.water = canCapAt(cur + 1); // 水壶变大后顺手补满
  return { ok: true, toTier: cur + 1 };
}

/** 当前档位下的工具体力消耗（秘银为 0） */
export function costOfTool(s: SaveData, id: string): number {
  return toolCostAt(tierOf(s, id), id);
}
/** 当前洒水壶容量 */
export function canCapacity(s: SaveData): number {
  return canCapAt(tierOf(s, "tool_can"));
}
/** 铁匠铺条目的一句话说明 */
export function forgeDesc(s: SaveData, id: string, baseName: string): string {
  const cur = tierOf(s, id);
  if (cur >= MAX_TIER) return `${tierName(cur)}${baseName}已经是最高等级。`;
  const a = toolCostAt(cur, id), b = toolCostAt(cur + 1, id);
  const head = `${tierName(cur)}${baseName} → ${tierName(cur + 1)}${baseName}`;
  if (id === "tool_can") {
    return `${head}：耗体力 ${a}→${b}，水壶容量 ${canCapAt(cur)}→${canCapAt(cur + 1)} 格。`;
  }
  if (id === "tool_hammer") {
    return `${head}：耗体力 ${a}→${b === 0 ? "0（不耗体力）" : b}，可开采到${ROCK_NAMES[Math.min(ROCK_NAMES.length - 1, cur + 1)]}。`;
  }
  return `${head}：耗体力 ${a}→${b === 0 ? "0（不耗体力）" : b}。`;
}

// ---------------- 木匠铺：农舍扩建 / 厨房加建 / 二楼 / 别墅（鸡舍畜棚的扩大见 world/animals.ts） ----------------
export type BuildKind = "expand" | "kitchen" | "expand2" | "expand3";
export type BuildFail = "bad" | "owned" | "needExpand" | "needPrev" | "poor";

export function houseLvOf(s: Pick<SaveData, "houseLv">): number {
  return Math.max(1, Math.min(HOUSE_MAX_LV, Math.floor(s.houseLv || 1)));
}

export function buildOffer(s: SaveData, kind: BuildKind): { ok: boolean; reason?: BuildFail; cost: number } {
  const lv = houseLvOf(s);
  if (kind === "expand") {
    if (lv >= 2) return { ok: false, reason: "owned", cost: EXPAND_COST };
    return { ok: s.money >= EXPAND_COST, reason: s.money >= EXPAND_COST ? undefined : "poor", cost: EXPAND_COST };
  }
  if (kind === "kitchen") {
    if (lv < 2) return { ok: false, reason: "needExpand", cost: KITCHEN_COST };
    if (s.kitchen) return { ok: false, reason: "owned", cost: KITCHEN_COST };
    return { ok: s.money >= KITCHEN_COST, reason: s.money >= KITCHEN_COST ? undefined : "poor", cost: KITCHEN_COST };
  }
  if (kind === "expand2") {
    if (lv >= 3) return { ok: false, reason: "owned", cost: EXPAND2_COST };
    if (lv < 2) return { ok: false, reason: "needExpand", cost: EXPAND2_COST };
    return { ok: s.money >= EXPAND2_COST, reason: s.money >= EXPAND2_COST ? undefined : "poor", cost: EXPAND2_COST };
  }
  if (kind === "expand3") {
    if (lv >= 4) return { ok: false, reason: "owned", cost: EXPAND3_COST };
    if (lv < 3) return { ok: false, reason: "needPrev", cost: EXPAND3_COST };
    return { ok: s.money >= EXPAND3_COST, reason: s.money >= EXPAND3_COST ? undefined : "poor", cost: EXPAND3_COST };
  }
  return { ok: false, reason: "bad", cost: 0 };
}

export function build(s: SaveData, kind: BuildKind): { ok: boolean; reason?: BuildFail } {
  const o = buildOffer(s, kind);
  if (!o.ok) return { ok: false, reason: o.reason };
  s.money -= o.cost;
  if (kind === "expand") s.houseLv = 2;
  else if (kind === "expand2") s.houseLv = 3;
  else if (kind === "expand3") s.houseLv = 4;
  else {
    s.kitchen = true;
    // 厨房落成时附赠基础厨具：汤锅 + 菜刀（其余在电视购物买）
    for (const u of ["pot", "knife"]) if (!s.utensils.includes(u)) s.utensils.push(u);
  }
  return { ok: true };
}

/** 当前农舍对应的一楼室内地图 id（Lv1 小屋 / Lv2 扩建 / Lv3 带楼梯二楼小屋的一楼 / Lv4 带楼梯别墅的一楼；加建厨房后换带厨房的版本） */
export function houseMapId(s: Pick<SaveData, "houseLv" | "kitchen">): string {
  const lv = houseLvOf(s);
  if (lv === 1) return "house";
  const k = s.kitchen ? "_k" : "";
  if (lv === 2) return "house_big" + k;
  if (lv === 3) return "house_lv3" + k;
  return "house_villa" + k;
}

/** v0.12.0：Lv3/4 的二楼室内地图 id（卧室）；还没有加建二楼时返回 "" */
export function houseUpperMapId(s: Pick<SaveData, "houseLv">): string {
  const lv = houseLvOf(s);
  if (lv === 3) return "house_lv3_up";
  if (lv >= 4) return "house_villa_up";
  return "";
}

// ---------------- 自家厨房：每天一碗热汤 ----------------
export function cookSoup(s: SaveData, today: number): { ok: boolean; reason?: "noKitchen" | "done" | "noCrop" | "notHungry"; item?: string } {
  if (!s.kitchen) return { ok: false, reason: "noKitchen" };
  if (s.soupDay === today) return { ok: false, reason: "done" };
  if (s.stamina >= s.maxStamina) return { ok: false, reason: "notHungry" };
  let idx = -1;
  for (let i = 0; i < s.bagSize; i++) {
    const sl = s.bag[i];
    if (sl && sl.id.startsWith("crop_") && sl.n > 0) { idx = i; break; }
  }
  if (idx < 0) return { ok: false, reason: "noCrop" };
  const sl = s.bag[idx]!;
  const item = sl.id;
  sl.n -= 1;
  if (sl.n <= 0) s.bag[idx] = null;
  s.soupDay = today;
  s.stamina = Math.min(s.maxStamina, s.stamina + SOUP_STAMINA);
  return { ok: true, item };
}
