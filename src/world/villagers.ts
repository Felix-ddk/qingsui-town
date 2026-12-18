// 村民系统纯函数：好感度、对话轮换、送礼、生日、按日程算位置
import type { SaveData, NpcState, Dir } from "../save";
import { VILLAGERS, VILLAGER_BY_ID, SchedSlot, VillagerDef } from "../data/villagers";
import { ITEMS } from "../data/items";

export const AFF_MAX = 120;
export const AFF_TALK = 3;        // 每天第一次聊天
export const AFF_GIFT_LOVE = 10;
export const AFF_GIFT_LIKE = 6;
export const AFF_GIFT_MEH = 2;
export const AFF_GIFT_HATE = -5;
export const BIRTHDAY_MULT = 2;   // 生日当天送礼加成

/** 好感等级：0 陌生 / 1 面熟 / 2 友善 / 3 熟络 / 4 知己 */
export const AFF_LEVELS = [
  { at: 0, name: "陌生" },
  { at: 15, name: "面熟" },
  { at: 35, name: "友善" },
  { at: 60, name: "熟络" },
  { at: 90, name: "知己" },
];
export const FRIEND_LEVEL = 3;

export function affLevel(a: number): number {
  let lv = 0;
  for (let i = 0; i < AFF_LEVELS.length; i++) if (a >= AFF_LEVELS[i].at) lv = i;
  return lv;
}
export function affLevelName(a: number): string { return AFF_LEVELS[affLevel(a)].name; }
/** 0..1，用于名册里的进度条 */
export function affRatio(a: number): number { return Math.max(0, Math.min(1, a / AFF_MAX)); }

export function emptyNpcState(): NpcState {
  return { a: 0, t: 0, g: 0, n: 0, m: false };
}
/** 取（必要时创建）某村民的好感记录 */
export function npcState(s: SaveData, id: string): NpcState {
  let e = s.npc[id];
  if (!e) { e = emptyNpcState(); s.npc[id] = e; }
  return e;
}

export function isBirthday(def: VillagerDef, season: number, day: number): boolean {
  return def.bday[0] === season && def.bday[1] === day;
}

export type GiftKind = "love" | "like" | "meh" | "hate";
export function giftKind(def: VillagerDef, itemId: string): GiftKind {
  if (def.loves.includes(itemId)) return "love";
  if (def.likes.includes(itemId)) return "like";
  if (def.hates.includes(itemId)) return "hate";
  return "meh";
}
export function giftDelta(kind: GiftKind, birthday = false): number {
  const base = kind === "love" ? AFF_GIFT_LOVE : kind === "like" ? AFF_GIFT_LIKE : kind === "hate" ? AFF_GIFT_HATE : AFF_GIFT_MEH;
  return birthday && base > 0 ? base * BIRTHDAY_MULT : base;
}

function fill(line: string, itemId: string): string {
  return line.replace(/\{item\}/g, ITEMS[itemId]?.name || "东西");
}
function fillAll(lines: string[], itemId: string): string[] {
  return lines.map((l) => fill(l, itemId));
}

export function todayIsBday(s: SaveData, def: VillagerDef): boolean {
  return isBirthday(def, s.season, s.day);
}

export interface TalkResult {
  pages: string[];     // 对话内容（多页）
  delta: number;       // 本次好感变化
  a: number;           // 变化后的好感值
  level: number;
  first: boolean;      // 初次见面
  friend: boolean;     // 是否用的是「熟络」台词
  birthday: boolean;
}

/** 聊天：初次见面说 intro；之后按聊天次数轮换 talk / friend 台词；每天第一次 +3 好感 */
export function talkTo(s: SaveData, def: VillagerDef, today: number, season: number, day: number): TalkResult {
  const st = npcState(s, def.id);
  const birthday = isBirthday(def, season, day);
  const first = !st.m;
  let base: string[];
  if (first) {
    st.m = true;
    base = def.intro;
  } else {
    const friend = affLevel(st.a) >= FRIEND_LEVEL && def.friend.length > 0;
    const pool = friend ? def.friend : def.talk;
    base = pool[st.n % pool.length];
  }
  st.n += 1;
  let delta = 0;
  if (st.t !== today) { st.t = today; delta = AFF_TALK; }
  const before = st.a;
  st.a = Math.max(0, Math.min(AFF_MAX, st.a + delta));
  const pages = base.slice();
  if (birthday && !first) pages.push(`（今天是${def.name}的生日——送对礼物，好感会翻倍哦。）`);
  return { pages, delta: st.a - before, a: st.a, level: affLevel(st.a), first, friend: affLevel(st.a) >= FRIEND_LEVEL, birthday };
}

export interface GiftResult {
  kind: GiftKind;
  delta: number;      // 实际好感变化（可能被上下限截断）
  rawDelta: number;   // 理论变化（含生日翻倍）
  a: number;
  level: number;
  once: boolean;      // 今天已经送过 → 不再加好感
  birthday: boolean;
  pages: string[];
}

/** 送礼：每人每天只算一次好感；生日当天正向好感翻倍 */
export function giveGift(s: SaveData, def: VillagerDef, itemId: string, today: number, season: number, day: number): GiftResult {
  const st = npcState(s, def.id);
  st.m = true;
  const kind = giftKind(def, itemId);
  const birthday = isBirthday(def, season, day);
  let rawDelta = giftDelta(kind, birthday);
  const isDish = ITEMS[itemId]?.kind === "dish";
  // M4：送亲手做的料理，好感加成 50%（讨厌的料理不加）
  if (isDish && rawDelta > 0) rawDelta = Math.round(rawDelta * 1.5);
  const once = st.g === today;
  const before = st.a;
  if (!once) {
    st.g = today;
    st.a = Math.max(0, Math.min(AFF_MAX, st.a + rawDelta));
  }
  const lines = kind === "love" ? def.giftLove : kind === "like" ? def.giftLike : kind === "hate" ? def.giftHate : def.giftMeh;
  const pages = fillAll(lines.length ? lines : ["谢谢。"], itemId);
  if (once) pages.push("（今天已经送过礼了，明天再来吧。）");
  else if (birthday && rawDelta > 0) pages.push(`（生日礼物！好感 +${st.a - before}）`);
  else if (st.a !== before) pages.push(`（好感 ${rawDelta > 0 ? "+" : ""}${st.a - before}）`);
  if (isDish && kind !== "hate" && !once) pages.push("（刚出锅的料理让TA格外开心。）");
  return { kind, delta: st.a - before, rawDelta, a: st.a, level: affLevel(st.a), once, birthday, pages };
}

// ---------------- 日程 ----------------
export const NPC_WALK_SPEED = 36; // 像素 / 游戏分钟

/** 当天生效的日程表（按星期过滤并按时间排序） */
export function schedFor(def: VillagerDef, weekday: number): SchedSlot[] {
  return def.sched.filter((x) => !x.wd || x.wd.includes(weekday)).sort((a, b) => a.from - b.from);
}

export interface NpcPos { x: number; y: number; dir: Dir; visible: boolean; map: string; moving: boolean }

/**
 * 某村民在 (minutes, weekday) 时刻的位置：
 *  - 取「from <= minutes」的最后一条日程；
 *  - 如果下一条日程在同一张地图，则在切换前按距离匀速走过去（带朝向）；
 *  - 台风 / 暴风雪天：室外日程的人不出现（indoor(mapId) 判断）。
 */
export function npcPosAt(def: VillagerDef, minutes: number, weekday: number, badWeather: boolean, indoor: (mapId: string) => boolean): NpcPos {
  const slots = schedFor(def, weekday);
  const hidden: NpcPos = { x: 0, y: 0, dir: "down", visible: false, map: "", moving: false };
  if (!slots.length) return hidden;
  let i = -1;
  for (let k = 0; k < slots.length; k++) if (slots[k].from <= minutes) i = k;
  if (i < 0) return hidden;
  const cur = slots[i];
  if (!cur.map) return hidden;
  if (badWeather && !indoor(cur.map)) return hidden;
  let x = cur.x, y = cur.y, dir: Dir = "down";
  const next = slots[i + 1];
  if (next && next.map === cur.map) {
    const dx = next.x - cur.x, dy = next.y - cur.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const dur = dist / NPC_WALK_SPEED; // 分钟
      const start = next.from - dur;
      if (minutes > start) {
        const f = Math.min(1, (minutes - start) / dur);
        x = cur.x + dx * f; y = cur.y + dy * f;
        if (Math.abs(dx) >= Math.abs(dy)) dir = dx >= 0 ? "right" : "left";
        else dir = dy >= 0 ? "down" : "up";
        return { x, y, dir, visible: true, map: cur.map, moving: f < 1 };
      }
    }
  }
  return { x, y, dir, visible: true, map: cur.map, moving: false };
}

export interface WorldNpc { id: string; def: VillagerDef; spr: string; x: number; y: number; dir: Dir; moving: boolean }

/**
 * 行走帧命名（M6）：每个镇民有 3 向各 3 帧——正面 `spr` / `_d1` / `_d2`，背面 `_u0.._u2`，
 * 侧面朝右 `_s0.._s2`（朝左时由渲染层水平镜像）。站立时统一用各向 0 帧。
 * step 序列 0→1→0→2 模拟左右脚交替；tick 用调用方传入的时间（不同村民加偏移避免齐步走）。
 */
export function npcFrameName(spr: string, dir: Dir, moving: boolean, tick: number): { name: string; step: number; flip: boolean } {
  const seq = [0, 1, 0, 2];
  const step = moving ? seq[((Math.floor(tick * 7) % 4) + 4) % 4] : 0;
  if (dir === "down") return { name: step === 0 ? spr : `${spr}_d${step}`, step, flip: false };
  if (dir === "up") return { name: `${spr}_u${step}`, step, flip: false };
  return { name: `${spr}_s${step}`, step, flip: dir === "left" };
}

/**
 * 某张地图上此刻出现的所有村民。
 * v0.11.0：巡逻点撞车时，把后来者轻轻挪开一点，避免两位站着不动的镇民叠在同一个位置
 * （与「阿禾 / 芸姐站到一起」同类的观感问题；只影响展示坐标，不改日程表本身）。
 */
export function npcsOnMap(mapId: string, minutes: number, weekday: number, badWeather: boolean, indoor: (m: string) => boolean): WorldNpc[] {
  const out: WorldNpc[] = [];
  for (const def of VILLAGERS) {
    const p = npcPosAt(def, minutes, weekday, badWeather, indoor);
    if (!p.visible || p.map !== mapId) continue;
    const n: WorldNpc = { id: def.id, def, spr: def.spr, x: Math.round(p.x), y: Math.round(p.y), dir: p.dir, moving: p.moving };
    if (!n.moving) {
      const clash = (x: number, y: number) => out.some((o) => !o.moving && Math.abs(o.x - x) < 13 && Math.abs(o.y - y) < 11);
      if (clash(n.x, n.y)) {
        const cand: [number, number][] = [[0, 14], [16, 0], [-16, 0], [0, -14], [16, 14], [-16, 14], [16, -14], [-16, -14]];
        for (const [dx, dy] of cand) {
          if (!clash(n.x + dx, n.y + dy)) { n.x += dx; n.y += dy; break; }
        }
      }
    }
    out.push(n);
  }
  return out;
}

// ---------------- 身边多位村民时挑出要对话的那一个（v0.9.0） ----------------
/**
 * 给身边每位可交谈村民打分（越小越优先）；不在交谈范围内返回 null。
 * 可交谈范围沿用 |dx|≤22、|dy|≤34（竖向放宽是为了隔着柜台也能和店主搭话）。
 * 评分：距离 + 偏离正前方的横向偏移；在正前方有加分，在身后有明显惩罚——
 * 这样人多时总是先选中面前 / 贴着的那位，而不是列表里排在前面的那位。
 */
export function npcInteractScore(px: number, py: number, dir: Dir, n: NpcBox): number | null {
  const dx = n.x - px, dy = n.y - py;
  if (Math.abs(dx) > 22 || Math.abs(dy) > 34) return null;
  const fx = dir === "right" ? 1 : dir === "left" ? -1 : 0;
  const fy = dir === "down" ? 1 : dir === "up" ? -1 : 0;
  const dist = Math.hypot(dx, dy * 0.75);
  const along = dx * fx + dy * fy;               // 在面前为正
  const lateral = Math.abs(dx * fy - dy * fx);   // 偏离正前方的横向距离
  let score = dist + lateral * 0.55;
  if (along < 0) score += 14;                    // 在身后：优先级明显降低
  else score -= Math.min(8, along * 0.3);        // 在正前方：优先
  if (dist < 7) score -= 6;                      // 几乎贴在一起：优先选身边这位
  return score;
}

export function pickNpcNear<T extends NpcBox>(px: number, py: number, dir: Dir, npcs: T[]): T | null {
  let best: T | null = null; let bs = Infinity;
  for (const n of npcs) {
    const sc = npcInteractScore(px, py, dir, n);
    if (sc === null) continue;
    if (sc < bs) { bs = sc; best = n; }
  }
  return best;
}

// ---------------- 村民碰撞（门口有人也能正常进出） ----------------
export interface NpcBox { x: number; y: number }

/** 玩家脚底 (x,y) 与村民的碰撞框是否重叠：村民框 x±6、脚底往上 12px；玩家框 x±5、y-5..y+3 */
export function npcOverlap(x: number, y: number, n: NpcBox): boolean {
  return x + 5 >= n.x - 6 && x - 5 <= n.x + 6 && y + 3 >= n.y - 12 && y - 5 <= n.y;
}

/**
 * 从 (curX,curY) 走到 (x,y) 时，村民 n 是否挡路。
 * 已经和该村民重叠时不再阻挡——否则传送落点/走动撞上村民后四个方向全被挡住，会被永久卡死。
 */
export function npcBlocksMove(curX: number, curY: number, x: number, y: number, n: NpcBox): boolean {
  return npcOverlap(x, y, n) && !npcOverlap(curX, curY, n);
}

/**
 * 在 (x,y) 附近找一个不与任何村民重叠、且能站立的落脚点：
 * 原地可用就原地返回，否则按距离由近到远尝试 4 向 + 对角（正下方优先），先找到的即最近。
 * canStand 用来排除地形/物件挡住的候选点；maxR 内找不到返回 null。
 */
export function freeSpotNear(
  x: number, y: number, npcs: NpcBox[],
  canStand: (x: number, y: number) => boolean = () => true, maxR = 48,
): { x: number; y: number } | null {
  const ok = (px: number, py: number) => canStand(px, py) && !npcs.some((n) => npcOverlap(px, py, n));
  if (ok(x, y)) return { x, y };
  const dirs: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (let r = 1; r <= maxR; r++) {
    for (const [dx, dy] of dirs) {
      const px = x + dx * r, py = y + dy * r;
      if (ok(px, py)) return { x: px, y: py };
    }
  }
  return null;
}
