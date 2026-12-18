import { SeasonId, cropsOfSeason, CROPS, WEEK_NAMES } from "../data/crops";
import { ITEMS, isShippable } from "../data/items";
import { pad2 } from "../core/rng";

export type Weather = "sunny" | "rain" | "storm" | "snow" | "blizzard";
export const WEATHER_NAMES: Record<Weather, string> = {
  sunny: "晴天", rain: "雨天", storm: "台风", snow: "雪天", blizzard: "暴风雪",
};
export const WEATHER_ICON: Record<Weather, string> = {
  sunny: "w_sun", rain: "w_rain", storm: "w_storm", snow: "w_snow", blizzard: "w_snow",
};

export function rollWeather(season: SeasonId, r: number): Weather {
  if (season === "spring") return r < 0.28 ? "rain" : "sunny";
  if (season === "summer") return r < 0.1 ? "storm" : r < 0.26 ? "rain" : "sunny";
  if (season === "autumn") return r < 0.22 ? "rain" : "sunny";
  return r < 0.1 ? "blizzard" : r < 0.32 ? "snow" : "sunny";
}

export function isRainy(w: Weather): boolean {
  return w === "rain" || w === "storm";
}
/** 台风 / 暴风雪：出不了门 */
export function isBadOutdoor(w: Weather): boolean {
  return w === "storm" || w === "blizzard";
}

export const DAY_MINUTES = 1200; // 06:00 → 次日 02:00（26:00）
export interface TimeLight { r: number; g: number; b: number; a: number }
/**
 * 室外随时间变化的光照遮罩（纯函数，v0.9.0）：
 * 清晨天刚亮偏暗 → 上午到正午明亮（无遮罩）→ 傍晚转暗（暖色）→ 入夜很暗（深蓝，但仍能看清）。
 * 只作用于室外地图；室内 / 矿洞不受影响。
 */
export function timeLighting(minutes: number): TimeLight {
  const m = Math.max(0, Math.min(DAY_MINUTES, minutes));
  // [时间点（相对 06:00 的分钟）, r, g, b, 浓度]
  const keys: [number, number, number, number, number][] = [
    [0,    22, 24, 58, 0.40],   // 06:00 天刚亮，还比较暗
    [50,   30, 28, 50, 0.20],   // 06:50 渐渐亮起来
    [100,  0, 0, 0, 0],         // 07:40 大亮
    [600,  0, 0, 0, 0],         // 16:00 白天
    [660,  46, 24, 26, 0.18],   // 17:00 傍晚转暗（暖色）
    [720,  36, 20, 42, 0.36],   // 18:00 入夜
    [790,  12, 14, 42, 0.58],   // 19:10 天黑了
    [860,  6, 8, 30, 0.64],     // 20:20 深夜（很暗但还能看清）
    [DAY_MINUTES, 6, 8, 30, 0.64],
  ];
  if (m <= keys[0][0]) return { r: keys[0][1], g: keys[0][2], b: keys[0][3], a: keys[0][4] };
  for (let i = 1; i < keys.length; i++) {
    const k1 = keys[i];
    if (m <= k1[0]) {
      const k0 = keys[i - 1];
      const t = (m - k0[0]) / (k1[0] - k0[0]);
      return {
        r: Math.round(k0[1] + (k1[1] - k0[1]) * t),
        g: Math.round(k0[2] + (k1[2] - k0[2]) * t),
        b: Math.round(k0[3] + (k1[3] - k0[3]) * t),
        a: Math.round((k0[4] + (k1[4] - k0[4]) * t) * 1000) / 1000,
      };
    }
  }
  return { r: 0, g: 0, b: 0, a: 0 };
}

export const STORE_OPEN = 180;   // 09:00（相对 06:00 的分钟）
export const STORE_CLOSE = 660;  // 17:00

export function isStoreOpen(minutes: number, weekday: number): boolean {
  return weekday !== 2 && minutes >= STORE_OPEN && minutes < STORE_CLOSE;
}

export interface ShopInfo {
  key: string; name: string;
  open: number; close: number; // 相对 06:00 的分钟
  rest: number[];              // 休息的星期（0=周一）
  note?: string;
}
/** 全镇店铺营业表（门口 guard 与各店老板日程共用同一份时间） */
export const SHOPS: Record<string, ShopInfo> = {
  seed:      { key: "seed",      name: "种苗铺", open: 180, close: 660, rest: [2] },        // 9:00–17:00 周三休
  forge:     { key: "forge",     name: "铁匠铺", open: 180, close: 660, rest: [2] },        // 9:00–17:00 周三休
  carpenter: { key: "carpenter", name: "木匠铺", open: 180, close: 660, rest: [2] },        // 9:00–17:00 周三休
  clinic:    { key: "clinic",    name: "诊所",   open: 180, close: 720, rest: [0] },        // 9:00–18:00 周一休
  library:   { key: "library",   name: "图书馆", open: 180, close: 660, rest: [2] },        // 9:00–17:00 周三休
  church:    { key: "church",    name: "教堂",   open: 120, close: 720, rest: [] },         // 8:00–18:00
  inn:       { key: "inn",       name: "旅馆",   open: 180, close: 960, rest: [] },         // 9:00–22:00
};

export function isShopOpen(key: string, minutes: number, weekday: number): boolean {
  const s = SHOPS[key];
  if (!s) return true;
  if (s.rest.includes(weekday)) return false;
  return minutes >= s.open && minutes < s.close;
}

function minuteText(m: number): string {
  const t = (6 * 60 + m) % (24 * 60);
  return pad2(Math.floor(t / 60)) + ":" + pad2(t % 60);
}

/** 关门时的提示语：区分「今天休息」和「还没开门/已经打烊」 */
export function shopClosedText(key: string, minutes: number, weekday: number): string {
  const s = SHOPS[key];
  if (!s) return "现在进不去。";
  const hours = `营业时间 ${minuteText(s.open)}–${minuteText(s.close)}`;
  const restTxt = s.rest.length ? `，${s.rest.map((d) => WEEK_NAMES[d]).join("、")}休息` : "，全年无休";
  // 分两段写，避免自动折行把时间从中间截断
  if (s.rest.includes(weekday)) return `${s.name}今天休息。\n（${hours}${restTxt}）`;
  return `${s.name}现在没开门。\n（${hours}${restTxt}）`;
}

export function weekdayOf(day: number): number {
  return (day - 1) % 7;
}

export function clockText(minutes: number): string {
  const total = 6 * 60 + Math.floor(minutes);
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return pad2(hh) + ":" + pad2(mm);
}

export function weekdayName(day: number): string {
  return WEEK_NAMES[weekdayOf(day)];
}

export function shippingTotal(shipped: { id: string; n: number }[]): number {
  let sum = 0;
  for (const s of shipped) {
    const d = ITEMS[s.id];
    if (d && typeof d.price === "number") sum += d.price * s.n;
  }
  return sum;
}

/** 出货箱可见槽位：作物/畜产品/鱼/矿石/料理/采集物——凡是 isShippable 的都要列出来。 */
export function shippableSlots(bag: ({ id: string; n: number } | null)[], bagSize: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < bagSize && i < bag.length; i++) {
    const sl = bag[i];
    if (sl && isShippable(sl.id)) out.push(i);
  }
  return out;
}

/** 当季可买的种子（冬季不开张卖种子） */
export function shopSeedList(season: SeasonId) {
  return cropsOfSeason(season).map((c) => ({ id: "seed_" + c.id, crop: c }));
}

export function nextWeather(rng: () => number, season: SeasonId): Weather {
  return rollWeather(season, rng());
}

export function seasonIndexToId(i: number): SeasonId {
  return (["spring", "summer", "autumn", "winter"] as SeasonId[])[i % 4];
}

export function cropExists(id: string): boolean {
  return !!CROPS[id];
}
