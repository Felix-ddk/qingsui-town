// M4 料理：厨具 + 配方表（原创菜名，食材都来自现有作物 / 畜产品 / 鱼）
// 厨具在电视购物里买；配方通过每天看电视「料理教室」或和小矮人交朋友学到。

export interface UtensilDef {
  id: string;
  name: string;
  price: number;
  icon: string;
  desc: string;
}

export const UTENSILS: UtensilDef[] = [
  { id: "pot", name: "汤锅", price: 800, icon: "icon_pot", desc: "炖汤、浓汤都靠它，是厨房的第一件家伙。" },
  { id: "knife", name: "菜刀", price: 500, icon: "icon_knife", desc: "切菜切果，凉拌菜少不了。" },
  { id: "pan", name: "平底锅", price: 1200, icon: "icon_pan", desc: "煎蛋、煎鱼、炒时蔬。" },
  { id: "steamer", name: "蒸笼", price: 1500, icon: "icon_steamer", desc: "竹编蒸笼，蒸出来的最香。" },
  { id: "oven", name: "烤箱", price: 1800, icon: "icon_oven", desc: "烤点心、烤红薯，满屋都是甜香。" },
  { id: "mixer", name: "搅拌机", price: 2000, icon: "icon_mixer", desc: "把水果和牛奶打成一杯清凉饮品。" },
];

export const UTENSIL_BY_ID: Record<string, UtensilDef> = {};
for (const u of UTENSILS) UTENSIL_BY_ID[u.id] = u;

/** 配方里的一项食材：id 是物品 id；any 用来表示「任意一种鱼」 */
export interface Ingredient {
  id?: string;
  any?: "fish";
  n: number;
}

export interface RecipeDef {
  id: string;
  name: string;
  utensil: string;
  ingredients: Ingredient[];
  stamina: number;
  sell: number;
  desc: string;
}

/** 定价规则（v0.9.0）：每道料理的出货价必须高于其材料成本（作物按种子购买价、畜产品/鱼按出货价计）。 */
export const RECIPES: RecipeDef[] = [
  { id: "turnip_soup", name: "萝卜浓汤", utensil: "pot", ingredients: [{ id: "crop_turnip", n: 1 }], stamina: 15, sell: 90, desc: "萝卜炖得软烂，汤水清甜暖胃。" },
  { id: "egg_soup", name: "蛋花汤", utensil: "pot", ingredients: [{ id: "egg", n: 1 }], stamina: 20, sell: 110, desc: "蛋花像云朵一样飘在汤面上。" },
  { id: "potato_soup", name: "土豆牛奶汤", utensil: "pot", ingredients: [{ id: "crop_potato", n: 1 }, { id: "milk", n: 1 }], stamina: 30, sell: 220, desc: "牛奶让土豆汤变得又浓又香。" },
  { id: "fish_soup", name: "鲜鱼汤", utensil: "pot", ingredients: [{ any: "fish", n: 1 }], stamina: 35, sell: 240, desc: "现钓的鱼炖成奶白色的汤，鲜掉眉毛。" },
  { id: "veg_salad", name: "田园沙拉", utensil: "knife", ingredients: [{ id: "crop_cucumber", n: 1 }, { id: "crop_tomato", n: 1 }], stamina: 20, sell: 260, desc: "黄瓜番茄切成小块，清爽解腻。" },
  { id: "tomato_slice", name: "糖拌番茄", utensil: "knife", ingredients: [{ id: "crop_tomato", n: 1 }], stamina: 15, sell: 230, desc: "番茄切瓣撒上糖，是夏天的味道。" },
  { id: "fried_egg", name: "煎蛋", utensil: "pan", ingredients: [{ id: "egg", n: 1 }], stamina: 25, sell: 120, desc: "边角焦脆、蛋黄流心的家常煎蛋。" },
  { id: "grilled_fish", name: "香烤鱼", utensil: "pan", ingredients: [{ any: "fish", n: 1 }], stamina: 30, sell: 230, desc: "鱼皮烤得金黄，撒一点盐就足够香。" },
  { id: "tomato_egg", name: "番茄炒蛋", utensil: "pan", ingredients: [{ id: "crop_tomato", n: 1 }, { id: "egg", n: 1 }], stamina: 28, sell: 280, desc: "酸甜下饭，怎么吃都不腻。" },
  { id: "stir_fry", name: "时蔬小炒", utensil: "pan", ingredients: [{ id: "crop_pepper", n: 1 }, { id: "crop_carrot", n: 1 }], stamina: 25, sell: 250, desc: "青椒和胡萝卜大火快炒，脆生生的。" },
  { id: "roast_yam", name: "烤淮山", utensil: "oven", ingredients: [{ id: "crop_yam", n: 1 }], stamina: 25, sell: 160, desc: "外皮焦香、里头粉糯。" },
  { id: "roast_sweetpotato", name: "烤红薯", utensil: "oven", ingredients: [{ id: "crop_sweetpotato", n: 1 }], stamina: 20, sell: 340, desc: "烤得焦香，甜到心里。" },
  { id: "strawberry_cake", name: "草莓蛋糕", utensil: "oven", ingredients: [{ id: "crop_strawberry", n: 1 }, { id: "egg", n: 1 }, { id: "milk", n: 1 }], stamina: 45, sell: 380, desc: "松软的蛋糕上码满了红草莓。" },
  { id: "steamed_corn", name: "蒸玉米", utensil: "steamer", ingredients: [{ id: "crop_corn", n: 1 }], stamina: 25, sell: 340, desc: "蒸得颗粒饱满，越嚼越甜。" },
  { id: "steamed_pumpkin", name: "蒸南瓜", utensil: "steamer", ingredients: [{ id: "crop_pumpkin", n: 1 }], stamina: 35, sell: 300, desc: "南瓜蒸得软糯，甜到心里。" },
  { id: "milk_shake", name: "草莓奶昔", utensil: "mixer", ingredients: [{ id: "milk", n: 1 }, { id: "crop_strawberry", n: 1 }], stamina: 35, sell: 280, desc: "粉粉的一杯，冰凉又香甜。" },
  { id: "corn_juice", name: "玉米浓汤", utensil: "mixer", ingredients: [{ id: "crop_corn", n: 1 }, { id: "milk", n: 1 }], stamina: 30, sell: 460, desc: "喝起来满是玉米的清香。" },
  { id: "veg_juice", name: "田园蔬果汁", utensil: "mixer", ingredients: [{ id: "crop_carrot", n: 1 }, { id: "crop_spinach", n: 1 }], stamina: 30, sell: 200, desc: "颜色有点怪，但营养满满。" },
];

export const RECIPE_BY_ID: Record<string, RecipeDef> = {};
for (const r of RECIPES) RECIPE_BY_ID[r.id] = r;

/** 开局就会做的几道家常菜 */
export const STARTER_RECIPES: string[] = ["turnip_soup", "egg_soup", "fried_egg", "veg_salad"];

/** 小矮人最拿手的几道菜（成为朋友后会教） */
export const DWARF_RECIPES: string[] = ["roast_yam", "roast_sweetpotato", "steamed_corn", "steamed_pumpkin"];

export const DISH_PREFIX = "dish_";
export function dishItemId(recipeId: string): string { return DISH_PREFIX + recipeId; }
export function recipeIdOfDish(itemId: string): string | null {
  return itemId.startsWith(DISH_PREFIX) ? itemId.slice(DISH_PREFIX.length) : null;
}
