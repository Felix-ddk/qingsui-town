import atlas from "../generated/atlas.json";
import { Dir } from "../save";
import { buildMineDef, parseMineMapId, isMineMapId } from "./mines";
import { DOGHOUSE_POS } from "./animals";

/** 场景内可交互物类型；门店类交互由 game.ts 打开对应界面 */
export type Inter =
  | { t: "sleep" }
  | { t: "tv" }
  | { t: "bin" }
  | { t: "shop" }        // 种苗铺柜台
  | { t: "forge" }       // 铁匠铺柜台（工具升级）
  | { t: "carpenter" }   // 木匠铺柜台（扩建 / 厨房）
  | { t: "clinicDesk" }  // 诊所柜台（看诊）
  | { t: "innDesk" }     // 旅馆柜台（喝茶 / 住宿）
  | { t: "kitchen" }     // 自家厨房（每天一碗热汤）
  | { t: "fridge" }
  | { t: "planks" }      // 扩建后尚未加建的厨房位置
  | { t: "read" }        // 图书馆书架
  | { t: "silo" }        // 筒仓（订购饲料）
  | { t: "nest" }        // 鸡舍鸡窝（收鸡蛋）
  | { t: "incubator" }   // 鸡舍孵化器（鸡蛋 → 小鸡）
  | { t: "trough"; b: "coop" | "barn" }  // 食槽（喂食）
  | { t: "bell"; b: "coop" | "barn" }    // 放牧铃（放牧 / 唤回）
  | { t: "ledger" }      // 畜棚繁育簿（配种）
  | { t: "altar" }       // 教堂祭坛（净化诅咒工具 / 祈祷）
  | { t: "mineRock"; k: string }  // 矿洞里的矿石（k = "tx,ty"）
  | { t: "mineUp" }      // 矿洞上来的梯子（上一层 / 出矿）
  | { t: "mineDown" }    // 矿洞下一层的梯子
  | { t: "goddess" }     // 山谷泉之女神
  | { t: "kappa" }       // 海边的河童
  | { t: "dwarfHelp" }   // 矮人屋告示牌（请小矮人帮忙）
  | { t: "dogBell" }     // 狗窝旁的呼叫铃
  | { t: "dogHouse" }    // 狗屋本体（查看小狗状态）
  | { t: "chest" }       // 农舍里的大容量储物箱
  | { t: "stairs"; dir: "up" | "down" } // v0.12.0：农舍木楼梯（上二楼 / 下一楼）
  | { t: "text"; text: string };

/** 门口 guard：outdoor=极端天气禁出；其余键对应 SHOPS 里的店铺营业时间 */
export type Guard = "outdoor" | "seed" | "forge" | "carpenter" | "clinic" | "library" | "church" | "inn";

export interface MapObjDef {
  s: string;
  x: number;
  y: number;
  hit?: [number, number, number, number];
  inter?: Inter;
  deco?: boolean;
  flip?: boolean;
}
export interface Warp {
  x: number; y: number; w: number; h: number;
  to: string; tx: number; ty: number; dir: Dir;
  guard?: Guard;
  /** 居民住宅：只有和这位房主的好感达到「友善」（35）才让进门（v0.11.0） */
  owner?: string;
}
export interface MapDef {
  id: string; name: string; w: number; h: number;
  tiles: string[];
  objs: MapObjDef[];
  warps: Warp[];
  field?: { x0: number; y0: number; x1: number; y1: number };
  indoor?: boolean;
}

export interface ObjRT {
  s: string; dx: number; dy: number; w: number; h: number; sortY: number;
  hit?: [number, number, number, number]; inter?: Inter; deco?: boolean; flip?: boolean;
}
export interface MapRT {
  def: MapDef;
  objs: ObjRT[];
  solid: boolean[][]; // [ty][tx]
  pxW: number; pxH: number;
}

const SPR = (atlas as any).sprites as Record<string, [number, number, number, number]>;
const ANC = (atlas as any).anchors as Record<string, [number, number]>;

export const SOLID_CHARS = "w#T";

// ---------------- 地图构造小工具 ----------------
function grid(w: number, h: number, ch = "."): string[] {
  return Array.from({ length: h }, () => ch.repeat(w));
}
function setCh(tiles: string[], x: number, y: number, ch: string) {
  if (y < 0 || y >= tiles.length) return;
  const row = tiles[y];
  if (x < 0 || x >= row.length) return;
  tiles[y] = row.slice(0, x) + ch + row.slice(x + 1);
}
function fill(tiles: string[], x0: number, y0: number, x1: number, y1: number, ch: string) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setCh(tiles, x, y, ch);
}
function fenceLine(xs: number[], yPx: number, out: MapObjDef[]) {
  for (const tx of xs) {
    out.push({ s: "fence", x: tx * 16, y: yPx, hit: [tx * 16, yPx + 2, 16, 10] });
  }
}
/** 室内通用：贴墙的窗户 / 挂钟 / 门口地垫 / 通往镇上的传送点 */
function indoorDoor(to: string, tx: number, ty: number): Warp {
  return { x: 104, y: 152, w: 32, h: 8, to, tx, ty, dir: "down" };
}

// =====================================================================
// 农场
// =====================================================================
function makeFarm(): MapDef {
  const w = 40, h = 30;
  const tiles = grid(w, h, ".");
  fill(tiles, 0, 0, w - 1, 2, "T");
  // 主路 y=9 整行，纵向连接 x=4
  fill(tiles, 4, 9, w - 1, 9, "p");
  fill(tiles, 4, 7, 4, 8, "p");
  // 左下角通往青穗山谷的小路（M4 起：矿洞 / 女神泉 / 矮人屋）
  fill(tiles, 0, 26, 3, 29, "p");
  // 池塘（椭圆）
  const pcx = 33.2, pcy = 22.3, prx = 4.4, pry = 3.4;
  for (let ty = 17; ty < h; ty++) for (let tx = 26; tx < w; tx++) {
    const d = ((tx + 0.5 - pcx) / prx) ** 2 + ((ty + 0.5 - pcy) / pry) ** 2;
    if (d <= 1) setCh(tiles, tx, ty, "w");
    else if (d <= 1.5) setCh(tiles, tx, ty, "s");
  }
  const objs: MapObjDef[] = [];
  // 顶部树林（背景树 + 阻挡）
  const topTrees: [string, number, number][] = [
    ["tree_big", -4, -16], ["tree_small", 74, -10], ["tree_big", 122, -16], ["tree_small", 200, -8],
    ["tree_big", 250, -14], ["tree_small", 326, -10], ["tree_big", 370, -16], ["tree_small", 442, -8],
    ["tree_big", 484, -14], ["tree_small", 558, -10], ["tree_big", 594, -16],
  ];
  for (const [s, x, y] of topTrees) {
    if (s === "tree_big") objs.push({ s, x, y, hit: [x + 18, y + 52, 58, 26] });
    else objs.push({ s, x, y, hit: [x + 12, y + 32, 40, 20] });
  }
  // 农舍（ax, ay 对齐到场景原点：地图坐标 = 样张坐标 + (14, 24)）
  objs.push({ s: "house", x: 14, y: 24, hit: [36, 78, 76, 42] });
  objs.push({ s: "bin", x: 126, y: 86, hit: [130, 92, 34, 28], inter: { t: "bin" } });
  objs.push({ s: "mailbox", x: 114, y: 96, hit: [117, 98, 14, 22], inter: { t: "text", text: "邮箱上贴着「青穗小镇」的贴纸。\n暂时还没有人寄信来。" } });
  // 狗窝与呼叫铃（固定设施，领养小狗后使用）
  objs.push({ s: "doghouse", x: DOGHOUSE_POS.x, y: DOGHOUSE_POS.y, hit: [21, 142, 30, 22], inter: { t: "dogHouse" } });
  // 铃铛的碰撞框收窄一圈，避免挡住农舍门口的通道（楼体门在 x=68..84）
  objs.push({ s: "dog_bell", x: 56, y: 138, hit: [58, 146, 8, 18], inter: { t: "dogBell" } });
  // 牧场建筑（M3）：鸡舍 / 畜棚 / 筒仓（沿主路北侧一字排开，门口传送区在楼体碰撞下方）
  objs.push({ s: "coop", x: 176, y: 24, hit: [184, 62, 80, 56] });
  objs.push({ s: "barn", x: 280, y: 24, hit: [288, 62, 96, 56] });
  objs.push({ s: "silo", x: 404, y: 24, hit: [408, 86, 32, 32], inter: { t: "silo" } });
  objs.push({ s: "tree_small", x: 568, y: 24, hit: [580, 56, 40, 18] });
  // 牧场围栏（农场右侧，x 448..640 / y 160..303，北侧 tx34..35 留门）
  for (let tx = 28; tx <= 39; tx++) {
    if (tx !== 34 && tx !== 35) objs.push({ s: "fence", x: tx * 16, y: 160, hit: [tx * 16, 162, 16, 10] });
  }
  for (let ty = 11; ty <= 17; ty++) {
    objs.push({ s: "fence", x: 28 * 16, y: ty * 16, hit: [448, ty * 16 + 2, 16, 10] });
    objs.push({ s: "fence", x: 39 * 16, y: ty * 16, hit: [624, ty * 16 + 2, 16, 10] });
  }
  for (let tx = 28; tx <= 39; tx++) objs.push({ s: "fence", x: tx * 16, y: 288, hit: [tx * 16, 290, 16, 10] });
  // 田地上沿的栅栏（留出两个开口：左侧 x=4 与右侧 x=24，方便从两头进田）
  const fx: number[] = [];
  for (let tx = 2; tx <= 27; tx++) if (tx !== 4 && tx !== 24) fx.push(tx);
  fenceLine(fx, 178, objs);
  // 路牌
  objs.push({ s: "sign_r", x: 600, y: 118, hit: [604, 130, 14, 14], inter: { t: "text", text: "路牌：「往镇上 →」" } });
  // 右侧与下方的树、石头、灌木（牧场围栏占用了中右区域，两棵旧树移走）
  objs.push({ s: "tree_big", x: 18, y: 402, hit: [36, 454, 58, 24] });
  objs.push({ s: "bush", x: 132, y: 416 });
  objs.push({ s: "bush_b", x: 238, y: 440, hit: [240, 448, 24, 12] });
  objs.push({ s: "rock_big", x: 318, y: 438, hit: [322, 446, 22, 14] });
  objs.push({ s: "bush", x: 392, y: 428 });
  objs.push({ s: "tree_small", x: 430, y: 408, hit: [442, 440, 40, 18] });
  // 贴花
  const decos: [string, number, number][] = [
    ["deco_fw", 462, 58], ["deco_fy", 470, 100], ["deco_fp", 488, 130], ["deco_fw", 604, 104],
    ["deco_fy", 8, 200], ["deco_fw", 12, 262], ["deco_fp", 452, 182], ["deco_fw", 132, 398],
    ["deco_fy", 172, 400], ["deco_fp", 262, 402], ["deco_fw", 210, 442], ["deco_fy", 300, 458],
    ["deco_fp", 142, 464], ["deco_fw", 362, 412], ["deco_fy", 422, 462], ["deco_fp", 250, 132],
    ["deco_fw", 556, 132], ["deco_rock", 468, 452], ["deco_fy", 60, 456], ["deco_fp", 480, 200],
  ];
  for (const [s, x, y] of decos) objs.push({ s, x, y, deco: true });

  const warps: Warp[] = [
    // 农舍门口 → 农舍（实际落到 house / house_big / house_big_k 由 game.tryWarp 按 houseMapId 决定）
    // 传送区放在台阶脚下（楼体碰撞在 y+120 处结束，玩家最远能走到 y≈125），否则门进不去
    { x: 68, y: 122, w: 16, h: 12, to: "house", tx: 120, ty: 138, dir: "up" },
    // 鸡舍 / 畜棚门口（碰撞底 y=118，玩家能站到 y=124..130 触发；落点 y=136 在传送区外）
    { x: 212, y: 120, w: 24, h: 12, to: "coop", tx: 120, ty: 138, dir: "up" },
    { x: 324, y: 120, w: 24, h: 12, to: "barn", tx: 120, ty: 138, dir: "up" },
    { x: 630, y: 144, w: 10, h: 16, to: "town", tx: 24, ty: 112, dir: "right", guard: "outdoor" },
    { x: 0, y: 430, w: 8, h: 30, to: "valley", tx: 288, ty: 44, dir: "down" },
  ];
  return {
    id: "farm", name: "青穗农场", w, h, tiles, objs, warps,
    field: { x0: 2, y0: 12, x1: 27, y1: 23 },
  };
}

// 室内统一 20×10（320×160，恰好铺满世界视口）：左侧是原 15×10 的布局与家具坐标（不动），
// 右侧多出的 80px 是加宽的「里间」，按房间放对应的陈设。

// =====================================================================
// 农舍内部（Lv1：20×10）
// =====================================================================
function makeHouse(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 52, y: 10 },
    { s: "clock_i", x: 112, y: 14 },
    { s: "bed", x: 14, y: 44, hit: [18, 50, 44, 40], inter: { t: "sleep" } },
    { s: "tv", x: 150, y: 52, hit: [152, 56, 24, 24], inter: { t: "tv" } },
    { s: "table", x: 82, y: 94, hit: [86, 98, 40, 14] },
    { s: "shelf", x: 196, y: 48, hit: [198, 52, 42, 44] },
    { s: "plant", x: 222, y: 122, hit: [222, 134, 12, 10] },
    // 右侧里间：窗 + 置物架 + 盆栽
    { s: "win_i", x: 264, y: 10 },
    { s: "shelf", x: 258, y: 48 },
    { s: "plant", x: 250, y: 124, hit: [250, 136, 12, 10] },
    { s: "chest", x: 242, y: 102, hit: [245, 113, 30, 18], inter: { t: "chest" } },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [
    { x: 104, y: 152, w: 32, h: 8, to: "farm", tx: 74, ty: 140, dir: "down", guard: "outdoor" },
  ];
  return { id: "house", name: "农舍", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 农舍 Lv2（22×12）：主屋 + 右侧预留的厨房区（加建前是施工角）
// =====================================================================
function makeHouseBig(withKitchen: boolean): MapDef {
  const w = 22, h = 12;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  fill(tiles, 13, 3, 13, 8, "#"); // 隔断墙：下方 ty 9..11 留门洞
  const objs: MapObjDef[] = [
    { s: "win_i", x: 54, y: 10 },
    { s: "win_i", x: 132, y: 10 },
    { s: "clock_i", x: 168, y: 14 },
    { s: "bed", x: 14, y: 48, hit: [18, 54, 44, 40], inter: { t: "sleep" } },
    { s: "shelf", x: 60, y: 52, hit: [62, 56, 42, 44] },
    { s: "tv", x: 142, y: 52, hit: [144, 56, 24, 24], inter: { t: "tv" } },
    { s: "table", x: 84, y: 114, hit: [88, 118, 40, 14] },
    { s: "plant", x: 14, y: 130, hit: [14, 142, 12, 10] },
    { s: "chest", x: 170, y: 82, hit: [173, 95, 28, 18], inter: { t: "chest" } },
    { s: "mat", x: 160, y: 178, deco: true },
  ];
  if (withKitchen) {
    objs.push(
      { s: "kitchen", x: 234, y: 44, hit: [238, 54, 72, 26], inter: { t: "kitchen" } },
      { s: "fridge", x: 314, y: 40, hit: [317, 50, 24, 30], inter: { t: "fridge" } },
      { s: "table", x: 248, y: 118, hit: [252, 122, 40, 14] },
      { s: "plant", x: 328, y: 142, hit: [328, 154, 12, 10] },
    );
  } else {
    objs.push(
      { s: "planks", x: 246, y: 66, hit: [248, 78, 44, 16], inter: { t: "planks" } },
      { s: "planks", x: 296, y: 92, flip: true },
    );
  }
  const warps: Warp[] = [
    { x: 158, y: 184, w: 36, h: 8, to: "farm", tx: 74, ty: 140, dir: "down", guard: "outdoor" },
  ];
  return { id: withKitchen ? "house_big_k" : "house_big", name: "农舍", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 镇上（48×30）：北排 6 家店 + 中央广场 + 南街（旅馆 / 民宅）+ 通往海边
// =====================================================================
const TOWN_BX = { carpenter: 32, forge: 152, shop: 272, clinic: 392, library: 512, church: 632 } as const;
const INN_BX = 332, INN_Y = 176;

function makeTown(): MapDef {
  const w = 48, h = 30;
  const tiles = grid(w, h, ".");
  // 主路（北街）ty 6..7
  fill(tiles, 0, 6, w - 1, 7, "p");
  // 中央广场 tx 19..28, ty 8..11
  fill(tiles, 19, 8, 28, 11, "k");
  // 广场两侧下到南街的两条小路
  fill(tiles, 17, 11, 18, 16, "p");
  fill(tiles, 29, 11, 30, 16, "p");
  // 南街 ty 17..18
  fill(tiles, 0, 17, w - 1, 18, "p");
  // 南街通往海边的下行小路 tx 23..24
  fill(tiles, 23, 19, 24, 29, "p");

  const objs: MapObjDef[] = [];
  // ---- 北排建筑（贴着主路） ----
  objs.push({ s: "carpenter", x: TOWN_BX.carpenter, y: 0, hit: [40, 38, 88, 56] });
  objs.push({ s: "forge", x: TOWN_BX.forge, y: 0, hit: [160, 38, 88, 56] });
  objs.push({ s: "shop", x: TOWN_BX.shop, y: 0, hit: [280, 38, 88, 56] });
  objs.push({ s: "clinic", x: TOWN_BX.clinic, y: 0, hit: [400, 38, 88, 56] });
  objs.push({ s: "library", x: TOWN_BX.library, y: 0, hit: [520, 38, 88, 56] });
  objs.push({ s: "church", x: TOWN_BX.church, y: 0, hit: [640, 38, 88, 56] });
  // ---- 南排建筑（v0.11.0：六栋居民住宅都能在关系够好时进屋做客）----
  // v0.12.0：米露家原先在 (304,176)，和旅馆 (332,176) 叠在一起——整栋挪到南街第二排东侧 (470,330)
  objs.push({ s: "house_b", x: 56, y: 176, hit: [78, 230, 76, 40] });   // 老许家
  objs.push({ s: "inn", x: INN_BX, y: INN_Y, hit: [340, 214, 88, 56] });
  objs.push({ s: "house_c", x: 600, y: 176, hit: [622, 230, 76, 40] }); // 春婶家
  objs.push({ s: "house_d", x: 158, y: 176, hit: [180, 230, 76, 40] }); // 阿岚家
  // 第二排住宅（南街以南的草地边）
  objs.push({ s: "house_d", x: 118, y: 330, hit: [140, 384, 76, 40] }); // 石青家
  objs.push({ s: "house_e", x: 250, y: 330, hit: [272, 384, 76, 40] }); // 小葵家
  objs.push({ s: "house_e", x: 470, y: 330, hit: [492, 384, 76, 40] }); // 米露家（v0.12.0 从南排挪来，避开旅馆）
  // 春婶家旁的老槐树（树上挂着野蜂巢，town_hive 采集点就挂在这棵树上）
  objs.push({ s: "tree_big", x: 504, y: 200, hit: [522, 252, 58, 24] });
  // 广场喷泉（中心偏上，避免压到南侧旅馆的屋顶）
  objs.push({ s: "fountain", x: 340, y: 116, hit: [348, 150, 60, 26] });
  // 路牌
  objs.push({ s: "sign_l", x: 8, y: 64, hit: [12, 76, 14, 14], inter: { t: "text", text: "路牌：「← 青穗农场」" } });
  objs.push({ s: "sign_sea", x: 340, y: 428, hit: [344, 440, 14, 14], inter: { t: "text", text: "路牌：「↓ 青穗湾（海边）」" } });
  // 树与灌木（都避开道路 / 传送点 / 村民站位）
  // 南边草地
  objs.push({ s: "tree_big", x: 36, y: 326, hit: [54, 378, 58, 24] });
  // v0.12.0：米露家挪到 (470,330) 后，原先 (452,330) 的小树会和它叠在一起——往西挪到路边空草地
  objs.push({ s: "tree_small", x: 396, y: 330, hit: [408, 362, 40, 20] });
  objs.push({ s: "tree_big", x: 560, y: 352, hit: [578, 404, 58, 24] });
  objs.push({ s: "tree_small", x: 678, y: 330, hit: [690, 362, 40, 20] });
  objs.push({ s: "bush", x: 660, y: 420 });
  objs.push({ s: "bush_b", x: 398, y: 438, hit: [400, 448, 24, 10] });
  objs.push({ s: "rock_big", x: 92, y: 412, hit: [96, 420, 22, 14] });
  objs.push({ s: "rock_big", x: 704, y: 386, hit: [708, 394, 22, 14] });
  // 贴花
  const decos: [string, number, number][] = [
    ["deco_fw", 12, 86], ["deco_fy", 140, 88], ["deco_fp", 262, 86], ["deco_fw", 382, 88], ["deco_fy", 502, 86], ["deco_fp", 620, 88],
    ["deco_fw", 728, 86], ["deco_fy", 160, 140], ["deco_fp", 286, 160], ["deco_fw", 478, 160], ["deco_fy", 520, 150],
    ["deco_fw", 28, 160], ["deco_fy", 240, 200], ["deco_fp", 296, 210], ["deco_fw", 480, 220], ["deco_fy", 540, 236],
    ["deco_fp", 150, 190], ["deco_fw", 60, 300], ["deco_fy", 210, 322], ["deco_fp", 330, 350], ["deco_fw", 420, 310],
    ["deco_fy", 600, 318], ["deco_fp", 610, 440], ["deco_fw", 240, 452], ["deco_fy", 700, 456], ["deco_rock", 430, 300],
    ["deco_rock", 430, 446], ["deco_fw", 590, 388], ["deco_fp", 640, 386], ["deco_fw", 140, 450], ["deco_fy", 60, 444],
    ["deco_fp", 404, 394],
  ];
  for (const [s, x, y] of decos) objs.push({ s, x, y, deco: true });

  // ---- 传送点 ----
  // 建筑台阶在楼体 y+90..94；门口传送区放在楼前台阶下方（y+96 起），否则会被楼体碰撞挡住进不去
  const door = (bx: number, by: number, to: string, guard: Guard, tx: number, ty: number): Warp =>
    ({ x: bx + 58, y: by + 96, w: 24, h: 12, to, tx, ty, dir: "up", guard });
  const warps: Warp[] = [
    { x: 0, y: 98, w: 8, h: 28, to: "farm", tx: 624, ty: 152, dir: "left", guard: "outdoor" },
    door(TOWN_BX.carpenter, 0, "carpenter", "carpenter", 120, 138),
    door(TOWN_BX.forge, 0, "forge", "forge", 120, 138),
    door(TOWN_BX.shop, 0, "store", "seed", 120, 138),
    door(TOWN_BX.clinic, 0, "clinic", "clinic", 120, 138),
    door(TOWN_BX.library, 0, "library", "library", 120, 138),
    door(TOWN_BX.church, 0, "church", "church", 120, 138),
    { x: INN_BX + 58, y: INN_Y + 96, w: 24, h: 12, to: "inn", tx: 120, ty: 138, dir: "up", guard: "inn" },
    { x: 368, y: 462, w: 32, h: 18, to: "beach", tx: 240, ty: 36, dir: "down" },
    // v0.11.0：居民住宅的门（与房主好感达到「友善」35 才可进入）
    { x: 106, y: 272, w: 24, h: 12, to: "home_xu", tx: 120, ty: 138, dir: "up", owner: "xu" },
    { x: 654, y: 272, w: 24, h: 12, to: "home_chun", tx: 120, ty: 138, dir: "up", owner: "chun" },
    { x: 212, y: 272, w: 24, h: 12, to: "home_lan", tx: 120, ty: 138, dir: "up", owner: "lan" },
    { x: 172, y: 426, w: 24, h: 12, to: "home_shi", tx: 120, ty: 138, dir: "up", owner: "shi" },
    { x: 304, y: 426, w: 24, h: 12, to: "home_kui", tx: 120, ty: 138, dir: "up", owner: "kui" },
    // v0.12.0：米露家挪到第二排东侧，门也跟着走
    { x: 524, y: 426, w: 24, h: 12, to: "home_milu", tx: 120, ty: 138, dir: "up", owner: "milu" },
  ];
  return { id: "town", name: "青穗小镇", w, h, tiles, objs, warps };
}

// =====================================================================
// 种苗铺内部
// =====================================================================
function makeStore(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "k");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 100, y: 10 },
    { s: "clock_i", x: 206, y: 14 },
    { s: "counter", x: 28, y: 62, hit: [32, 68, 102, 24], inter: { t: "shop" } },
    { s: "rack", x: 138, y: 40 },
    { s: "shelf", x: 192, y: 44 },
    { s: "plant", x: 8, y: 122, hit: [8, 134, 12, 10] },
    // 右侧里间：窗 + 货架 + 盆栽
    { s: "win_i", x: 258, y: 10 },
    { s: "shelf", x: 264, y: 44 },
    { s: "plant", x: 298, y: 122, hit: [298, 134, 12, 10] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [indoorDoor("town", TOWN_BX.shop + 70, 118)];
  return { id: "store", name: "种苗铺", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 铁匠铺内部
// =====================================================================
function makeForge(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "k");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 52, y: 10 },
    { s: "clock_i", x: 112, y: 14 },
    { s: "counter", x: 28, y: 62, hit: [32, 68, 102, 24], inter: { t: "forge" } },
    { s: "rack", x: 136, y: 28 },
    { s: "furnace", x: 192, y: 42, hit: [194, 58, 30, 26], inter: { t: "text", text: "炉火正旺，墙上挂满了钳子和锤子。" } },
    { s: "anvil", x: 152, y: 94, hit: [154, 102, 24, 10], inter: { t: "text", text: "铁砧被敲得发亮。" } },
    { s: "plant", x: 8, y: 122, hit: [8, 134, 12, 10] },
    // 右侧里间：窗 + 工具架 + 盆栽
    { s: "win_i", x: 256, y: 10 },
    { s: "rack", x: 252, y: 44 },
    { s: "plant", x: 298, y: 122, hit: [298, 134, 12, 10] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [indoorDoor("town", TOWN_BX.forge + 70, 118)];
  return { id: "forge", name: "铁匠铺", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 木匠铺内部
// =====================================================================
function makeCarpenter(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 52, y: 10 },
    { s: "clock_i", x: 112, y: 14 },
    { s: "counter", x: 28, y: 62, hit: [32, 68, 102, 24], inter: { t: "carpenter" } },
    { s: "shelf", x: 192, y: 44 },
    { s: "workbench", x: 140, y: 84, hit: [144, 94, 48, 14], inter: { t: "text", text: "工作台上刨花还没扫，木料码得整整齐齐。" } },
    { s: "plant", x: 8, y: 122, hit: [8, 134, 12, 10] },
    // 右侧里间：窗 + 木料架 + 工作台 + 盆栽
    { s: "win_i", x: 262, y: 10 },
    { s: "shelf", x: 266, y: 44 },
    { s: "table", x: 262, y: 100, hit: [266, 104, 40, 14] },
    { s: "plant", x: 300, y: 124, hit: [300, 136, 12, 10] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [indoorDoor("town", TOWN_BX.carpenter + 70, 118)];
  return { id: "carpenter", name: "木匠铺", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 诊所内部
// =====================================================================
function makeClinic(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "k");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 70, y: 10 },
    { s: "clock_i", x: 112, y: 14 },
    { s: "shelf", x: 12, y: 30, hit: [14, 34, 42, 44], inter: { t: "text", text: "柜子里摆满了瓶瓶罐罐，标签写得工工整整。" } },
    { s: "counter", x: 28, y: 62, hit: [32, 68, 102, 24], inter: { t: "clinicDesk" } },
    { s: "bed", x: 176, y: 46, hit: [180, 52, 44, 40], inter: { t: "text", text: "诊疗床铺得整整齐齐。" } },
    { s: "plant", x: 214, y: 122, hit: [214, 134, 12, 10] },
    // 右侧里间：窗 + 柜子 + 盆栽
    { s: "win_i", x: 264, y: 10 },
    { s: "shelf", x: 262, y: 34 },
    { s: "plant", x: 298, y: 122, hit: [298, 134, 12, 10] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [indoorDoor("town", TOWN_BX.clinic + 70, 118)];
  return { id: "clinic", name: "诊所", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 图书馆内部
// =====================================================================
function makeLibrary(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const shelf = (x: number): MapObjDef => ({ s: "bookshelf", x, y: 24, hit: [x + 2, 46, 44, 22], inter: { t: "read" } });
  const objs: MapObjDef[] = [
    shelf(12), shelf(62), shelf(182),
    { s: "clock_i", x: 114, y: 14 },
    { s: "win_i", x: 134, y: 10 },
    { s: "table", x: 86, y: 104, hit: [90, 108, 40, 14], inter: { t: "text", text: "阅览桌上摊着一本旧书，边角都翻卷了。" } },
    { s: "plant", x: 8, y: 122, hit: [8, 134, 12, 10] },
    // 右侧里间：多一排书架 + 阅览桌 + 窗 + 盆栽
    shelf(238),
    { s: "win_i", x: 250, y: 10 },
    { s: "table", x: 250, y: 110, hit: [254, 114, 40, 14] },
    { s: "plant", x: 298, y: 124, hit: [298, 136, 12, 10] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [indoorDoor("town", TOWN_BX.library + 70, 118)];
  return { id: "library", name: "图书馆", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 教堂内部
// =====================================================================
function makeChurch(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "k");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const pew = (x: number, y: number): MapObjDef => ({ s: "pew", x, y, hit: [x, y + 8, 42, 10], inter: { t: "text", text: "长椅擦得很干净，坐下歇一会儿也不错。" } });
  const objs: MapObjDef[] = [
    { s: "win_i", x: 12, y: 12 },
    { s: "win_i", x: 194, y: 12 },
    { s: "altar", x: 86, y: 30, hit: [90, 46, 60, 24], inter: { t: "altar" } },
    pew(14, 88), pew(184, 88), pew(14, 116), pew(184, 116),
    // 右侧里间：多两排长椅 + 窗 + 盆栽
    { s: "win_i", x: 272, y: 12 },
    pew(248, 88), pew(248, 116),
    { s: "plant", x: 298, y: 126, hit: [298, 138, 12, 10] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [indoorDoor("town", TOWN_BX.church + 70, 118)];
  return { id: "church", name: "教堂", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 旅馆内部
// =====================================================================
function makeInn(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 52, y: 10 },
    { s: "clock_i", x: 112, y: 14 },
    { s: "counter", x: 28, y: 62, hit: [32, 68, 102, 24], inter: { t: "innDesk" } },
    { s: "table", x: 150, y: 78, hit: [154, 86, 40, 14], inter: { t: "text", text: "客人留下的茶杯还没收。" } },
    { s: "table", x: 176, y: 124, hit: [180, 132, 40, 14] },
    { s: "plant", x: 8, y: 122, hit: [8, 134, 12, 10] },
    // 右侧里间：窗 + 两张客桌
    { s: "win_i", x: 258, y: 10 },
    { s: "table", x: 254, y: 82, hit: [258, 90, 40, 14] },
    { s: "table", x: 268, y: 126, hit: [272, 134, 40, 14] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [indoorDoor("town", INN_BX + 70, 296)];
  return { id: "inn", name: "旅馆", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 海边（青穗湾）
// =====================================================================
function makeBeach(): MapDef {
  const w = 30, h = 18;
  const tiles = grid(w, h, "s");
  fill(tiles, 0, 11, w - 1, 17, "w");
  // 岸线：南侧浅滩里露出几块沙，北侧水里凹进几格
  for (const x of [4, 5, 6, 14, 15, 16, 17, 24, 25]) setCh(tiles, x, 11, "s");
  for (const x of [9, 10, 20, 21]) setCh(tiles, x, 10, "w");
  const objs: MapObjDef[] = [
    { s: "sign_sea", x: 264, y: 28, hit: [268, 40, 14, 14], inter: { t: "text", text: "路牌：「青穗湾 · 往北回镇上」" } },
    { s: "rock_big", x: 40, y: 150, hit: [44, 158, 22, 14] },
    { s: "rock_big", x: 402, y: 140, hit: [406, 148, 22, 14] },
    { s: "bush_b", x: 448, y: 36, hit: [450, 44, 24, 10] },
    // 贝壳 / 石头贴花
    { s: "shell", x: 118, y: 92, deco: true },
    { s: "shell", x: 204, y: 138, deco: true },
    { s: "shell", x: 356, y: 78, deco: true },
    { s: "shell", x: 86, y: 176, deco: true },
    { s: "shell", x: 432, y: 168, deco: true },
    { s: "deco_rock", x: 150, y: 60, deco: true },
    { s: "deco_rock", x: 300, y: 104, deco: true },
    { s: "deco_rock", x: 28, y: 84, deco: true },
    { s: "deco_rock", x: 376, y: 134, deco: true },
    { s: "deco_rock", x: 236, y: 150, deco: true },
    // M5：河童常出没的水边（面朝水面按 A，递上黄瓜试试）
    { s: "kappa_spot", x: 384, y: 166, hit: [384, 172, 30, 18], inter: { t: "kappa" } },
  ];
  const warps: Warp[] = [
    { x: 224, y: 0, w: 32, h: 8, to: "town", tx: 384, ty: 448, dir: "up" },
  ];
  return { id: "beach", name: "青穗湾", w, h, tiles, objs, warps };
}

// =====================================================================
// 鸡舍内部（15×10）：鸡窝（收蛋）/ 食槽（喂食）/ 放牧铃
// =====================================================================
function makeCoop(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 52, y: 10 },
    { s: "nest", x: 14, y: 54, hit: [18, 66, 42, 26], inter: { t: "nest" } },
    { s: "trough", x: 88, y: 50, hit: [92, 62, 56, 24], inter: { t: "trough", b: "coop" } },
    { s: "incubator", x: 150, y: 50, hit: [154, 62, 28, 22], inter: { t: "incubator" } },
    { s: "bell", x: 196, y: 44, hit: [198, 56, 18, 22], inter: { t: "bell", b: "coop" } },
    { s: "plant", x: 8, y: 122, hit: [8, 134, 12, 10] },
    // 右侧里间：窗 + 置物架（饲料袋/工具）
    { s: "win_i", x: 262, y: 10 },
    { s: "rack", x: 252, y: 44 },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [{ x: 104, y: 152, w: 32, h: 8, to: "farm", tx: 224, ty: 136, dir: "down" }];
  return { id: "coop", name: "鸡舍", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 畜棚内部（15×10）：食槽 / 繁育簿（配种）/ 放牧铃
// =====================================================================
function makeBarn(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 36, y: 10 },
    { s: "win_i", x: 166, y: 10 },
    { s: "trough", x: 14, y: 52, hit: [18, 64, 72, 24], inter: { t: "trough", b: "barn" } },
    { s: "ledger", x: 110, y: 50, hit: [114, 62, 36, 26], inter: { t: "ledger" } },
    { s: "bell", x: 196, y: 44, hit: [198, 56, 18, 22], inter: { t: "bell", b: "barn" } },
    { s: "plant", x: 8, y: 122, hit: [8, 134, 12, 10] },
    // 右侧里间：窗 + 第二排食槽（里间喂食用的）
    { s: "win_i", x: 270, y: 10 },
    { s: "trough", x: 250, y: 52, hit: [254, 64, 56, 24] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [{ x: 104, y: 152, w: 32, h: 8, to: "farm", tx: 336, ty: 136, dir: "down" }];
  return { id: "barn", name: "畜棚", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// 青穗山谷（M4/M5）：泉矿 · 湖矿 · 女神泉 · 小矮人屋
// =====================================================================
function makeValley(): MapDef {
  const w = 36, h = 22;
  const tiles = grid(w, h, ".");
  // 山谷湖（右下）
  for (let ty = 9; ty < h; ty++) for (let tx = 19; tx < w; tx++) {
    const d = ((tx + 0.5 - 27.5) / 7.2) ** 2 + ((ty + 0.5 - 15) / 4.6) ** 2;
    if (d <= 1) setCh(tiles, tx, ty, "w"); else if (d <= 1.35) setCh(tiles, tx, ty, "s");
  }
  // 女神泉（左中）
  for (let ty = 12; ty <= 19; ty++) for (let tx = 7; tx <= 16; tx++) {
    const d = ((tx + 0.5 - 11.5) / 3.2) ** 2 + ((ty + 0.5 - 15.5) / 2.2) ** 2;
    if (d <= 1) setCh(tiles, tx, ty, "w"); else if (d <= 1.5) setCh(tiles, tx, ty, "s");
  }
  // 路：北面入口 → 横向主路 → 左侧下到矮人屋 / 中间去看湖
  fill(tiles, 17, 0, 18, 4, "p");
  fill(tiles, 2, 4, 33, 4, "p");
  fill(tiles, 4, 5, 6, 18, "p");
  fill(tiles, 17, 5, 18, 9, "p");

  const objs: MapObjDef[] = [
    // 两座矿洞入口（门口传送点在碰撞框下方的路上）
    { s: "mine_entrance", x: 28, y: 12, hit: [32, 30, 48, 34] },
    { s: "mine_entrance", x: 432, y: 12, hit: [436, 30, 48, 34] },
    // 小矮人屋
    { s: "dwarf_hut", x: 16, y: 198, hit: [24, 236, 88, 56] },
    // 泉之女神（站在北侧面向下按 A）
    { s: "goddess_shrine", x: 168, y: 164, hit: [172, 182, 26, 14], inter: { t: "goddess" } },
    // 路牌
    { s: "sign_valley", x: 312, y: 36, hit: [316, 48, 14, 14], inter: { t: "text", text: "「青穗山谷」—— 泉矿、湖矿、女神泉与矮人屋，都在这里。" } },
    // 树与灌木（贴边，不挡主路）
    { s: "tree_big", x: 8, y: -24, hit: [26, 28, 58, 26] },
    { s: "tree_big", x: 492, y: -22, hit: [510, 30, 58, 26] },
    { s: "tree_small", x: 140, y: 300, hit: [152, 332, 40, 18] },
    { s: "bush", x: 30, y: 130 },
    { s: "bush_b", x: 260, y: 280, hit: [260, 288, 24, 10] },
    { s: "rock_big", x: 420, y: 118, hit: [424, 126, 22, 14] },
    { s: "rock_big", x: 118, y: 150, hit: [122, 158, 22, 14] },
    { s: "deco_rock", x: 300, y: 44, deco: true },
    { s: "deco_fw", x: 360, y: 92, deco: true },
    { s: "deco_fy", x: 120, y: 260, deco: true },
  ];
  const warps: Warp[] = [
    { x: 272, y: 0, w: 32, h: 8, to: "farm", tx: 22, ty: 444, dir: "down" },
    { x: 44, y: 66, w: 24, h: 14, to: "springmine:1", tx: 40, ty: 44, dir: "up" },
    { x: 448, y: 66, w: 24, h: 14, to: "lakemine:1", tx: 40, ty: 44, dir: "up" },
    { x: 74, y: 296, w: 24, h: 12, to: "dwarf_hut", tx: 120, ty: 138, dir: "up" },
  ];
  return { id: "valley", name: "青穗山谷", w, h, tiles, objs, warps };
}

// =====================================================================
// 小矮人屋（20×10）：七兄弟与告示牌
// =====================================================================
function makeDwarfHut(): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 52, y: 10 },
    { s: "win_i", x: 196, y: 10 },
    { s: "shelf", x: 14, y: 40 },
    { s: "rack", x: 244, y: 40 },
    { s: "table", x: 152, y: 92, hit: [156, 100, 40, 14], inter: { t: "text", text: "矮人们的桌边摆着一排小碗，碗里还冒着白气。" } },
    { s: "dwarf_board", x: 238, y: 96, hit: [242, 112, 28, 16], inter: { t: "dwarfHelp" } },
    { s: "plant", x: 8, y: 122, hit: [8, 134, 12, 10] },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  const warps: Warp[] = [{ x: 104, y: 152, w: 32, h: 8, to: "valley", tx: 130, ty: 318, dir: "down" }];
  return { id: "dwarf_hut", name: "矮人屋", w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
// v0.12.0 农舍改建系统重做：Lv3「加建二楼」= 一楼起居 + 木楼梯 → 二楼卧室；
// Lv4「改造别墅」= 更宽敞的一楼 + 木楼梯 → 更大的二楼卧室兼书房。
// 一楼沿用 house_lv3 / house_villa（带厨房 _k），二楼是 house_lv3_up / house_villa_up。
// =====================================================================
function makeHouseLv3(withKitchen: boolean): MapDef {
  const w = 24, h = 13; // 384×208
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 24, y: 10 },
    { s: "win_i", x: 92, y: 10 },
    { s: "clock_i", x: 142, y: 14 },
    { s: "win_i", x: 264, y: 10 },
    // 一楼起居角：置物架 / 书架 / 电视 / 茶几
    { s: "shelf", x: 14, y: 44, hit: [16, 48, 42, 44] },
    { s: "bookshelf", x: 68, y: 44, hit: [70, 48, 46, 42], inter: { t: "text", text: "书架上多了好几本新书。" } },
    { s: "tv", x: 116, y: 58, hit: [118, 62, 24, 24], inter: { t: "tv" } },
    { s: "table", x: 74, y: 104, hit: [78, 108, 38, 14] },
    { s: "plant", x: 14, y: 170, hit: [14, 182, 12, 10] },
    // 上楼的木楼梯（点按 / 面朝按确认就能上二楼卧室）
    { s: "stairs_up", x: 160, y: 36, hit: [162, 54, 28, 28], inter: { t: "stairs", dir: "up" } },
    // 大储物箱（搬家后还放在一楼）
    { s: "chest", x: 122, y: 166, hit: [126, 178, 30, 18], inter: { t: "chest" } },
    { s: "mat", x: 180, y: 192, deco: true },
  ];
  if (withKitchen) {
    objs.push(
      { s: "kitchen", x: 228, y: 44, hit: [232, 54, 72, 26], inter: { t: "kitchen" } },
      { s: "fridge", x: 314, y: 42, hit: [317, 52, 24, 30], inter: { t: "fridge" } },
      { s: "table", x: 246, y: 122, hit: [250, 126, 38, 14] },
      { s: "plant", x: 352, y: 170, hit: [352, 182, 12, 10] },
    );
  } else {
    objs.push(
      { s: "planks", x: 238, y: 56, hit: [240, 68, 44, 16], inter: { t: "planks" } },
      { s: "planks", x: 294, y: 82, flip: true },
      { s: "table", x: 246, y: 122, hit: [250, 126, 38, 14] },
      { s: "plant", x: 352, y: 170, hit: [352, 182, 12, 10] },
    );
  }
  const warps: Warp[] = [
    { x: 174, y: 200, w: 36, h: 8, to: "farm", tx: 74, ty: 140, dir: "down", guard: "outdoor" },
  ];
  return { id: withKitchen ? "house_lv3_k" : "house_lv3", name: "农舍", w, h, tiles, objs, warps, indoor: true };
}

/** Lv3 二楼：卧室（双人床在这里，睡觉要上楼） */
function makeHouseLv3Up(): MapDef {
  const w = 22, h = 11; // 352×176
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 34, y: 10 },
    { s: "win_i", x: 120, y: 10 },
    { s: "clock_i", x: 166, y: 14 },
    { s: "win_i", x: 212, y: 10 },
    // 下楼楼梯
    { s: "stairs_down", x: 292, y: 36, hit: [294, 56, 28, 28], inter: { t: "stairs", dir: "down" } },
    // 床（上楼后在这里睡觉）
    { s: "bed", x: 24, y: 48, hit: [28, 54, 44, 40], inter: { t: "sleep" } },
    { s: "bookshelf", x: 84, y: 46, hit: [86, 50, 46, 42], inter: { t: "text", text: "床头书架上摆着农事笔记和几本画册。" } },
    { s: "shelf", x: 140, y: 44, hit: [142, 48, 42, 44] },
    { s: "table", x: 96, y: 104, hit: [100, 108, 38, 14] },
    { s: "tv", x: 148, y: 104, hit: [150, 108, 24, 24], inter: { t: "tv" } },
    { s: "plant", x: 18, y: 140, hit: [18, 152, 12, 10] },
    { s: "plant", x: 262, y: 142, hit: [262, 154, 12, 10] },
  ];
  return { id: "house_lv3_up", name: "农舍二楼", w, h, tiles, objs, warps: [], indoor: true };
}

function makeHouseVilla(withKitchen: boolean): MapDef {
  const w = 26, h = 14; // 416×224
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 30, y: 10 },
    { s: "win_i", x: 112, y: 10 },
    { s: "clock_i", x: 166, y: 14 },
    { s: "win_i", x: 280, y: 10 },
    { s: "win_i", x: 356, y: 10 },
    // 别墅一楼：会客厅
    { s: "shelf", x: 14, y: 42, hit: [16, 46, 42, 44] },
    { s: "bookshelf", x: 68, y: 42, hit: [70, 46, 46, 42], inter: { t: "text", text: "书架上多了好几本新书。" } },
    { s: "tv", x: 126, y: 50, hit: [128, 54, 24, 24], inter: { t: "tv" } },
    { s: "table", x: 58, y: 100, hit: [62, 104, 38, 14] },
    { s: "plant", x: 14, y: 184, hit: [14, 196, 12, 10] },
    // 上楼的木楼梯
    { s: "stairs_up", x: 176, y: 36, hit: [178, 54, 28, 28], inter: { t: "stairs", dir: "up" } },
    // 储物箱
    { s: "chest", x: 136, y: 184, hit: [140, 196, 30, 18], inter: { t: "chest" } },
    { s: "mat", x: 194, y: 208, deco: true },
  ];
  if (withKitchen) {
    objs.push(
      { s: "kitchen", x: 250, y: 44, hit: [254, 54, 72, 26], inter: { t: "kitchen" } },
      { s: "fridge", x: 336, y: 42, hit: [339, 52, 24, 30], inter: { t: "fridge" } },
      { s: "table", x: 246, y: 124, hit: [250, 128, 38, 14] },
      { s: "table", x: 306, y: 124, hit: [310, 128, 38, 14] },
      { s: "plant", x: 376, y: 168, hit: [376, 180, 12, 10] },
    );
  } else {
    objs.push(
      { s: "planks", x: 258, y: 56, hit: [260, 68, 44, 16], inter: { t: "planks" } },
      { s: "planks", x: 314, y: 84, flip: true },
      { s: "table", x: 246, y: 124, hit: [250, 128, 38, 14] },
      { s: "table", x: 306, y: 124, hit: [310, 128, 38, 14] },
      { s: "plant", x: 376, y: 168, hit: [376, 180, 12, 10] },
    );
  }
  const warps: Warp[] = [
    { x: 190, y: 216, w: 36, h: 8, to: "farm", tx: 74, ty: 140, dir: "down", guard: "outdoor" },
  ];
  return { id: withKitchen ? "house_villa_k" : "house_villa", name: "别墅", w, h, tiles, objs, warps, indoor: true };
}

/** Lv4 二楼：主卧 + 书房 */
function makeHouseVillaUp(): MapDef {
  const w = 24, h = 12; // 384×192
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const objs: MapObjDef[] = [
    { s: "win_i", x: 34, y: 10 },
    { s: "win_i", x: 124, y: 10 },
    { s: "clock_i", x: 170, y: 14 },
    { s: "win_i", x: 208, y: 10 },
    // 下楼楼梯
    { s: "stairs_down", x: 324, y: 36, hit: [326, 56, 28, 28], inter: { t: "stairs", dir: "down" } },
    // 主卧
    { s: "bed", x: 28, y: 48, hit: [32, 54, 44, 40], inter: { t: "sleep" } },
    { s: "shelf", x: 88, y: 44, hit: [90, 48, 42, 44] },
    { s: "bookshelf", x: 142, y: 44, hit: [144, 48, 46, 42], inter: { t: "text", text: "书架上多了好几本新书。" } },
    { s: "tv", x: 198, y: 52, hit: [200, 56, 24, 24], inter: { t: "tv" } },
    // 书房角：书桌 + 茶几 + 盆栽
    { s: "workbench", x: 100, y: 108, hit: [104, 118, 52, 14], inter: { t: "text", text: "书桌上摊着一本翻到一半的相册，旁边还有一束晒干的花。" } },
    { s: "table", x: 184, y: 112, hit: [188, 116, 38, 14] },
    { s: "plant", x: 14, y: 160, hit: [14, 172, 12, 10] },
    { s: "plant", x: 272, y: 140, hit: [272, 152, 12, 10] },
  ];
  return { id: "house_villa_up", name: "别墅二楼", w, h, tiles, objs, warps: [], indoor: true };
}

// =====================================================================
// v0.11.0：居民住宅室内（20×10，和镇上其他屋子一样的镜头比例）
// =====================================================================
function makeHome(id: string, name: string, owner: string, variant: number, backTx: number, backTy: number): MapDef {
  const w = 20, h = 10;
  const tiles = grid(w, h, "f");
  fill(tiles, 0, 0, w - 1, 2, "#");
  const ownerName = ({ xu: "老许", chun: "春婶", lan: "阿岚", milu: "米露", shi: "石青", kui: "小葵" } as Record<string, string>)[owner] || "主人";
  const notes: string[][] = [
    ["桌上摆着一壶刚泡好的茶。", "台子上晒着几把干草。"],
    ["桌角放着一台老式座钟，走时很准。", "墙上挂着几张旧照片。"],
    ["屋子里飘着淡淡的黄油香。", "架子上码着一排面粉袋。"],
    ["桌上摊着半张没画完的水彩。", "墙角靠着几支旧画笔。"],
    ["柜子里摆着许多细小的齿轮和工具。", "墙上挂着一只修好的大挂钟。"],
    ["门边放着一个装满信的邮包。", "桌上摊着一本记满名字的册子。"],
  ];
  const note = notes[variant % notes.length];
  const objs: MapObjDef[] = [
    { s: "win_i", x: 48, y: 10 },
    { s: "clock_i", x: 112, y: 14 },
    { s: "bed", x: 14, y: 44, hit: [18, 50, 44, 40], inter: { t: "text", text: `${ownerName}的床铺叠得整整齐齐。` } },
    { s: "table", x: 96, y: 96, hit: [100, 100, 40, 14], inter: { t: "text", text: note[0] } },
    { s: "shelf", x: 192, y: 44, hit: [194, 48, 42, 44], inter: { t: "text", text: note[1] } },
    { s: "plant", x: 298, y: 122, hit: [298, 134, 12, 10] },
    { s: "win_i", x: 256, y: 10 },
    { s: "chest", x: 236, y: 92, hit: [240, 104, 34, 22], inter: { t: "text", text: "箱子上挂着一把小锁，还是别乱翻了。" } },
    { s: "mat", x: 106, y: 146, deco: true },
  ];
  if (variant % 2 === 0) objs.push({ s: "bookshelf", x: 250, y: 42, hit: [252, 46, 48, 44], inter: { t: "text", text: "书架上整整齐齐码着一排书。" } });
  else objs.push({ s: "workbench", x: 248, y: 82, hit: [252, 92, 56, 14], inter: { t: "text", text: "工作台上放着几件做到一半的小玩意儿。" } });
  const warps: Warp[] = [{ x: 104, y: 152, w: 32, h: 8, to: "town", tx: backTx, ty: backTy, dir: "down" }];
  return { id, name, w, h, tiles, objs, warps, indoor: true };
}

// =====================================================================
const BUILDERS: Record<string, () => MapDef> = {
  farm: makeFarm, house: makeHouse, house_big: () => makeHouseBig(false), house_big_k: () => makeHouseBig(true),
  house_lv3: () => makeHouseLv3(false), house_lv3_k: () => makeHouseLv3(true), house_lv3_up: makeHouseLv3Up,
  house_villa: () => makeHouseVilla(false), house_villa_k: () => makeHouseVilla(true), house_villa_up: makeHouseVillaUp,
  town: makeTown, store: makeStore, forge: makeForge, carpenter: makeCarpenter, clinic: makeClinic,
  library: makeLibrary, church: makeChurch, inn: makeInn, beach: makeBeach,
  coop: makeCoop, barn: makeBarn,
  valley: makeValley, dwarf_hut: makeDwarfHut,
  home_xu: () => makeHome("home_xu", "老许家", "xu", 0, 118, 288),
  home_chun: () => makeHome("home_chun", "春婶家", "chun", 1, 666, 288),
  home_lan: () => makeHome("home_lan", "阿岚家", "lan", 5, 224, 288),
  home_milu: () => makeHome("home_milu", "米露家", "milu", 2, 536, 442),
  home_shi: () => makeHome("home_shi", "石青家", "shi", 4, 184, 442),
  home_kui: () => makeHome("home_kui", "小葵家", "kui", 3, 316, 442),
};
const cache: Record<string, MapRT> = {};

export function getMap(id: string): MapRT {
  if (cache[id]) return cache[id];
  const mp = parseMineMapId(id);
  const def = mp ? buildMineDef(mp.mine, mp.floor) : (BUILDERS[id] || makeFarm)();
  const solid: boolean[][] = [];
  for (let y = 0; y < def.h; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < def.w; x++) row.push(SOLID_CHARS.includes(def.tiles[y][x]));
    solid.push(row);
  }
  const objs: ObjRT[] = def.objs.map((o) => {
    const sp = SPR[o.s];
    const w = sp ? sp[2] : 0;
    const h = sp ? sp[3] : 0;
    const anc = ANC[o.s] || [0, 0];
    const dx = o.x + anc[0];
    const dy = o.y + anc[1];
    const sortY = o.hit ? o.hit[1] + o.hit[3] : dy + h;
    return { s: o.s, dx, dy, w, h, sortY, hit: o.hit, inter: o.inter, deco: o.deco, flip: o.flip };
  });
  const rt: MapRT = { def, objs, solid, pxW: def.w * 16, pxH: def.h * 16 };
  cache[id] = rt;
  return rt;
}

export function isIndoorMap(id: string): boolean {
  if (isMineMapId(id)) return true;
  return !!(BUILDERS[id] && getMap(id).def.indoor);
}

/**
 * v0.12.0 农舍楼内楼梯落点：站在楼梯正前方一格（hit 框下沿再往下 12px）。
 * 上二楼 / 下一楼时都落到目标的这个位置；没有楼梯的地图返回 null。
 */
export function stairLanding(mapId: string): { x: number; y: number } | null {
  if (!BUILDERS[mapId]) return null;
  const o = getMap(mapId).def.objs.find((x) => x.inter?.t === "stairs");
  if (!o || !o.hit) return null;
  return { x: o.hit[0] + Math.round(o.hit[2] / 2), y: o.hit[1] + o.hit[3] + 12 };
}

export function exportAllMapIds(): string[] {
  return Object.keys(BUILDERS);
}
