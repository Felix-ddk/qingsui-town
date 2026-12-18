// M5 电视节目 / 电视购物（纯函数）
import type { SaveData } from "../save";
import { absDay } from "../save";
import { UTENSILS, RECIPES } from "../data/cooking";
import { ITEMS } from "../data/items";
import { WEATHER_NAMES } from "./day";

export interface TvProgram { title: string; pages: string[]; recipe?: string }

export function tvProgramFor(s: SaveData): TvProgram {
  const wd = (s.day - 1) % 7;
  if (wd === 1) {
    const next = RECIPES.find((r) => !s.recipes.includes(r.id));
    if (next) {
      const mats = next.ingredients.map((i) => `${i.any === "fish" ? "任意鱼" : ITEMS[i.id!]?.name || i.id}=${i.n}`).join("、");
      return {
        title: "料理教室",
        pages: [`电视里的厨师正在教一道家常菜——「${next.name}」。`, `材料：${mats}。需要厨具：${UTENSILS.find((u) => u.id === next.utensil)?.name}。`],
        recipe: next.id,
      };
    }
    return { title: "料理教室", pages: ["今天的料理教室在复习以前学过的菜。", "你已经是镇上的料理达人了。"] };
  }
  if (wd === 0) return { title: "农事讲座", pages: ["「浇水要浇透，下雨天可以偷个懒。」", "专家还说：换季前记得把当季的作物收完。"] };
  if (wd === 2) return { title: "镇上综艺", pages: ["哈哈哈！今晚的综艺请来了镇长的模仿秀。", "笑一笑，疲劳都少了几分。"] };
  if (wd === 3) return { title: "生活小常识", pages: ["「矿洞里的落石有影子，看到影子就快躲开。」", "「钓鱼要在指针晃到绿区时按 A。」"] };
  if (wd === 4) return { title: "电视气象站", pages: [`明天青穗小镇的天气：${WEATHER_NAMES[s.forecast]}。`, "出门前看一眼天气，农夫的好习惯。"] };
  if (wd === 5) return { title: "周末动画", pages: ["动画片里的主角带着伙伴们去冒险了。", "「只要不放弃，明天一定会更好！」"] };
  return { title: "星座占卜", pages: ["占卜师说：今天适合去矿洞碰碰运气。", "也别忘了给喜欢的人送点小礼物。"] };
}

export interface TvShopEntry { id: string; name: string; price: number; desc: string; icon: string; kind: "utensil" | "item" }

/** 今日电视购物货架：没买的厨具 + 蓝色羽毛（订过的正在路上就不再上架） */
export function tvShopEntries(s: SaveData): TvShopEntry[] {
  const out: TvShopEntry[] = [];
  for (const u of UTENSILS) {
    if (s.utensils.includes(u.id)) continue;
    if (s.tvOrders.some((o) => o.id === u.id)) continue;
    out.push({ id: u.id, name: u.name, price: u.price, desc: u.desc, icon: u.icon, kind: "utensil" });
  }
  if (!s.married && !s.tvOrders.some((o) => o.id === "blue_feather")) {
    out.push({ id: "blue_feather", name: "蓝色羽毛", price: 2000, icon: "blue_feather", kind: "item", desc: "青穗小镇的传统信物：送给知己，就能许下一生的约定。" });
  }
  return out;
}

export function placeTvOrder(s: SaveData, e: { id: string; price: number; kind: string }): { ok: boolean; reason?: "poor"; } {
  if (s.money < e.price) return { ok: false, reason: "poor" };
  s.money -= e.price;
  s.tvOrders.push({ id: e.id, n: 1, day: absDay(s) });
  return { ok: true };
}

/** 次日清晨结算未送到的电视购物包裹（放不下就留着明天再送） */
export function deliverTvOrders(s: SaveData): string[] {
  const today = absDay(s);
  const msgs: string[] = [];
  const rest: typeof s.tvOrders = [];
  for (const o of s.tvOrders) {
    if (o.day >= today) { rest.push(o); continue; }
    const u = UTENSILS.find((x) => x.id === o.id);
    if (u) {
      if (!s.utensils.includes(u.id)) s.utensils.push(u.id);
      msgs.push(`电视购物送来了「${u.name}」！`);
      continue;
    }
    // 普通物品（蓝色羽毛等）：优先叠放，其次找空格
    const def = ITEMS[o.id]; if (!def) continue;
    let need = o.n;
    for (let i = 0; i < s.bagSize && need > 0; i++) { const sl = s.bag[i]; if (sl && sl.id === o.id) { sl.n += need; need = 0; } }
    for (let i = 0; i < s.bagSize && need > 0; i++) if (!s.bag[i]) { s.bag[i] = { id: o.id, n: need }; need = 0; }
    if (need > 0) { rest.push({ ...o, n: need }); continue; }
    msgs.push(`电视购物送来了「${def.name}」！`);
  }
  s.tvOrders = rest;
  return msgs;
}
