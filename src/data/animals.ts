// 青穗小镇 · 牧场动物表（M3）：鸡 / 奶牛 / 绵羊 / 马 / 小狗
// 全部原创名称与文案；产品（蛋 / 奶 / 毛）在 data/items.ts 里注册为 kind: "product"。

export type AnimalKind = "chicken" | "cow" | "sheep" | "horse" | "dog";
export const ANIMAL_KINDS: AnimalKind[] = ["chicken", "cow", "sheep", "horse", "dog"];

export interface AnimalDef {
  kind: AnimalKind;
  label: string;       // 成年称呼
  babyLabel: string;   // 幼崽称呼
  price: number;       // 木匠铺订购价（狗=0 领养）
  building: "coop" | "barn" | "";  // 住在哪座棚里；狗住农舍旁
  product?: string;    // 每日产品物品 id（鸡=蛋在鸡窝捡，牛=奶，羊=毛）
  names: string[];     // 起名池
  desc: string;
}

export const ANIMALS: Record<AnimalKind, AnimalDef> = {
  chicken: {
    kind: "chicken", label: "鸡", babyLabel: "小鸡", price: 1000, building: "coop", product: "egg",
    names: ["小芦", "团子", "米粒", "豆豆", "花花", "点点"],
    desc: "住鸡舍（初始最多 6 只，扩大后 9 / 12 只）。喂饱后每天在鸡窝下一个蛋；鸡蛋放进孵化器 3 天孵出小鸡。",
  },
  cow: {
    kind: "cow", label: "奶牛", babyLabel: "小牛", price: 4000, building: "barn", product: "milk",
    names: ["阿花", "黑妞", "黄黄", "大角", "奶糖", "云朵"],
    desc: "住畜棚（初始最多 6 只，扩大后 9 / 12 只）。喂饱后每天可挤奶；成年、好感 40 以上可配种生小牛。",
  },
  sheep: {
    kind: "sheep", label: "绵羊", babyLabel: "小羊", price: 3000, building: "barn", product: "wool",
    names: ["棉花", "雪球", "毛球", "团团", "软软", "朵朵"],
    desc: "住畜棚（初始最多 6 只，扩大后 9 / 12 只）。喂饱后每天可剪毛；成年、好感 40 以上可配种生小羊。",
  },
  horse: {
    kind: "horse", label: "马", babyLabel: "小马", price: 6000, building: "barn",
    names: ["追风", "踏云", "闪电", "赤兔", "飞雪", "流星"],
    desc: "住畜棚（与牛、羊合计 6 只，扩大后 9 / 12 只）。每天梳毛培养好感，达到 40 就能骑乘；夏天还能带它去赛马节。",
  },
  dog: {
    kind: "dog", label: "小狗", babyLabel: "小狗", price: 0, building: "",
    names: ["阿福", "旺财", "大黄"],
    desc: "住在农舍旁看家。每天摸摸它，田里每天新长的杂物会少一处。",
  },
};

/** 每座棚的基础容量（规格 1；扩大后见 CAPS） */
export const COOP_MAX = 6;
export const BARN_MAX = 6;
/** 规格 1..3 对应的容量 */
export const BUILDING_MAX_LV = 3;
export const COOP_CAPS = [6, 9, 12];
export const BARN_CAPS = [6, 9, 12];
/** 扩大鸡舍 / 畜棚的费用：下标 0 = 1→2 级，1 = 2→3 级 */
export const COOP_UP_COST = [3000, 6000];
export const BARN_UP_COST = [4000, 8000];
/** 骑马所需的好感（「友善」档） */
export const RIDE_AFF = 40;
/** 筒仓饲料上限 */
export const SILO_FEED_MAX = 99;
/** 狗窝在农场上的位置与门口热点（像素）。狗窝是农场固定设施，领养小狗后使用。 */
export const DOGHOUSE_POS = { x: 16, y: 128 };
export const DOG_HOUSE_DOOR = { x: 36, y: 164 };
export const DOG_SPAWN = { x: 36, y: 170 };
/** 狗白天自由活动的院子（农舍南侧、农田围栏北侧，避开障碍物） */
export const DOG_WANDER_RECT = { x0: 8, y0: 124, x1: 160, y1: 174 };
/** 兼容旧引用：小狗默认站/出门的位置 */
export const DOG_POS = { x: DOG_SPAWN.x, y: DOG_SPAWN.y };
/** 木匠铺建造费用 */
export const COOP_COST = 4000;
export const BARN_COST = 8000;
export const SILO_COST = 2000;
/** 繁育 */
export const BREED_COST = 500;
export const BREED_AFF = 40;
export const PREG_DAYS = 8;   // 怀孕天数
export const BABY_DAYS = 8;   // 幼崽长成成年所需天数
export const INCUBATE_DAYS = 3; // 孵化器孵化鸡蛋所需天数
export const ANIMAL_AFF_MAX = 100;

/** 动物好感等级（与镇民同一套档位名词，阈值 0..100） */
export const ANIMAL_AFF_LEVELS = [
  { at: 0, name: "陌生" },
  { at: 15, name: "面熟" },
  { at: 35, name: "友善" },
  { at: 60, name: "熟络" },
  { at: 90, name: "知己" },
];
export function animalAffLevel(a: number): number {
  let lv = 0;
  for (let i = 0; i < ANIMAL_AFF_LEVELS.length; i++) if (a >= ANIMAL_AFF_LEVELS[i].at) lv = i;
  return lv;
}
export function animalAffLevelName(a: number): string {
  return ANIMAL_AFF_LEVELS[animalAffLevel(a)].name;
}

/** 筒仓可订购的饲料包 */
export const FEED_PACKS = [
  { id: "feed10", n: 10, price: 150 },
  { id: "feed30", n: 30, price: 400 },
  { id: "feed60", n: 60, price: 720 },
] as const;

export interface AnimalState {
  id: string;           // 唯一 id（kind + 序号）
  kind: AnimalKind;
  name: string;
  aff: number;          // 好感 0..100
  fedDay: number;       // 上次喂食的绝对日
  petDay: number;       // 上次抚摸/梳毛的绝对日
  productReady: boolean; // 今天是否有产品可收（鸡=窝里有蛋）
  grazing: boolean;     // 此刻是否在牧场放牧（天黑/次日自动回棚）
  pregnant: boolean;
  pregDays: number;     // 已怀孕天数
  babyDays: number;     // >0 = 幼崽，还需几天长大；0 = 成年
  bornDay: number;      // 出生（购入）绝对日
}

/** 棚舍/牧场固定站位（脚底中心像素），与 map 物件不重叠 */
export const INTERIOR_SLOTS: Record<"coop" | "barn", { x: number; y: number }[]> = {
  coop: [
    { x: 48, y: 106 }, { x: 82, y: 118 }, { x: 116, y: 106 },
    { x: 150, y: 118 }, { x: 180, y: 112 }, { x: 72, y: 134 },
    { x: 40, y: 122 }, { x: 104, y: 100 }, { x: 136, y: 128 },
    { x: 170, y: 102 }, { x: 196, y: 136 }, { x: 104, y: 140 },
  ],
  barn: [
    { x: 52, y: 112 }, { x: 94, y: 124 }, { x: 136, y: 110 },
    { x: 176, y: 122 }, { x: 74, y: 138 }, { x: 154, y: 138 },
    { x: 40, y: 132 }, { x: 98, y: 104 }, { x: 140, y: 138 },
    { x: 188, y: 132 }, { x: 230, y: 124 }, { x: 286, y: 138 },
  ],
};
/** 农场右侧牧场（围栏内 x 464..624, y 176..288）放牧站位 */
export const PASTURE_SLOTS: Record<"coop" | "barn", { x: number; y: number }[]> = {
  coop: [
    { x: 486, y: 206 }, { x: 520, y: 194 }, { x: 554, y: 212 },
    { x: 588, y: 196 }, { x: 506, y: 238 }, { x: 550, y: 244 },
    { x: 474, y: 188 }, { x: 512, y: 226 }, { x: 536, y: 206 },
    { x: 568, y: 230 }, { x: 596, y: 228 }, { x: 522, y: 272 },
  ],
  barn: [
    { x: 490, y: 268 }, { x: 532, y: 258 }, { x: 572, y: 272 },
    { x: 606, y: 252 }, { x: 512, y: 280 }, { x: 592, y: 282 },
    { x: 478, y: 240 }, { x: 508, y: 210 }, { x: 548, y: 276 },
    { x: 576, y: 240 }, { x: 590, y: 214 }, { x: 614, y: 272 },
  ],
};
