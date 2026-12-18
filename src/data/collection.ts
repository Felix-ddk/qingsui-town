// M5 收藏图鉴：分类来自物品表的 kind（鱼 / 矿 / 料理 / 采集 / 珍宝）
import { ITEMS, ItemDef } from "./items";
import type { SaveData } from "../save";

export type CollectionCat = "fish" | "ore" | "dish" | "forage" | "treasure";

export interface CollectionCatDef { key: CollectionCat; name: string; hint: string }

export const COLLECTION_CATS: CollectionCatDef[] = [
  { key: "fish", name: "鱼类", hint: "在池塘、山谷湖和青穗湾垂钓获得" },
  { key: "ore", name: "矿石", hint: "在泉矿和湖矿敲开矿石获得" },
  { key: "dish", name: "料理", hint: "在自家厨房用厨具和食材做出" },
  { key: "forage", name: "采集", hint: "草地、沙滩与树上的季节馈赠，每天清晨会刷新" },
  { key: "treasure", name: "珍宝", hint: "节日、女神、河童与矿洞的珍贵纪念" },
];

const CAT_ORDER = ["fish", "ore", "dish", "forage", "treasure"];

export function itemsInCollection(cat: CollectionCat): ItemDef[] {
  return Object.keys(ITEMS).map((k) => ITEMS[k]).filter((d) => {
    if (cat === "treasure") return d.kind === "treasure" || d.kind === "cursed";
    return d.kind === cat;
  });
}

export function collectionProgress(s: SaveData, cat: CollectionCat): { have: number; total: number } {
  const list = itemsInCollection(cat);
  const have = list.filter((d) => (s.collection[d.id] || 0) > 0).length;
  return { have, total: list.length };
}

export function collectionTotal(s: SaveData): { have: number; total: number } {
  let have = 0, total = 0;
  for (const c of COLLECTION_CATS) { const p = collectionProgress(s, c.key); have += p.have; total += p.total; }
  return { have, total };
}

export function noteCollected(s: SaveData, itemId: string, n = 1) {
  if (!ITEMS[itemId]) return;
  s.collection[itemId] = (s.collection[itemId] || 0) + n;
}

export { CAT_ORDER };
