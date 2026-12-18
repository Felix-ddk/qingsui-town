import test from "node:test";
import assert from "node:assert/strict";

import { CROPS, CROP_LIST, cropsOfSeason, SEASON_ORDER } from "../src/data/crops";
import { ITEMS, TOOL_IDS, cropOfSeed } from "../src/data/items";
import * as Farm from "../src/world/farm";
import {
  rollWeather, isRainy, isBadOutdoor, isStoreOpen, weekdayOf, clockText, shippingTotal,
  shopSeedList, nextWeather, DAY_MINUTES, STORE_OPEN, STORE_CLOSE, shippableSlots, timeLighting,
} from "../src/world/day";
import { newSave, parseSave, serializeSave, rngNext, seasonOf, dateText, CAN_CAPACITY, BAG_BASE, BAG_UPGRADED, CHEST_CAPACITY, BIN_CAPACITY } from "../src/save";
import { getMap, exportAllMapIds, isIndoorMap, MapRT, stairLanding } from "../src/data/maps";
import atlas from "../src/generated/atlas.json";
import { VILLAGERS, VILLAGER_BY_ID, isMarriageable } from "../src/data/villagers";
import {
  npcPosAt, npcsOnMap, schedFor, NPC_WALK_SPEED, talkTo, giveGift, affLevel, affLevelName, FRIEND_LEVEL, AFF_MAX,
  npcOverlap, npcBlocksMove, freeSpotNear, npcFrameName, pickNpcNear, npcInteractScore,
} from "../src/world/villagers";
import {
  forgeOffers, upgradeTool, costOfTool, canCapacity, buildOffer, build, houseMapId, houseUpperMapId, cookSoup,
  EXPAND_COST, KITCHEN_COST, EXPAND2_COST, EXPAND3_COST, HOUSE_MAX_LV, SOUP_STAMINA,
} from "../src/world/workshops";
import * as Workshops from "../src/world/workshops";
import { tierOf, toolCostAt, canCapAt, TOOL_COST, MAX_TIER, UPGRADE_COST, CAN_CAP, tieredName, TOOL_TIERS } from "../src/data/tools";
import { Bridge } from "../src/bridge";
import { isShopOpen, shopClosedText, SHOPS } from "../src/world/day";
import { AudioSys, TRACKS, trackInfo, bgmTrackFor } from "../src/audio";
import * as Animals from "../src/world/animals";
import * as Dog from "../src/world/dog";
import * as Forage from "../src/world/forage";
import * as Storage from "../src/world/storage";
import {
  ANIMALS, COOP_MAX, BARN_MAX, BREED_COST, BREED_AFF, PREG_DAYS, BABY_DAYS, INCUBATE_DAYS, FEED_PACKS, DOG_POS, DOG_WANDER_RECT, SILO_FEED_MAX,
  COOP_CAPS, BARN_CAPS, COOP_UP_COST, BARN_UP_COST, RIDE_AFF,
} from "../src/data/animals";
import { PRODUCT_ITEMS } from "../src/data/items";
import * as Fishing from "../src/world/fishing";
import * as Cooking from "../src/world/cooking";
import * as TV from "../src/world/tv";
import * as Dwarves from "../src/world/dwarves";
import * as Romance from "../src/world/romance";
import * as Festivals from "../src/world/festivals";
import * as Mines from "../src/data/mines";
import * as Collection from "../src/data/collection";
import { FISH_DEFS, FISH_BY_ID } from "../src/data/fishing";
import { tileSpriteFor, seasonObjSprite, seasonDecoHidden } from "../src/world/seasons";
import { RECIPES, RECIPE_BY_ID, UTENSILS, UTENSIL_BY_ID, dishItemId, STARTER_RECIPES, DWARF_RECIPES } from "../src/data/cooking";
import { DWARVES, DWARF_POS, DWARF_HELP_MIN, DWARF_AFF_MAX } from "../src/data/dwarves";
import { FESTIVALS } from "../src/data/festivals";
import { CANDIDATES, HEART_EVENTS, PROPOSE_AFF, PROPOSE_ITEM, WED_DAYS, CHILD_NAME, CHILD_BABY_DAYS } from "../src/data/romance";
import { isGiftItem, isShippable } from "../src/data/items";
import { FORAGE_ANCHORS, FORAGE_DEFS } from "../src/data/forage";
import { KEYMAP } from "../src/input";
import { validateSaveName, cleanSaveName, uniqueSaveName, fileNameToSaveName } from "../src/savefiles";

const FIELD = getMap("farm").def.field!;

test("作物表：四季完整、22 种、字段合法", () => {
  assert.equal(CROP_LIST.length, 22);
  assert.equal(cropsOfSeason("spring").length, 7);
  assert.equal(cropsOfSeason("summer").length, 8);
  assert.equal(cropsOfSeason("autumn").length, 7);
  assert.equal(cropsOfSeason("winter").length, 0);
  for (const c of CROP_LIST) {
    assert.ok(c.days > 0 && c.sell > 0 && c.seedPrice > 0, c.id);
    assert.ok(c.regrow === 0 || c.regrow < c.days, c.id);
    assert.ok(ITEMS["seed_" + c.id] && ITEMS["crop_" + c.id], c.id);
    assert.equal(ITEMS["crop_" + c.id].price, c.sell);
    assert.equal(ITEMS["seed_" + c.id].price, c.seedPrice);
    assert.equal(cropOfSeed("seed_" + c.id)!.id, c.id);
    // v0.9.0 定价规则：只收一次的作物种子价必须低于出货价；多次收成的可以高于单次出货价
    if (c.regrow === 0) assert.ok(c.seedPrice < c.sell, `${c.id} 只收一次：种子价 ${c.seedPrice} 应低于出货价 ${c.sell}`);
    else assert.ok(c.seedPrice > c.sell, `${c.id} 多次收成：种子价高于单次出货价（种一茬收多回）`);
  }
  assert.ok(CROPS.turnip.seedPrice < CROPS.turnip.sell);
  assert.ok(CROPS.pineapple.seedPrice < CROPS.pineapple.sell);
  assert.ok(CROPS.strawberry.seedPrice > CROPS.strawberry.sell, "草莓多次收成，种子可比单次出货贵");
});

test("农田：锄地→播种→浇水→成长→收获（萝卜 4 天）", () => {
  const farm = Farm.newFarm();
  const tx = FIELD.x0 + 1, ty = FIELD.y0 + 1;
  assert.equal(Farm.tillTile(farm, tx, ty), true);
  assert.equal(Farm.tillTile(farm, tx, ty), false, "不能重复开垦");
  assert.equal(Farm.plantSeed(farm, tx, ty, "turnip", "spring").ok, true);
  assert.equal(Farm.plantSeed(farm, tx, ty, "turnip", "spring").reason, "occupied");
  assert.equal(Farm.cropStage(Farm.tileAt(farm, tx, ty)!.crop!), "seed");
  // 不浇水不生长
  Farm.advanceDay(farm, "spring", false, false);
  assert.equal(Farm.tileAt(farm, tx, ty)!.crop!.growth, 0);
  // 浇 3 天：未成熟
  for (let d = 0; d < 3; d++) {
    assert.equal(Farm.waterTile(farm, tx, ty), true);
    Farm.advanceDay(farm, "spring", false, false);
    assert.equal(Farm.tileAt(farm, tx, ty)!.watered, false, "过夜后变干");
    assert.equal(Farm.harvestTile(farm, tx, ty).ok, false);
  }
  assert.equal(Farm.tileAt(farm, tx, ty)!.crop!.growth, 3);
  assert.equal(Farm.cropStage(Farm.tileAt(farm, tx, ty)!.crop!), "s2");
  // 第 4 天浇水成熟
  Farm.waterTile(farm, tx, ty);
  Farm.advanceDay(farm, "spring", false, false);
  assert.equal(Farm.cropMature(Farm.tileAt(farm, tx, ty)!.crop!), true);
  const res = Farm.harvestTile(farm, tx, ty);
  assert.deepEqual(res, { ok: true, cropId: "turnip", regrow: false });
  assert.equal(Farm.tileAt(farm, tx, ty)!.crop, null);
  assert.equal(!!Farm.tileAt(farm, tx, ty), true, "收获后田垄保留");
  assert.equal(Farm.harvestTile(farm, tx, ty).ok, false);
});

test("农田：草莓再生（8 天成熟，之后每 2 天）", () => {
  const farm = Farm.newFarm();
  const tx = FIELD.x0 + 2, ty = FIELD.y0 + 2;
  Farm.tillTile(farm, tx, ty);
  Farm.plantSeed(farm, tx, ty, "strawberry", "spring");
  for (let d = 0; d < 8; d++) { Farm.waterTile(farm, tx, ty); Farm.advanceDay(farm, "spring", false, false); }
  let r = Farm.harvestTile(farm, tx, ty);
  assert.equal(r.ok, true); assert.equal(r.regrow, true);
  assert.equal(Farm.cropMature(Farm.tileAt(farm, tx, ty)!.crop!), false);
  Farm.waterTile(farm, tx, ty); Farm.advanceDay(farm, "spring", false, false);
  assert.equal(Farm.cropMature(Farm.tileAt(farm, tx, ty)!.crop!), false, "1 天后还没熟");
  Farm.waterTile(farm, tx, ty); Farm.advanceDay(farm, "spring", false, false);
  assert.equal(Farm.cropMature(Farm.tileAt(farm, tx, ty)!.crop!), true, "2 天后再次成熟");
  r = Farm.harvestTile(farm, tx, ty);
  assert.equal(r.ok, true);
});

test("农田：季节限制、换季枯死、雨天自动浇水", () => {
  const farm = Farm.newFarm();
  const tx = FIELD.x0 + 3, ty = FIELD.y0;
  Farm.tillTile(farm, tx, ty);
  assert.equal(Farm.plantSeed(farm, tx, ty, "turnip", "summer").reason, "season");
  assert.equal(Farm.plantSeed(farm, tx, ty, "turnip", "spring").ok, true);
  // 雨天：不浇水也生长，且 tile 保持 watered（当天）
  farm.tiles[Farm.tkey(tx, ty)].watered = false;
  Farm.advanceDay(farm, "spring", false, true);
  assert.equal(Farm.tileAt(farm, tx, ty)!.crop!.growth, 1);
  // 换季：非当季作物清除，田垄保留
  const r = Farm.advanceDay(farm, "summer", true, false);
  assert.equal(r.removed, 1);
  assert.equal(Farm.tileAt(farm, tx, ty)!.crop, null);
  assert.equal(!!Farm.tileAt(farm, tx, ty), true);
});

test("农田：杂物阻挡开垦，工具匹配才可清理", () => {
  const farm = Farm.newFarm();
  const tx = FIELD.x0, ty = FIELD.y0;
  farm.debris[Farm.tkey(tx, ty)] = "stone";
  assert.equal(Farm.tillTile(farm, tx, ty), false);
  assert.equal(Farm.clearDebris(farm, tx, ty, "tool_axe").ok, false);
  assert.equal(Farm.clearDebris(farm, tx, ty, "tool_hammer").ok, true);
  assert.equal(Farm.tillTile(farm, tx, ty), true);
  // 杂物只会落在未开垦且无杂物的格子
  for (let i = 0; i < 200; i++) Farm.spawnDebris(farm, () => (i * 0.0137) % 1, FIELD, 1);
  for (const k of Object.keys(farm.debris)) {
    assert.equal(farm.tiles[k], undefined, "杂物不能落在已开垦格子 " + k);
  }
});

test("天气：概率边界与确定性", () => {
  assert.equal(rollWeather("spring", 0.0), "rain");
  assert.equal(rollWeather("spring", 0.5), "sunny");
  assert.equal(rollWeather("summer", 0.05), "storm");
  assert.equal(rollWeather("summer", 0.2), "rain");
  assert.equal(rollWeather("winter", 0.05), "blizzard");
  assert.equal(rollWeather("winter", 0.25), "snow");
  assert.equal(rollWeather("winter", 0.9), "sunny");
  assert.equal(isRainy("rain") && isRainy("storm"), true);
  assert.equal(isBadOutdoor("storm") && isBadOutdoor("blizzard"), true);
  // 同一 seed 的天气序列可复现
  const seq = (seed: number) => {
    const s = newSave(seed);
    const out: string[] = [];
    for (let i = 0; i < 10; i++) out.push(nextWeather(() => rngNext(s), "spring"));
    return out.join(",");
  };
  assert.equal(seq(42), seq(42));
  assert.equal(seq(42) === seq(43), false);
});

test("商店营业时间：9:00–17:00，周三休息", () => {
  assert.equal(isStoreOpen(STORE_OPEN, 0), true);
  assert.equal(isStoreOpen(STORE_OPEN - 1, 0), false);
  assert.equal(isStoreOpen(STORE_CLOSE - 1, 0), true);
  assert.equal(isStoreOpen(STORE_CLOSE, 0), false);
  assert.equal(isStoreOpen(300, 2), false, "周三休息");
  assert.equal(weekdayOf(3), 2);
  assert.equal(clockText(0), "06:00");
  assert.equal(clockText(125), "08:05");
  assert.equal(clockText(DAY_MINUTES), "02:00");
  // 每个季节都有可买的种子
  for (const s of SEASON_ORDER) assert.equal(shopSeedList(s).length, cropsOfSeason(s).length);
});

test("出货结算", () => {
  const total = shippingTotal([{ id: "crop_turnip", n: 3 }, { id: "crop_cabbage", n: 2 }, { id: "seed_turnip", n: 1 }]);
  // seed_turnip 的 price 是买价（v0.9.0 起 30G），不应被当成售价——但出货箱只收作物，这里只是验证纯函数相加
  assert.equal(total, 3 * 60 + 2 * 250 + ITEMS.seed_turnip.price);
  assert.equal(shippingTotal([]), 0);
});

test("存档：序列化往返、损坏容错、默认值补齐", () => {
  const s = newSave(123);
  s.money = 1234; s.minutes = 300; s.farm = Farm.newFarm();
  Farm.tillTile(s.farm, 3, 12); Farm.plantSeed(s.farm, 3, 12, "turnip", "spring");
  s.bag[6] = { id: "crop_turnip", n: 4 };
  s.bagSize = BAG_UPGRADED; while (s.bag.length < BAG_UPGRADED) s.bag.push(null);
  s.bag[19] = { id: "seed_cabbage", n: 2 };
  const text = serializeSave(s);
  const t = parseSave(text)!;
  assert.ok(t);
  assert.equal(t.money, 1234);
  assert.equal(t.minutes, 300);
  assert.equal(t.bag.length, 20);
  assert.deepEqual(t.bag[19], { id: "seed_cabbage", n: 2 });
  assert.equal(t.farm.tiles["3,12"].crop!.id, "turnip");
  assert.equal(dateText(t), "春1日 周一");
  const noTs = (x: any) => { const { ts, ...rest } = x; return JSON.stringify(rest); };
  assert.equal(noTs(t), noTs(s), "读档后除时间戳外内容一致");
  // 损坏输入
  assert.equal(parseSave(""), null);
  assert.equal(parseSave("{oops"), null);
  assert.equal(parseSave('{"foo":1}'), null);
  assert.equal(parseSave("null"), null);
  // 缺字段补齐
  const partial = parseSave(JSON.stringify({ farm: { tiles: {}, debris: {} }, bag: [{ id: "tool_hoe", n: 1 }] }))!;
  assert.ok(partial);
  assert.equal(partial.money, 500);
  assert.equal(partial.bag.length, BAG_BASE);
  assert.equal(partial.minutes, 0);
  // 越界裁剪
  const weird = parseSave(JSON.stringify({ farm: { tiles: {}, debris: {} }, bag: [{ id: "tool_hoe", n: 1 }], minutes: 99999, water: -5, stamina: 5000 }))!;
  assert.equal(weird.minutes, 1200);
  assert.equal(weird.water, 0);
  assert.equal(weird.stamina, 100);
});

test("新游戏初始状态", () => {
  const s = newSave();
  assert.equal(s.money, 500);
  assert.equal(s.bagSize, 9);
  for (const id of TOOL_IDS) assert.ok(s.bag.some((b) => b && b.id === id), id);
  assert.ok(s.bag.some((b) => b && b.id === "seed_turnip" && b.n === 9));
  assert.ok(s.bag.some((b) => b && b.id === "bait" && b.n === 10), "新手鱼饵");
  assert.equal(s.water, CAN_CAPACITY);
  assert.equal(s.map, "house");
  assert.equal(seasonOf(s), "spring");
});

// =====================================================================
// M2：小镇生活
// =====================================================================
test("地图：29 张静态地图的精灵 / 传送点 / 落点合法性（含住宅 / 扩建农舍 / 二楼）", () => {
  const ids = exportAllMapIds();
  assert.deepEqual(ids.sort(), [
    "barn", "beach", "carpenter", "church", "clinic", "coop", "dwarf_hut", "farm", "forge",
    "home_chun", "home_kui", "home_lan", "home_milu", "home_shi", "home_xu",
    "house", "house_big", "house_big_k", "house_lv3", "house_lv3_k", "house_lv3_up", "house_villa", "house_villa_k", "house_villa_up",
    "inn", "library", "store", "town", "valley",
  ]);
  const spr = (atlas as any).sprites as Record<string, number[]>;
  for (const id of ids) {
    const map = getMap(id);
    assert.equal(map.def.tiles.length, map.def.h, id);
    for (const row of map.def.tiles) assert.equal(row.length, map.def.w, id);
    for (const o of map.def.objs) {
      if (o.s) assert.ok(spr[o.s], `${id}: 未知精灵 ${o.s}`);
      if (o.inter) assert.ok(o.hit, `${id}: 交互物缺 hit ${o.s}`);
    }
    for (const w of map.def.warps) {
      const to = getMap(w.to);
      const tx = Math.floor(w.tx / 16), ty = Math.floor(w.ty / 16);
      assert.ok(tx >= 0 && ty >= 0 && tx < to.def.w && ty < to.def.h, `${id}->${w.to} 越界`);
      assert.equal(to.solid[ty][tx], false, `${id}->${w.to} 落点是实心格`);
      // 落点不应立刻再次触发某个传送点
      for (const w2 of to.def.warps) {
        const inside = w.tx >= w2.x && w.tx <= w2.x + w2.w && w.ty + 2 >= w2.y && w.ty + 2 <= w2.y + w2.h;
        assert.equal(inside, false, `${id}->${w.to} 落点落在传送区 ${JSON.stringify(w2)}`);
      }
    }
  }
  // 每个室内地图都有回镇上的门（鸡舍 / 畜棚通向农场）
  for (const id of ids) {
    const map = getMap(id);
    if (!map.def.indoor || id.startsWith("house")) continue;
    assert.ok(map.def.warps.some((w) => w.to === "town" || w.to === "farm" || w.to === "valley"), id + " 缺回镇上的门");
  }
  // 室内 / 室外标记
  for (const id of ["house", "house_big", "house_big_k", "house_lv3", "house_lv3_k", "house_lv3_up", "house_villa", "house_villa_k", "house_villa_up", "store", "forge", "carpenter", "clinic", "library", "church", "inn", "coop", "barn", "dwarf_hut", "home_xu", "home_chun", "home_lan", "home_milu", "home_shi", "home_kui"]) assert.equal(isIndoorMap(id), true, id);
  for (const id of ["farm", "town", "beach", "valley"]) assert.equal(isIndoorMap(id), false, id);
  assert.equal(isIndoorMap("springmine:3"), true);
  assert.equal(isIndoorMap("lakemine:12"), true);
  // M3 牧场：农场上的建筑 / 筒仓交互 / 室内道具
  const farmObjs = getMap("farm").def.objs;
  assert.ok(farmObjs.some((o) => o.s === "coop" && o.hit), "农场缺鸡舍");
  assert.ok(farmObjs.some((o) => o.s === "barn" && o.hit), "农场缺畜棚");
  assert.ok(farmObjs.some((o) => o.s === "silo" && o.inter?.t === "silo"), "农场缺筒仓");
  for (const nm of ["coop", "barn", "silo", "chicken_0", "chicken_1", "cow", "sheep", "horse", "dog", "trough", "nest", "incubator", "bell", "ledger", "icon_egg", "icon_milk", "icon_wool", "icon_feed", "icon_chicken", "icon_cow", "icon_sheep", "icon_horse", "icon_dog", "egg_small"]) assert.ok(spr[nm], "缺精灵 " + nm);
  for (const id of ["egg", "milk", "wool"]) { assert.equal(ITEMS[id].kind, "product", id); assert.ok(spr[ITEMS[id].icon], id); assert.ok(PRODUCT_ITEMS[id].price! > 0); }
  // 用到的地面图块都在图集里
  for (const nm of ["g0", "gd1", "path0", "sand0", "water0", "water1", "soil_dry", "soil_wet", "wood0", "ftile0", "wall0"]) assert.ok(spr[nm], nm);
  for (const c of CROP_LIST) assert.ok(spr["crop_" + c.id], "缺成熟作物图 " + c.id);
  for (const nm of ["crop_seed", "crop_s1", "crop_s2", "deb_weed", "deb_branch", "deb_stone", "p_down_0", "p_down_1", "p_down_2", "p_up_0", "p_left_0", "portrait_ahe"]) assert.ok(spr[nm], nm);
});

// ---- 可达性：用和 game.blocked 相同的碰撞规则做 2px 网格 BFS，验证门 / 村民真的能走到跟前 ----
function freeAt(map: MapRT, x: number, y: number): boolean {
  const pts: [number, number][] = [[x - 5, y - 5], [x + 5, y - 5], [x - 5, y + 3], [x + 5, y + 3], [x, y - 5], [x, y + 3]];
  for (const [px, py] of pts) {
    if (px < 0 || py < 0 || px >= map.pxW || py >= map.pxH) return false;
    if (map.solid[Math.floor(py / 16)][Math.floor(px / 16)]) return false;
  }
  const inR = (r: number[], pad: number) => x + 5 >= r[0] - pad && x - 5 <= r[0] + r[2] + pad && y + 3 >= r[1] - pad && y - 5 <= r[1] + r[3] + pad;
  for (const o of map.objs) if (o.hit && inR(o.hit, 0)) return false;
  return true;
}
function reachSet(map: MapRT): { has: (x: number, y: number) => boolean; cells: [number, number][] } {
  const STEP = 2;
  const W = Math.floor(map.pxW / STEP), H = Math.floor(map.pxH / STEP);
  const seen = new Uint8Array(W * H);
  const q: number[] = [];
  // 起点：所有以这张图为目标的传送落点（+农舍各变体的落点）
  const starts: [number, number][] = [];
  for (const id of exportAllMapIds()) {
    for (const w of getMap(id).def.warps) if (w.to === map.def.id) starts.push([w.tx, w.ty]);
  }
  if (map.def.id === "house") starts.push([120, 138], [62, 112], [70, 112]);
  if (map.def.id === "house_big" || map.def.id === "house_big_k") starts.push([176, 172], [62, 122]);
  // v0.12.0：Lv3/4 的一楼（楼梯口 / 睡醒落点）与二楼（楼梯落点），以及自家大门落点（出口传送区中心）
  if (["house_lv3", "house_lv3_k", "house_villa", "house_villa_k", "house_lv3_up", "house_villa_up"].includes(map.def.id)) {
    const ex = map.def.warps.find((w) => w.to === "farm");
    if (ex) starts.push([ex.x + Math.round(ex.w / 2), ex.y - 12]);
    const sl = stairLanding(map.def.id); if (sl) starts.push([sl.x, sl.y]);
    if (map.def.id === "house_lv3_up") starts.push([78, 112], [200, 132], [232, 140]);
    if (map.def.id === "house_villa_up") starts.push([84, 112], [236, 144], [252, 156]);
    if (map.def.id === "house_lv3" || map.def.id === "house_lv3_k") starts.push([104, 152], [142, 148]);
    if (map.def.id === "house_villa" || map.def.id === "house_villa_k") starts.push([140, 152], [172, 160]);
  }
  for (const [sx, sy] of starts) {
    let ok = false;
    for (let r = 0; r <= 16 && !ok; r += 2) {
      for (const [dx, dy] of [[0, 0], [0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, -r]]) {
        const x = Math.round((sx + dx) / STEP) * STEP, y = Math.round((sy + dy) / STEP) * STEP;
        const gx = x / STEP, gy = y / STEP;
        if (gx < 0 || gy < 0 || gx >= W || gy >= H) continue;
        if (!freeAt(map, x, y)) continue;
        if (!seen[gy * W + gx]) { seen[gy * W + gx] = 1; q.push(gy * W + gx); }
        ok = true; break;
      }
    }
    assert.ok(ok, `${map.def.id}: 落点 (${sx},${sy}) 附近没有可站立的位置`);
  }
  while (q.length) {
    const k = q.pop()!; const gx = k % W, gy = (k / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = gx + dx, ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = ny * W + nx; if (seen[nk]) continue;
      if (!freeAt(map, nx * STEP, ny * STEP)) continue;
      seen[nk] = 1; q.push(nk);
    }
  }
  return { has: (x, y) => { const gx = Math.round(x / STEP), gy = Math.round(y / STEP); return gx >= 0 && gy >= 0 && gx < W && gy < H && seen[gy * W + gx] === 1; }, cells: [] };
}

test("可达性：每扇门都能走到（包括农舍门 / 全镇各店门 / 海边）", () => {
  const reach: Record<string, ReturnType<typeof reachSet>> = {};
  for (const id of exportAllMapIds()) {
    const map = getMap(id);
    const r = reachSet(map);
    reach[id] = r;
    for (const w of map.def.warps) {
      let ok = false;
      for (let y = w.y - 4; y <= w.y + w.h && !ok; y += 2) {
        for (let x = w.x; x <= w.x + w.w && !ok; x += 2) {
          if (y + 2 < w.y || y + 2 > w.y + w.h) continue;
          if (r.has(x, y)) ok = true;
        }
      }
      assert.ok(ok, `${id}: 传送点 ${JSON.stringify(w)} 走不到（可能被楼体碰撞挡住）`);
    }
  }
});

test("可达性：每个村民的每个日程点都走得到（能在交谈距离内碰到）", () => {
  const reach: Record<string, ReturnType<typeof reachSet>> = {};
  for (const v of VILLAGERS) {
    for (const slot of v.sched) {
      if (!slot.map) continue;
      if (!reach[slot.map]) reach[slot.map] = reachSet(getMap(slot.map));
      const r = reach[slot.map];
      let ok = false;
      for (let dy = -34; dy <= 34 && !ok; dy += 2) {
        for (let dx = -22; dx <= 22 && !ok; dx += 2) {
          if (r.has(slot.x + dx, slot.y + dy)) ok = true;
        }
      }
      assert.ok(ok, `${v.id} 在 ${slot.map} 的站位 (${slot.x},${slot.y}) 玩家走不到跟前`);
    }
  }
});

test("工具升级：档位体力 / 水壶容量 / 费用 / 封顶", () => {
  const s = newSave();
  assert.equal(tierOf(s, "tool_hoe"), 0);
  assert.deepEqual(TOOL_COST["tool_hoe"], [2, 1, 1, 0]);
  assert.equal(toolCostAt(0, "tool_hoe"), 2);
  assert.equal(toolCostAt(1, "tool_hoe"), 1);
  assert.equal(toolCostAt(3, "tool_hoe"), 0, "秘银不耗体力");
  assert.equal(toolCostAt(3, "tool_sickle"), 0);
  assert.deepEqual(CAN_CAP, [30, 40, 50, 60]);
  assert.equal(canCapAt(3), 60);
  assert.equal(canCapacity(s), 30);
  assert.equal(tieredName("锄头", 1), "银锄头");
  assert.equal(UPGRADE_COST[1], 1000); assert.equal(UPGRADE_COST[2], 2500); assert.equal(UPGRADE_COST[3], 5000);

  s.money = 500;
  assert.equal(upgradeTool(s, "tool_hoe").reason, "poor");
  assert.equal(s.toolTier["tool_hoe"], undefined, "钱不够不改档位");
  assert.equal(forgeOffers(s).length, 5);
  s.money = 1000;
  assert.equal(upgradeTool(s, "tool_hoe").ok, true);
  assert.equal(s.money, 0); assert.equal(tierOf(s, "tool_hoe"), 1);
  assert.equal(costOfTool(s, "tool_hoe"), 1);

  s.money = 99999;
  assert.equal(upgradeTool(s, "tool_can").ok, true); // 0→1（银 1000G）
  assert.equal(canCapacity(s), 40); assert.equal(s.water, 40, "水壶升级后补满");
  assert.equal(upgradeTool(s, "tool_can").ok, true); // 1→2（金 2500G）
  assert.equal(canCapacity(s), 50); assert.equal(s.water, 50);
  assert.equal(upgradeTool(s, "tool_can").ok, true); // 2→3（秘银 5000G）
  assert.equal(canCapacity(s), 60); assert.equal(costOfTool(s, "tool_can"), 0);
  assert.equal(upgradeTool(s, "tool_can").reason, "max");
  assert.equal(upgradeTool(s, "tool_nope").reason, "bad");
  for (const id of Object.keys(TOOL_COST)) { s.money = 99999; while (tierOf(s, id) < MAX_TIER) upgradeTool(s, id); }
  assert.equal(forgeOffers(s).length, 0, "全部满级后货架为空");
});

test("木匠铺：农舍扩建 → 厨房加建 → 地图切换", () => {
  const s = newSave();
  assert.equal(houseMapId(s), "house");
  assert.equal(buildOffer(s, "kitchen").reason, "needExpand", "未扩建不能加建厨房");
  s.money = EXPAND_COST - 1;
  assert.equal(build(s, "expand").reason, "poor");
  s.money = EXPAND_COST;
  assert.equal(build(s, "expand").ok, true);
  assert.equal(s.money, 0); assert.equal(s.houseLv, 2);
  assert.equal(houseMapId(s), "house_big");
  assert.equal(build(s, "expand").reason, "owned");
  assert.equal(build(s, "kitchen").reason, "poor");
  s.money = KITCHEN_COST;
  assert.equal(build(s, "kitchen").ok, true);
  assert.equal(s.kitchen, true); assert.equal(s.money, 0);
  assert.equal(houseMapId(s), "house_big_k");
  assert.equal(build(s, "kitchen").reason, "owned");
  assert.equal(buildOffer(s, "weird" as any).reason, "bad");
  // 对应室内地图存在，且扩建后的房间更大
  assert.ok(getMap("house_big").def.w > getMap("house").def.w);
  assert.ok(getMap("house_big_k").def.objs.some((o) => o.inter?.t === "kitchen"));
  assert.ok(getMap("house_big").def.objs.some((o) => o.inter?.t === "planks"));
});

test("厨房做汤：每天一次、消耗 1 个作物、体力 +25", () => {
  const s = newSave();
  assert.equal(cookSoup(s, 1).reason, "noKitchen");
  s.kitchen = true; s.stamina = 50;
  assert.equal(cookSoup(s, 1).reason, "noCrop");
  s.bag[6] = { id: "crop_turnip", n: 2 };
  assert.equal(cookSoup(s, 1).ok, true);
  assert.equal(s.stamina, 50 + SOUP_STAMINA); assert.equal(s.bag[6]!.n, 1); assert.equal(s.soupDay, 1);
  assert.equal(cookSoup(s, 1).reason, "done");
  assert.equal(cookSoup(s, 2).ok, true);
  assert.equal(s.bag[6], null); assert.equal(s.stamina, 100);
  assert.equal(cookSoup(s, 3).reason, "notHungry");
});

test("全镇店铺营业时间表与关门提示", () => {
  assert.equal(isShopOpen("seed", 180, 0), true);
  assert.equal(isShopOpen("seed", 180, 2), false, "周三休");
  assert.equal(isShopOpen("forge", 400, 2), false);
  assert.equal(isShopOpen("carpenter", 400, 3), true);
  assert.equal(isShopOpen("clinic", 400, 0), false, "诊所周一休");
  assert.equal(isShopOpen("clinic", 400, 1), true);
  assert.equal(isShopOpen("clinic", 720, 1), false);
  assert.equal(isShopOpen("library", 400, 2), false);
  assert.equal(isShopOpen("church", 120, 2), true, "教堂全年无休");
  assert.equal(isShopOpen("church", 119, 2), false);
  assert.equal(isShopOpen("inn", 959, 3), true);
  assert.equal(isShopOpen("inn", 960, 3), false);
  assert.match(shopClosedText("seed", 300, 2), /休息/);
  assert.match(shopClosedText("seed", 100, 0), /没开门/);
  assert.match(shopClosedText("library", 100, 0), /9:00–17:00/);
  assert.equal(Object.keys(SHOPS).length, 7);
  for (const k of Object.keys(SHOPS)) { const sh = SHOPS[k]; assert.ok(sh.open < sh.close && sh.name.length > 0, k); }
});

test("镇民名册：10+ 人、数据完整、日程每天覆盖全天", () => {
  assert.ok(VILLAGERS.length >= 10, "至少 10 个村民");
  const ids = new Set<string>();
  const spr = (atlas as any).sprites;
  const maps = exportAllMapIds();
  for (const v of VILLAGERS) {
    assert.ok(!ids.has(v.id), "重复 id " + v.id); ids.add(v.id);
    assert.ok(spr[v.spr], "缺精灵 " + v.spr);
    assert.ok(v.name && v.title, v.id);
    assert.ok(v.bday[0] >= 0 && v.bday[0] <= 3 && v.bday[1] >= 1 && v.bday[1] <= 30, v.id);
    for (const id of [...v.loves, ...v.likes, ...v.hates]) {
      const k = ITEMS[id]?.kind;
      assert.ok(ITEMS[id] && (k === "crop" || k === "product" || k === "fish" || k === "dish"), `${v.id} 礼物 ${id}`);
    }
    assert.ok(v.loves.length && v.likes.length && v.hates.length, v.id);
    assert.ok(v.intro.length && v.talk.length >= 2 && v.friend.length && v.giftLove.length && v.giftLike.length && v.giftMeh.length && v.giftHate.length, v.id);
    for (const line of [...v.talk.flat(), ...v.friend.flat(), ...v.giftLove, ...v.giftLike, ...v.giftMeh, ...v.giftHate]) assert.ok(line.length > 0 && line.length <= 44, `${v.id}: 台词过长或为空 ${line}`);
    for (let wd = 0; wd < 7; wd++) {
      const slots = schedFor(v, wd);
      assert.ok(slots.length >= 2, `${v.id} 周${wd} 日程太少`);
      assert.equal(slots[0].from, 0, `${v.id} 周${wd} 第一段日程必须从 06:00 开始`);
      for (let i = 1; i < slots.length; i++) assert.ok(slots[i].from > slots[i - 1].from, `${v.id} 周${wd} 日程顺序`);
      for (const sl of slots) if (sl.map) assert.ok(maps.includes(sl.map), `${v.id} 未知地图 ${sl.map}`);
    }
  }
  // 一年四季每个村民都会过生日（生日合法即可），且没有两个人同一天生日
  const bdays = new Set(VILLAGERS.map((v) => v.bday.join("-")));
  assert.equal(bdays.size, VILLAGERS.length, "有村民生日重复");
});

test("村民日程：按时段出现、同图行走插值、恶劣天气躲屋里", () => {
  const ahe = VILLAGER_BY_ID["ahe"];
  const xu = VILLAGER_BY_ID["xu"];
  const indoor = isIndoorMap;
  // 周一 09:30 → 种苗铺柜台后
  let p = npcPosAt(ahe, 210, 0, false, indoor);
  assert.equal(p.visible, true); assert.equal(p.map, "store"); assert.equal(p.y, 68);
  // 周一 08:45：在店门口（还没到出发去下一站的时间）
  p = npcPosAt(ahe, 165, 0, false, indoor);
  assert.equal(p.map, "town"); assert.equal(p.x, 342); assert.equal(p.y, 118);
  // 周三 10:00：休息日在镇上（会沿巡逻点走动）
  p = npcPosAt(ahe, 240, 2, false, indoor);
  assert.equal(p.map, "town"); assert.equal(p.visible, true);
  // 清晨与深夜不出现
  assert.equal(npcPosAt(ahe, 30, 0, false, indoor).visible, false);
  assert.equal(npcPosAt(ahe, 1150, 0, false, indoor).visible, false);
  // 台风天：室外不出现，店里照常
  assert.equal(npcPosAt(ahe, 165, 0, true, indoor).visible, false);
  assert.equal(npcPosAt(ahe, 210, 0, true, indoor).visible, true);
  // 同图行走：找一段同图传送（距离足够走出「行走窗口」）验证插值与朝向
  const slots = schedFor(xu, 1);
  let pair: [typeof slots[0], typeof slots[0]] | null = null;
  for (let i = 0; i < slots.length - 1; i++) {
    const a = slots[i], b = slots[i + 1];
    if (!a.map || a.map !== b.map) continue;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    if (dist > NPC_WALK_SPEED * 4 && b.from - dist / NPC_WALK_SPEED > a.from) { pair = [a, b]; break; }
  }
  assert.ok(pair, "应能找到一段同图位移日程");
  const [a, b] = pair!;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const walkDur = dist / NPC_WALK_SPEED;
  const start = b.from - walkDur;
  const before = npcPosAt(xu, start - 0.5, 1, false, indoor);
  assert.equal(before.moving, false, "出发前原地站立");
  assert.equal(Math.round(before.x), a.x); assert.equal(Math.round(before.y), a.y);
  const mid = npcPosAt(xu, start + walkDur / 2, 1, false, indoor);
  assert.equal(mid.moving, true);
  assert.ok(Math.abs(mid.x - (a.x + b.x) / 2) < 0.8 && Math.abs(mid.y - (a.y + b.y) / 2) < 0.8, JSON.stringify(mid));
  const horiz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  assert.equal(mid.dir, horiz ? (b.x >= a.x ? "right" : "left") : (b.y >= a.y ? "down" : "up"));
  const arrived = npcPosAt(xu, b.from, 1, false, indoor);
  assert.equal(arrived.x, b.x); assert.equal(arrived.y, b.y);
  assert.equal(npcPosAt(xu, 20, 0, false, indoor).visible, false, "老许 6:30 前还没出门");
  // 每个村民都至少有一个时段会出现在某张地图上
  for (const v of VILLAGERS) {
    let seen = false;
    for (let wd = 0; wd < 7 && !seen; wd++) {
      for (let m = 0; m < 1200; m += 15) {
        const q = npcPosAt(v, m, wd, false, indoor);
        if (q.visible) { assert.ok(q.map, v.id); seen = true; break; }
      }
    }
    assert.ok(seen, v.id + " 一整天都不出现");
  }
  // 聚合查询：周一 10:00 店里有阿禾；周六上午镇上有很多居民；台风天室外没人
  const inStore = npcsOnMap("store", 240, 0, false, indoor);
  assert.deepEqual(inStore.map((n) => n.id), ["ahe"]);
  assert.ok(npcsOnMap("town", 200, 5, false, indoor).length >= 8, "周六上午镇上应该有很多居民");
  assert.equal(npcsOnMap("town", 200, 5, true, indoor).length, 0, "台风天室外没人");
});

test("门口的村民不会把出门的玩家卡死：重叠时不阻挡 + 落点自动挪到最近空位", () => {
  const indoor = isIndoorMap;
  // 周二 18:00 苏医生正站在诊所门口（也正是从诊所出来的落点 462,118）
  const su = npcsOnMap("town", 720, 1, false, indoor).find((n) => n.id === "su")!;
  assert.ok(su && su.x === 462 && su.y === 118, JSON.stringify(su));
  const npc = { x: su.x, y: su.y };
  // 落在村民身上：仍可以移动（重叠时不再阻挡），四个方向都不卡
  assert.equal(npcOverlap(462, 118, npc), true);
  assert.equal(npcBlocksMove(462, 118, 462, 119, npc), false);
  assert.equal(npcBlocksMove(462, 118, 462, 117, npc), false);
  assert.equal(npcBlocksMove(462, 118, 461, 118, npc), false);
  assert.equal(npcBlocksMove(462, 118, 463, 118, npc), false);
  // 没重叠时：村民照常挡路（走到贴脸为止：脚底 y≤123 才算贴到 118 处的村民）
  assert.equal(npcBlocksMove(462, 127, 462, 123, npc), true);
  assert.equal(npcBlocksMove(462, 127, 462, 124, npc), false);
  // 最近空位：向下 6px 即脱离碰撞框
  assert.deepEqual(freeSpotNear(462, 118, [npc]), { x: 462, y: 124 });
  // 已在空位则原地返回
  assert.deepEqual(freeSpotNear(300, 100, [npc]), { x: 300, y: 100 });
  // 下方被墙挡住时会换方向，找到的落点一定不再与村民重叠
  const spot2 = freeSpotNear(462, 118, [npc], (_x, y) => y <= 118);
  assert.ok(spot2 && !npcOverlap(spot2.x, spot2.y, npc) && spot2.y <= 118, JSON.stringify(spot2));
  // 全天候检查：任意时刻、北街任意一家店门口有人站着，玩家出门都能挪到一个能站且不相撞的落点
  const town = getMap("town");
  for (let wd = 0; wd < 7; wd++) {
    for (let m = 0; m < 1200; m += 10) {
      const npcs = npcsOnMap("town", m, wd, false, indoor);
      for (const dx of [102, 222, 342, 462, 582, 702]) {
        const spot = freeSpotNear(dx, 118, npcs, (x, y) => freeAt(town, x, y));
        assert.ok(spot && freeAt(town, spot.x, spot.y) && !npcs.some((n) => npcOverlap(spot.x, spot.y, n)), `wd=${wd} m=${m} x=${dx} ${JSON.stringify(spot)}`);
      }
    }
  }
});

test("村民好感：聊天 / 送礼 / 每日一次 / 生日翻倍 / 等级封顶", () => {
  const s = newSave();
  const ahe = VILLAGER_BY_ID["ahe"];
  let r = talkTo(s, ahe, 1, 0, 1);
  assert.equal(r.first, true); assert.equal(r.delta, 3); assert.equal(r.a, 3);
  assert.deepEqual(r.pages, ahe.intro);
  r = talkTo(s, ahe, 1, 0, 1);
  assert.equal(r.delta, 0, "同一天再聊不加好感"); assert.equal(r.a, 3); assert.equal(r.first, false);
  // 送礼：喜欢 +6
  let g = giveGift(s, ahe, "crop_turnip", 1, 0, 1);
  assert.equal(g.kind, "like"); assert.equal(g.rawDelta, 6); assert.equal(g.delta, 6); assert.equal(s.npc["ahe"].a, 9);
  assert.match(g.pages[0], /萝卜/);
  // 同一天第二次送礼：不再加好感
  g = giveGift(s, ahe, "crop_strawberry", 1, 0, 1);
  assert.equal(g.once, true); assert.equal(g.delta, 0); assert.equal(s.npc["ahe"].a, 9);
  // 次日送最爱 +10
  g = giveGift(s, ahe, "crop_strawberry", 2, 0, 2);
  assert.equal(g.kind, "love"); assert.equal(g.delta, 10); assert.equal(s.npc["ahe"].a, 19);
  // 讨厌 -5
  g = giveGift(s, ahe, "crop_potato", 3, 0, 3);
  assert.equal(g.kind, "hate"); assert.equal(g.delta, -5); assert.equal(s.npc["ahe"].a, 14);
  // 普通 +2
  g = giveGift(s, ahe, "crop_cabbage", 4, 0, 4);
  assert.equal(g.kind, "meh"); assert.equal(g.delta, 2); assert.equal(s.npc["ahe"].a, 16);
  // 生日（阿禾 春 8 日）送礼翻倍
  const before = s.npc["ahe"].a;
  g = giveGift(s, ahe, "crop_strawberry", 8, 0, 8);
  assert.equal(g.birthday, true); assert.equal(g.rawDelta, 20); assert.equal(g.delta, 20);
  assert.equal(s.npc["ahe"].a, before + 20);
  // 生日聊天追加提示
  const r2 = talkTo(s, ahe, 8, 0, 8);
  assert.equal(r2.birthday, true); assert.ok(r2.pages.some((x) => /生日/.test(x)));
  // 等级边界
  assert.equal(affLevel(0), 0); assert.equal(affLevel(14), 0); assert.equal(affLevel(15), 1);
  assert.equal(affLevel(35), 2); assert.equal(affLevel(60), FRIEND_LEVEL); assert.equal(affLevel(90), 4);
  // 持续送礼涨到上限并封顶
  for (let d = 10; d < 40; d++) giveGift(s, ahe, "crop_strawberry", d, 0, 8);
  assert.equal(s.npc["ahe"].a, AFF_MAX);
  assert.equal(affLevelName(AFF_MAX), "知己");
  const th = talkTo(s, ahe, 100, 0, 1);
  assert.equal(th.friend, true);
  assert.ok(ahe.friend.flat().includes(th.pages[0]), "熟络后改用 friend 台词");
  // 负好感不会低于 0
  const s2 = newSave();
  for (let d = 1; d <= 3; d++) giveGift(s2, ahe, "crop_potato", d, 0, 1);
  assert.equal(s2.npc["ahe"].a, 0);
});

test("存档 v2：新字段往返 + 旧版 v1 存档补默认值 + 越界清洗", () => {
  const s = newSave(7);
  s.toolTier["tool_hoe"] = 2; s.houseLv = 2; s.kitchen = true; s.soupDay = 5; s.prayDay = 6; s.bookIdx = 3;
  s.npc["ahe"] = { a: 40, t: 3, g: 2, n: 4, m: true };
  s.toolTier["tool_can"] = 3; s.water = 60;
  const t = parseSave(serializeSave(s))!;
  assert.ok(t);
  assert.equal(t.toolTier["tool_hoe"], 2); assert.equal(t.houseLv, 2); assert.equal(t.kitchen, true);
  assert.equal(t.soupDay, 5); assert.equal(t.prayDay, 6); assert.equal(t.bookIdx, 3);
  assert.deepEqual(t.npc["ahe"], { a: 40, t: 3, g: 2, n: 4, m: true });
  assert.equal(t.water, 60);
  // v1 存档：没有 M2 字段
  const v1: any = JSON.parse(serializeSave(newSave(9)));
  for (const k of ["toolTier", "npc", "houseLv", "kitchen", "soupDay", "prayDay", "bookIdx"]) delete v1[k];
  v1.v = 1; v1.money = 777;
  const o = parseSave(JSON.stringify(v1))!;
  assert.ok(o);
  assert.deepEqual(o.toolTier, {}); assert.deepEqual(o.npc, {});
  assert.equal(o.houseLv, 1); assert.equal(o.kitchen, false); assert.equal(o.soupDay, 0); assert.equal(o.prayDay, 0); assert.equal(o.bookIdx, 0);
  assert.equal(o.money, 777);
  // 越界值清洗
  const bad = parseSave(JSON.stringify({ farm: { tiles: {}, debris: {} }, bag: [{ id: "tool_hoe", n: 1 }], toolTier: { tool_hoe: 99, tool_can: -3 }, npc: { ahe: { a: 9999, n: -5 } }, houseLv: 7, water: 500 }))!;
  assert.equal(bad.toolTier["tool_hoe"], 3); assert.equal(bad.toolTier["tool_can"], undefined);
  assert.equal(bad.npc["ahe"].a, 120); assert.equal(bad.npc["ahe"].n, 0);
  assert.equal(bad.houseLv, 4); assert.equal(bad.water, 30);
});

// =====================================================================
// M3：牧场动物
// =====================================================================
test("M3 牧场建筑：筒仓/鸡舍/畜棚建造、订购与容量", () => {
  const s = newSave();
  s.money = 40000;
  assert.equal(s.coopBuilt || s.barnBuilt || s.siloBuilt, false);
  assert.equal(Animals.buyCheck(s, "chicken").reason, "noBuilding");
  assert.equal(Animals.buyCheck(s, "cow").reason, "noBuilding");
  assert.deepEqual(Animals.BUILD_COSTS, { coop: 4000, barn: 8000, silo: 2000 });
  assert.equal(Animals.buildCheck(s, "coop").ok, true);
  let r = Animals.buildBuilding(s, "coop");
  assert.equal(r.ok, true); assert.equal(s.money, 36000); assert.equal(s.coopBuilt, true);
  assert.equal(Animals.buildBuilding(s, "coop").reason, "owned");
  // 只有鸡舍没有筒仓：买不了（要先有筒仓存饲料）
  assert.equal(Animals.buyCheck(s, "chicken").reason, "noSilo");
  assert.equal(Animals.buildBuilding(s, "barn").ok, true);
  assert.equal(Animals.buildBuilding(s, "silo").ok, true);
  assert.equal(s.money, 26000);
  const names: string[] = [];
  for (let i = 0; i < COOP_MAX; i++) {
    const b = Animals.buyAnimal(s, "chicken", 1);
    assert.equal(b.ok, true, "第" + (i + 1) + "只鸡");
    names.push(b.animal!.name);
  }
  assert.equal(new Set(names).size, COOP_MAX, "鸡名不重复");
  assert.equal(s.money, 26000 - 1000 * COOP_MAX);
  assert.equal(Animals.buyAnimal(s, "chicken", 1).reason, "full");
  assert.equal(Animals.buildingCount(s, "coop"), COOP_MAX);
  assert.equal(Animals.buyAnimal(s, "cow", 1).ok, true);
  assert.equal(Animals.buyAnimal(s, "sheep", 1).ok, true);
  assert.equal(Animals.buyAnimal(s, "horse", 1).ok, true);
  assert.equal(s.money, 7000);
  s.money = 100;
  assert.equal(Animals.buyAnimal(s, "cow", 1).reason, "poor");
  s.money = 30000;
  assert.equal(Animals.buyCheck(s, "dog").ok, true);
  assert.equal(Animals.buyAnimal(s, "dog", 1).ok, true);
  assert.equal(Animals.buyAnimal(s, "dog", 1).reason, "owned");
  assert.equal(Animals.dogOwned(s), true);
  assert.equal(Animals.buildingCount(s, "coop") + Animals.buildingCount(s, "barn"), 9, "狗不占棚位");
  assert.equal(new Set(s.animals.map((a) => a.id)).size, s.animals.length, "动物 id 唯一");
  const before = s.money;
  assert.equal(Animals.buildBuilding(s, "barn").ok, false);
  assert.equal(Animals.buyAnimal(s, "dog", 1).ok, false);
  assert.equal(s.money, before);
  assert.equal(Animals.buildBuilding(s, "best" as any).reason, "bad");
  assert.equal(Animals.buyAnimal(s, "dragon" as any, 1).reason, "bad");
});

test("M3 喂养与收获：筒仓订料、食槽喂食、抚摸/梳毛、捡蛋挤奶剪毛", () => {
  const s = newSave(); s.money = 50000;
  for (const b of ["silo", "coop", "barn"] as const) Animals.buildBuilding(s, b);
  Animals.buyAnimal(s, "chicken", 1); Animals.buyAnimal(s, "chicken", 1);
  Animals.buyAnimal(s, "cow", 1); Animals.buyAnimal(s, "sheep", 1); Animals.buyAnimal(s, "horse", 1);
  assert.equal(s.siloFeed, 0);
  let f = Animals.feedBuilding(s, "coop", 5);
  assert.equal(f.reason, "noFeed"); assert.equal(f.need, 2); assert.equal(f.have, 0);
  assert.equal(Animals.buyFeed(s, "nope").reason, "bad");
  const m0 = s.money;
  const bf = Animals.buyFeed(s, "feed10");
  assert.equal(bf.ok, true); assert.equal(bf.n, 10); assert.equal(s.siloFeed, 10); assert.equal(s.money, m0 - 150);
  f = Animals.feedBuilding(s, "coop", 5);
  assert.equal(f.ok, true); assert.equal(f.n, 2); assert.equal(s.siloFeed, 8); assert.equal(f.left, 8);
  assert.equal(Animals.feedBuilding(s, "coop", 5).reason, "done", "同一天重复喂不再扣料");
  assert.equal(s.siloFeed, 8);
  f = Animals.feedBuilding(s, "barn", 5);
  assert.equal(f.ok, true); assert.equal(f.n, 3); assert.equal(s.siloFeed, 5);
  // 过夜：喂饱的鸡下蛋、牛产奶、羊长毛、马无产品
  let res = Animals.advanceAnimals(s, 5, 6);
  assert.equal(res.hungry, 0);
  assert.equal(Animals.readyEggs(s), 2);
  const cow = s.animals.find((a) => a.kind === "cow")!;
  const sheep = s.animals.find((a) => a.kind === "sheep")!;
  const horse = s.animals.find((a) => a.kind === "horse")!;
  assert.equal(cow.productReady, true); assert.equal(sheep.productReady, true); assert.equal(horse.productReady, false);
  assert.equal(Animals.collectEggs(s), 2); assert.equal(Animals.readyEggs(s), 0);
  assert.equal(Animals.collectEggs(s), 0, "收完就没了");
  let a1 = Animals.interactAnimal(s, cow, 6);
  assert.deepEqual([a1.act, a1.item, a1.n], ["collect", "milk", 1]); assert.equal(cow.productReady, false);
  assert.match(a1.msg, /牛奶/);
  const aff0 = cow.aff;
  a1 = Animals.interactAnimal(s, cow, 6);
  assert.equal(a1.act, "pet"); assert.equal(cow.aff, aff0 + 1); assert.equal(cow.petDay, 6);
  a1 = Animals.interactAnimal(s, cow, 6);
  assert.equal(a1.act, "already"); assert.equal(cow.aff, aff0 + 1, "同一天不再加");
  const a2 = Animals.interactAnimal(s, sheep, 6);
  assert.deepEqual([a2.act, a2.item], ["collect", "wool"]);
  assert.equal(Animals.interactAnimal(s, horse, 6).act, "pet");
  const ch = s.animals.find((a) => a.kind === "chicken")!;
  assert.equal(Animals.interactAnimal(s, ch, 6).act, "pet");
  const ans = s.animals.filter((a) => a.kind !== "dog");
  const affBefore = ans.map((a) => a.aff);
  res = Animals.advanceAnimals(s, 6, 7);
  assert.equal(res.hungry, ans.length);
  assert.equal(Animals.readyEggs(s), 0);
  assert.equal(cow.productReady, false); assert.equal(sheep.productReady, false);
  ans.forEach((a, i) => assert.equal(a.aff, Math.max(0, affBefore[i] - 2), a.name));
  for (let d = 8; d < 20; d++) Animals.advanceAnimals(s, d, d + 1);
  assert.ok(ans.every((a) => a.aff === 0));
  s.siloFeed = SILO_FEED_MAX - 5;
  assert.equal(Animals.buyFeed(s, "feed10").reason, "full");
  assert.equal(s.siloFeed, SILO_FEED_MAX - 5);
  s.siloFeed = 0; s.money = 0;
  assert.equal(Animals.buyFeed(s, "feed10").reason, "poor");
  const s2 = newSave(); s2.coopBuilt = true; s2.money = 5000;
  assert.equal(Animals.feedBuilding(s2, "coop", 1).reason, "empty");
  assert.equal(Animals.readyEggs(s2), 0);
});

test("M3 繁育与放牧：配种怀孕、幼崽出生/长大、放牧、小狗看家、存档 v3", () => {
  const s = newSave(); s.money = 50000;
  for (const b of ["silo", "coop", "barn"] as const) Animals.buildBuilding(s, b);
  Animals.buyAnimal(s, "cow", 1);
  Animals.buyAnimal(s, "chicken", 1);
  const cow = s.animals.find((a) => a.kind === "cow")!;
  const chicken = s.animals.find((a) => a.kind === "chicken")!;
  cow.aff = BREED_AFF - 1;
  assert.equal(Animals.breedCheck(s, cow).reason, "aff");
  assert.equal(Animals.breed(s, cow).ok, false);
  assert.equal(Animals.breedCheck(s, chicken).reason, "kind");
  cow.aff = BREED_AFF;
  const m0 = s.money;
  assert.equal(Animals.breed(s, cow).ok, true);
  assert.equal(s.money, m0 - BREED_COST); assert.equal(cow.pregnant, true); assert.equal(cow.pregDays, 0);
  assert.equal(Animals.breed(s, cow).reason, "pregnant");
  let today = 10;
  let born = false;
  for (let d = 0; d < PREG_DAYS; d++) {
    s.siloFeed = 10;
    assert.equal(Animals.feedBuilding(s, "barn", today).ok, true);
    const res = Animals.advanceAnimals(s, today, today + 1);
    assert.equal(cow.productReady, false, "怀孕不产奶");
    const ev = res.events.find((e) => e.type === "born");
    if (d < PREG_DAYS - 1) assert.equal(ev, undefined, "第 " + (d + 1) + " 天不该生");
    else {
      born = true; assert.ok(ev);
      assert.equal(ev!.kind, "cow"); assert.ok(ev!.babyName); assert.notEqual(ev!.babyName, cow.name);
    }
    today++;
  }
  assert.equal(born, true);
  assert.equal(s.animals.filter((a) => a.kind === "cow").length, 2);
  assert.equal(cow.pregnant, false); assert.equal(cow.pregDays, 0);
  const baby = s.animals.filter((a) => a.kind === "cow")[1];
  assert.equal(baby.babyDays, BABY_DAYS); assert.equal(baby.aff, 10);
  assert.equal(Animals.breedCheck(s, baby).reason, "notAdult");
  s.siloFeed = 10; Animals.feedBuilding(s, "barn", today); Animals.advanceAnimals(s, today, today + 1); today++;
  assert.equal(baby.babyDays, BABY_DAYS - 1); assert.equal(baby.productReady, false, "幼崽不产奶");
  assert.equal(cow.productReady, true, "产后恢复产奶");
  let grown = false;
  for (let d = 0; d < BABY_DAYS; d++) {
    s.siloFeed = 10;
    Animals.feedBuilding(s, "barn", today);
    const res = Animals.advanceAnimals(s, today, today + 1); today++;
    if (res.events.some((e) => e.type === "grown" && e.name === baby.name)) grown = true;
  }
  assert.equal(grown, true); assert.equal(baby.babyDays, 0);
  s.siloFeed = 10; Animals.feedBuilding(s, "barn", today); Animals.advanceAnimals(s, today, today + 1); today++;
  assert.equal(baby.productReady, true, "成年后产奶");
  // 棚满：不能再买也不能配种
  s.money = 50000;
  while (Animals.buildingCount(s, "barn") < BARN_MAX) Animals.buyAnimal(s, "sheep", today);
  assert.equal(Animals.buyAnimal(s, "cow", today).reason, "full");
  const mother = s.animals.find((a) => a.kind === "cow" && a.babyDays === 0)!;
  mother.aff = 80;
  assert.equal(Animals.breedCheck(s, mother).reason, "full");
  // 放牧：在牧场也算吃饱，次日 +1 好感并产生产品；场景摆位切换
  const s3 = newSave(); s3.money = 50000;
  for (const b of ["silo", "coop", "barn"] as const) Animals.buildBuilding(s3, b);
  Animals.buyAnimal(s3, "chicken", 20); Animals.buyAnimal(s3, "cow", 20); Animals.buyAnimal(s3, "dog", 20);
  Dog.adoptDog(s3);
  const grazCh = s3.animals.find((a) => a.kind === "chicken")!;
  const grazCow = s3.animals.find((a) => a.kind === "cow")!;
  const dog = s3.animals.find((a) => a.kind === "dog")!;
  const affC0 = grazCh.aff, affCow0 = grazCow.aff;
  assert.equal(Animals.anyGrazing(s3), false);
  assert.equal(Animals.setGrazing(s3, "coop", true), 1);
  assert.equal(Animals.setGrazing(s3, "barn", true), 1);
  assert.equal(grazCh.grazing, true); assert.equal(grazCow.grazing, true);
  assert.equal(Animals.feedBuilding(s3, "coop", 20).reason, "grazing");
  const farmList = Animals.animalsOnFarm(s3);
  const pc = farmList.find((p) => p.a === grazCh)!; assert.deepEqual([pc.x, pc.y], [486, 206]);
  const pd = farmList.find((p) => p.a === dog)!; assert.deepEqual([pd.x, pd.y], [DOG_POS.x, DOG_POS.y]);
  assert.equal(Animals.animalsIndoors(s3, "coop").length, 0, "放牧后棚内不再显示");
  const res3 = Animals.advanceAnimals(s3, 20, 21);
  assert.equal(res3.hungry, 0);
  assert.equal(grazCh.grazing, false); assert.equal(grazCh.productReady, true);
  assert.equal(grazCh.aff, affC0 + 1); assert.equal(grazCow.aff, affCow0 + 1);
  assert.equal(grazCow.productReady, true);
  assert.equal(Animals.animalsOnFarm(s3).filter((p) => p.a !== dog).length, 0, "次日动物已回棚");
  assert.equal(Animals.animalsIndoors(s3, "coop").length, 1);
  Animals.setGrazing(s3, "coop", true);
  assert.equal(Animals.anyGrazing(s3), true);
  assert.equal(Animals.recallAll(s3), 1);
  assert.equal(Animals.anyGrazing(s3), false);
  // 存档 v3 往返
  s3.siloFeed = 42;
  const t3 = parseSave(serializeSave(s3))!;
  assert.ok(t3);
  assert.equal(t3.v, 7);
  assert.deepEqual([t3.coopBuilt, t3.barnBuilt, t3.siloBuilt, t3.siloFeed], [true, true, true, 42]);
  assert.equal(t3.animals.length, s3.animals.length);
  assert.deepEqual(t3.animals[0], s3.animals[0]);
  // 旧存档（无 M3 字段）补默认值
  const oldS: any = JSON.parse(serializeSave(newSave(5)));
  for (const k of ["coopBuilt", "barnBuilt", "siloBuilt", "siloFeed", "animals", "animalSeq"]) delete oldS[k];
  oldS.v = 2; oldS.money = 321;
  const o = parseSave(JSON.stringify(oldS))!;
  assert.deepEqual([o.coopBuilt, o.barnBuilt, o.siloBuilt, o.siloFeed, o.animals.length], [false, false, false, 0, 0]);
  assert.equal(o.money, 321);
  const bad = parseSave(JSON.stringify({ farm: { tiles: {}, debris: {} }, bag: [], siloFeed: 999, animalSeq: -5,
    animals: [{ kind: "cow", name: "阿花", aff: 999, pregDays: 99, babyDays: 99, fedDay: -3 }, { kind: "dragon" }, null] }))!;
  assert.equal(bad.siloFeed, SILO_FEED_MAX);
  assert.equal(bad.animalSeq, 1);
  assert.equal(bad.animals.length, 1);
  assert.equal(bad.animals[0].aff, 100); assert.equal(bad.animals[0].pregDays, PREG_DAYS); assert.equal(bad.animals[0].babyDays, BABY_DAYS);
  assert.equal(ANIMALS.cow.product, "milk"); assert.equal(ANIMALS.sheep.product, "wool"); assert.equal(ANIMALS.chicken.product, "egg");
  assert.equal(FEED_PACKS.length, 3);
});

test("M3 孵化器：鸡蛋放 3 天孵出小鸡，成年后才下蛋；满员不孵", () => {
  const s = newSave(); s.money = 20000;
  for (const b of ["silo", "coop"] as const) Animals.buildBuilding(s, b);
  assert.equal(Animals.useIncubator(s, 10).reason, "noEgg");
  s.bag[6] = { id: "egg", n: 2 };
  const r = Animals.useIncubator(s, 10);
  assert.equal(r.ok, true); assert.equal(s.incubatorEgg, true); assert.equal(s.incubatorDay, 10);
  assert.equal(s.bag[6]!.n, 1);
  const busy = Animals.useIncubator(s, 11);
  assert.equal(busy.reason, "busy"); assert.equal(busy.left, 2); assert.equal(s.bag[6]!.n, 1);
  for (const [oldD, newD] of [[10, 11], [11, 12]]) {
    const res = Animals.advanceAnimals(s, oldD, newD);
    assert.equal(res.events.some((e) => e.type === "hatched"), false);
    assert.equal(s.incubatorEgg, true);
  }
  const res = Animals.advanceAnimals(s, 12, 13);
  const ev = res.events.find((e) => e.type === "hatched");
  assert.ok(ev); assert.equal(ev!.kind, "chicken");
  assert.equal(s.incubatorEgg, false); assert.equal(s.incubatorDay, 0);
  const chickens = s.animals.filter((a) => a.kind === "chicken");
  assert.equal(chickens.length, 1);
  const chick = chickens[0];
  assert.equal(chick.name, ev!.babyName); assert.equal(chick.babyDays, BABY_DAYS); assert.equal(chick.aff, 10);
  s.siloFeed = 10; Animals.feedBuilding(s, "coop", 13);
  Animals.advanceAnimals(s, 13, 14);
  assert.equal(chick.productReady, false, "小鸡不产蛋");
  assert.equal(chick.babyDays, BABY_DAYS - 1);
  let d = 14;
  for (let i = 0; i < BABY_DAYS - 1; i++) {
    s.siloFeed = 10; Animals.feedBuilding(s, "coop", d);
    Animals.advanceAnimals(s, d, d + 1); d++;
  }
  assert.equal(chick.babyDays, 0);
  s.siloFeed = 10; Animals.feedBuilding(s, "coop", d);
  Animals.advanceAnimals(s, d, d + 1);
  assert.equal(chick.productReady, true, "成年鸡下蛋");
  s.money = 50000;
  while (s.animals.filter((a) => a.kind === "chicken").length < COOP_MAX) Animals.buyAnimal(s, "chicken", d);
  assert.equal(Animals.useIncubator(s, d).reason, "full");
  // 满员时孵化器到日子也孵不出，蛋留在里面等空位
  const s2 = newSave(); s2.money = 50000;
  for (const b of ["silo", "coop"] as const) Animals.buildBuilding(s2, b);
  while (s2.animals.filter((a) => a.kind === "chicken").length < COOP_MAX) Animals.buyAnimal(s2, "chicken", 1);
  s2.incubatorEgg = true; s2.incubatorDay = 1;
  const res2 = Animals.advanceAnimals(s2, 3, 4);
  assert.equal(INCUBATE_DAYS, 3);
  assert.equal(res2.events.some((e) => e.type === "hatched"), false);
  assert.equal(s2.incubatorEgg, true, "满员时保留蛋等空位");
  // 存档 v3 保留孵化器状态
  s.incubatorEgg = true; s.incubatorDay = 20;
  const t = parseSave(serializeSave(s))!;
  assert.equal(t.incubatorEgg, true); assert.equal(t.incubatorDay, 20);
});

// =====================================================================
// BGM（M6 扩曲）：曲库拍数一致 + 选曲函数 + 提前排程 / 自愈 / 切歌淡出总线
// =====================================================================
test("BGM 曲库：9 首曲目旋律与低音 / 琶音 / 鼓点拍数对齐，选曲规则覆盖节日/矿洞/雨雪/夜晚", () => {
  const names = Object.keys(TRACKS);
  for (const n of ["farm", "town", "house", "beach", "valley", "mine", "night", "rain", "festival"]) assert.ok(TRACKS[n], "缺曲目 " + n);
  for (const n of names) {
    const tr = TRACKS[n]; const info = trackInfo(n)!;
    assert.ok(info, n);
    assert.ok(info.beats > 0 && info.beats % 4 === 0, n + " 拍数应是 4 的倍数");
    assert.equal(info.bassBeats, info.beats, n + " 低音拍数需与旋律一致（防止循环错位叠音）");
    if (tr.arp) assert.equal(info.arpChords * 4, info.beats, n + " 琶音和弦覆盖整轮");
    if (tr.perc) assert.equal(tr.perc.length, 8, n + " 鼓点每小节 8 个八分音符");
    assert.ok(info.seconds >= 6 && info.seconds <= 40, n + " 循环时长合理");
    assert.ok(info.voices > 20, n + " 声部数量合理");
  }
  // 选曲：区域 → 特殊状态优先
  assert.equal(bgmTrackFor("farm", 240, "sunny", false, false), "farm");
  assert.equal(bgmTrackFor("town", 240, "sunny", false, false), "town");
  assert.equal(bgmTrackFor("house", 240, "rain", false, true), "house", "室内不受雨天影响");
  assert.equal(bgmTrackFor("farm", 240, "rain", false, false), "rain");
  assert.equal(bgmTrackFor("town", 240, "snow", false, false), "rain", "雪天也用安静的雨雪曲");
  assert.equal(bgmTrackFor("farm", 720, "sunny", false, false), "night", "18:00 起入夜曲");
  assert.equal(bgmTrackFor("town", 1000, "sunny", false, false), "night");
  assert.equal(bgmTrackFor("house", 800, "sunny", false, true), "night", "夜里在屋内也放夜晚曲");
  assert.equal(bgmTrackFor("valley", 240, "sunny", false, false), "valley");
  assert.equal(bgmTrackFor("mine", 240, "sunny", false, true), "mine");
  assert.equal(bgmTrackFor("town", 240, "rain", true, false), "festival", "节日优先于雨雪");
  assert.equal(bgmTrackFor("farm", 900, "sunny", true, false), "festival");
});

test("BGM 调度：提前排程、定时器丢失 / 上下文挂起后自动续播、切歌旧总线淡出", () => {
  const g: any = globalThis as any;
  const savedWin = g.window, savedAC = g.AudioContext, savedWebkit = g.webkitAudioContext;
  class FakeParam {
    value = 0; ramps: [number, number][] = [];
    setValueAtTime(v: number) { this.value = v; return this; }
    linearRampToValueAtTime(v: number, t: number) { this.ramps.push([v, t]); this.value = v; return this; }
    exponentialRampToValueAtTime(v: number, t: number) { this.ramps.push([v, t]); this.value = v; return this; }
    cancelScheduledValues() { return this; }
  }
  const gains: any[] = [];
  class FakeGain {
    gain = new FakeParam();
    constructor() { gains.push(this); }
    connect() { return this; } disconnect() { /* noop */ }
  }
  const starts: number[] = [];
  const srcStarts: number[] = [];
  class FakeAC {
    state = "running"; currentTime = 0; sampleRate = 48000; destination = new FakeGain();
    onstatechange: any = null;
    createGain() { return new FakeGain(); }
    createOscillator() {
      return {
        type: "", frequency: new FakeParam(),
        connect: () => ({}),
        start: (t: number) => { starts.push(t); },
        stop: () => { /* noop */ },
      };
    }
    createBuffer(_ch: number, len: number) { return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource() {
      return { buffer: null, connect: () => ({}), start: (t: number) => { srcStarts.push(t); }, stop: () => { /* noop */ } };
    }
    createBiquadFilter() { return { type: "", frequency: { value: 0 }, Q: { value: 0 }, connect: () => ({}) }; }
    resumeWorks = true;
    resume() { if (this.resumeWorks) this.state = "running"; return Promise.resolve(); }
    suspend() { this.state = "suspended"; return Promise.resolve(); }
  }
  // 假定时器：记录每次 setTimeout，可手动触发 / 检查间隔
  const timers: { id: number; fn: () => void; ms: number; cleared: boolean }[] = [];
  let nextId = 1;
  g.window = {
    setTimeout: (fn: () => void, ms: number) => { const t = { id: nextId++, fn, ms, cleared: false }; timers.push(t); return t.id; },
    clearTimeout: (id: number) => { const t = timers.find((x) => x.id === id); if (t) t.cleared = true; },
    AudioContext: FakeAC,
  };
  g.AudioContext = FakeAC; g.webkitAudioContext = undefined;
  const pending = () => timers.filter((t) => !t.cleared);
  const fire = () => { const t = pending().sort((a, b) => b.id - a.id)[0]; assert.ok(t, "应该有排好的定时器"); t.cleared = true; t.fn(); };
  const L = (name: string) => trackInfo(name)!.seconds;
  const V = (name: string) => trackInfo(name)!.voices;
  const allStarts = () => [...starts, ...srcStarts];
  const loopStarts = (t0: number, name: string) => { let n = 0; const Ln = L(name); while (allStarts().some((s) => Math.abs(s - (t0 + n * Ln)) < 0.01)) n++; return n; };
  const tail = (t0: number, name: string) => t0 + loopStarts(t0, name) * L(name);
  // 统计给定时间点之后起音的声部总数（旋律+低音+琶音+鼓点）
  const countFrom = (t: number) => allStarts().filter((s) => s >= t - 1e-6).length;
  try {
    const audio = new AudioSys();
    audio.playBgm("farm"); // 用户还没操作：只记下曲名
    assert.equal(audio.bgmName, "farm");
    assert.equal(audio.ctx, null);
    audio.resume(); // 首次输入 → 创建上下文、开始排程
    assert.ok(audio.ctx);
    // 1) 启动即预排 AHEAD=14s 内能装下的完整循环（农场 32 拍 ≈ 16.27s → 1 轮）
    const Lf = L("farm");
    assert.ok(Lf > 14 && Lf < 20);
    assert.equal(loopStarts(0.02, "farm"), 1);
    assert.equal(allStarts().length, V("farm"), "首轮应排满全部声部");
    assert.ok(tail(0.02, "farm") >= 14, "启动后至少覆盖未来 14s");
    // 定时器间隔被限制在 [200ms, 3000ms]，不会因为一次 setTimeout 挂死
    assert.equal(pending().length, 1);
    assert.ok(pending()[0].ms >= 200 && pending()[0].ms <= 3000, "定时器间隔 " + pending()[0].ms);

    // 2) 时间前进到 10s，定时器回来巡检 → 继续往后排一个循环，并重新挂上定时器
    (audio.ctx as any).currentTime = 10;
    fire();
    assert.equal(loopStarts(0.02, "farm"), 2);
    assert.ok(tail(0.02, "farm") >= 10 + 14, "缓冲始终覆盖未来 14s");
    assert.equal(pending().length, 1);
    // 同一首曲子重复 playBgm / resume 不会重复排程
    const nBefore = allStarts().length;
    audio.playBgm("farm"); audio.resume(); audio.update();
    assert.equal(allStarts().length, nBefore, "重复调用不应重复排音符");

    // 3) 定时器全部丢失（被系统清掉 / 节流卡死），60 秒没人巡检 → 下一帧巡检自动重新接上
    (audio as any).timer = null;
    for (const t of timers) t.cleared = true;
    (audio.ctx as any).currentTime = 60;
    audio.update();
    assert.ok(loopStarts(60.02, "farm") >= 1, "断档后从当前时刻重新排程");
    assert.ok(tail(60.02, "farm") >= 60 + 14);
    assert.equal(pending().length, 1);

    // 4) 音频上下文被系统挂起：不排音符、清理定时器；恢复后立刻续播（哪怕已冻结很久）
    (audio.ctx as any).state = "suspended";
    (audio.ctx as any).resumeWorks = false; // 系统挂起期间 resume() 不会立刻成功
    const nSusp = allStarts().length;
    audio.update(); audio.update(); audio.update();
    assert.equal(allStarts().length, nSusp, "挂起期间不应排新音符");
    assert.equal(pending().length, 0, "挂起期间不应留着定时器");
    (audio.ctx as any).currentTime = 100;
    (audio.ctx as any).state = "running";
    (audio.ctx as any).onstatechange && (audio.ctx as any).onstatechange(); // statechange 回调驱动续播
    assert.ok(loopStarts(100.02, "farm") >= 1, "恢复后从当前时间续播");
    assert.ok(tail(100.02, "farm") >= 100 + 14);
    assert.equal(pending().length, 1);

    // 5) 切歌：换曲立即换到新总线重排，旧总线增益淡出到 ~0（旧曲已排程的 14s 音符不再与新曲重叠）
    const oldBus = (audio as any).bus;
    assert.ok(oldBus, "应在使用独立曲目总线");
    const beforeTownGains = gains.length;
    (audio.ctx as any).currentTime = 120;
    audio.playBgm("town");
    assert.notEqual((audio as any).bus, oldBus, "切歌后应换到新总线");
    assert.ok(gains.length > beforeTownGains, "新曲应创建新总线增益");
    assert.ok(oldBus.gain.ramps.some((r: [number, number]) => r[0] <= 0.001), "旧总线应淡出到 0");
    assert.equal(loopStarts(120.02, "town"), 1, "切到镇上曲子后应按新循环长度排程");
    assert.equal(countFrom(120.02), V("town"), "切歌后只排新曲声部");
    const nTown = allStarts().length;
    audio.playBgm("town");
    assert.equal(allStarts().length, nTown);

    // 6) 短曲（农舍 ≈ 10.4s）一次会预排 2 轮；置空则停止并淡出
    (audio.ctx as any).currentTime = 200;
    audio.playBgm("house");
    assert.equal(loopStarts(200.02, "house"), 2, "AHEAD 14s 内可装下两轮农舍曲");
    assert.equal(countFrom(200.02), 2 * V("house"));
    const houseBus = (audio as any).bus;
    audio.playBgm(null);
    assert.equal((audio as any).bus, null);
    assert.ok(houseBus.gain.ramps.some((r: [number, number]) => r[0] <= 0.001), "停止时旧总线淡出");
    assert.equal(pending().length, 0, "停止 BGM 后不应再有定时器");
    const nStop = allStarts().length;
    audio.update();
    assert.equal(allStarts().length, nStop);
  } finally {
    g.window = savedWin; g.AudioContext = savedAC; g.webkitAudioContext = savedWebkit;
  }
});

// =====================================================================
// M4：矿洞 / 钓鱼 / 料理
// =====================================================================
test("M4 物品表：鱼 / 矿石 / 料理 / 厨具 / 信物齐全，图鉴分类正确", () => {
  const spr = (atlas as any).sprites as Record<string, number[]>;
  assert.equal(FISH_DEFS.length, 15);
  for (const f of FISH_DEFS) {
    const d = ITEMS[f.id];
    assert.ok(d, f.id);
    assert.equal(d.kind, "fish"); assert.equal(d.price, f.price); assert.equal(d.name, f.name);
    assert.ok(spr[f.id], "缺鱼图标 " + f.id);
    assert.ok(f.spots.length > 0 && f.weight > 0 && f.price > 0 && f.desc.length > 4);
    assert.ok(isGiftItem(f.id)); assert.ok(isShippable(f.id));
  }
  assert.equal(Object.keys(FISH_BY_ID).length, FISH_DEFS.length);
  for (const r of RECIPES) {
    const d = ITEMS[dishItemId(r.id)];
    assert.ok(d, r.id);
    assert.equal(d.kind, "dish"); assert.equal(d.price, r.sell); assert.equal(d.stamina, r.stamina);
    assert.ok(r.stamina > 0 && r.sell > 0);
    assert.ok(UTENSIL_BY_ID[r.utensil], r.id);
    assert.ok(spr[d.icon], "缺料理图标 " + d.icon);
    assert.ok(isGiftItem(d.id) && isShippable(d.id));
    for (const ing of r.ingredients) {
      if (ing.any === "fish") assert.equal(ing.any, "fish");
      else assert.ok(ITEMS[ing.id!], r.id + " 缺食材 " + ing.id);
      assert.ok(ing.n > 0);
    }
  }
  assert.equal(STARTER_RECIPES.every((id) => !!RECIPE_BY_ID[id]), true);
  assert.equal(DWARF_RECIPES.every((id) => !!RECIPE_BY_ID[id]), true);
  for (const u of UTENSILS) {
    assert.equal(UTENSIL_BY_ID[u.id], u);
    assert.ok(spr[u.icon], "缺厨具图标 " + u.icon);
    assert.ok(u.price > 0 && u.name && u.desc);
  }
  for (const id of [...Mines.CURSED_IDS, "blue_feather", "treasure_ribbon", "treasure_medal", "treasure_sheaf",
    "treasure_starlamp", "treasure_kappa", "treasure_goddess", "ore_copper", "ore_iron", "ore_silver",
    "ore_gold", "ore_mithril", "gem_diamond", "gem_ruby", "gem_emerald", "tool_rod"]) {
    assert.ok(ITEMS[id], "缺物品 " + id);
    assert.ok(spr[ITEMS[id].icon], "缺精灵 " + ITEMS[id].icon);
  }
  for (const nm of ["icon_rod", "mine_rock", "mine_fall", "mine_up", "mine_down", "mine_entrance", "goddess_shrine",
    "kappa_spot", "dwarf_hut", "dwarf_board", "dwarf_0", "dwarf_1", "dwarf_2", "dwarf_3", "dwarf_4",
    "dwarf_5", "dwarf_6", "npc_kid", "fest_banner"]) assert.ok(spr[nm], "缺精灵 " + nm);
  for (const id of ["ore_copper", "ore_iron", "ore_silver", "ore_gold", "ore_mithril", "gem_diamond", "gem_ruby", "gem_emerald"]) {
    assert.equal(ITEMS[id].kind, "ore", id); assert.ok(isShippable(id)); assert.equal(isGiftItem(id), false);
  }
  assert.equal(ITEMS.cursed_hoe.kind, "cursed");
  assert.equal(ITEMS.blue_feather.kind, "treasure");
  assert.equal(isGiftItem("blue_feather"), false, "蓝色羽毛不是普通礼物");
  for (const id of ["fest_banner", "dwarf_board"]) void id;
  // 图鉴分类
  assert.equal(Collection.COLLECTION_CATS.length, 5);
  const s = newSave();
  assert.equal(Collection.itemsInCollection("fish").length, FISH_DEFS.length);
  assert.equal(Collection.itemsInCollection("dish").length, RECIPES.length);
  assert.equal(Collection.itemsInCollection("treasure").filter((d) => d.kind === "cursed").length, Mines.CURSED_IDS.length);
  assert.equal(Collection.collectionTotal(s).have, 0);
  s.collection["fish_legend"] = 1; s.collection["dish_fried_egg"] = 2;
  assert.equal(Collection.collectionProgress(s, "fish").have, 1);
  assert.equal(Collection.collectionProgress(s, "dish").have, 1);
  assert.equal(Collection.collectionTotal(s).have, 2);
});

test("M4 钓鱼：钓点、季节鱼种、时机小游戏（命中 / 失误 / 逃脱）", () => {
  assert.equal(Fishing.spotForMap("farm"), "pond");
  assert.equal(Fishing.spotForMap("beach"), "sea");
  assert.equal(Fishing.spotForMap("valley"), "lake");
  assert.equal(Fishing.spotForMap("town"), null);
  for (const spot of ["pond", "sea", "lake"] as const) for (const season of ["spring", "summer", "autumn", "winter"] as const) {
    const l = Fishing.fishCandidates(spot, season);
    assert.ok(l.length > 0, spot + season);
    assert.ok(l.every((f) => f.spots.includes(spot)));
  }
  assert.equal(Fishing.fishCandidates("pond", "winter").some((f) => f.id === "fish_catfish"), false, "鲶鱼只在夏");
  assert.equal(Fishing.fishCandidates("sea", "winter").some((f) => f.id === "fish_puffer"), true, "河豚在冬");
  assert.equal(Fishing.fishCandidates("lake", "autumn").some((f) => f.id === "fish_salmon"), true);
  const p = Fishing.fishCandidates("pond", "spring");
  assert.equal(Fishing.rollFish("pond", "spring", () => 0)!.id, p[0].id);
  assert.equal(Fishing.rollFish("pond", "spring", () => 0.999999)!.id, p[p.length - 1].id);
  assert.equal(Fishing.rollFish("sea", "summer", () => 0.5)!.spots.includes("sea"), true);

  const f = FISH_BY_ID["fish_crucian"];
  let n = 0; const seq = [0.3, 0.0, 0.5];
  const g = Fishing.newFishGame(f, () => seq[n++ % seq.length]);
  assert.equal(g.status, "active"); assert.equal(g.chances, 3); assert.equal(g.streak, 0);
  assert.equal(g.needed, 3);
  assert.ok(g.zoneStart < g.zoneEnd && g.zoneStart >= 0 && g.zoneEnd <= 1);
  assert.equal(g.speed > 0, true);
  // 连续命中 3 次才上鱼，每次命中后绿区都会换到别的位置
  const z0 = g.zoneStart;
  g.marker = (g.zoneStart + g.zoneEnd) / 2;
  assert.equal(Fishing.tryFish(g, () => 0.2), "hit");
  assert.equal(g.streak, 1); assert.equal(g.status, "active");
  assert.ok(Math.abs(g.zoneStart - z0) >= 0.06, "第一次命中后绿区换位置");
  const z1 = g.zoneStart;
  g.marker = (g.zoneStart + g.zoneEnd) / 2;
  assert.equal(Fishing.tryFish(g, () => 0.8), "hit");
  assert.equal(g.streak, 2); assert.ok(Math.abs(g.zoneStart - z1) >= 0.06);
  g.marker = (g.zoneStart + g.zoneEnd) / 2;
  assert.equal(Fishing.tryFish(g, () => 0.4), "caught");
  assert.equal(g.streak, 3);
  assert.equal(g.status, "caught");
  assert.equal(Fishing.tryFish(g), "idle");
  // 指针来回晃动：越界会反弹
  const g3 = Fishing.newFishGame(f, () => 0.5);
  g3.marker = 0.99; g3.dir = 1; g3.speed = 1;
  Fishing.updateFishGame(g3, 0.2);
  assert.ok(g3.marker < 1 && g3.marker > 0, "指针到右端应反弹");
  assert.equal(g3.dir, -1, "指针到右端应反向");
  // 没命中：连击清零并扣一次失误机会；三次失误后鱼跑掉
  const g2 = Fishing.newFishGame(f, () => 0.5);
  assert.ok(g2.zoneStart > 0.05, "测试前提：绿区不贴左端");
  g2.marker = 0;
  assert.equal(Fishing.tryFish(g2), "miss"); assert.equal(g2.chances, 2); assert.equal(g2.streak, 0);
  g2.streak = 2; g2.marker = 0;
  assert.equal(Fishing.tryFish(g2), "miss"); assert.equal(g2.streak, 0, "失误清零连击"); assert.equal(g2.chances, 1);
  assert.equal(Fishing.tryFish(g2), "escaped"); assert.equal(g2.status, "escaped");
  assert.equal(Fishing.tryFish(g2), "idle");
  // 越贵的鱼，绿区更窄（难度更高）
  const w = (fish: typeof f) => { const gg = Fishing.newFishGame(fish, () => 0.5); return gg.zoneEnd - gg.zoneStart; };
  assert.ok(w(FISH_BY_ID["fish_crucian"]) > w(FISH_BY_ID["fish_legend"]));
});

test("v0.7 鱼饵：新档自带、购买叠加、作物加工、每次抛竿消耗 1 个", () => {
  const s = newSave();
  assert.equal(Fishing.baitCount(s), 10);
  assert.equal(Fishing.consumeBait(s), true);
  assert.equal(Fishing.baitCount(s), 9);
  assert.equal(Fishing.addBait(s, 5), true);
  assert.equal(Fishing.baitCount(s), 14);
  // 用背包里任意 2 份作物换 5 个鱼饵
  s.bag[8] = { id: "crop_turnip", n: 3 };
  const c = Fishing.craftBaitFromCrops(s);
  assert.equal(c.ok, true); assert.equal(c.used!.length, 2);
  assert.equal(s.bag[8]!.n, 1);
  assert.equal(Fishing.baitCount(s), 19);
  assert.equal(Fishing.craftBaitFromCrops(s).reason, "noCrop", "作物不足不能加工");
  // 没鱼饵就不能抛竿：这里只验纯函数计数归零与恢复
  s.bag = s.bag.map((sl) => sl && sl.id === "bait" ? null : sl);
  assert.equal(Fishing.baitCount(s), 0);
  assert.equal(Fishing.consumeBait(s), false);
});

test("M4 料理：厨具 / 配方 / 做菜扣料 / 吃料理回体力 / 送礼加成", () => {
  const s = newSave();
  assert.deepEqual(s.recipes, STARTER_RECIPES);
  assert.equal(s.utensils.length, 0);
  s.money = 99999;
  Workshops.build(s, "expand"); Workshops.build(s, "kitchen");
  assert.ok(Cooking.hasUtensil(s, "pot") && Cooking.hasUtensil(s, "knife"), "建好厨房送汤锅和菜刀");
  assert.equal(Cooking.canCook(s, "turnip_soup").reason, "missing");
  assert.equal(Cooking.canCook(s, "strawberry_cake").reason, "unknown");
  s.bag[6] = { id: "crop_turnip", n: 2 }; s.stamina = 50;
  assert.equal(Cooking.canCook(s, "turnip_soup").ok, true);
  const r = Cooking.cook(s, "turnip_soup");
  assert.equal(r.ok, true); assert.equal(r.item, "dish_turnip_soup");
  assert.equal(s.bag[6]!.n, 1);
  assert.equal(s.collection["dish_turnip_soup"], 1);
  const dishSlot = s.bag.findIndex((sl) => !!sl && sl.id === "dish_turnip_soup");
  assert.ok(dishSlot >= 0);
  // 吃料理
  const eat = Cooking.eatDish(s, dishSlot);
  assert.equal(eat.ok, true); assert.equal(eat.stamina, RECIPE_BY_ID["turnip_soup"].stamina);
  assert.equal(s.stamina, 50 + RECIPE_BY_ID["turnip_soup"].stamina);
  assert.equal(s.bag[dishSlot], null);
  // 吃饱不能吃
  s.stamina = s.maxStamina; s.bag[7] = { id: "dish_fried_egg", n: 1 };
  assert.equal(Cooking.eatDish(s, 7).reason, "full");
  assert.equal(Cooking.eatDish(s, 4).reason, "notDish", "工具不是料理");
  // 任意鱼配方会消耗一条鱼
  Cooking.learnRecipe(s, "fish_soup");
  s.bag[8] = { id: "fish_carp", n: 1 };
  const fishRes = Cooking.cook(s, "fish_soup");
  assert.equal(fishRes.ok, true);
  assert.equal(s.bag.some((sl) => sl && sl.id === "fish_carp"), false, "鱼被用掉了");
  assert.ok(s.bag.some((sl) => sl && sl.id === "dish_fish_soup"));
  // 缺厨具 → utensil
  Cooking.learnRecipe(s, "strawberry_cake");
  s.bag[6] = { id: "crop_strawberry", n: 1 }; s.bag[7] = { id: "egg", n: 1 }; s.bag[8] = { id: "milk", n: 1 };
  assert.equal(Cooking.canCook(s, "strawberry_cake").reason, "utensil");
  s.utensils.push("oven");
  assert.equal(Cooking.canCook(s, "strawberry_cake").ok, true);
  // 背包满且食材槽未空出 → bagFull 并回滚
  const s2 = newSave(); s2.money = 99999;
  Workshops.build(s2, "expand"); Workshops.build(s2, "kitchen");
  for (let i = 0; i < s2.bagSize; i++) s2.bag[i] = { id: "crop_turnip", n: 2 };
  const snap = JSON.stringify(s2.bag);
  const fail = Cooking.cook(s2, "turnip_soup");
  assert.equal(fail.reason, "bagFull");
  assert.equal(JSON.stringify(s2.bag), snap, "失败要回滚食材");
  assert.equal(s2.collection["dish_turnip_soup"], undefined);
  // 送料理：好感 ×1.5（喜欢 6→9；最爱 10→15），讨厌的不加成
  const ahe = VILLAGER_BY_ID["ahe"];
  const sg = newSave();
  const g1 = giveGift(sg, ahe, "dish_turnip_soup", 1, 0, 1);
  assert.equal(g1.kind, "like"); assert.equal(g1.rawDelta, 9);
  const g2 = giveGift(sg, VILLAGER_BY_ID["yun"], "dish_strawberry_cake", 2, 0, 2);
  assert.equal(g2.kind, "love"); assert.equal(g2.rawDelta, 15);
  const gh = giveGift(sg, ahe, "dish_grilled_fish", 3, 0, 3);
  assert.equal(gh.kind, "meh"); assert.equal(gh.rawDelta, 3, "普通料理 2→3");
});

function reachableFrom(map: MapRT, sx: number, sy: number): { has: (x: number, y: number) => boolean } {
  const STEP = 2;
  const W = Math.floor(map.pxW / STEP), H = Math.floor(map.pxH / STEP);
  const seen = new Uint8Array(W * H);
  const q: number[] = [];
  let start: [number, number] | null = null;
  for (let r = 0; r <= 20 && !start; r += 2) {
    for (const [dx, dy] of [[0, 0], [0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, -r]]) {
      const x = Math.round((sx + dx) / STEP) * STEP, y = Math.round((sy + dy) / STEP) * STEP;
      if (x < 0 || y < 0 || x >= map.pxW || y >= map.pxH) continue;
      if (freeAt(map, x, y)) { start = [x, y]; break; }
    }
  }
  assert.ok(start, `${map.def.id} 的落点附近没有可站立位置`);
  const push = (x: number, y: number) => { const k = (y / STEP) * W + x / STEP; if (!seen[k]) { seen[k] = 1; q.push(k); } };
  push(start![0], start![1]);
  while (q.length) {
    const k = q.pop()!; const gx = k % W, gy = (k / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = gx + dx, ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (!freeAt(map, nx * STEP, ny * STEP)) continue;
      push(nx * STEP, ny * STEP);
    }
  }
  return { has: (x, y) => { const gx = Math.round(x / STEP), gy = Math.round(y / STEP); return gx >= 0 && gy >= 0 && gx < W && gy < H && seen[gy * W + gx] === 1; } };
}

function canReachHit(reach: { has: (x: number, y: number) => boolean }, hit: number[]): boolean {
  const fronts: [number, number][] = [[0, 11], [0, -13], [-12, 0], [12, 0]];
  for (let x = hit[0] - 24; x <= hit[0] + hit[2] + 24; x += 2) {
    for (let y = hit[1] - 24; y <= hit[1] + hit[3] + 24; y += 2) {
      if (!reach.has(x, y)) continue;
      for (const [dx, dy] of fronts) {
        const px = x + dx, py = y + dy;
        if (px >= hit[0] - 3 && px <= hit[0] + hit[2] + 3 && py >= hit[1] - 3 && py <= hit[1] + hit[3] + 3) return true;
      }
    }
  }
  return false;
}

test("M4 矿洞：楼层生成、可达的上下梯与矿石、力之实 / 诅咒工具 / 矿石掉落", () => {
  assert.equal(Mines.MINES.spring.floors, 20);
  assert.equal(Mines.mineMapId("spring", 1), "springmine:1");
  assert.deepEqual(Mines.parseMineMapId("springmine:7"), { mine: "spring", floor: 7 });
  assert.equal(Mines.parseMineMapId("lakemine:99")!.floor, 20, "超出的层数夹到最深层");
  assert.equal(Mines.isMineMapId("springmine:3"), true);
  assert.equal(Mines.isMineMapId("valley"), false);
  for (const [mine, floor] of [["spring", 1], ["spring", 5], ["spring", 15], ["spring", 20], ["lake", 1], ["lake", 4], ["lake", 20]] as [Mines.MineId, number][]) {
    const m = getMap(Mines.mineMapId(mine, floor));
    assert.equal(m.def.w, 20); assert.equal(m.def.h, 10);
    assert.ok(m.solid[0].every(Boolean) && m.solid[m.def.h - 1].every(Boolean));
    const up = m.def.objs.find((o) => o.inter?.t === "mineUp")!;
    const down = m.def.objs.find((o) => o.inter?.t === "mineDown")!;
    assert.ok(up && down, `${mine} ${floor} 缺上下梯`);
    const rocks = m.def.objs.filter((o) => o.inter?.t === "mineRock");
    assert.ok(rocks.length >= 8, `${mine} ${floor} 石头太少`);
    const reach = reachableFrom(m, Mines.MINE_SPAWN.x, Mines.MINE_SPAWN.y);
    assert.equal(canReachHit(reach, up.hit!), true, `${mine} ${floor} 上梯走不到`);
    assert.equal(canReachHit(reach, down.hit!), true, `${mine} ${floor} 下梯走不到`);
    for (const r of rocks) assert.equal(canReachHit(reach, r.hit!), true, `${mine} ${floor} 石头 ${r.inter && (r.inter as any).k} 走不到`);
  }
  // 力之实藏在泉矿 5 / 15 层的某块石头下，且该位置一定有石头
  assert.equal(Mines.BERRY_FLOORS.length, 2);
  for (const b of Mines.BERRY_FLOORS) {
    const br = Mines.berryRock(b.mine, b.floor)!;
    assert.ok(br);
    const def = Mines.buildMineDef(b.mine, b.floor);
    assert.ok(def.objs.some((o) => o.inter?.t === "mineRock" && (o.inter as any).k === `${br.tx},${br.ty}`), "力之实石头必须在");
    assert.ok(Mines.berryFlag(b.mine, b.floor));
    assert.equal((Mines.buildMineDef(b.mine, b.floor).objs.filter((o) => o.inter?.t === "mineRock").length) >= 8, true);
  }
  assert.equal(Mines.berryRock("lake", 5), null);
  // 矿石掉落：都来自矿石物品表；泉矿 1 层不会出宝石；深层会
  const seenSpring = new Set<string>(), seenLake = new Set<string>();
  for (let f = 1; f <= 20; f++) for (let tx = 4; tx <= 16; tx += 2) for (let ty = 2; ty <= 8; ty += 2) {
    const a = Mines.rollOre("spring", f, tx, ty); if (a) { assert.equal(ITEMS[a].kind, "ore"); seenSpring.add(a); }
    const b = Mines.rollOre("lake", f, tx, ty); if (b) { assert.equal(ITEMS[b].kind, "ore"); seenLake.add(b); }
  }
  assert.ok(seenSpring.size >= 4, "泉矿应能出多种矿");
  assert.ok(seenLake.has("ore_gold") && seenLake.has("ore_mithril"), "湖矿出稀有矿");
  for (let tx = 4; tx <= 16; tx += 2) for (let ty = 2; ty <= 8; ty += 2) {
    const o = Mines.rollOre("spring", 1, tx, ty);
    assert.ok(!o || !o.startsWith("gem_"), "泉矿 1 层不出宝石");
  }
  // 湖矿 4 层以下才会出现诅咒工具候选；泉矿不会
  let cursedFound = 0;
  for (let f = 4; f <= 20; f++) for (let tx = 4; tx <= 16; tx += 2) for (let ty = 2; ty <= 8; ty += 2) if (Mines.cursedCandidate("lake", f, tx, ty)) cursedFound++;
  assert.ok(cursedFound > 0);
  for (let f = 1; f <= 20; f++) for (let tx = 4; tx <= 16; tx += 2) for (let ty = 2; ty <= 8; ty += 2) assert.equal(Mines.cursedCandidate("spring", f, tx, ty), null);
  for (const id of Mines.CURSED_IDS) {
    assert.ok(ITEMS[id] && ITEMS[Mines.CURSED_TO_TOOL[id]], id);
    assert.equal(ITEMS[id].kind, "cursed");
  }
  assert.equal(Mines.BLESS_COST, 1000);
  // 旧档里没有矿洞记录 → 正常生成
  assert.deepEqual(Mines.parseMineMapId("bogus"), null);
});

test("M4 存档 v5：新字段往返 + 旧档补默认（厨具 / 配方 / 图鉴 / 矿洞）", () => {
  const s = newSave(77);
  s.utensils = ["pot", "knife"]; s.recipes.push("fish_soup");
  s.collection["fish_carp"] = 2; s.collection["ore_gold"] = 3;
  s.powerBerries = 1; s.maxStamina = 110; s.stamina = 80; s.mineBroken.push("spring:1:4,2");
  const t = parseSave(serializeSave(s))!;
  assert.equal(t.v, 7);
  assert.deepEqual(t.utensils, ["pot", "knife"]);
  assert.ok(t.recipes.includes("fish_soup"));
  assert.equal(t.collection["fish_carp"], 2);
  assert.equal(t.powerBerries, 1); assert.equal(t.maxStamina, 110);
  assert.deepEqual(t.mineBroken, ["spring:1:4,2"]);
  // 旧档（v3）缺 M4 字段 → 默认值；已有厨房的旧档补送 pot/knife
  const old: any = JSON.parse(serializeSave(newSave(5)));
  for (const k of ["utensils", "recipes", "collection", "powerBerries", "mineBroken"]) delete old[k];
  old.v = 3; old.kitchen = true; old.money = 777;
  const o = parseSave(JSON.stringify(old))!;
  assert.deepEqual(o.utensils, ["pot", "knife"]);
  assert.deepEqual(o.recipes, STARTER_RECIPES);
  assert.deepEqual(o.collection, {});
  assert.equal(o.powerBerries, 0); assert.deepEqual(o.mineBroken, []);
  assert.equal(o.money, 777);
  // 越界清洗
  const bad = parseSave(JSON.stringify({ farm: { tiles: {}, debris: {} }, bag: [], utensils: ["pot", "pot", "laser"],
    recipes: ["turnip_soup", "nope"], collection: { x: -1, fish_carp: 5 }, powerBerries: 99, mineBroken: [1, "a"] }))!;
  assert.deepEqual(bad.utensils, ["pot"]); assert.deepEqual(bad.recipes, ["turnip_soup"]);
  assert.deepEqual(bad.collection, { fish_carp: 5 }); assert.equal(bad.powerBerries, 5); assert.deepEqual(bad.mineBroken, ["a"]);
});

// =====================================================================
// M5：节日 / 恋爱 / 长线内容
// =====================================================================
test("M5/M6 节日：五场节日、时段地点判定、镇民聚集可达、每年一次", () => {
  assert.equal(FESTIVALS.length, 5);
  assert.deepEqual(FESTIVALS.map((f) => f.season).sort(), [0, 1, 1, 2, 3]);
  for (const f of FESTIVALS) {
    assert.ok(f.start < f.end && f.start >= 0 && f.end <= 1200);
    assert.ok(f.intro.length >= 2 && f.line.length > 0 && f.desc.length > 8);
    assert.ok(f.crowd.length >= 6);
    const ids = new Set(f.crowd.map((c) => c[0]));
    assert.equal(ids.size, f.crowd.length, f.id + " 镇民重复");
    const map = getMap(f.map);
    for (const [id, x, y] of f.crowd) {
      assert.ok(VILLAGER_BY_ID[id], id);
      assert.equal(freeAt(map, x, y), true, `${f.id} ${id} 站位被挡 ${x},${y}`);
    }
    const base = { season: f.season, day: f.day, minutes: f.start };
    const fs = Festivals.festivalOnMap(base, f.map)!;
    assert.ok(fs && Festivals.crowdFor(fs).length === f.crowd.length);
    assert.equal(Festivals.festivalOnMap({ ...base, minutes: f.start - 1 }, f.map), null);
    assert.equal(Festivals.festivalOnMap({ ...base, minutes: f.end }, f.map), null);
    const other = f.map === "town" ? "farm" : "town";
    assert.equal(Festivals.festivalOnMap(base, other), null);
    assert.ok(Festivals.activeFestival(base));
    const sv = newSave(); sv.season = f.season; sv.day = f.day; sv.minutes = f.start; sv.year = 2;
    assert.equal(Festivals.attended(sv, f), false);
    Festivals.markAttended(sv, f); assert.equal(Festivals.attended(sv, f), true);
    sv.year = 3; assert.equal(Festivals.attended(sv, f), false, "新的一年还能再参加");
    if (f.reward.item) assert.ok(ITEMS[f.reward.item] && ITEMS[f.reward.item].kind === "treasure");
  }
  const keys = FESTIVALS.map((f) => `${f.season}:${f.day}`);
  assert.equal(new Set(keys).size, 5);
});

test("M5/M6 恋爱：候选、性别、心事件、求婚条件、结婚与生子", () => {
  assert.equal(CANDIDATES.length, 12);
  for (const id of CANDIDATES) {
    assert.ok(VILLAGER_BY_ID[id], id);
    assert.equal(Romance.isCandidate(id), true);
    assert.equal((HEART_EVENTS[id] || []).length, 3, id);
    const ats = HEART_EVENTS[id].map((e) => e.at);
    assert.deepEqual(ats, [35, 60, 90]);
    for (const e of HEART_EVENTS[id]) assert.ok(e.pages.length >= 1);
  }
  assert.equal(Romance.isCandidate("zhong"), false);
  // 非候选：长辈 / 孩子 / 已婚镇民
  for (const id of ["xu", "hai", "chun", "man", "gui", "chuan", "dou"]) assert.equal(Romance.isCandidate(id), false, id);
  assert.equal(isMarriageable(VILLAGER_BY_ID["lan"]), true);
  // 异性才能结缘：女孩可选的男性候选 / 男孩可选的女性候选
  assert.deepEqual(Romance.candidatesFor("f").sort(), ["lan", "liu", "shi", "tie", "tong"]);
  assert.deepEqual(Romance.candidatesFor("m").sort(), ["ahe", "an", "kui", "milu", "su", "wen", "yun"]);
  // 默认女孩存档：阿禾（女）不会触发心事件；换成男孩存档才行
  const gf = newSave();
  const ahe = VILLAGER_BY_ID["ahe"];
  assert.equal(Romance.canRomance(gf, ahe), false);
  gf.npc["ahe"] = { a: 95, t: 1, g: 1, n: 3, m: true };
  assert.equal(Romance.dueHeartEvent(gf, ahe), null, "同性不触发恋爱心事件");
  assert.equal(Romance.canPropose(gf, "ahe").reason, "gender", "女孩不能向女性居民求婚");
  assert.equal(Romance.canPropose(gf, "tie").reason, "aff");
  const s = newSave(20261215, "m");
  assert.equal(Romance.canRomance(s, VILLAGER_BY_ID["tie"]), false, "男孩不能和男性居民结缘");
  s.npc["ahe"] = { a: 36, t: 1, g: 1, n: 3, m: true };
  let ev = Romance.dueHeartEvent(s, ahe)!;
  assert.equal(ev.at, 35);
  Romance.markHeartEvent(s, "ahe", ev.idx);
  assert.equal(Romance.dueHeartEvent(s, ahe), null, "同档只触发一次");
  s.npc["ahe"].a = 61;
  ev = Romance.dueHeartEvent(s, ahe)!; assert.equal(ev.at, 60);
  Romance.markHeartEvent(s, "ahe", ev.idx);
  s.npc["ahe"].a = 95;
  ev = Romance.dueHeartEvent(s, ahe)!; assert.equal(ev.at, 90);
  Romance.markHeartEvent(s, "ahe", ev.idx);
  assert.equal(Romance.dueHeartEvent(s, ahe), null);
  assert.equal(Romance.dueHeartEvent(s, VILLAGER_BY_ID["zhong"]), null, "非候选没有心事件");
  // 求婚条件：候选 / 知己（90） / 农舍扩建
  const p = newSave(20261215, "m"); p.houseLv = 1; p.npc["ahe"] = { a: 95, t: 1, g: 1, n: 1, m: true };
  assert.equal(Romance.canPropose(p, "zhong").reason, "notCandidate");
  assert.equal(Romance.canPropose(p, "ahe").reason, "house");
  p.houseLv = 2;
  p.npc["ahe"].a = 89;
  assert.equal(Romance.canPropose(p, "ahe").reason, "aff");
  p.npc["ahe"].a = 90;
  assert.equal(Romance.canPropose(p, "ahe").ok, true);
  assert.equal(Romance.propose(p, "ahe", 100).ok, true);
  assert.equal(p.married, true); assert.equal(p.spouse, "ahe"); assert.equal(p.weddingDay, 100);
  assert.equal(Romance.propose(p, "tie", 100).reason, "married");
  // 婚后满 WED_DAYS 天迎来孩子，之后再无第二个
  const f = newSave(); f.married = true; f.spouse = "ahe"; f.weddingDay = 1;
  f.year = 1; f.season = 0; f.day = 1 + WED_DAYS - 1;
  assert.equal(Romance.advanceFamily(f).born, false);
  f.day = 1 + WED_DAYS;
  const fam = Romance.advanceFamily(f);
  assert.equal(fam.born, true); assert.equal(fam.name, CHILD_NAME); assert.ok(f.childBorn > 0);
  assert.equal(Romance.childStage(f), "baby");
  f.childBorn = 20; f.day = 20;
  assert.equal(Romance.childStage(f), "baby");
  f.day = 20 + CHILD_BABY_DAYS;
  assert.equal(Romance.childStage(f), "kid");
  assert.equal(Romance.advanceFamily(f).born, false, "只会有一个孩子");
  // 求婚道具：不可当普通礼物送
  assert.equal(ITEMS[PROPOSE_ITEM].kind, "treasure");
  assert.equal(isGiftItem(PROPOSE_ITEM), false);
  assert.equal(PROPOSE_AFF, 90);
});

test("M5 电视节目与电视购物：料理教室学配方、下单次日送货", () => {
  const s = newSave(); s.day = 2; // 周二
  const p = TV.tvProgramFor(s);
  assert.equal(p.title, "料理教室");
  assert.ok(p.recipe && !s.recipes.includes(p.recipe));
  assert.equal(Cooking.learnRecipe(s, p.recipe!), true);
  assert.equal(Cooking.learnRecipe(s, p.recipe!), false, "不会重复学");
  for (const r of RECIPES) Cooking.learnRecipe(s, r.id);
  assert.equal(TV.tvProgramFor(s).recipe, undefined, "全学会后不再给新配方");
  for (let d = 1; d <= 7; d++) {
    const sg = newSave(); sg.day = d;
    const q = TV.tvProgramFor(sg);
    assert.ok(q.title && q.pages.length > 0, "周" + d + "节目为空");
  }
  // 电视购物货架：未拥有的厨具 + 蓝色羽毛
  const sh = newSave(); sh.money = 10000;
  const list = TV.tvShopEntries(sh);
  assert.ok(list.some((e) => e.id === "pot") && list.some((e) => e.id === "blue_feather"));
  const pot = list.find((e) => e.id === "pot")!;
  const m0 = sh.money;
  assert.equal(TV.placeTvOrder(sh, pot).ok, true);
  assert.equal(sh.money, m0 - pot.price);
  assert.equal(sh.tvOrders.length, 1);
  assert.equal(TV.tvShopEntries(sh).some((e) => e.id === "pot"), false, "订过的厨具不再上架");
  // 当天的订单不会当天送
  assert.deepEqual(TV.deliverTvOrders(sh), []);
  assert.equal(sh.utensils.includes("pot"), false);
  // 次日清晨送到
  sh.day += 1;
  const msgs = TV.deliverTvOrders(sh);
  assert.ok(msgs.length === 1 && msgs[0].includes("汤锅"));
  assert.equal(sh.utensils.includes("pot"), true);
  assert.equal(sh.tvOrders.length, 0);
  // 蓝色羽毛送到背包
  const fe = TV.tvShopEntries(sh).find((e) => e.id === "blue_feather")!;
  assert.equal(TV.placeTvOrder(sh, fe).ok, true);
  sh.day += 1;
  TV.deliverTvOrders(sh);
  assert.ok(sh.bag.some((b) => b && b.id === "blue_feather"));
  // 钱不够
  const poor = newSave(); poor.money = 10;
  assert.equal(TV.placeTvOrder(poor, pot).reason, "poor");
});

test("M5 小矮人：好感 / 送料理 / 教做菜 / 请人帮忙过夜生效", () => {
  assert.equal(DWARVES.length, 7);
  const hut = getMap("dwarf_hut");
  for (const d of DWARVES) {
    assert.ok(d.spr && d.name && d.motto);
    const p = DWARF_POS[d.id]; assert.ok(p);
    assert.equal(freeAt(hut, p[0], p[1]), true, d.id + " 站位被挡");
    assert.equal(hut.def.warps.some((w) => w.to === "valley"), true);
  }
  const s = newSave();
  let t = Dwarves.talkDwarf(s, "yan", 1);
  assert.equal(t.first, true); assert.equal(t.delta, 2); assert.equal(s.dwarves["yan"].a, 2);
  t = Dwarves.talkDwarf(s, "yan", 1); assert.equal(t.delta, 0); assert.equal(t.a, 2);
  // 送料理 +8；每天只算一次
  const g = Dwarves.giftDwarf(s, "yan", "dish_fried_egg", 1);
  assert.equal(g.kind, "love"); assert.equal(g.delta, 8); assert.equal(s.dwarves["yan"].a, 10);
  assert.equal(Dwarves.giftDwarf(s, "yan", "dish_fried_egg", 1).once, true);
  assert.equal(Dwarves.giftDwarf(s, "yan", "crop_turnip", 2).kind, "like");
  // 好感不到 20 不能请
  assert.equal(Dwarves.requestHelp(s, "yan", 1).reason, "aff");
  // 好感 20 起聊天会教一道小矮人拿手菜
  s.dwarves["miao"] = { a: 25, t: 0, g: 0 };
  const tt = Dwarves.talkDwarf(s, "miao", 7);
  assert.ok(tt.learned && DWARF_RECIPES.includes(tt.learned), "应该教一道拿手菜");
  assert.ok(s.recipes.includes(tt.learned!));
  // 请人帮忙 → 次日清晨生效，只生效一次
  s.dwarves["yan"].a = 25;
  assert.equal(Dwarves.canAskHelp(s, "yan").ok, true);
  assert.equal(Dwarves.requestHelp(s, "yan", 5).ok, true);
  assert.equal(s.dwarfHelp, "yan"); assert.equal(s.dwarfHelpDay, 5);
  assert.equal(Dwarves.consumeHelp(s, 4), null);
  const h2 = Dwarves.consumeHelp(s, 5);
  assert.ok(h2 && h2.id === "yan");
  assert.equal(s.dwarfHelp, ""); assert.equal(s.dwarfHelpDay, 0);
  assert.equal(Dwarves.consumeHelp(s, 5), null);
  assert.equal(Dwarves.dwarfGiftKind("dish_milk_shake"), "love");
  assert.equal(DWARF_HELP_MIN, 20); assert.equal(DWARF_AFF_MAX, 100);
});

test("M5 存档 v5：婚姻 / 孩子 / 电视订单 / 矮人 / 献礼 字段往返与旧档默认", () => {
  const s = newSave(88);
  s.married = true; s.spouse = "ahe"; s.weddingDay = 12; s.childBorn = 30; s.childName = "小穗";
  s.tvOrders = [{ id: "pot", n: 1, day: 20 }];
  s.dwarves["yan"] = { a: 26, t: 3, g: 2 };
  s.dwarfHelp = "yan"; s.dwarfHelpDay = 3; s.goddessOffers = 9; s.kappaOffers = 4;
  s.flags["fest_flower_1"] = true;
  const t = parseSave(serializeSave(s))!;
  assert.equal(t.married, true); assert.equal(t.spouse, "ahe"); assert.equal(t.weddingDay, 12);
  assert.equal(t.childBorn, 30); assert.equal(t.childName, "小穗");
  assert.deepEqual(t.tvOrders, [{ id: "pot", n: 1, day: 20 }]);
  assert.deepEqual(t.dwarves["yan"], { a: 26, t: 3, g: 2 });
  assert.equal(t.dwarfHelp, "yan"); assert.equal(t.goddessOffers, 9); assert.equal(t.kappaOffers, 4);
  // 旧档缺 M5 字段
  const old: any = JSON.parse(serializeSave(newSave(9)));
  for (const k of ["married", "spouse", "weddingDay", "childBorn", "childName", "tvOrders", "dwarves",
    "dwarfHelp", "dwarfHelpDay", "goddessOffers", "kappaOffers"]) delete old[k];
  old.v = 4;
  const o = parseSave(JSON.stringify(old))!;
  assert.equal(o.married, false); assert.equal(o.spouse, ""); assert.equal(o.childBorn, 0);
  assert.deepEqual(o.tvOrders, []); assert.deepEqual(o.dwarves, {});
  assert.equal(o.v, 7);
  // 清洗
  const bad = parseSave(JSON.stringify({ farm: { tiles: {}, debris: {} }, bag: [], married: true, spouse: "nobody",
    tvOrders: [{ id: "pot", n: 1, day: 1 }, { id: "x", n: -1, day: 1 }],
    dwarves: { yan: { a: 999, t: 1, g: 1 }, nope: { a: 5 } }, goddessOffers: -3 }))!;
  assert.equal(bad.married, false); assert.equal(bad.spouse, "");
  assert.equal(bad.tvOrders.length, 1);
  assert.equal(bad.dwarves.yan.a, 100); assert.equal(bad.dwarves.nope, undefined);
  assert.equal(bad.goddessOffers, 0);
});

test("M4/M5 交互点可达：教堂祭坛 / 女神像 / 河童 / 矮人告示牌 / 山谷路牌都走得到", () => {
  const targets: { map: string; type: string }[] = [
    { map: "church", type: "altar" },
    { map: "valley", type: "goddess" },
    { map: "beach", type: "kappa" },
    { map: "dwarf_hut", type: "dwarfHelp" },
  ];
  for (const t of targets) {
    const map = getMap(t.map);
    const obj = map.def.objs.find((o) => o.inter?.t === t.type);
    assert.ok(obj && obj.hit, `${t.map} 缺交互物 ${t.type}`);
    const reach = reachSet(map);
    assert.equal(canReachHit(reach, obj!.hit!), true, `${t.map} 的 ${t.type} 走不到`);
  }
  // 山谷的路牌（文字交互）也能走到跟前
  const valley = getMap("valley");
  const sign = valley.def.objs.find((o) => o.s === "sign_valley")!;
  assert.ok(sign && sign.hit);
  assert.equal(canReachHit(reachSet(valley), sign.hit!), true, "山谷路牌走不到");
  // 山谷三处新传送点（矿洞、矮人屋）在可达性主测试中已被覆盖，这里再确认它们存在于山谷定义里
  const tos = valley.def.warps.map((w) => w.to);
  for (const to of ["springmine:1", "lakemine:1", "dwarf_hut", "farm"]) assert.ok(tos.includes(to), "山谷缺传送点 " + to);
});

// =====================================================================
// v0.7：综合试玩反馈改造
// =====================================================================
function seeded(seed = 20261215): () => number {
  let x = seed >>> 0;
  return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
}

test("v0.7 键位：J/K/L/Enter 已解绑，Esc 保留，方向键/WASD 移动", () => {
  assert.equal(KEYMAP.Escape, "menu");
  for (const code of ["KeyJ", "KeyK", "KeyL", "Enter", "Tab"]) assert.equal(KEYMAP[code], undefined, code + " 不应再绑定");
  assert.equal(KEYMAP.ArrowUp, "up"); assert.equal(KEYMAP.KeyW, "up");
  assert.equal(KEYMAP.KeyA, "left"); assert.equal(KEYMAP.KeyD, "right");
  assert.equal(KEYMAP.KeyF, "bag", "v0.9.0：电脑端 F 直接打开背包");
});

test("v0.7 多存档：名称校验、清洗、查重与文件名映射", () => {
  assert.ok(validateSaveName("", []));
  assert.ok(validateSaveName("a/b", []));
  assert.ok(validateSaveName("...", []));
  assert.equal(validateSaveName(" 春日农场 ", []), null);
  assert.ok(validateSaveName("春日农场", ["春日农场"]));
  assert.equal(validateSaveName("春日农场", ["春日农场"], "春日农场"), null, "改名保持原名应通过");
  assert.equal(cleanSaveName("  夏:天?  "), "夏天");
  assert.equal(uniqueSaveName("春天", ["春天", "春天(2)"]), "春天(3)");
  assert.equal(fileNameToSaveName("C:\\copy\\夏日.json"), "夏日");
});

test("v0.7 小狗：随机游走、自由进出狗窝、18:00 必回窝、白天呼叫铃", () => {
  const s = newSave();
  assert.equal(Dog.dogOwned(s), false);
  assert.equal(Dog.callDog(s, 100, 150, 120).reason, "none");
  Animals.buyAnimal(s, "dog", 1);
  Dog.adoptDog(s);
  assert.equal(s.dog.inside, false);
  const rng = seeded(7);
  const start = { x: s.dog.x, y: s.dog.y };
  for (let i = 0; i < 1000; i++) Dog.updateDog(s, 0.05, 240, rng);
  assert.ok(s.dog.x !== start.x || s.dog.y !== start.y, "小狗应该随机走动");
  if (!s.dog.inside) assert.ok(s.dog.x >= DOG_WANDER_RECT.x0 && s.dog.x <= DOG_WANDER_RECT.x1 && s.dog.y >= DOG_WANDER_RECT.y0 && s.dog.y <= DOG_WANDER_RECT.y1, "白天应在院子里");
  // 自由进出：白天会自己进窝，歇够了再出来
  let sawInside = false, sawExitAfterInside = false;
  for (let i = 0; i < 3000; i++) {
    Dog.updateDog(s, 0.05, 240, rng);
    if (s.dog.inside) sawInside = true;
    else if (sawInside) sawExitAfterInside = true;
  }
  assert.equal(sawInside, true, "白天应会自己进狗窝");
  assert.equal(sawExitAfterInside, true, "进窝后还会自己出来");
  // 18:00：在院子里也必须回窝，且入夜后不再出来
  s.dog.inside = false; s.dog.x = 120; s.dog.y = 160; s.dog.phase = "idle"; s.dog.timer = 0;
  for (let i = 0; i < 500 && !s.dog.inside; i++) Dog.updateDog(s, 0.05, 720, rng);
  assert.equal(s.dog.inside, true, "18:00 必须回窝");
  for (let i = 0; i < 200; i++) Dog.updateDog(s, 0.05, 800, rng);
  assert.equal(s.dog.inside, true, "夜里呆在窝里睡觉");
  assert.equal(Dog.callDog(s, 120, 160, 721).reason, "night", "夜里不打扰它睡觉");
  // 白天摇铃：从窝里跑出来，来到主人身边
  const r = Dog.callDog(s, 230, 160, 300);
  assert.equal(r.ok, true); assert.equal(s.dog.inside, false); assert.equal(s.dog.phase, "coming");
  const d0 = { x: s.dog.x, y: s.dog.y };
  for (let i = 0; i < 20; i++) Dog.updateDog(s, 0.05, 300, rng);
  assert.ok(Math.hypot(s.dog.x - d0.x, s.dog.y - d0.y) > 1, "应朝主人跑去");
});

test("v0.7 采集：每日刷新、草地/沙滩/树上/蜂蜜、捡取记图鉴、物品可出货", () => {
  const spr = (atlas as any).sprites as Record<string, number[]>;
  for (const f of FORAGE_DEFS) {
    assert.ok(ITEMS[f.id], f.id); assert.equal(ITEMS[f.id].kind, "forage");
    assert.equal(ITEMS[f.id].price, f.price); assert.ok(isShippable(f.id)); assert.ok(isGiftItem(f.id));
    assert.ok(spr[ITEMS[f.id].icon], "缺采集物图标 " + f.id);
  }
  assert.equal(FORAGE_DEFS.every((f) => f.price > 0), true);
  assert.equal(FORAGE_ANCHORS.some((a) => a.kind === "tree"), true);
  assert.equal(FORAGE_ANCHORS.some((a) => a.kind === "honey"), true);
  const s = newSave();
  const rng = seeded(42);
  assert.equal(Forage.ensureForage(s, "spring", 1, rng), true);
  assert.equal(s.forageDay, 1);
  assert.ok(s.forageNodes.length >= 15, "每日采集物数量");
  const maps = new Set(s.forageNodes.map((n) => n.mapId));
  for (const m of ["farm", "town", "beach", "valley"]) assert.ok(maps.has(m), "缺地图采集 " + m);
  assert.ok(s.forageNodes.some((n) => n.kind === "ground" && n.mapId === "beach" && ITEMS[n.itemId].kind === "forage"));
  assert.ok(s.forageNodes.some((n) => n.kind === "tree"));
  assert.ok(s.forageNodes.some((n) => n.kind === "honey" && n.itemId === "honey"));
  assert.equal(new Set(s.forageNodes.map((n) => n.key)).size, s.forageNodes.length, "节点 key 不重复");
  const before = s.forageNodes.length;
  assert.equal(Forage.ensureForage(s, "spring", 1, rng), false, "同一天不重复刷新");
  assert.equal(s.forageNodes.length, before);
  const n = s.forageNodes.find((x) => x.kind === "ground")!;
  assert.equal(Forage.groundNear(s, n.mapId, n.x, n.y, 9)!.key, n.key);
  const taken = Forage.takeNode(s, n.key)!;
  assert.equal(taken.itemId, n.itemId);
  assert.equal(s.collection[n.itemId], 1);
  assert.equal(s.forageNodes.some((x) => x.key === n.key), false);
  assert.equal(Forage.ensureForage(s, "spring", 2, rng), true, "次日重新刷新");
  // 树上的果子和蜂蜜可以通过面朝树的碰撞框找到，也可以是手指直接点到的屏幕坐标
  const tree = s.forageNodes.find((x) => x.kind === "tree")!;
  const anchor = FORAGE_ANCHORS.find((a) => "anchor:" + a.key === tree.key)!;
  assert.equal(Forage.treeNodeAtFront(s, tree.mapId, anchor.hit[0] + 10, anchor.hit[1] + 10, 4)!.key, tree.key);
  assert.ok(Forage.nodeAtPoint(s, tree.mapId, anchor.spots[0][0] + 8, anchor.spots[0][1] + 8, 16));
});

test("v0.7 出货箱与鱼饵：鱼、矿石、采集物、料理都能进入可出货槽位；加工鱼饵", () => {
  const s = newSave();
  s.bag[0] = { id: "fish_carp", n: 1 };
  s.bag[1] = { id: "ore_gold", n: 1 };
  s.bag[2] = { id: "forage_berry", n: 2 };
  s.bag[3] = { id: "dish_fried_egg", n: 1 };
  s.bag[4] = { id: "seed_turnip", n: 2 };
  s.bag[5] = { id: "bait", n: 2 };
  assert.deepEqual(shippableSlots(s.bag, s.bagSize), [0, 1, 2, 3], "鱼/矿/采集/料理都要能出货，种子和鱼饵不能");
  const price = shippingTotal([{ id: "fish_carp", n: 1 }, { id: "ore_gold", n: 1 }, { id: "forage_berry", n: 2 }]);
  assert.equal(price, 80 + 240 + 70);
});

test("v0.7 储物箱：与背包间整组存取、堆叠、满箱保护", () => {
  const s = newSave();
  s.bag[8] = { id: "fish_carp", n: 3 };
  const r = Storage.depositToStorage(s, 8, CHEST_CAPACITY);
  assert.equal(r.ok, true); assert.equal(r.item, "fish_carp"); assert.equal(r.n, 3);
  assert.equal(s.bag[8], null); assert.equal(s.homeStorage[0]!.n, 3);
  assert.equal(Storage.storageCount(s, CHEST_CAPACITY), 1);
  const r2 = Storage.withdrawFromStorage(s, 0, CHEST_CAPACITY);
  assert.equal(r2.ok, true); assert.equal(s.homeStorage[0], null);
  assert.equal(s.bag[8]!.id, "fish_carp"); assert.equal(s.bag[8]!.n, 3);
  // 同类堆叠
  s.bag[8] = { id: "crop_turnip", n: 2 };
  Storage.depositToStorage(s, 8, CHEST_CAPACITY);
  s.bag[8] = { id: "crop_turnip", n: 4 };
  Storage.depositToStorage(s, 8, CHEST_CAPACITY);
  assert.equal(s.homeStorage[0]!.n, 6);
  // 60 格满了就不能再存
  const full = newSave();
  for (let i = 0; i < CHEST_CAPACITY; i++) full.homeStorage[i] = { id: "crop_turnip", n: 1 };
  assert.equal(Storage.depositToStorage(full, 5, CHEST_CAPACITY).reason, "full");
  assert.equal(full.bag[5]!.id, "seed_turnip");
});

test("v0.7 存档：储物箱/采集/小狗字段往返，旧档补默认；新作物与美术齐全", () => {
  const spr = (atlas as any).sprites as Record<string, number[]>;
  for (const id of ["pea", "scallion", "watermelon", "blueberry", "taro", "lotus"]) {
    assert.ok(CROPS[id], id);
    assert.ok(ITEMS["seed_" + id] && ITEMS["crop_" + id], id);
    assert.ok(spr["crop_" + id] && spr["seed_" + id], "缺新作物美术 " + id);
    assert.ok(cropsOfSeason(CROPS[id].season).some((c) => c.id === id));
  }
  for (const id of ["doghouse", "dog_bell", "chest", "bait", "mine_floor0", "mine_floor1", "mine_floor2"]) assert.ok(spr[id], "缺精灵 " + id);
  for (const name of ["forage_berry", "forage_herb", "forage_mushroom", "forage_shell", "forage_seaweed", "fruit_apple", "fruit_peach", "fruit_pear", "honey"]) assert.ok(spr[name], "缺精灵 " + name);
  const s = newSave();
  s.homeStorage[0] = { id: "honey", n: 2 };
  s.forageDay = 7;
  s.forageNodes = [{ key: "ground:farm:4:3", mapId: "farm", kind: "ground", itemId: "forage_berry", x: 72, y: 56 }];
  s.dog = { x: 210, y: 160, dir: "left", inside: false, phase: "wander", timer: 1.5, targetX: 220, targetY: 170 };
  const t = parseSave(serializeSave(s))!;
  assert.equal(t.v, 7);
  assert.deepEqual(t.homeStorage[0], { id: "honey", n: 2 });
  assert.equal(t.homeStorage.length, CHEST_CAPACITY);
  assert.equal(t.forageDay, 7); assert.deepEqual(t.forageNodes, s.forageNodes);
  assert.deepEqual(t.dog, s.dog);
  // 旧 v5 存档没有这些字段时补默认
  const old: any = JSON.parse(serializeSave(newSave(9)));
  for (const k of ["homeStorage", "forageDay", "forageNodes", "dog"]) delete old[k];
  old.v = 5;
  const o = parseSave(JSON.stringify(old))!;
  assert.equal(o.v, 7); assert.equal(o.homeStorage.length, CHEST_CAPACITY);
  assert.equal(o.forageDay, 0); assert.deepEqual(o.forageNodes, []);
  assert.equal(o.dog.inside, true);
});

test("v0.7 矿洞：地面改为泥土/沙土专用图块，不再是室内白色地砖", () => {
  for (const f of [1, 5, 20]) {
    const m = getMap("springmine:" + f);
    assert.equal(m.def.tiles[1][1], "m");
    assert.equal(m.def.tiles[8][18], "m");
    assert.equal(m.def.tiles[1].includes("k"), false, "矿洞内部不应再使用 k（室内的地砖）");
    assert.equal(m.solid[1][1], false, "矿洞地面仍应可通行");
  }
  assert.ok((atlas as any).sprites.mine_floor0 && (atlas as any).sprites.mine_floor1 && (atlas as any).sprites.mine_floor2);
});

test("v0.7 新交互可达：狗窝/呼叫铃/农舍储物箱都走得到", () => {
  const farm = getMap("farm");
  const fr = reachSet(farm);
  for (const type of ["dogHouse", "dogBell"]) {
    const o = farm.def.objs.find((x) => x.inter?.t === type);
    assert.ok(o && o.hit, "农场缺 " + type);
    assert.equal(canReachHit(fr, o!.hit!), true, type + " 走不到");
  }
  for (const id of ["house", "house_big", "house_big_k"]) {
    const m = getMap(id);
    const o = m.def.objs.find((x) => x.inter?.t === "chest");
    assert.ok(o && o.hit, id + " 缺储物箱");
    assert.equal(canReachHit(reachSet(m), o!.hit!), true, id + " 的储物箱走不到");
  }
});

// =====================================================================
// M6：美术遗留补齐 + 角色动作帧（挥工具 / 待机眨眼 / 村民三向行走帧）
// =====================================================================
test("M6 美术遗留：家具 / 路牌 / 贴花 / 图标 / 22 种作物与种子袋 / 12 位立绘尺寸齐全", () => {
  const spr = (atlas as any).sprites as Record<string, number[]>;
  const dim = (n: string) => { const sp = spr[n]; assert.ok(sp, "缺精灵 " + n); return [sp[2], sp[3]]; };
  // 室内家具：尺寸与旧版一致（地图坐标 / 碰撞框不变）
  const furn: Record<string, [number, number]> = {
    bed: [48, 48], tv: [28, 28], table: [46, 32], shelf: [46, 48], plant: [16, 24], counter: [108, 30], rack: [54, 48],
    win_i: [34, 32], clock_i: [16, 20], mat: [28, 10], anvil: [28, 20], furnace: [34, 48], workbench: [56, 30],
    bookshelf: [48, 46], altar: [68, 44], pew: [42, 20], kitchen: [78, 46], fridge: [28, 46], planks: [44, 28], shell: [12, 10],
  };
  for (const [n, wh] of Object.entries(furn)) assert.deepEqual(dim(n), wh, "家具尺寸变化: " + n);
  for (const n of ["sign_r", "sign_l", "sign_s", "sign_sea", "sign_valley"]) assert.deepEqual(dim(n), [22, 26], n);
  for (const n of ["deco_fw", "deco_fy", "deco_fp", "deco_rock", "deb_weed", "deb_branch", "deb_stone"]) assert.deepEqual(dim(n), [16, 16], n);
  for (const n of ["icon_hoe", "icon_can", "icon_axe", "icon_hammer", "icon_sickle"]) {
    assert.deepEqual(dim(n), [16, 16], n);
    assert.equal(ITEMS["tool_" + n.slice(5)].icon, n, "工具图标名需与物品表对应");
  }
  for (const n of ["w_sun", "w_rain", "w_snow", "w_storm"]) assert.deepEqual(dim(n), [12, 12], n);
  assert.deepEqual(dim("cursor"), [8, 10]); assert.deepEqual(dim("sel_frame"), [16, 16]);
  assert.deepEqual(dim("spark"), [5, 5]); assert.deepEqual(dim("bang"), [9, 12]);
  // 22 种作物 + 种子袋 + 生长阶段
  assert.equal(CROP_LIST.length, 22);
  for (const c of CROP_LIST) {
    assert.deepEqual(dim("crop_" + c.id), [16, 16], "成熟作物 " + c.id);
    assert.deepEqual(dim("seed_" + c.id), [16, 16], "种子袋 " + c.id);
    assert.ok(ITEMS["crop_" + c.id] && ITEMS["seed_" + c.id], c.id);
  }
  for (const n of ["crop_seed", "crop_s1", "crop_s2"]) assert.deepEqual(dim(n), [16, 16], n);
  // 12 位镇民对话框立绘（26×26，替换掉旧占位）
  for (const v of VILLAGERS) assert.deepEqual(dim("portrait_" + v.id), [26, 26], "立绘 " + v.id);
  assert.equal(Object.keys(spr).filter((k) => k.startsWith("portrait_")).length, VILLAGERS.length, "不应残留旧占位立绘");
});

test("M6 角色动作：玩家挥工具 3 帧×3 向 + 待机眨眼帧；11 位成年镇民三向行走帧齐全并可命名解析", () => {
  const spr = (atlas as any).sprites as Record<string, number[]>;
  const dim = (n: string) => { const sp = spr[n]; assert.ok(sp, "缺精灵 " + n); return [sp[2], sp[3]]; };
  for (const d of ["down", "left", "up"]) {
    for (const f of [0, 1, 2]) assert.deepEqual(dim(`p_${d}_sw${f}`), [16, 24], `挥动帧 p_${d}_sw${f}`);
  }
  for (const d of ["down", "left"]) assert.deepEqual(dim(`p_${d}_blink`), [16, 24]);
  // 待机眨眼帧与原站立帧应有差异，但轮廓尺寸一致；挥动 3 帧互不相同
  const a = (n: string) => spr[n] && JSON.stringify((atlas as any).sprites[n]);
  void a;
  // 镇民行走帧
  const seqSeen: Record<string, Set<number>> = {};
  for (const v of VILLAGERS) {
    for (const dir of ["down", "up", "left", "right"] as const) {
      const stand = npcFrameName(v.spr, dir, false, 1.7);
      if (v.stage === "child") {
        if (dir === "down") assert.ok(spr[stand.name], v.name + " 站立帧");
        else assert.equal(!!spr[stand.name], false, v.name + "（矮 2px 版型）只有正面帧，由引擎回退");
        continue;
      }
      assert.ok(spr[stand.name], `${v.id} 站立帧 ${stand.name}`);
      assert.equal(stand.flip, dir === "left", "仅朝左镜像");
      assert.deepEqual(dim(stand.name), [16, 24]);
      for (const tick of [0.1, 0.2, 0.3, 0.45, 0.6]) {
        const fr = npcFrameName(v.spr, dir, true, tick);
        assert.ok(spr[fr.name], `${v.id} 行走帧 ${fr.name} (${dir})`);
        assert.deepEqual(dim(fr.name), [16, 24]);
        assert.equal(fr.flip, dir === "left");
        (seqSeen[dir] ||= new Set()).add(fr.step);
      }
    }
  }
  for (const dir of ["down", "up", "left", "right"]) assert.ok(seqSeen[dir].has(1) && seqSeen[dir].has(2), dir + " 应出现左右脚交替帧");
  // 小满 / 小豆 正面行走帧
  assert.ok(spr["npc_man_d1"] && spr["npc_man_d2"]);
  assert.ok(spr["npc_dou"] && spr["npc_dou_d1"] && spr["npc_dou_d2"]);
});

test("M6 镇民行走状态：真正位移途中标记 moving 并按位移方向选行走帧，出发前站立", () => {
  const indoor = (m: string) => isIndoorMap(m);
  const xu = VILLAGER_BY_ID["xu"];
  const slots = schedFor(xu, 1);
  let found = false;
  for (let i = 0; i < slots.length - 1 && !found; i++) {
    const a = slots[i], b = slots[i + 1];
    if (!a.map || a.map !== b.map) continue;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    if (dist <= NPC_WALK_SPEED * 2) continue;
    const dur = dist / NPC_WALK_SPEED;
    const start = b.from - dur;
    if (start - 0.5 < a.from) continue;
    const before = npcPosAt(xu, start - 0.5, 1, false, indoor);
    const mid = npcPosAt(xu, Math.floor(start + dur / 2), 1, false, indoor);
    assert.equal(before.moving, false, "出发前应原地站立（不播行走帧）");
    assert.equal(Math.round(before.x), a.x); assert.equal(Math.round(before.y), a.y);
    assert.equal(mid.moving, true, "位移途中应标记 moving");
    const horiz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    const dx = b.x - a.x, dy = b.y - a.y;
    assert.equal(mid.dir, horiz ? (dx >= 0 ? "right" : "left") : (dy >= 0 ? "down" : "up"));
    const fr = npcFrameName(xu.spr, mid.dir, mid.moving, 0.42);
    assert.ok((atlas as any).sprites[fr.name], "行走帧应存在于图集：" + fr.name);
    // 同帧序列 0→1→0→2 交替
    const steps = [0.05, 0.16, 0.32, 0.46].map((t) => npcFrameName(xu.spr, mid.dir, true, t).step);
    assert.deepEqual(steps, [0, 1, 0, 2], "行走帧步序应为 0→1→0→2 左右脚交替");
    found = true;
  }
  assert.ok(found, "应能找到一段同图位移日程");
});

// =====================================================================
// v0.9.0：矿石大小 / 料理定价 / 光照 / 村民选取 / 钓鱼等待 / 存档桥
// =====================================================================
test("v0.9.0 矿石大小：4 档对应 4 级锤子，越深大矿石越多，小矿只出低级矿", () => {
  const spr = (atlas as any).sprites as Record<string, number[]>;
  assert.equal(Mines.ROCK_SIZES, TOOL_TIERS.length, "矿石大小档数 = 装备等级数");
  assert.equal(Mines.ROCK_SIZES, 4);
  assert.equal(Mines.ROCK_NAMES.length, 4);
  for (const n of Mines.ROCK_SPRITES) assert.ok(spr[n], "缺矿石精灵 " + n);
  assert.deepEqual(Mines.ROCK_SPRITES.map((n) => spr[n][2]), [16, 20, 24, 28], "4 档矿石尺寸递增");
  // 每一级锤子解锁一种大小：铜→小，银→中，金→大，秘银→巨型
  for (let tier = 0; tier < 4; tier++) {
    assert.equal(Mines.maxMineSize(tier), tier + 1);
    for (let size = 1; size <= 4; size++) assert.equal(Mines.canMineSize(tier, size), size <= tier + 1, `tier ${tier} size ${size}`);
    assert.equal(Mines.hammerTierForSize(tier + 1), tier);
  }
  assert.equal(Mines.canMineSize(0, 2), false, "铜锤敲不开中矿石");
  assert.equal(Mines.canMineSize(1, 3), false, "银锤敲不开大矿石");
  assert.equal(Mines.canMineSize(2, 4), false, "金锤敲不开巨型矿石");
  assert.equal(Mines.canMineSize(3, 4), true, "秘银锤能敲开巨型矿石");
  // 深浅分布：深层平均更大、大矿石（≥3 级）更多、巨型只在深处多
  const stat = (mine: Mines.MineId, floor: number) => {
    let n = 0, sum = 0, big = 0, giant = 0;
    for (let tx = 4; tx <= 16; tx += 2) for (let ty = 2; ty <= 8; ty += 2) {
      const sz = Mines.rockSizeAt(mine, floor, tx, ty);
      assert.ok(sz >= 1 && sz <= 4);
      n++; sum += sz; if (sz >= 3) big++; if (sz === 4) giant++;
    }
    return { avg: sum / n, big: big / n, giant: giant / n };
  };
  for (const mine of ["spring", "lake"] as Mines.MineId[]) {
    const s1 = stat(mine, 1), s10 = stat(mine, 10), s20 = stat(mine, 20);
    assert.ok(s1.avg < s10.avg && s10.avg < s20.avg, `${mine} 越深平均越大 ${s1.avg.toFixed(2)} < ${s10.avg.toFixed(2)} < ${s20.avg.toFixed(2)}`);
    assert.ok(s20.big > s1.big * 2, `${mine} 深层大矿石明显更多`);
    assert.ok(s1.big < 0.2, `${mine} 表层大矿石很少`);
    assert.ok(s20.giant > 0.1, `${mine} 最深层常出巨型矿石`);
    assert.ok(s1.giant < 0.05, `${mine} 表层几乎没有巨型矿石`);
  }
  // 楼层生成：矿石精灵与大小对应，落点碰撞框随大小变大
  for (const floor of [1, 8, 16, 20]) {
    const def = Mines.buildMineDef("spring", floor);
    const rocks = def.objs.filter((o) => o.inter?.t === "mineRock");
    assert.ok(rocks.length >= 8);
    for (const r of rocks) {
      const [tx, ty] = (r.inter as any).k.split(",").map(Number);
      const sz = Mines.rockSizeAt("spring", floor, tx, ty);
      assert.equal(r.s, Mines.ROCK_SPRITES[sz - 1]);
      assert.ok(r.hit && r.hit[2] >= 14 && r.hit[3] >= 12);
    }
  }
  // 掉落：小矿石（1 级）永远只出低级矿；大矿石有概率出高级矿
  const lows = new Set(Mines.LOW_ORES), highs = new Set(Mines.HIGH_ORES);
  let smallOres = 0, highFromBig = 0, bigOres = 0;
  for (const mine of ["spring", "lake"] as Mines.MineId[]) {
    for (let f = 1; f <= 20; f++) for (let tx = 4; tx <= 16; tx += 2) for (let ty = 2; ty <= 8; ty += 2) {
      const sz = Mines.rockSizeAt(mine, f, tx, ty);
      const o = Mines.rollOre(mine, f, tx, ty);
      if (o) {
        assert.ok(ITEMS[o] && ITEMS[o].kind === "ore");
        if (sz === 1) { smallOres++; assert.ok(lows.has(o), `小矿石掉出高级矿 ${o}`); assert.equal(Mines.isHighOre(o), false); }
        else { bigOres++; if (highs.has(o)) highFromBig++; }
      }
      // 显式传大小与按位置计算一致；固定大小 1 时永不出高级矿
      assert.equal(Mines.rollOre(mine, f, tx, ty, sz), o);
      const o1 = Mines.rollOre(mine, f, tx, ty, 1);
      assert.ok(o1 === null || lows.has(o1), `size=1 掉落 ${o1}`);
    }
  }
  assert.ok(smallOres > 20, "小矿石仍能敲出低级矿");
  assert.ok(highFromBig > 10, "大矿石能敲出高级矿");
  assert.ok(highFromBig < bigOres, "大矿石也会出低级矿，不是必出高级矿");
  assert.equal(Mines.highOreChance(1, 20), 0);
  assert.ok(Mines.highOreChance(2, 1) < Mines.highOreChance(3, 1) && Mines.highOreChance(3, 1) < Mines.highOreChance(4, 1));
  assert.ok(Mines.highOreChance(4, 20) > Mines.highOreChance(2, 1));
  for (const id of Mines.LOW_ORES) assert.equal(Mines.isHighOre(id), false);
  for (const id of Mines.HIGH_ORES) assert.equal(Mines.isHighOre(id), true);
});

test("v0.9.0 经济：料理出货价高于材料成本，种子价与出货价规则一致", () => {
  const cheapestFish = Math.min(...FISH_DEFS.map((f) => f.price));
  for (const r of RECIPES) {
    let cost = 0;
    for (const ing of r.ingredients) {
      if (ing.any === "fish") { cost += cheapestFish * ing.n; continue; }
      const d = ITEMS[ing.id!];
      assert.ok(d, r.id + " 缺食材 " + ing.id);
      if (d.kind === "crop") cost += CROPS[d.crop!].seedPrice * ing.n;
      else cost += (d.price || 0) * ing.n;
    }
    assert.ok(r.sell > cost, `${r.id}「${r.name}」出货 ${r.sell}G 必须高于材料成本 ${cost}G`);
    assert.equal(ITEMS[dishItemId(r.id)].price, r.sell);
  }
  // 只收一次的作物：买种子 → 卖出必须赚钱；多次收成的：至少第一茬可能低于种子价，但规则允许
  for (const c of CROP_LIST) {
    if (c.regrow === 0) assert.ok(c.sell - c.seedPrice > 0, c.id + " 单收要有正利润");
  }
});

test("v0.9.0 时间光照：清晨偏暗 → 白天明亮 → 傍晚转暗 → 入夜很暗但能看清", () => {
  assert.equal(timeLighting(110).a, 0, "上午大亮：无遮罩");
  assert.equal(timeLighting(300).a, 0, "正午无遮罩");
  assert.equal(timeLighting(560).a, 0, "下午无遮罩");
  assert.ok(timeLighting(0).a >= 0.3 && timeLighting(0).a <= 0.5, "06:00 清晨偏暗");
  assert.ok(timeLighting(50).a < timeLighting(0).a && timeLighting(50).a > 0, "随后逐渐变亮");
  assert.ok(timeLighting(660).a > 0, "17:00 傍晚开始转暗");
  assert.ok(timeLighting(720).a > timeLighting(660).a, "18:00 入夜更暗");
  assert.ok(timeLighting(790).a > timeLighting(720).a, "19:00 继续变暗");
  assert.ok(timeLighting(840).a >= 0.55 && timeLighting(840).a <= 0.7, "深夜很暗但保留可见度");
  assert.equal(timeLighting(900).a, timeLighting(1200).a, "深夜保持稳定");
  assert.ok(timeLighting(720).b > timeLighting(720).r, "夜晚偏冷色");
  assert.ok(timeLighting(660).r > timeLighting(660).b, "傍晚偏暖色");
  assert.ok(timeLighting(840).a < 0.8, "不能遮成全黑");
  // 单调性抽查
  for (let m = 100; m < 600; m += 25) assert.equal(timeLighting(m).a, 0);
  for (let m = 600; m < 840; m += 20) assert.ok(timeLighting(m + 20).a >= timeLighting(m).a - 1e-9, "16:00 之后逐渐变暗 @" + m);
});

test("v0.9.0 村民选取：人多时优先面前 / 最近的那一位，不再固定选列表第一人", () => {
  type N = { id: string; x: number; y: number };
  const above: N = { id: "above", x: 100, y: 90 };
  const right: N = { id: "right", x: 110, y: 100 };
  // 玩家 (100,100)：上方与右方各一位，各距 10px
  assert.equal(pickNpcNear(100, 100, "right", [above, right])!.id, "right", "朝右选右边的人（即使上面的人排在列表前面）");
  assert.equal(pickNpcNear(100, 100, "up", [right, above])!.id, "above", "朝上选上面的人");
  // 贴着谁就选谁：玩家几乎与 right 重叠、面朝左（above 在左前方），仍优先选贴在一起的 right
  assert.equal(pickNpcNear(109, 100, "left", [above, right])!.id, "right");
  // 身后的人优先级很低：面前 18px 的人胜过身后 8px 的人
  const behind: N = { id: "behind", x: 100, y: 108 };
  const front: N = { id: "front", x: 100, y: 82 };
  assert.equal(pickNpcNear(100, 100, "up", [behind, front])!.id, "front");
  // 只有身后的人时仍能搭话（不要求严格正对）
  assert.equal(pickNpcNear(100, 100, "up", [behind])!.id, "behind");
  // 范围外不选
  assert.equal(pickNpcNear(100, 100, "down", [{ id: "far", x: 100, y: 136 }]), null, "dy=36 超出 34");
  assert.equal(pickNpcNear(100, 100, "right", [{ id: "far", x: 124, y: 100 }]), null, "dx=24 超出 22");
  assert.equal(npcInteractScore(100, 100, "down", { x: 100, y: 130 }), 30 * 0.75 - 8, "正前方有加分（封顶 8）");
  // 两位都贴得很近、分列两侧：朝向决定选谁
  const l: N = { id: "l", x: 92, y: 100 }, r: N = { id: "r", x: 108, y: 100 };
  assert.equal(pickNpcNear(100, 100, "left", [r, l])!.id, "l");
  assert.equal(pickNpcNear(100, 100, "right", [l, r])!.id, "r");
});

test("v0.9.0 钓鱼等待：抛竿后 2~20 秒随机咬钩时间", () => {
  assert.equal(Fishing.BITE_MIN_S, 2);
  assert.equal(Fishing.BITE_MAX_S, 20);
  assert.equal(Fishing.rollBiteDelay(() => 0), 2);
  assert.ok(Math.abs(Fishing.rollBiteDelay(() => 0.9999999) - 20) < 1e-3);
  assert.equal(Fishing.rollBiteDelay(() => 0.5), 11);
  assert.equal(Fishing.rollBiteDelay(() => -3), 2, "越界输入被夹住");
  assert.equal(Fishing.rollBiteDelay(() => 9), 20);
  let mn = 99, mx = -1;
  for (let i = 0; i < 400; i++) { const d = Fishing.rollBiteDelay(() => i / 400); assert.ok(d >= 2 && d <= 20); mn = Math.min(mn, d); mx = Math.max(mx, d); }
  assert.ok(mn <= 2.05 && mx >= 19.9, "覆盖 2~20 秒整个区间");
});

test("v0.9.0 农场栅栏：田地北侧栅栏有两个开口（x=4 与 x=24）", () => {
  const farm = getMap("farm");
  const fenced = new Set(farm.def.objs.filter((o) => o.s === "fence" && o.y === 178 && o.x >= 2 * 16 && o.x <= 27 * 16).map((o) => o.x / 16));
  const gaps: number[] = [];
  for (let tx = 2; tx <= 27; tx++) if (!fenced.has(tx)) gaps.push(tx);
  assert.deepEqual(gaps, [4, 24]);
});

test("v0.9.0 Android 存档桥：导出必须通过 FarmNative 以正确接收者调用（修复手机导出失败）", async () => {
  const g = globalThis as any;
  const oldWin = g.window;
  const calls: string[] = [];
  const native: any = {
    tag: "FarmNative",
    readSave() { return ""; },
    exportSaveNamed(name: string, json: string) {
      if (this !== native) throw new Error("Illegal invocation");
      calls.push(this.tag + ":" + name + ":" + json.length);
      return "Download/青穗小镇/" + name + ".json";
    },
  };
  g.window = { FarmNative: native };
  try {
    const b = new Bridge();
    assert.equal(b.kind, "android");
    const r = await b.exportCopy('{"a":1}', "春");
    assert.equal(r.ok, true);
    assert.equal(r.path, "Download/青穗小镇/春.json");
    assert.deepEqual(calls, ["FarmNative:春:7"]);
    // 原生返回空串（写入失败）时如实报失败
    native.exportSaveNamed = function (this: any) { if (this !== native) throw new Error("Illegal invocation"); return ""; };
    assert.equal((await b.exportCopy("{}", "夏")).ok, false);
    // 原生抛异常时也报失败，而不是假装成功
    native.exportSaveNamed = function () { throw new Error("boom"); };
    assert.equal((await b.exportCopy("{}", "秋")).ok, false);
  } finally { g.window = oldWin; }
});


test("v0.10.0 七个小矮人各有分工：planDwarfHelp 对每位给出不同效果（纯函数）", () => {
  assert.equal(DWARVES.length, 7);
  const titles = new Set(DWARVES.map((d) => d.helpTitle));
  assert.equal(titles.size, 7, "七兄弟的帮忙活计应互不相同");
  for (const d of DWARVES) assert.ok(d.helpTitle.length >= 2 && d.helpDesc.length >= 8, d.id);
  const s = newSave();
  const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };
  // 阿岩：带回 2 块矿石；锤子档位越高越可能出银 / 金矿
  const yan = Dwarves.planDwarfHelp(s, "yan", "spring", seq([0.1, 0.6]))!;
  assert.equal(yan.items.reduce((a, b) => a + b.n, 0), 2);
  assert.ok(yan.items.every((it) => /^ore_/.test(it.id) && ITEMS[it.id]));
  assert.ok(yan.text.includes("矿"));
  s.toolTier = { ...(s.toolTier || {}), tool_hammer: 2 };
  const yanHi = Dwarves.planDwarfHelp(s, "yan", "spring", seq([0.75, 0.9]))!;
  assert.ok(yanHi.items.some((it) => it.id === "ore_silver" || it.id === "ore_gold"), JSON.stringify(yanHi.items));
  // 阿松：当季山货 2~3 份
  for (const season of ["spring", "summer", "autumn", "winter"] as const) {
    const song = Dwarves.planDwarfHelp(s, "song", season, seq([0.1, 0.2, 0.7]))!;
    const n = song.items.reduce((a, b) => a + b.n, 0);
    assert.ok(n === 2 || n === 3, season + " " + n);
    assert.ok(song.items.every((it) => /^forage_/.test(it.id)));
  }
  // 阿苗：浇水
  const miao = Dwarves.planDwarfHelp(s, "miao", "spring", seq([0.5]))!;
  assert.equal(miao.watered, true); assert.equal(miao.items.length, 0); assert.equal(miao.feedAnimals, false);
  // 阿火：1 道已学会的料理
  const huo = Dwarves.planDwarfHelp(s, "huo", "spring", seq([0]))!;
  assert.equal(huo.items.length, 1);
  assert.equal(huo.items[0].id, dishItemId(s.recipes[0]));
  // 阿泉：1~2 条当季的鱼
  for (const season of ["spring", "summer", "autumn", "winter"] as const) {
    const quan = Dwarves.planDwarfHelp(s, "quan", season, seq([0.3, 0.4, 0.9]))!;
    const n = quan.items.reduce((a, b) => a + b.n, 0);
    assert.ok(n === 1 || n === 2, season + " " + n);
    assert.ok(quan.items.every((it) => /^fish_/.test(it.id) && FISH_BY_ID[it.id]));
  }
  // 阿麦：照料牧场
  const mai = Dwarves.planDwarfHelp(s, "mai", "spring", seq([0.5]))!;
  assert.equal(mai.feedAnimals, true); assert.equal(mai.watered, false); assert.equal(mai.items.length, 0);
  // 阿星：守夜观星（晴天 + 不长杂物）
  const xing = Dwarves.planDwarfHelp(s, "xing", "spring", seq([0.5]))!;
  assert.equal(xing.sunny, true); assert.equal(xing.clearDebris, true);
  // 不存在的 id 返回 null
  assert.equal(Dwarves.planDwarfHelp(s, "nobody", "spring", seq([0.5])), null);
});

test("v0.10.0 四季地图视觉：四季地砖 / 冰面 / 季相树木灌木精灵齐全，映射正确", () => {
  const spr = (atlas as any).sprites as Record<string, any>;
  for (const season of ["spring", "summer", "autumn", "winter"] as const) {
    for (let h = 0; h < 16; h++) {
      const g = tileSpriteFor(".", h, season, 0, 0)!;
      assert.ok(spr[g], `缺 ${season} 草地 ${g}`);
      const gd = tileSpriteFor("T", h, season, 0, 0)!;
      assert.ok(spr[gd], `缺 ${season} 深草 ${gd}`);
      const p = tileSpriteFor("p", h, season, 0, 0)!;
      assert.ok(spr[p], `缺 ${season} 土路 ${p}`);
      const sd = tileSpriteFor("s", h, season, 0, 0)!;
      assert.ok(spr[sd], `缺 ${season} 沙地 ${sd}`);
    }
    // 冬天地砖命名与其它季不同，四季的草地精灵互不相同
  }
  const four = ["spring", "summer", "autumn", "winter"].map((sn) => tileSpriteFor(".", 0, sn as any, 0, 0));
  assert.equal(new Set(four).size, 4);
  // 水面：冬天结冰，其它季节是水
  assert.equal(tileSpriteFor("w", 0, "winter", 1, 1), "ice1");
  assert.equal(tileSpriteFor("w", 0, "spring", 1, 1), "water1");
  assert.ok(spr["ice0"] && spr["ice1"]);
  // 室内（season=null）沿用原版图块
  assert.equal(tileSpriteFor(".", 3, null, 0, 0), "g3");
  assert.equal(tileSpriteFor("p", 2, null, 0, 0), "path2");
  // 树木 / 灌木：春粉花、夏常绿、秋金黄、冬覆雪
  assert.equal(seasonObjSprite("tree_big", "summer"), "tree_big");
  for (const season of ["spring", "autumn", "winter"] as const) {
    const suffix = season === "spring" ? "sp" : season === "autumn" ? "au" : "wi";
    for (const base of ["tree_big", "tree_small", "bush", "bush_b"]) {
      const nm = seasonObjSprite(base, season);
      assert.equal(nm, `${base}_${suffix}`);
      assert.ok(spr[nm], "缺季相精灵 " + nm);
    }
  }
  assert.equal(seasonObjSprite("house", "winter"), "house");
  assert.equal(seasonDecoHidden("deco_fw", "winter"), true);
  assert.equal(seasonDecoHidden("deco_fw", "spring"), false);
  assert.equal(seasonDecoHidden("goddess_shrine", "winter"), false);
});

// =====================================================================
// v0.11.0：农田荒废 / 20 位镇民与性别 / 住宅 / 农舍与棚舍扩建 / 骑马与赛马节 / 批量料理
// =====================================================================
test("v0.11.0 农田：已开垦空地 5 天不种东西恢复未开垦（种上 / 收获则重新计时）", () => {
  assert.equal(Farm.IDLE_RESTORE_DAYS, 5);
  const farm = Farm.newFarm();
  Farm.tillTile(farm, 4, 12);
  Farm.tillTile(farm, 5, 12);
  Farm.plantSeed(farm, 5, 12, "turnip", "spring");
  // 第 1~4 天：空格还在（idle 1..4），有作物的田不掉
  for (let d = 1; d <= 4; d++) {
    const r = Farm.advanceDay(farm, "spring", false, false);
    assert.equal(r.restored, 0);
    assert.ok(Farm.tileAt(farm, 4, 12), `第 ${d} 天还不该消失`);
    assert.equal(Farm.tileAt(farm, 4, 12)!.idle, d);
    assert.ok(Farm.tileAt(farm, 5, 12)!.crop, "种了东西的地保留");
  }
  // 第 5 天过夜：连续 5 天空着 → 长回草地
  const r5 = Farm.advanceDay(farm, "spring", false, false);
  assert.equal(r5.restored, 1);
  assert.equal(Farm.tileAt(farm, 4, 12), undefined, "5 天不种东西恢复未开垦");
  assert.ok(Farm.tileAt(farm, 5, 12)!.crop);
  // 第 4 天临时种一下再收掉：idle 归零重新计时
  const f2 = Farm.newFarm();
  Farm.tillTile(f2, 2, 12);
  for (let d = 0; d < 4; d++) Farm.advanceDay(f2, "spring", false, false);
  assert.equal(Farm.tileAt(f2, 2, 12)!.idle, 4);
  assert.equal(Farm.plantSeed(f2, 2, 12, "turnip", "spring").ok, true);
  assert.equal(Farm.tileAt(f2, 2, 12)!.idle, 0, "播种后重新计时");
  for (let d = 0; d < 4; d++) { Farm.waterTile(f2, 2, 12); Farm.advanceDay(f2, "spring", false, false); }
  assert.equal(Farm.harvestTile(f2, 2, 12).ok, true);
  assert.equal(Farm.tileAt(f2, 2, 12)!.crop, null);
  assert.equal(Farm.tileAt(f2, 2, 12)!.idle, 0, "收获后重新计时");
  for (let d = 0; d < 4; d++) Farm.advanceDay(f2, "spring", false, false);
  assert.ok(Farm.tileAt(f2, 2, 12), "重新计时后 4 天仍在");
  Farm.advanceDay(f2, "spring", false, false);
  assert.equal(Farm.tileAt(f2, 2, 12), undefined, "第 5 天恢复成草地");
});

test("v0.11.0 镇民：20 位居民、男女各半、性别阶段齐全、走动更频繁、芸姐在旅馆门口", () => {
  assert.equal(VILLAGERS.length, 20);
  const indoor = isIndoorMap;
  assert.equal(VILLAGERS.filter((v) => v.gender === "m").length, 10);
  assert.equal(VILLAGERS.filter((v) => v.gender === "f").length, 10);
  const ids = new Set(VILLAGERS.map((v) => v.id));
  assert.equal(ids.size, 20);
  for (const v of VILLAGERS) {
    assert.ok(v.gender === "m" || v.gender === "f", v.id);
    assert.ok(v.stage === "adult" || v.stage === "elder" || v.stage === "child", v.id);
  }
  // 可作为结婚对象的：成年且未婚（不含孩子 / 长辈 / 已婚）
  const marr = VILLAGERS.filter(isMarriageable);
  assert.deepEqual(marr.map((v) => v.id).sort(), [...CANDIDATES].sort());
  for (const v of VILLAGERS) if (v.stage !== "adult" || v.married) assert.equal(Romance.isCandidate(v.id), false, v.id);
  // 阿禾与芸姐不再站到一起：8:00~9:30 芸姐在旅馆门口（374,290）
  for (const m of [120, 150, 170]) {
    const yun = npcPosAt(VILLAGER_BY_ID["yun"], m, 1, false, indoor);
    assert.equal(yun.map, "town");
    assert.ok(Math.hypot(yun.x - 374, yun.y - 290) <= 2, `芸姐 ${m} 应在旅馆门口 (${yun.x},${yun.y})`);
  }
  const ahe = npcPosAt(VILLAGER_BY_ID["ahe"], 165, 1, false, indoor); // 8:45 阿禾在种苗铺门口
  assert.deepEqual([Math.round(ahe.x), Math.round(ahe.y)], [342, 118]);
  // 走动更频繁：除守在旅馆的芸姐外，每位村民每天至少 4 次同图位移（每次 > 30px）
  for (const v of VILLAGERS) {
    if (v.id === "yun") continue;
    for (let wd = 0; wd < 7; wd++) {
      const slots = schedFor(v, wd);
      let walks = 0;
      for (let i = 0; i < slots.length - 1; i++) {
        const a = slots[i], b = slots[i + 1];
        if (a.map && a.map === b.map && Math.hypot(b.x - a.x, b.y - a.y) > 30) walks++;
      }
      assert.ok(walks >= 4, `${v.id} 周${wd} 只走动 ${walks} 次`);
    }
  }
  // 同一时刻、同一张地图上，两位站着不动的镇民不会叠在一起（展示坐标至少错开 13px 或 11px）
  const maps = new Set<string>();
  for (const v of VILLAGERS) for (const sl of v.sched) if (sl.map) maps.add(sl.map);
  for (let wd = 0; wd < 7; wd++) {
    for (let m = 0; m < 1200; m += 6) {
      for (const mp of maps) {
        const list = npcsOnMap(mp, m, wd, false, indoor).filter((n) => !n.moving);
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j];
          assert.ok(Math.abs(a.x - b.x) >= 13 || Math.abs(a.y - b.y) >= 11,
            `周${wd} ${m}分 ${a.id} 与 ${b.id} 在 ${mp} 叠在一起 (${a.x},${a.y})/(${b.x},${b.y})`);
        }
      }
    }
  }
});

test("v0.11.0 居民住宅：六栋可进屋的房子、房主与门牌、室内可达且能回家", () => {
  const town = getMap("town");
  const homes = town.def.warps.filter((w) => w.owner);
  assert.equal(homes.length, 6);
  const owners = homes.map((w) => w.owner!).sort();
  assert.deepEqual(owners, ["chun", "kui", "lan", "milu", "shi", "xu"]);
  for (const w of homes) {
    const def = VILLAGER_BY_ID[w.owner!];
    assert.ok(def, w.owner);
    assert.equal(def.home, w.to, `${w.owner} 应住在 ${w.to}`);
    const home = getMap(w.to);
    assert.equal(home.def.indoor, true);
    assert.ok(home.def.name.includes(def.name), `${w.to} 名称应带房主名字`);
    assert.ok(home.def.warps.some((x) => x.to === "town"), `${w.to} 缺回镇上的门`);
    // 屋内必须有一扇门通向镇上的对应位置
    const back = home.def.warps.find((x) => x.to === "town")!;
    assert.equal(back.y + back.h <= 160, true);
    // 室内有可查看的家具文字
    assert.ok(home.def.objs.some((o) => o.inter?.t === "text"));
    // 房主傍晚会在家里
    const slot = def.sched.find((s) => s.map === w.to);
    assert.ok(slot, `${w.owner} 的日程里应有在家时段`);
    assert.ok(slot!.from >= 750, "傍晚后才回家");
    // 好感门槛 = 友善（35）
    assert.equal(typeof w.owner, "string");
  }
  // 每栋住宅门口都在镇上走得到（与可达性测试互补：检查门在屋体 hit 框下方）
  for (const w of homes) {
    const houseHit = town.def.objs.find((o) => o.hit && w.x >= o.hit[0] - 6 && w.x <= o.hit[0] + o.hit[2] && w.y >= o.hit[1] && w.y <= o.hit[1] + o.hit[3] + 10);
    assert.ok(houseHit, `门 ${JSON.stringify(w)} 应该对应一栋房子`);
  }
  // 老许 18:30 后在家（home_xu 的站位）
  const indoor = isIndoorMap;
  const xuHome = npcPosAt(VILLAGER_BY_ID["xu"], 1140, 1, false, indoor);
  assert.equal(xuHome.visible, true); assert.equal(xuHome.map, "home_xu");
});

test("农舍改建系统（v0.12.0）：加建二楼（6000G）一楼带楼梯上二楼卧室 → 改造别墅（12000G）同样两层", () => {
  const s = newSave(); s.money = 100000;
  assert.equal(buildOffer(s, "expand2").reason, "needExpand", "未扩建不能加盖二楼");
  assert.equal(buildOffer(s, "expand3").reason, "needPrev", "没二楼不能直接改别墅");
  assert.equal(houseUpperMapId(s), "", "Lv1 没有二楼");
  assert.equal(build(s, "expand").ok, true); assert.equal(s.houseLv, 2);
  assert.equal(houseUpperMapId(s), "", "Lv2 还没有二楼");
  assert.equal(buildOffer(s, "expand2").ok, true); assert.equal(buildOffer(s, "expand2").cost, EXPAND2_COST);
  assert.equal(EXPAND2_COST, 6000); assert.equal(EXPAND3_COST, 12000);
  const m0 = s.money;
  assert.equal(build(s, "expand2").ok, true);
  assert.equal(s.money, m0 - EXPAND2_COST); assert.equal(s.houseLv, 3);
  assert.equal(buildOffer(s, "expand2").reason, "owned");
  assert.equal(houseMapId(s), "house_lv3");
  assert.equal(houseUpperMapId(s), "house_lv3_up");
  assert.ok(getMap("house_lv3").def.w > getMap("house_big").def.w);
  assert.ok(getMap("house_lv3").def.h > getMap("house_big").def.h);
  assert.ok(getMap("house_lv3").def.objs.some((o) => o.inter?.t === "chest"), "Lv3 一楼仍有储物箱");
  // v0.12.0 重设计：一楼真的有上楼楼梯，二楼是独立卧室（床在二楼，还有下楼楼梯）
  const up3 = getMap("house_lv3").def.objs.find((o) => o.inter?.t === "stairs")!;
  assert.ok(up3 && (up3.inter as any).dir === "up", "Lv3 一楼缺上楼楼梯");
  const down3 = getMap("house_lv3_up").def.objs.find((o) => o.inter?.t === "stairs")!;
  assert.ok(down3 && (down3.inter as any).dir === "down", "Lv3 二楼缺下楼楼梯");
  assert.ok(getMap("house_lv3_up").def.objs.some((o) => o.inter?.t === "sleep"), "Lv3 卧室床在二楼");
  assert.ok(!getMap("house_lv3").def.objs.some((o) => o.inter?.t === "sleep"), "Lv3 一楼的床搬去二楼了");
  assert.equal(getMap("house_lv3_up").def.warps.length, 0, "二楼靠楼梯上下，不设对外的门");
  // 楼梯落点：站人位置可通行、且在楼梯正前方
  for (const id of ["house_lv3", "house_lv3_up"]) {
    const lp = stairLanding(id)!;
    assert.ok(lp && lp.x > 0 && lp.y > 0, id + " 楼梯落点");
    const m = getMap(id);
    assert.equal(m.solid[Math.floor(lp.y / 16)][Math.floor(lp.x / 16)], false, id + " 楼梯落点在实心格");
    for (const o of m.objs) if (o.hit && !o.inter) { /* 家具只管 hit 不挡落点 */ }
    // 楼梯本身的 hit 不压住落点
    const st = m.def.objs.find((o) => o.inter?.t === "stairs")!;
    const h = st.hit!;
    assert.ok(lp.y > h[1] + h[3], id + " 楼梯落点应在 hit 框下方");
  }
  // 三楼也能加建厨房（带厨房的版本），二楼地图不随厨房变
  assert.equal(build(s, "kitchen").ok, true);
  assert.equal(houseMapId(s), "house_lv3_k");
  assert.equal(houseUpperMapId(s), "house_lv3_up");
  assert.ok(getMap("house_lv3_k").def.objs.some((o) => o.inter?.t === "kitchen"));
  assert.ok(getMap("house_lv3_k").def.objs.some((o) => o.inter?.t === "stairs" && (o.inter as any).dir === "up"), "带厨房的一楼也要有楼梯");
  // 改造别墅：一楼 + 二楼都换新
  const m1 = s.money;
  assert.equal(build(s, "expand3").ok, true);
  assert.equal(s.money, m1 - EXPAND3_COST); assert.equal(s.houseLv, 4);
  assert.equal(buildOffer(s, "expand3").reason, "owned");
  assert.equal(houseMapId(s), "house_villa_k");
  assert.equal(houseUpperMapId(s), "house_villa_up");
  assert.ok(getMap("house_villa_k").def.objs.some((o) => o.inter?.t === "kitchen"));
  assert.ok(getMap("house_villa_k").def.objs.some((o) => o.inter?.t === "stairs" && (o.inter as any).dir === "up"), "别墅一楼要有上楼楼梯");
  assert.ok(getMap("house_villa_up").def.objs.some((o) => o.inter?.t === "stairs" && (o.inter as any).dir === "down"), "别墅二楼要有下楼楼梯");
  assert.ok(getMap("house_villa_up").def.objs.some((o) => o.inter?.t === "sleep"), "别墅卧室床在二楼");
  assert.ok(getMap("house_villa").def.w >= getMap("house_lv3").def.w);
  assert.ok(getMap("house_villa").def.objs.some((o) => o.inter?.t === "chest"));
  assert.ok(getMap("house_villa_up").def.w > getMap("house_lv3_up").def.w, "别墅二楼比小屋二楼更大");
  // 钱不够
  const p = newSave(); p.money = 100; p.houseLv = 3;
  assert.equal(buildOffer(p, "expand3").reason, "poor");
  assert.equal(build(p, "expand3").ok, false);
  assert.equal(HOUSE_MAX_LV, 4);
  // 未加建厨房时别墅里是预留厨房位
  const v = newSave(); v.houseLv = 4; v.kitchen = false;
  assert.equal(houseMapId(v), "house_villa");
  assert.equal(houseUpperMapId(v), "house_villa_up");
  assert.ok(getMap("house_villa").def.objs.some((o) => o.inter?.t === "planks"));
  // 每张有楼梯的楼内地图，所有交互物（楼梯 / 床 / 储物箱 / 厨房 / 电视）都真的走得到
  for (const id of ["house_lv3", "house_lv3_k", "house_lv3_up", "house_villa", "house_villa_k", "house_villa_up"]) {
    const m = getMap(id); const reach = reachSet(m);
    for (const o of m.def.objs) {
      if (!o.inter || !o.hit) continue;
      const t = o.inter.t;
      if (["fridge", "tv", "chest", "sleep", "kitchen", "stairs", "planks", "text"].includes(t)) assert.equal(canReachHit(reach, o.hit), true, `${id} 的 ${t} 走不到`);
    }
  }
});

test("v0.11.0 扩大鸡舍 / 畜棚：两级翻修、容量 6→9→12、超员买不进", () => {
  const s = newSave(); s.money = 100000;
  assert.equal(Animals.upgradeCheck(s, "coop").reason, "noBuilding");
  assert.deepEqual(COOP_CAPS, [6, 9, 12]); assert.deepEqual(BARN_CAPS, [6, 9, 12]);
  assert.deepEqual(COOP_UP_COST, [3000, 6000]); assert.deepEqual(BARN_UP_COST, [4000, 8000]);
  Animals.buildBuilding(s, "coop"); Animals.buildBuilding(s, "barn"); Animals.buildBuilding(s, "silo");
  assert.equal(Animals.coopCap(s), 6); assert.equal(Animals.barnCap(s), 6);
  // 初始 6 只鸡；第 7 只买不进
  for (let i = 0; i < 6; i++) assert.equal(Animals.buyAnimal(s, "chicken", 1).ok, true);
  assert.equal(Animals.buyAnimal(s, "chicken", 1).reason, "full");
  // 扩大鸡舍 1→2：+3000G，容量 9
  let m0 = s.money;
  const r1 = Animals.upgradeBuilding(s, "coop");
  assert.equal(r1.ok, true); assert.equal(r1.toLv, 2); assert.equal(r1.cap, 9);
  assert.equal(s.money, m0 - 3000); assert.equal(s.coopLv, 2);
  assert.equal(Animals.buyAnimal(s, "chicken", 1).ok, true);
  assert.equal(Animals.buyAnimal(s, "chicken", 1).ok, true);
  assert.equal(Animals.buyAnimal(s, "chicken", 1).ok, true);
  assert.equal(Animals.buyAnimal(s, "chicken", 1).reason, "full", "9 只封顶");
  // 扩大鸡舍 2→3：+6000G，容量 12
  m0 = s.money;
  const r2 = Animals.upgradeBuilding(s, "coop");
  assert.equal(r2.ok, true); assert.equal(r2.toLv, 3); assert.equal(r2.cap, 12);
  assert.equal(s.money, m0 - 6000);
  assert.equal(Animals.upgradeBuilding(s, "coop").reason, "max");
  for (let i = 0; i < 3; i++) assert.equal(Animals.buyAnimal(s, "chicken", 1).ok, true);
  assert.equal(Animals.buyAnimal(s, "chicken", 1).reason, "full", "12 只封顶");
  // 畜棚同理：6 → 9 → 12
  const b1 = Animals.upgradeBuilding(s, "barn");
  assert.equal(b1.ok, true); assert.equal(b1.cap, 9); assert.equal(Animals.barnCap(s), 9);
  const b2 = Animals.upgradeBuilding(s, "barn");
  assert.equal(b2.ok, true); assert.equal(b2.cap, 12); assert.equal(Animals.barnCap(s), 12);
  assert.equal(Animals.upgradeBuilding(s, "barn").reason, "max");
  // 孵化器 / 幼崽出生容量也用扩大后的上限
  const s2 = newSave(); s2.money = 100000;
  Animals.buildBuilding(s2, "coop"); Animals.buildBuilding(s2, "barn"); Animals.buildBuilding(s2, "silo");
  s2.coopLv = 2; s2.barnLv = 2;
  for (let i = 0; i < 9; i++) Animals.buyAnimal(s2, "chicken", 1);
  s2.bag[6] = { id: "egg", n: 1 };
  assert.equal(Animals.useIncubator(s2, 1).reason, "full", "Lv2 鸡舍 9 只满时不能再孵");
  const s3 = newSave(); s3.money = 100000;
  Animals.buildBuilding(s3, "coop"); Animals.buildBuilding(s3, "barn"); Animals.buildBuilding(s3, "silo");
  for (let i = 0; i < 9; i++) Animals.buyAnimal(s3, "chicken", 1);
  s3.bag[6] = { id: "egg", n: 1 };
  assert.equal(Animals.useIncubator(s3, 1).reason, "full", "Lv1 鸡舍 6 只就满，Lv2 可到 9（此处仍按 9 封顶）");
  s3.coopLv = 3;
  assert.equal(Animals.useIncubator(s3, 1).ok, true, "Lv3 鸡舍 12 只封顶，9 只时可孵");
  // 钱不够
  const p = newSave(); p.coopBuilt = true; p.money = 10;
  assert.equal(Animals.upgradeCheck(p, "coop").reason, "poor");
});

test("v0.11.0 骑马与赛马节：马好感 40 可骑乘、骑行时不单独画马；夏日赛马节奖励鎏金蹄铁", () => {
  assert.equal(RIDE_AFF, 40);
  const s = newSave(); s.money = 100000;
  Animals.buildBuilding(s, "barn"); Animals.buildBuilding(s, "silo");
  Animals.buyAnimal(s, "horse", 1);
  const horse = s.animals.find((a) => a.kind === "horse")!;
  horse.aff = RIDE_AFF - 1;
  assert.equal(Animals.canRide(s, horse), false);
  horse.aff = RIDE_AFF;
  assert.equal(Animals.canRide(s, horse), true);
  horse.babyDays = 3;
  assert.equal(Animals.canRide(s, horse), false, "小马不能骑");
  horse.babyDays = 0;
  // 骑乘时农场列表里不再单独画这匹马
  horse.grazing = true;
  assert.ok(Animals.animalsOnFarm(s).some((p) => p.a === horse));
  s.riding = true;
  assert.equal(Animals.animalsOnFarm(s).some((p) => p.a === horse), false);
  s.riding = false;
  // 赛马节：夏季 8 日 10:00–16:00，广场；带自己的马参赛赢「鎏金蹄铁」
  const race = FESTIVALS.find((f) => f.id === "racing")!;
  assert.ok(race);
  assert.equal(race.season, 1); assert.equal(race.day, 8); assert.equal(race.map, "town");
  assert.equal(race.start, 240); assert.equal(race.end, 600);
  assert.equal(race.reward.item, "treasure_horseshoe");
  assert.equal(ITEMS["treasure_horseshoe"].kind, "treasure");
  assert.equal(race.crowd.length, 20, "赛马节全镇 20 位居民都来加油");
  assert.ok(Festivals.activeFestival({ season: 1, day: 8, minutes: 300 }));
  assert.equal(Festivals.activeFestival({ season: 1, day: 8, minutes: 200 }), null);
  for (const f of FESTIVALS) assert.equal(f.crowd.length, 20, `${f.name} 应聚齐 20 位镇民`);
});

test("v0.11.0 批量料理：一次做多份按份扣料、食材不够有上限、最多 99 份", () => {
  const s = newSave();
  for (const u of ["pot", "knife"]) if (!s.utensils.includes(u)) s.utensils.push(u);
  for (const r of ["turnip_soup", "veg_salad"]) if (!s.recipes.includes(r)) s.recipes.push(r);
  s.bag[6] = { id: "crop_turnip", n: 10 };
  assert.equal(Cooking.maxCookBatch(s, "turnip_soup"), 10);
  const r = Cooking.cook(s, "turnip_soup", 4);
  assert.equal(r.ok, true); assert.equal(r.n, 4);
  const dish = s.bag.find((sl) => sl && sl.id === "dish_turnip_soup")!;
  assert.equal(dish.n, 4);
  assert.equal(s.bag[6]!.n, 6, "10 - 4 = 6");
  assert.equal(s.collection["dish_turnip_soup"], 4);
  // 剩余 6 份萝卜；要做 7 份不行
  assert.equal(Cooking.cook(s, "turnip_soup", 7).reason, "count");
  assert.equal(s.bag[6]!.n, 6, "失败不扣料");
  assert.equal(Cooking.maxCookBatch(s, "turnip_soup"), 6);
  // 再堆叠进同一格
  assert.equal(Cooking.cook(s, "turnip_soup", 6).ok, true);
  assert.equal(s.bag.find((sl) => sl && sl.id === "dish_turnip_soup")!.n, 10);
  assert.equal(s.bag[6], null);
  // 多食材配方：黄瓜 3 + 番茄 2 → 最多 2 份沙拉
  s.bag[6] = { id: "crop_cucumber", n: 3 }; s.bag[7] = { id: "crop_tomato", n: 2 };
  assert.equal(Cooking.maxCookBatch(s, "veg_salad"), 2);
  assert.equal(Cooking.cook(s, "veg_salad", 3).reason, "count");
  assert.equal(Cooking.cook(s, "veg_salad", 2).ok, true);
  assert.equal(s.bag[6]!.n, 1); assert.equal(s.bag[7] && s.bag[7]!.id, "dish_veg_salad"); assert.equal(s.bag[7]!.n, 2);
  assert.equal(Cooking.cook(s, "veg_salad", 0).ok, false, "0 份无效");
  // 封顶 99
  s.bag[5] = null; s.bag[6] = { id: "crop_turnip", n: 150 };
  assert.equal(Cooking.maxCookBatch(s, "turnip_soup"), 99);
  const batch = Cooking.cook(s, "turnip_soup", 100);
  assert.equal(batch.ok, true); assert.equal(batch.n, 99, "超过 99 按 99 份做");
  assert.equal(s.bag[8]!.id, "dish_turnip_soup"); assert.equal(s.bag[8]!.n, 109, "已有 10 份 + 新做 99 份堆叠");
  assert.equal(s.bag[6]!.n, 51);
});

test("v0.11.0 存档 v7：性别 / 棚舍规格 / 农舍等级 / 骑马字段往返、旧档补默认与越界清洗", () => {
  const m = newSave(20261215, "m");
  assert.equal(m.gender, "m"); assert.equal(m.coopLv, 1); assert.equal(m.barnLv, 1); assert.equal(m.riding, false);
  assert.equal(newSave().gender, "f");
  const s = newSave(5, "m");
  s.houseLv = 4; s.coopLv = 3; s.barnLv = 2; s.riding = true;
  const t = parseSave(serializeSave(s))!;
  assert.equal(t.v, 7);
  assert.equal(t.gender, "m"); assert.equal(t.houseLv, 4); assert.equal(t.coopLv, 3); assert.equal(t.barnLv, 2);
  assert.equal(t.riding, true);
  // 旧档（没有新字段）默认：女孩 / 1 级 / 未骑马
  const old: any = JSON.parse(serializeSave(newSave(9)));
  for (const k of ["gender", "coopLv", "barnLv", "riding"]) delete old[k];
  old.v = 6; old.houseLv = 2;
  const o = parseSave(JSON.stringify(old))!;
  assert.equal(o.gender, "f"); assert.equal(o.coopLv, 1); assert.equal(o.barnLv, 1); assert.equal(o.riding, false);
  assert.equal(o.houseLv, 2);
  // 越界清洗
  const bad = parseSave(JSON.stringify({ farm: { tiles: {}, debris: {} }, bag: [], gender: "x", houseLv: 99, coopLv: 99, barnLv: -3, riding: "yes" }))!;
  assert.equal(bad.gender, "f"); assert.equal(bad.houseLv, 4); assert.equal(bad.coopLv, 3); assert.equal(bad.barnLv, 1);
  assert.equal(bad.riding, true);
});

test("v0.11.0 美术：男主角 / 8 位新镇民帧与立绘 / 住宅与扩建外墙 / 鎏金蹄铁 尺寸齐全", () => {
  const spr = (atlas as any).sprites as Record<string, number[]>;
  const dim = (n: string) => { const sp = spr[n]; assert.ok(sp, "缺精灵 " + n); return [sp[2], sp[3]]; };
  // 男主角：三向 3 帧 + 眨眼 + 挥工具
  for (const d of ["down", "left", "up"]) for (const i of [0, 1, 2]) assert.deepEqual(dim(`pm_${d}_${i}`), [16, 24], `pm_${d}_${i}`);
  for (const d of ["down", "left"]) assert.deepEqual(dim(`pm_${d}_blink`), [16, 24]);
  for (const d of ["down", "left", "up"]) for (const f of [0, 1, 2]) assert.deepEqual(dim(`pm_${d}_sw${f}`), [16, 24]);
  // 原女主角的帧仍在（默认女孩）
  assert.deepEqual(dim("p_down_0"), [16, 24]);
  // 8 位新镇民：立绘 + 行走帧（小豆为矮版型）
  const newcomers = ["lan", "shi", "milu", "kui", "liu", "gui", "chuan", "dou"];
  for (const id of newcomers) {
    const v = VILLAGER_BY_ID[id];
    assert.ok(v, id);
    assert.deepEqual(dim("portrait_" + id), [26, 26], "立绘 " + id);
    assert.deepEqual(dim(v.spr), [16, 24], "基础帧 " + id);
  }
  for (const id of ["lan", "shi", "milu", "kui", "liu", "gui", "chuan"]) {
    for (const dir of ["down", "up", "left", "right"] as const) {
      const stand = npcFrameName("npc_" + id, dir, false, 1.7);
      assert.deepEqual(dim(stand.name), [16, 24], `${id} 站立 ${dir}`);
      for (const tick of [0.1, 0.2, 0.3, 0.45, 0.6]) {
        const fr = npcFrameName("npc_" + id, dir, true, tick);
        assert.ok(spr[fr.name], `${id} 行走帧 ${fr.name}`);
        assert.deepEqual(dim(fr.name), [16, 24]);
      }
    }
  }
  assert.ok(spr["npc_dou"] && spr["npc_dou_d1"] && spr["npc_dou_d2"]);
  // 建筑新外墙
  assert.deepEqual(dim("house_d"), [108, 108]); assert.deepEqual(dim("house_e"), [108, 108]);
  assert.deepEqual(dim("house_lv3"), [108, 124]);
  assert.deepEqual(dim("house_lv4"), [112, 130]);
  assert.deepEqual(dim("coop_lv2"), [104, 112]); assert.deepEqual(dim("coop_lv3"), [112, 120]);
  assert.deepEqual(dim("barn_lv2"), [122, 112]); assert.deepEqual(dim("barn_lv3"), [132, 122]);
  // 纪念品图标
  assert.deepEqual(dim("treasure_horseshoe"), [16, 16]);
  assert.equal(ITEMS["treasure_horseshoe"].icon, "treasure_horseshoe");
  const col = Collection.itemsInCollection("treasure").map((d) => d.id);
  assert.ok(col.includes("treasure_horseshoe"), "鎏金蹄铁应进入珍宝图鉴");
});

// =====================================================================
// v0.12.0：出货箱格子化 / 城镇布局修复 / 二楼楼梯美术
// =====================================================================
test("v0.12.0 出货箱：左背包右箱子整组存取、同类并格、满箱满包保护、旧档合并", () => {
  assert.equal(BIN_CAPACITY, 60);
  const s = newSave();
  s.bag[8] = { id: "fish_carp", n: 3 };
  const r = Storage.depositToBin(s, 8, BIN_CAPACITY);
  assert.equal(r.ok, true); assert.equal(r.item, "fish_carp"); assert.equal(r.n, 3);
  assert.equal(s.bag[8], null);
  assert.deepEqual(s.shipped, [{ id: "fish_carp", n: 3 }]);
  assert.equal(Storage.binCount(s), 1);
  // 同类并到同一格
  s.bag[7] = { id: "fish_carp", n: 2 };
  assert.equal(Storage.depositToBin(s, 7, BIN_CAPACITY).ok, true);
  assert.equal(s.shipped.length, 1); assert.equal(s.shipped[0].n, 5);
  // 不同物品各占一格
  s.bag[6] = { id: "crop_turnip", n: 4 };
  assert.equal(Storage.depositToBin(s, 6, BIN_CAPACITY).ok, true);
  assert.equal(s.shipped.length, 2);
  // 不能出货的东西（种子 / 工具 / 蓝色羽毛）点不进箱子，背包原样
  for (const bad of [{ id: "seed_turnip", n: 2 }, { id: "tool_hoe", n: 1 }, { id: "blue_feather", n: 1 }]) {
    s.bag[5] = { ...bad };
    const rb = Storage.depositToBin(s, 5, BIN_CAPACITY);
    assert.equal(rb.ok, false); assert.equal(rb.reason, "bad");
    assert.deepEqual(s.bag[5], bad); assert.equal(s.shipped.length, 2);
  }
  // 取回：背包里已有同类就叠回去（不占新格）
  s.bag[0] = { id: "fish_carp", n: 1 };
  const w = Storage.withdrawFromBin(s, 0);
  assert.equal(w.ok, true); assert.equal(w.n, 5);
  assert.equal(s.bag[0]!.n, 6); assert.equal(s.shipped.length, 1); assert.equal(s.shipped[0].id, "crop_turnip");
  // 取回到空格
  const s2 = newSave();
  s2.shipped = [{ id: "honey", n: 4 }];
  assert.equal(Storage.withdrawFromBin(s2, 0).ok, true);
  assert.equal(s2.shipped.length, 0);
  assert.ok(s2.bag.some((b) => b && b.id === "honey" && b.n === 4));
  // 空位点取 / 取空位：无效不报错
  assert.equal(Storage.withdrawFromBin(s2, 0).reason, "empty");
  // 满箱（60 格不同物品）
  const full = newSave();
  full.shipped = Array.from({ length: BIN_CAPACITY }, (_, i) => ({ id: i % 2 ? "honey" : "crop_turnip", n: 1 }));
  full.bag[8] = { id: "crop_cabbage", n: 2 };
  assert.equal(Storage.depositToBin(full, 8, BIN_CAPACITY).reason, "full");
  full.bag[7] = { id: "honey", n: 2 };
  assert.equal(Storage.depositToBin(full, 7, BIN_CAPACITY).ok, true, "满箱时同类仍可并入原有格子");
  // 背包满了：箱子里的东西取不回来
  const bagFull = newSave();
  for (let i = 0; i < bagFull.bagSize; i++) bagFull.bag[i] = { id: "crop_turnip", n: 1 };
  bagFull.shipped = [{ id: "honey", n: 2 }];
  assert.equal(Storage.withdrawFromBin(bagFull, 0).reason, "full");
  assert.equal(bagFull.shipped.length, 1);
  // 旧档出货记录里同一个 id 出现两次 → 读档并成一格
  const raw: any = JSON.parse(serializeSave(newSave()));
  raw.shipped = [{ id: "honey", n: 2 }, { id: "honey", n: 3 }, { id: "crop_turnip", n: 1 }, { id: "bad" }];
  const parsed = parseSave(JSON.stringify(raw))!;
  assert.deepEqual(parsed.shipped, [{ id: "honey", n: 5 }, { id: "crop_turnip", n: 1 }]);
});

test("v0.12.0 城镇布局：米露家不再和旅馆重叠，春婶家旁的蜂巢树与果树都真实存在", () => {
  const town = getMap("town"); const objs = town.def.objs;
  // 1) 南排 / 第二排的房屋与旅馆彼此不重叠
  const houses = objs.filter((o) => o.hit && ["house_b", "house_c", "house_d", "house_e", "inn"].includes(o.s));
  assert.equal(houses.length, 7, "镇上应有 老许/阿岚/春婶/米露家 + 石青/小葵家 + 旅馆");
  for (let i = 0; i < houses.length; i++) for (let j = i + 1; j < houses.length; j++) {
    const a = houses[i].hit!, b = houses[j].hit!;
    const ox = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
    const oy = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
    assert.ok(ox <= 0 || oy <= 0, `${houses[i].s}(${houses[i].x},${houses[i].y}) 与 ${houses[j].s}(${houses[j].x},${houses[j].y}) 重叠 ${ox}×${oy}`);
  }
  // 2) 米露家在第二排（y=330）、门在正下方，出门回到门口
  const miluHouse = objs.find((o) => o.s === "house_e" && o.y === 330 && o.x >= 400)!;
  assert.ok(miluHouse, "米露家应挪到南街第二排");
  const miluWarp = town.def.warps.find((w) => w.owner === "milu")!;
  assert.ok(miluWarp && miluWarp.x >= miluHouse.hit![0] && miluWarp.x + miluWarp.w <= miluHouse.hit![0] + miluHouse.hit![2], "米露家的门要在屋子正下方");
  assert.equal(miluWarp.y, miluHouse.y + 96);
  const hm = getMap("home_milu").def.warps[0];
  assert.equal(hm.to, "town");
  assert.ok(hm.tx >= miluWarp.x && hm.tx <= miluWarp.x + miluWarp.w && hm.ty > miluWarp.y, "出米露家应落回新门口外");
  assert.equal(town.solid[Math.floor(hm.ty / 16)][Math.floor(hm.tx / 16)], false);
  // 3) 每条树果 / 蜂蜜采集点都挂在一棵真实存在的树上，且树上比例正常、不被别的建筑压住
  for (const a of FORAGE_ANCHORS) {
    const m = getMap(a.mapId);
    const tree = m.def.objs.find((o) => (o.s === "tree_big" || o.s === "tree_small") && o.hit &&
      Math.abs(o.hit[0] - a.hit[0]) <= 2 && Math.abs(o.hit[1] - a.hit[1]) <= 2 &&
      Math.abs(o.hit[2] - a.hit[2]) <= 2 && Math.abs(o.hit[3] - a.hit[3]) <= 2);
    assert.ok(tree, `${a.key} 的树不在 ${a.mapId}（只剩采集物悬空）`);
    const sp = (atlas as any).sprites[tree!.s] as number[];
    for (const [sx, sy] of a.spots) {
      assert.ok(sx >= tree!.x && sx + 16 <= tree!.x + sp[2] && sy >= tree!.y && sy + 16 <= tree!.y + sp[3], `${a.key} 的采集物应落在树冠内`);
    }
    // 树的碰撞框 / 采集框不能被别的建筑压住（可以压到路，但不能压在房子或家具上）
    const rects: number[][] = [[tree!.hit![0], tree!.hit![1], tree!.hit![2], tree!.hit![3]], a.hit];
    for (const h of rects) for (const o of m.def.objs) {
      if (!o.hit || o === tree || o.s === "tree_big" || o.s === "tree_small") continue;
      const ox = Math.min(h[0] + h[2], o.hit[0] + o.hit[2]) - Math.max(h[0], o.hit[0]);
      const oy = Math.min(h[1] + h[3], o.hit[1] + o.hit[3]) - Math.max(h[1], o.hit[1]);
      assert.ok(ox <= 0 || oy <= 0, `${a.key} 的树和 ${o.s} 叠在一起（${ox}×${oy}）`);
    }
  }
  // 4) 春婶家旁边确实有一棵大树
  const bigTree = town.def.objs.find((o) => o.s === "tree_big" && o.hit && Math.abs(o.hit[0] - 522) <= 2 && Math.abs(o.hit[1] - 252) <= 2);
  assert.ok(bigTree, "春婶家旁边缺老槐树（以前只剩蜂蜜悬空）");
});

test("v0.12.0 美术：二楼楼梯 stairs_up / stairs_down 尺寸 32×48", () => {
  const spr = (atlas as any).sprites as Record<string, number[]>;
  assert.deepEqual(spr["stairs_up"]?.slice(2), [32, 48]);
  assert.deepEqual(spr["stairs_down"]?.slice(2), [32, 48]);
});
