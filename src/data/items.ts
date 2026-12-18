import { CROPS, CROP_LIST, SEASON_NAMES } from "./crops";
import { FISH_DEFS } from "./fishing";
import { RECIPES, dishItemId } from "./cooking";
import { FORAGE_DEFS } from "./forage";

export type ItemKind = "tool" | "seed" | "crop" | "product" | "fish" | "ore" | "dish" | "forage" | "bait" | "cursed" | "treasure";

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  icon: string;
  desc: string;
  stamina?: number; // 工具消耗体力；料理：吃下恢复的体力
  crop?: string;    // 种子/作物对应的作物 id
  price?: number;   // 种子：买价；作物/畜产品/鱼/矿石/料理：卖价
}

export const TOOL_IDS = ["tool_hoe", "tool_can", "tool_axe", "tool_hammer", "tool_sickle"];

export const ITEMS: Record<string, ItemDef> = {
  tool_hoe:    { id: "tool_hoe",    name: "锄头",   kind: "tool", icon: "icon_hoe",    stamina: 2, desc: "把草地翻成可以播种的田垄。" },
  tool_can:    { id: "tool_can",    name: "洒水壶", kind: "tool", icon: "icon_can",    stamina: 2, desc: "给田垄浇水。在水边使用可以补满（30格）。" },
  tool_axe:    { id: "tool_axe",    name: "斧头",   kind: "tool", icon: "icon_axe",    stamina: 2, desc: "砍掉田里横着的枯枝。" },
  tool_hammer: { id: "tool_hammer", name: "锤子",   kind: "tool", icon: "icon_hammer", stamina: 2, desc: "敲碎田里的石块，也能开采矿洞里的矿石。锤子等级越高，能敲开的矿石越大（小/中/大/巨型）。" },
  tool_sickle: { id: "tool_sickle", name: "镰刀",   kind: "tool", icon: "icon_sickle", stamina: 1, desc: "割掉杂草。" },
  tool_rod:    { id: "tool_rod",    name: "鱼竿",   kind: "tool", icon: "icon_rod",    stamina: 2, desc: "面朝池塘、山谷湖或青穗湾的海边使用。每次抛竿消耗 1 个青穗鱼饵，等鱼咬钩后连续 3 次命中绿区才能钓上鱼。" },
};

// ---- M3：畜产品（鸡蛋 / 牛奶 / 羊毛）----
export const PRODUCT_ITEMS: Record<string, ItemDef> = {
  egg:  { id: "egg",  name: "鸡蛋", kind: "product", icon: "icon_egg",  price: 50,  desc: "新鲜鸡蛋 · 放入出货箱可卖 50G，也能当礼物送人。" },
  milk: { id: "milk", name: "牛奶", kind: "product", icon: "icon_milk", price: 120, desc: "刚挤的牛奶 · 放入出货箱可卖 120G，也能当礼物送人。" },
  wool: { id: "wool", name: "羊毛", kind: "product", icon: "icon_wool", price: 200, desc: "蓬松羊毛 · 放入出货箱可卖 200G，也能当礼物送人。" },
};
Object.assign(ITEMS, PRODUCT_ITEMS);

// ---- M4：矿石 / 宝石 / 诅咒工具 / 信物 ----
export const ORE_ITEMS: Record<string, ItemDef> = {
  ore_copper:   { id: "ore_copper",   name: "铜矿石", kind: "ore", icon: "ore_copper",   price: 30,  desc: "泛着暖红光泽的铜矿，可以卖钱。" },
  ore_iron:     { id: "ore_iron",     name: "铁矿石", kind: "ore", icon: "ore_iron",     price: 60,  desc: "沉甸甸的铁矿石，交给铁匠铺再好不过。" },
  ore_silver:   { id: "ore_silver",   name: "银矿石", kind: "ore", icon: "ore_silver",   price: 120, desc: "亮闪闪的银矿石，越深越常见。" },
  ore_gold:     { id: "ore_gold",     name: "金矿石", kind: "ore", icon: "ore_gold",     price: 240, desc: "黄澄澄的金矿石，在矿灯下发亮。" },
  ore_mithril:  { id: "ore_mithril",  name: "秘银矿石", kind: "ore", icon: "ore_mithril", price: 480, desc: "青白色的稀有矿石，是最值钱的矿种之一。" },
  gem_diamond:  { id: "gem_diamond",  name: "钻石",   kind: "ore", icon: "gem_diamond",  price: 800, desc: "在矿灯下折射出七彩光芒，珍贵得很。" },
  gem_ruby:     { id: "gem_ruby",     name: "红宝石", kind: "ore", icon: "gem_ruby",     price: 600, desc: "像一小团火，是湖矿深处的稀有宝石。" },
  gem_emerald:  { id: "gem_emerald",  name: "绿宝石", kind: "ore", icon: "gem_emerald",  price: 500, desc: "翠绿透亮，像山谷湖水凝成的石头。" },
};
Object.assign(ITEMS, ORE_ITEMS);

export const CURSED_ITEMS: Record<string, ItemDef> = {
  cursed_hoe:    { id: "cursed_hoe",    name: "诅咒的锄头", kind: "cursed", icon: "cursed_hoe",    desc: "湖矿深处挖出的旧锄头，缠着一层黑气。带到教堂祭坛净化吧。" },
  cursed_axe:    { id: "cursed_axe",    name: "诅咒的斧头", kind: "cursed", icon: "cursed_axe",    desc: "湖矿深处挖出的旧斧头，斧刃上浮着暗纹。带到教堂祭坛净化吧。" },
  cursed_hammer: { id: "cursed_hammer", name: "诅咒的锤子", kind: "cursed", icon: "cursed_hammer", desc: "湖矿深处挖出的旧锤子，握上去冰凉刺骨。带到教堂祭坛净化吧。" },
  cursed_sickle: { id: "cursed_sickle", name: "诅咒的镰刀", kind: "cursed", icon: "cursed_sickle", desc: "湖矿深处挖出的旧镰刀，刀身泛着幽光。带到教堂祭坛净化吧。" },
};
Object.assign(ITEMS, CURSED_ITEMS);

export const TREASURE_ITEMS: Record<string, ItemDef> = {
  blue_feather: { id: "blue_feather", name: "蓝色羽毛", kind: "treasure", icon: "blue_feather", price: 2000, desc: "青穗小镇的传统信物。把它送给知己，就可以许下一生的约定。" },
  treasure_ribbon: { id: "treasure_ribbon", name: "花祭缎带", kind: "treasure", icon: "treasure_ribbon", desc: "春日花祭上得到的缎带，颜色像刚开的花。" },
  treasure_medal: { id: "treasure_medal", name: "垂钓会纪念章", kind: "treasure", icon: "treasure_medal", desc: "夏夜垂钓会上老海亲手别在你胸前的纪念章。" },
  treasure_sheaf: { id: "treasure_sheaf", name: "秋收金穗", kind: "treasure", icon: "treasure_sheaf", desc: "秋收祭上的一束金穗，穗粒饱满。" },
  treasure_starlamp: { id: "treasure_starlamp", name: "星夜灯", kind: "treasure", icon: "treasure_starlamp", desc: "星夜祭上点亮的小灯，冬夜里仍有余温。" },
  treasure_kappa: { id: "treasure_kappa", name: "河童贝壳", kind: "treasure", icon: "treasure_kappa", desc: "河童送你的青绿色贝壳，贴在耳边能听到水声。" },
  treasure_goddess: { id: "treasure_goddess", name: "女神之泪", kind: "treasure", icon: "treasure_goddess", desc: "泉之女神赐予的晶体，握在手心里暖洋洋的。" },
  treasure_horseshoe: { id: "treasure_horseshoe", name: "鎏金蹄铁", kind: "treasure", icon: "treasure_horseshoe", desc: "夏日赛马节上，你带着自己的马夺冠赢得的纪念蹄铁，沉甸甸地发着光。" },
};
Object.assign(ITEMS, TREASURE_ITEMS);

// ---- v0.7：青穗鱼饵（可在种苗铺购买，或用 2 份作物现场换 5 个）----
export const BAIT_ITEMS: Record<string, ItemDef> = {
  bait: {
    id: "bait", name: "青穗鱼饵", kind: "bait", icon: "bait",
    desc: "用谷物和蚯蚓调制的鱼饵。每次抛竿消耗 1 个；种苗铺有售，也能用 2 份作物换 5 个。",
  },
};
Object.assign(ITEMS, BAIT_ITEMS);

// ---- M4：鱼（物品 id 与精灵同名）----
export const FISH_ITEMS: Record<string, ItemDef> = {};
for (const f of FISH_DEFS) {
  FISH_ITEMS[f.id] = {
    id: f.id, name: f.name, kind: "fish", icon: f.id, price: f.price,
    desc: `${f.size} · ${f.desc} 出货可卖 ${f.price}G。`,
  };
  ITEMS[f.id] = FISH_ITEMS[f.id];
}

// ---- v0.7：地图采集物（野莓 / 海贝 / 树果 / 蜂蜜）----
export const FORAGE_ITEMS: Record<string, ItemDef> = {};
for (const f of FORAGE_DEFS) {
  FORAGE_ITEMS[f.id] = {
    id: f.id, name: f.name, kind: "forage", icon: f.id, price: f.price,
    desc: `${f.desc} 出货可卖 ${f.price}G。`,
  };
  ITEMS[f.id] = FORAGE_ITEMS[f.id];
}
for (const [id, name, price, desc] of [
  ["fruit_apple", "苹果", 60, "树上结的红苹果，咬一口脆生生。"],
  ["fruit_peach", "蜜桃", 70, "粉扑扑的蜜桃，香气隔着老远就能闻到。"],
  ["fruit_pear", "鸭梨", 55, "清甜多汁的梨子，秋天收成最好。"],
  ["honey", "野花蜂蜜", 120, "从野蜂巢里采下的蜂蜜，金黄浓稠。"],
] as [string, string, number, string][]) {
  ITEMS[id] = { id, name, kind: "forage", icon: id, price, desc: `${desc} 出货可卖 ${price}G。` };
  FORAGE_ITEMS[id] = ITEMS[id];
}

for (const c of CROP_LIST) {
  ITEMS["seed_" + c.id] = {
    id: "seed_" + c.id,
    name: c.name + "种子",
    kind: "seed",
    icon: "seed_" + c.id,
    crop: c.id,
    price: c.seedPrice,
    desc: `${SEASON_NAMES[c.season]}季作物 · ${c.days}天成熟 · 出货 ${c.sell}G${c.regrow ? ` · 之后每${c.regrow}天可再收` : ""}`,
  };
  ITEMS["crop_" + c.id] = {
    id: "crop_" + c.id,
    name: c.name,
    kind: "crop",
    icon: "crop_" + c.id,
    crop: c.id,
    price: c.sell,
    desc: `${SEASON_NAMES[c.season]}季作物 · 放入出货箱可卖 ${c.sell}G`,
  };
}

// ---- M4：料理（吃下恢复体力，送人还有加成）----
export const DISH_ITEMS: Record<string, ItemDef> = {};
for (const r of RECIPES) {
  const id = dishItemId(r.id);
  DISH_ITEMS[id] = {
    id, name: r.name, kind: "dish", icon: id, price: r.sell, stamina: r.stamina,
    desc: `${r.desc} 吃下恢复 ${r.stamina} 体力 · 出货 ${r.sell}G · 送人好感加成。`,
  };
  ITEMS[id] = DISH_ITEMS[id];
}

export function itemDef(id: string): ItemDef {
  return ITEMS[id];
}

export function cropOfSeed(id: string) {
  const d = ITEMS[id];
  return d && d.crop ? CROPS[d.crop] : undefined;
}

export function isCropItem(id: string): boolean {
  return ITEMS[id]?.kind === "crop";
}
export function isProductItem(id: string): boolean {
  return ITEMS[id]?.kind === "product";
}
export function isFishItem(id: string): boolean {
  return ITEMS[id]?.kind === "fish";
}
export function isDishItem(id: string): boolean {
  return ITEMS[id]?.kind === "dish";
}
export function isForageItem(id: string): boolean {
  return ITEMS[id]?.kind === "forage";
}
export function isBaitItem(id: string): boolean {
  return ITEMS[id]?.kind === "bait";
}
/** 可当礼物送人的物品：作物、畜产品、鱼、料理 */
export function isGiftItem(id: string): boolean {
  const k = ITEMS[id]?.kind;
  return k === "crop" || k === "product" || k === "fish" || k === "dish" || k === "forage";
}
/** 可以放进出货箱卖钱的物品 */
export function isShippable(id: string): boolean {
  const k = ITEMS[id]?.kind;
  return k === "crop" || k === "product" || k === "fish" || k === "ore" || k === "dish" || k === "forage";
}
