// 工具等级表：铜 → 银 → 金 → 秘银（铁匠铺升级）
// 每一档的体力消耗递减（秘银不耗体力），洒水壶容量递增。

export const TOOL_TIERS = ["铜", "银", "金", "秘银"] as const;
export const MAX_TIER = TOOL_TIERS.length - 1;

/** 各工具每一档的体力消耗：[铜, 银, 金, 秘银] */
export const TOOL_COST: Record<string, number[]> = {
  tool_hoe:    [2, 1, 1, 0],
  tool_can:    [2, 1, 1, 0],
  tool_axe:    [2, 1, 1, 0],
  tool_hammer: [2, 1, 1, 0],
  tool_sickle: [1, 1, 1, 0],
};

/** 升到「银 / 金 / 秘银」各需多少 G（下标 = 目标档位） */
export const UPGRADE_COST = [0, 1000, 2500, 5000];

/** 洒水壶各档容量：[铜, 银, 金, 秘银] */
export const CAN_CAP = [30, 40, 50, 60];

/** 升级收益说明（铁匠铺列表展示） */
export const TIER_PERK: Record<string, string> = {
  tool_hoe: "翻地耗体力",
  tool_can: "浇水耗体力 / 水壶容量",
  tool_axe: "砍枯枝耗体力",
  tool_hammer: "敲石块耗体力",
  tool_sickle: "割杂草耗体力",
};

export function tierOf(s: { toolTier?: Record<string, number> } | null | undefined, id: string): number {
  const t = s && s.toolTier ? s.toolTier[id] : 0;
  return Math.max(0, Math.min(MAX_TIER, t | 0));
}
export function toolCostAt(tier: number, id: string): number {
  const arr = TOOL_COST[id];
  return arr ? arr[Math.max(0, Math.min(MAX_TIER, tier))] : 1;
}
export function canCapAt(tier: number): number {
  return CAN_CAP[Math.max(0, Math.min(MAX_TIER, tier))];
}
export function tierName(tier: number): string {
  return TOOL_TIERS[Math.max(0, Math.min(MAX_TIER, tier))];
}
/** 「银锄头」这类带档位的名字 */
export function tieredName(baseName: string, tier: number): string {
  return tierName(tier) + baseName;
}
/** 该工具在当前档位下的效果描述 */
export function tierEffect(id: string, tier: number): string {
  const cost = toolCostAt(tier, id);
  const c = cost === 0 ? "不耗体力" : `耗体力 ${cost}`;
  return id === "tool_can" ? `${c} · 容量 ${canCapAt(tier)}` : c;
}
