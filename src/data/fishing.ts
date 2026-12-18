// M4 钓鱼：鱼种表（原创鱼名，按钓点 / 季节分布）
import type { SeasonId } from "./crops";

export type FishSpot = "pond" | "sea" | "lake";

export interface FishDef {
  id: string;        // 也是物品 id
  name: string;
  price: number;
  weight: number;    // 钓到概率权重（越大越常见）
  spots: FishSpot[];
  /** 省略 = 四季都有 */
  seasons?: SeasonId[];
  size: string;      // 手感描述（图鉴里展示）
  desc: string;
}

export const SPOT_NAMES: Record<FishSpot, string> = { pond: "农场池塘", sea: "青穗湾海面", lake: "山谷湖" };

export const FISH_DEFS: FishDef[] = [
  // ---- 农场池塘 ----
  { id: "fish_crucian", name: "草鱼", price: 40, weight: 34, spots: ["pond"], size: "巴掌大", desc: "池塘里最常见的鱼，炖汤最鲜。" },
  { id: "fish_carp", name: "鲤鱼", price: 80, weight: 24, spots: ["pond"], size: "一尺来长", desc: "鳞片金红，在池塘里自在地游。" },
  { id: "fish_loach", name: "泥鳅", price: 60, weight: 18, spots: ["pond"], seasons: ["summer", "autumn"], size: "手指长", desc: "滑溜溜的，喜欢钻在池底的泥里。" },
  { id: "fish_catfish", name: "鲶鱼", price: 150, weight: 11, spots: ["pond"], seasons: ["summer"], size: "胖乎乎", desc: "长着胡须的夜行鱼，夏天最活跃。" },
  { id: "fish_eel", name: "河鳗", price: 220, weight: 7, spots: ["pond"], seasons: ["summer", "autumn"], size: "细长", desc: "身子细长有力，钓上来时扭个不停。" },
  // ---- 山谷湖 ----
  { id: "fish_trout", name: "虹鳟", price: 110, weight: 24, spots: ["lake"], size: "肥美", desc: "侧线泛着彩虹色，喜欢清凉的湖水。" },
  { id: "fish_salmon", name: "鲑鱼", price: 180, weight: 13, spots: ["lake"], seasons: ["autumn"], size: "健壮", desc: "秋天逆流而上，是湖里最有劲儿的鱼。" },
  { id: "fish_sturgeon", name: "鲟鱼", price: 320, weight: 6, spots: ["lake"], seasons: ["winter"], size: "很大", desc: "古老的鱼种，寒冬里仍旧慢条斯理。" },
  { id: "fish_legend", name: "青穗锦鲤", price: 1500, weight: 1, spots: ["lake"], size: "传说级", desc: "传闻只在风调雨顺之年现身的神秘锦鲤。" },
  // ---- 青穗湾 ----
  { id: "fish_sardine", name: "沙丁鱼", price: 50, weight: 30, spots: ["sea"], size: "小巧", desc: "成群结队的小鱼，一网下去银光闪闪。" },
  { id: "fish_mackerel", name: "鲭鱼", price: 90, weight: 22, spots: ["sea"], seasons: ["spring", "summer"], size: "流线型", desc: "背上带着青黑色花纹，游得飞快。" },
  { id: "fish_seabream", name: "鲷鱼", price: 160, weight: 12, spots: ["sea"], seasons: ["spring", "autumn"], size: "喜庆", desc: "红艳艳的鲷鱼，镇上的宴席少不了它。" },
  { id: "fish_squid", name: "鱿鱼", price: 130, weight: 11, spots: ["sea"], seasons: ["summer"], size: "软乎乎", desc: "夜里会游到岸边，被灯光一照就发呆。" },
  { id: "fish_tuna", name: "金枪鱼", price: 300, weight: 6, spots: ["sea"], seasons: ["summer", "autumn"], size: "大块头", desc: "力气大得惊人，拉上岸要费一番功夫。" },
  { id: "fish_puffer", name: "河豚", price: 260, weight: 6, spots: ["sea"], seasons: ["winter"], size: "圆鼓鼓", desc: "一受惊就鼓成小球，处理时要格外小心。" },
];

export const FISH_BY_ID: Record<string, FishDef> = {};
for (const f of FISH_DEFS) FISH_BY_ID[f.id] = f;

export function fishAvailable(f: FishDef, season: SeasonId): boolean {
  return !f.seasons || f.seasons.includes(season);
}
