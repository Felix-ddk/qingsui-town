// M4 料理：厨具 / 配方 / 做菜 / 吃料理（纯函数，直接读写 SaveData）
import type { SaveData } from "../save";
import { ITEMS } from "../data/items";
import {
  RECIPES, RECIPE_BY_ID, UTENSILS, UTENSIL_BY_ID, RecipeDef, Ingredient, dishItemId,
} from "../data/cooking";

export function hasUtensil(s: SaveData, id: string): boolean {
  return s.utensils.includes(id);
}
export function addUtensil(s: SaveData, id: string): boolean {
  if (!UTENSIL_BY_ID[id] || s.utensils.includes(id)) return false;
  s.utensils.push(id);
  return true;
}
export function isRecipeKnown(s: SaveData, id: string): boolean {
  return s.recipes.includes(id);
}
export function learnRecipe(s: SaveData, id: string): boolean {
  if (!RECIPE_BY_ID[id] || s.recipes.includes(id)) return false;
  s.recipes.push(id);
  return true;
}

function countItem(s: SaveData, id: string): number {
  let n = 0;
  for (let i = 0; i < s.bagSize; i++) { const sl = s.bag[i]; if (sl && sl.id === id) n += sl.n; }
  return n;
}
function countFish(s: SaveData): number {
  let n = 0;
  for (let i = 0; i < s.bagSize; i++) {
    const sl = s.bag[i];
    if (sl && ITEMS[sl.id]?.kind === "fish") n += sl.n;
  }
  return n;
}

export function ingredientHave(s: SaveData, ing: Ingredient): number {
  return ing.any === "fish" ? countFish(s) : countItem(s, ing.id!);
}

export function ingredientName(ing: Ingredient): string {
  if (ing.any === "fish") return "任意鱼";
  return ITEMS[ing.id!]?.name || ing.id!;
}

export type CookFail = "bad" | "unknown" | "utensil" | "missing" | "count" | "bagFull" | "full";

/** 现有食材最多能做出多少份（同时封顶 99 份） */
export function maxCookBatch(s: SaveData, recipeId: string): number {
  const r = RECIPE_BY_ID[recipeId];
  if (!r) return 0;
  let m = 99;
  for (const ing of r.ingredients) {
    const have = ingredientHave(s, ing);
    m = Math.min(m, Math.floor(have / ing.n));
  }
  return Math.max(0, m);
}

export function canCook(s: SaveData, recipeId: string): { ok: boolean; reason?: CookFail; missing?: string[] } {
  const r = RECIPE_BY_ID[recipeId];
  if (!r) return { ok: false, reason: "bad" };
  if (!isRecipeKnown(s, recipeId)) return { ok: false, reason: "unknown" };
  if (!hasUtensil(s, r.utensil)) return { ok: false, reason: "utensil" };
  const missing: string[] = [];
  for (const ing of r.ingredients) if (ingredientHave(s, ing) < ing.n) missing.push(ingredientName(ing));
  if (missing.length) return { ok: false, reason: "missing", missing };
  return { ok: true };
}

/** 做菜：n 份一起做（默认 1，上限 99）；食材按份数成倍消耗，料理堆进同一格 */
export function cook(s: SaveData, recipeId: string, n = 1): { ok: boolean; reason?: CookFail; missing?: string[]; item?: string; n?: number } {
  const cnt = Math.max(1, Math.min(99, Math.floor(n)));
  const c = canCook(s, recipeId);
  if (!c.ok) return { ok: false, reason: c.reason, missing: c.missing };
  if (maxCookBatch(s, recipeId) < cnt) return { ok: false, reason: "count" };
  const r = RECIPE_BY_ID[recipeId];
  const snapshot = JSON.parse(JSON.stringify(s.bag));
  // 扣食材
  for (const ing of r.ingredients) {
    let need = ing.n * cnt;
    for (let i = 0; i < s.bagSize && need > 0; i++) {
      const sl = s.bag[i];
      if (!sl) continue;
      const match = ing.any === "fish" ? ITEMS[sl.id]?.kind === "fish" : sl.id === ing.id;
      if (!match) continue;
      const take = Math.min(need, sl.n);
      sl.n -= take; need -= take;
      if (sl.n <= 0) s.bag[i] = null;
    }
  }
  const dishId = dishItemId(r.id);
  // 放进背包（同类料理可堆叠）
  let placed = false;
  for (let i = 0; i < s.bagSize; i++) { const sl = s.bag[i]; if (sl && sl.id === dishId) { sl.n += cnt; placed = true; break; } }
  if (!placed) for (let i = 0; i < s.bagSize; i++) if (!s.bag[i]) { s.bag[i] = { id: dishId, n: cnt }; placed = true; break; }
  if (!placed) {
    s.bag = snapshot;
    return { ok: false, reason: "bagFull" };
  }
  s.collection[dishId] = (s.collection[dishId] || 0) + cnt;
  return { ok: true, item: dishId, n: cnt };
}

/** 从背包里吃掉一份料理：恢复体力并消耗一份 */
export function eatDish(s: SaveData, bagIdx: number): { ok: boolean; reason?: "none" | "notDish" | "full"; stamina?: number; name?: string } {
  const sl = s.bag[bagIdx];
  if (!sl) return { ok: false, reason: "none" };
  const d = ITEMS[sl.id];
  if (!d || d.kind !== "dish") return { ok: false, reason: "notDish" };
  if (s.stamina >= s.maxStamina) return { ok: false, reason: "full" };
  const gain = d.stamina || 0;
  s.stamina = Math.min(s.maxStamina, s.stamina + gain);
  sl.n -= 1; if (sl.n <= 0) s.bag[bagIdx] = null;
  return { ok: true, stamina: gain, name: d.name };
}

export function recipesByUtensil(u: string): RecipeDef[] {
  return RECIPES.filter((r) => r.utensil === u);
}
export function utensilName(id: string): string {
  return UTENSIL_BY_ID[id]?.name || id;
}
export { UTENSILS, RECIPES };
