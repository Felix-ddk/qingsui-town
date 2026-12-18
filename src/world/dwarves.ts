// M5 小矮人：好感、送礼、教做菜、帮忙浇水（纯函数）
import type { SaveData } from "../save";
import { DWARVES, DWARF_BY_ID, DWARF_AFF_MAX, DWARF_HELP_MIN, DwarfDef } from "../data/dwarves";
import { ITEMS } from "../data/items";
import { DWARF_RECIPES, RECIPE_BY_ID, dishItemId } from "../data/cooking";
import { GROUND_BY_SEASON } from "../data/forage";
import { FISH_DEFS, fishAvailable } from "../data/fishing";
import type { SeasonId } from "../data/crops";
import { tierOf } from "../data/tools";
import { learnRecipe } from "./cooking";

export interface DwarfState { a: number; t: number; g: number }

export function dwarfState(s: SaveData, id: string): DwarfState {
  let st = s.dwarves[id];
  if (!st) { st = { a: 0, t: 0, g: 0 }; s.dwarves[id] = st; }
  return st;
}

export function dwarfGiftKind(itemId: string): "love" | "like" | "meh" {
  const k = ITEMS[itemId]?.kind;
  if (k === "dish") return "love";
  if (k === "product" || k === "fish" || k === "crop") return "like";
  if (k === "ore") return "meh";
  return "meh";
}

const GREET = ["哟，是农场主啊！", "矮人屋欢迎你！", "来啦来啦，坐。"];
const CHAT = [
  "地里的活儿别一个人硬扛，我们七兄弟手脚快得很。",
  "矿洞里的石头看着硬，锤子抡圆了照样碎。",
  "听说山谷湖里藏着一尾锦鲤，谁钓到谁走运。",
  "我们最爱吃刚出锅的料理了。",
  "电视里周二有料理教室，记得看呀。",
];

export interface DwarfTalk {
  pages: string[];
  first: boolean;
  delta: number;
  a: number;
  learned?: string;
  unlockedHelp: boolean;
}

/** 找一位还没教过、可以教给玩家的矮人拿手菜 */
function nextDwarfRecipe(s: SaveData): string | null {
  for (const id of DWARF_RECIPES) if (!s.recipes.includes(id)) return id;
  return null;
}

export function talkDwarf(s: SaveData, id: string, today: number): DwarfTalk {
  const def = DWARF_BY_ID[id]; const st = dwarfState(s, id);
  const first = st.a === 0 && st.t === 0;
  const before = st.a;
  let delta = 0;
  if (st.t !== today) { st.t = today; delta = 2; st.a = Math.min(DWARF_AFF_MAX, st.a + delta); }
  const pages: string[] = [];
  if (first) pages.push(`「${def.name}」${GREET[(id.length + s.day) % GREET.length]}`, `「${def.name}」${def.motto}`);
  else pages.push(`「${def.name}」${CHAT[(s.day + st.a + id.length) % CHAT.length]}`);
  let learned: string | undefined;
  // 好感 20 起：每聊一次都有机会先学会一道拿手菜（共 4 道）
  if (st.a >= DWARF_HELP_MIN) {
    const r = nextDwarfRecipe(s);
    if (r && learnRecipe(s, r)) {
      learned = r;
      pages.push(`「${def.name}」你是真想做菜啊——来，我教你${RECIPE_BY_ID[r].name}！`);
    }
  }
  if (before < DWARF_HELP_MIN && st.a >= DWARF_HELP_MIN) pages.push("（小矮人愿意来帮你干活了——去矮人屋的告示牌前看看，七兄弟各有各的拿手活。）");
  return { pages, first, delta: st.a - before, a: st.a, learned, unlockedHelp: st.a >= DWARF_HELP_MIN };
}

export interface DwarfGift {
  kind: "love" | "like" | "meh";
  delta: number;
  a: number;
  once: boolean;
  pages: string[];
}

export function giftDwarf(s: SaveData, id: string, itemId: string, today: number): DwarfGift {
  const def = DWARF_BY_ID[id]; const st = dwarfState(s, id);
  const kind = dwarfGiftKind(itemId);
  const once = st.g === today;
  const before = st.a;
  const base = kind === "love" ? 8 : kind === "like" ? 5 : 2;
  if (!once) { st.g = today; st.a = Math.min(DWARF_AFF_MAX, st.a + base); }
  const itemName = ITEMS[itemId]?.name || "东西";
  const pages = kind === "love" ? [`「${def.name}」哇，${itemName}！这可是我做梦都想吃的，谢谢你！`]
    : kind === "like" ? [`「${def.name}」${itemName}呀，正合我们胃口，谢啦！`]
    : [`「${def.name}」${itemName}……嗯，心意我领了。`];
  if (once) pages.push("（今天已经送过礼了。）");
  else if (st.a !== before) pages.push(`（${def.name}的好感 +${st.a - before}）`);
  return { kind, delta: st.a - before, a: st.a, once, pages };
}

export function canAskHelp(s: SaveData, id: string): { ok: boolean; reason?: "bad" | "aff" } {
  if (!DWARF_BY_ID[id]) return { ok: false, reason: "bad" };
  const st = dwarfState(s, id);
  if (st.a < DWARF_HELP_MIN) return { ok: false, reason: "aff" };
  return { ok: true };
}

/** 请某位矮人明天来帮忙浇水（只记下请求，次日清晨生效） */
export function requestHelp(s: SaveData, id: string, today: number): { ok: boolean; reason?: "bad" | "aff" } {
  const c = canAskHelp(s, id);
  if (!c.ok) return { ok: false, reason: c.reason };
  s.dwarfHelp = id; s.dwarfHelpDay = today;
  return { ok: true };
}

/** 过夜结算时调用：如果昨天请了矮人，今天清晨田里自动浇过水 → 返回那位矮人 */
export function consumeHelp(s: SaveData, oldToday: number): DwarfDef | null {
  if (!s.dwarfHelp || s.dwarfHelpDay !== oldToday) return null;
  const def = DWARF_BY_ID[s.dwarfHelp] || null;
  s.dwarfHelp = ""; s.dwarfHelpDay = 0;
  return def;
}

export function dwarfAffOf(s: SaveData, id: string): number {
  return s.dwarves[id]?.a || 0;
}
export { DWARVES };


// =====================================================================
// v0.10.0：七兄弟各有一门拿手活——请谁帮忙，次日清晨就按谁的活计生效
// =====================================================================
export interface DwarfHelpPlan {
  id: string;
  title: string;
  /** 明早替你把田里的作物都浇一遍水（阿苗） */
  watered: boolean;
  /** 明早必定放晴（阿星） */
  sunny: boolean;
  /** 明早田里不长新杂物（阿星） */
  clearDebris: boolean;
  /** 明早牧场动物已喂饱（阿麦） */
  feedAnimals: boolean;
  /** 明早带回背包的物品（阿岩矿 / 阿松山货 / 阿火料理 / 阿泉鱼） */
  items: { id: string; n: number }[];
  /** 清晨小结里「小矮人『××』……」后面的效果描述 */
  text: string;
}

function pickWeighted<T>(list: [T, number][], rng: () => number): T {
  const total = list.reduce((a, b) => a + b[1], 0);
  let r = rng() * total;
  for (const [v, w] of list) { r -= w; if (r < 0) return v; }
  return list[list.length - 1][0];
}

/** 按请来的小矮人算出次日清晨的帮忙结果（纯函数；不改 SaveData，由 processNewDay 应用） */
export function planDwarfHelp(s: SaveData, id: string, season: SeasonId, rng: () => number): DwarfHelpPlan | null {
  const def = DWARF_BY_ID[id];
  if (!def) return null;
  const plan: DwarfHelpPlan = {
    id, title: def.helpTitle, watered: false, sunny: false, clearDebris: false, feedAnimals: false, items: [], text: "",
  };
  switch (id) {
    case "yan": {
      const tier = tierOf(s, "tool_hammer");
      const table: [string, number][] = tier <= 0
        ? [["ore_copper", 55], ["ore_iron", 40], ["ore_silver", 5]]
        : tier === 1
          ? [["ore_copper", 35], ["ore_iron", 45], ["ore_silver", 20]]
          : [["ore_copper", 20], ["ore_iron", 40], ["ore_silver", 28], ["ore_gold", 12]];
      const got: Record<string, number> = {};
      for (let i = 0; i < 2; i++) { const o = pickWeighted(table, rng); got[o] = (got[o] || 0) + 1; }
      plan.items = Object.keys(got).map((k) => ({ id: k, n: got[k] }));
      plan.text = "去矿洞敲了矿石：" + plan.items.map((it) => `${ITEMS[it.id]?.name || it.id}×${it.n}`).join("、");
      break;
    }
    case "song": {
      const pool = GROUND_BY_SEASON.grass[season] || GROUND_BY_SEASON.grass.spring;
      const n = rng() < 0.5 ? 2 : 3;
      const got: Record<string, number> = {};
      for (let i = 0; i < n; i++) { const it = pool[Math.floor(rng() * pool.length) % pool.length]; got[it] = (got[it] || 0) + 1; }
      plan.items = Object.keys(got).map((k) => ({ id: k, n: got[k] }));
      plan.text = "进山采来了：" + plan.items.map((it) => `${ITEMS[it.id]?.name || it.id}×${it.n}`).join("、");
      break;
    }
    case "miao":
      plan.watered = true;
      plan.text = "把田里的作物都浇了一遍水";
      break;
    case "huo": {
      const known = s.recipes.filter((r) => !!RECIPE_BY_ID[r]);
      const r = known.length ? known[Math.min(known.length - 1, Math.floor(rng() * known.length))] : "turnip_soup";
      const item = dishItemId(r);
      plan.items = [{ id: item, n: 1 }];
      plan.text = `下厨做了「${RECIPE_BY_ID[r]?.name || "料理"}」`;
      break;
    }
    case "quan": {
      const pool = FISH_DEFS.filter((f) => fishAvailable(f, season));
      const list: [string, number][] = (pool.length ? pool : FISH_DEFS).map((f) => [f.id, Math.max(1, f.weight)]);
      const n = rng() < 0.5 ? 1 : 2;
      const got: Record<string, number> = {};
      for (let i = 0; i < n; i++) { const it = pickWeighted(list, rng); got[it] = (got[it] || 0) + 1; }
      plan.items = Object.keys(got).map((k) => ({ id: k, n: got[k] }));
      plan.text = "去水边钓了鱼：" + plan.items.map((it) => `${ITEMS[it.id]?.name || it.id}×${it.n}`).join("、");
      break;
    }
    case "mai":
      plan.feedAnimals = true;
      plan.text = "替你喂饱了牧场里的动物（没耗筒仓饲料）";
      break;
    case "xing":
      plan.sunny = true; plan.clearDebris = true;
      plan.text = "守了一夜田，早上是个大晴天，田里也没长新杂物";
      break;
  }
  return plan;
}
