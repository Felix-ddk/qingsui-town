// 采集物：草地 / 沙滩的每日随机刷新，以及树上的水果和蜂蜜。
import type { SeasonId } from "./crops";

export type ForageKind = "ground" | "tree" | "honey";
export type ForageHabitat = "grass" | "sand";

export interface ForageDef {
  id: string;
  name: string;
  price: number;
  habitat: ForageHabitat;
  seasons?: SeasonId[];
  desc: string;
}

export const FORAGE_DEFS: ForageDef[] = [
  { id: "forage_berry", name: "野莓", price: 35, habitat: "grass", seasons: ["spring", "summer"], desc: "草丛里甜中带酸的野莓，可以卖钱，也能当礼物。" },
  { id: "forage_herb", name: "青穗草", price: 30, habitat: "grass", seasons: ["spring", "summer", "autumn"], desc: "带着清香的野草，镇上的收购价不错。" },
  { id: "forage_mushroom", name: "山菇", price: 45, habitat: "grass", seasons: ["summer", "autumn"], desc: "雨后的草地里冒出来的山菇，炖汤很鲜。" },
  { id: "forage_shell", name: "海贝", price: 40, habitat: "sand", desc: "青穗湾沙滩上被浪冲上来的贝壳，花纹很漂亮。" },
  { id: "forage_seaweed", name: "海菜", price: 30, habitat: "sand", desc: "沙滩边捡到的海菜，晒干后可以卖钱。" },
];

export const FORAGE_BY_ID: Record<string, ForageDef> = {};
for (const f of FORAGE_DEFS) FORAGE_BY_ID[f.id] = f;

export interface ForageNode {
  key: string;
  mapId: string;
  kind: ForageKind;
  itemId: string;
  x: number;
  y: number;
}

export interface ForageAnchorDef {
  key: string;
  mapId: string;
  kind: "tree" | "honey";
  /** 与地图里树对象的碰撞框一致，用于面朝树按确认交互 */
  hit: [number, number, number, number];
  /** 多个精灵锚点（16×16 图标的左上角），让果子/蜂巢看起来长在树冠上 */
  spots: [number, number][];
  chance: number;
}

/** 树上的采集点：有些树结果，有些树挂着野蜂巢。 */
export const FORAGE_ANCHORS: ForageAnchorDef[] = [
  { key: "farm_fruit", mapId: "farm", kind: "tree", hit: [36, 454, 58, 24], spots: [[36, 412], [62, 420], [50, 438]], chance: 0.62 },
  { key: "farm_hive", mapId: "farm", kind: "honey", hit: [442, 440, 40, 18], spots: [[446, 414], [462, 422]], chance: 0.58 },
  // v0.12.0：米露家挪到南街第二排后，果树改挂到第二排东侧那棵小树上（原位置被住宅占了）
  { key: "town_fruit", mapId: "town", kind: "tree", hit: [690, 362, 40, 20], spots: [[690, 334], [710, 342]], chance: 0.62 },
  { key: "town_hive", mapId: "town", kind: "honey", hit: [522, 252, 58, 24], spots: [[526, 220], [552, 228], [540, 240]], chance: 0.58 },
  { key: "valley_fruit", mapId: "valley", kind: "tree", hit: [152, 332, 40, 18], spots: [[152, 304], [172, 312]], chance: 0.62 },
  { key: "valley_hive", mapId: "valley", kind: "honey", hit: [510, 30, 58, 26], spots: [[514, 5], [540, 11], [528, 22]], chance: 0.58 },
];

export const FORAGE_ANCHOR_BY_KEY: Record<string, ForageAnchorDef> = {};
for (const a of FORAGE_ANCHORS) FORAGE_ANCHOR_BY_KEY[a.key] = a;

export const GROUND_SPAWN_COUNTS: Record<string, number> = { farm: 4, town: 4, beach: 5, valley: 4 };

export const FRUIT_BY_SEASON: Record<SeasonId, string[]> = {
  spring: ["fruit_apple", "fruit_pear"],
  summer: ["fruit_peach", "fruit_apple", "fruit_pear"],
  autumn: ["fruit_apple", "fruit_pear", "fruit_peach"],
  winter: ["fruit_pear", "fruit_apple"],
};

export const GROUND_BY_SEASON: Record<ForageHabitat, Record<SeasonId, string[]>> = {
  grass: {
    spring: ["forage_berry", "forage_herb"],
    summer: ["forage_berry", "forage_herb", "forage_mushroom"],
    autumn: ["forage_herb", "forage_mushroom"],
    winter: ["forage_herb"],
  },
  sand: {
    spring: ["forage_shell", "forage_seaweed"],
    summer: ["forage_shell", "forage_seaweed"],
    autumn: ["forage_shell", "forage_seaweed"],
    winter: ["forage_shell", "forage_seaweed"],
  },
};
