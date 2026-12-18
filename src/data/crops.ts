export type SeasonId = "spring" | "summer" | "autumn" | "winter";

export interface CropDef {
  id: string;
  name: string;
  season: SeasonId;
  seedPrice: number; // 种子售价
  days: number;      // 成熟所需浇水天数
  sell: number;      // 出货价
  regrow: number;    // 再生天数（0=只收一次）
}

/**
 * 种子定价规则（v0.9.0）：
 *  - 只收一次（regrow = 0）：种子价必须低于出货价；
 *  - 多次收成（regrow > 0）：种子价可以高于单次出货价。
 */
export const SEASON_NAMES: Record<SeasonId, string> = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
export const SEASON_ORDER: SeasonId[] = ["spring", "summer", "autumn", "winter"];
export const WEEK_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

export const CROPS: Record<string, CropDef> = {
  // 春
  turnip:     { id: "turnip",     name: "萝卜",   season: "spring", seedPrice: 30,   days: 4,  sell: 60,  regrow: 0 },
  potato:     { id: "potato",     name: "土豆",   season: "spring", seedPrice: 45,   days: 7,  sell: 80,  regrow: 0 },
  cucumber:   { id: "cucumber",   name: "黄瓜",   season: "spring", seedPrice: 40,   days: 5,  sell: 60,  regrow: 0 },
  strawberry: { id: "strawberry", name: "草莓",   season: "spring", seedPrice: 150,  days: 8,  sell: 30,  regrow: 2 },
  cabbage:    { id: "cabbage",    name: "卷心菜", season: "spring", seedPrice: 200,  days: 14, sell: 250, regrow: 0 },
  pea:        { id: "pea",        name: "豌豆",   season: "spring", seedPrice: 180,  days: 6,  sell: 95,  regrow: 2 },
  scallion:   { id: "scallion",   name: "青蒜",   season: "spring", seedPrice: 100,  days: 5,  sell: 55,  regrow: 2 },
  // 夏
  tomato:     { id: "tomato",     name: "番茄",   season: "summer", seedPrice: 200,  days: 9,  sell: 60,  regrow: 3 },
  corn:       { id: "corn",       name: "玉米",   season: "summer", seedPrice: 300,  days: 14, sell: 100, regrow: 4 },
  onion:      { id: "onion",      name: "大蒜",   season: "summer", seedPrice: 50,   days: 7,  sell: 80,  regrow: 0 },
  pumpkin:    { id: "pumpkin",    name: "南瓜",   season: "summer", seedPrice: 180,  days: 14, sell: 250, regrow: 0 },
  pineapple:  { id: "pineapple",  name: "菠萝",   season: "summer", seedPrice: 400,  days: 20, sell: 500, regrow: 0 },
  eggplant:   { id: "eggplant",   name: "茄子",   season: "summer", seedPrice: 300,  days: 9,  sell: 80,  regrow: 3 },
  watermelon: { id: "watermelon", name: "西瓜",   season: "summer", seedPrice: 220,  days: 12, sell: 320, regrow: 0 },
  blueberry:  { id: "blueberry",  name: "蓝莓",   season: "summer", seedPrice: 400,  days: 10, sell: 70,  regrow: 2 },
  // 秋
  carrot:     { id: "carrot",     name: "胡萝卜", season: "autumn", seedPrice: 70,   days: 7,  sell: 120, regrow: 0 },
  yam:        { id: "yam",        name: "淮山",   season: "autumn", seedPrice: 60,   days: 5,  sell: 100, regrow: 0 },
  sweetpotato:{ id: "sweetpotato",name: "红薯",   season: "autumn", seedPrice: 300,  days: 5,  sell: 60,  regrow: 2 },
  spinach:    { id: "spinach",    name: "菠菜",   season: "autumn", seedPrice: 50,   days: 5,  sell: 80,  regrow: 0 },
  pepper:     { id: "pepper",     name: "青椒",   season: "autumn", seedPrice: 150,  days: 7,  sell: 40,  regrow: 2 },
  taro:       { id: "taro",       name: "芋头",   season: "autumn", seedPrice: 100,  days: 8,  sell: 170, regrow: 0 },
  lotus:      { id: "lotus",      name: "莲藕",   season: "autumn", seedPrice: 140,  days: 10, sell: 230, regrow: 0 },
};

export const CROP_LIST: CropDef[] = Object.keys(CROPS).map((k) => CROPS[k]);

export function cropsOfSeason(season: SeasonId): CropDef[] {
  return CROP_LIST.filter((c) => c.season === season);
}
