// 地图采集：每天清晨按季节在草地/沙滩重新刷新采集物，树上随机挂果子/蜂蜜。
import type { SaveData } from "../save";
import type { SeasonId } from "../data/crops";
import { getMap } from "../data/maps";
import {
  FORAGE_ANCHORS, FORAGE_ANCHOR_BY_KEY, FRUIT_BY_SEASON, GROUND_BY_SEASON,
  GROUND_SPAWN_COUNTS, type ForageNode,
} from "../data/forage";

const MAPS = ["farm", "town", "beach", "valley"];

function pick<T>(list: T[], rng: () => number): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

function insideHit(x: number, y: number, hit: number[], pad = 4): boolean {
  return x >= hit[0] - pad && x <= hit[0] + hit[2] + pad && y >= hit[1] - pad && y <= hit[1] + hit[3] + pad;
}

/** 可刷新采集物的草地 / 沙地格中心，避开物件、传送点、农田和池塘。 */
function groundCandidates(mapId: string): { tx: number; ty: number }[] {
  const map = getMap(mapId);
  const want = mapId === "beach" ? "s" : ".";
  const out: { tx: number; ty: number }[] = [];
  for (let ty = 1; ty < map.def.h - 1; ty++) {
    for (let tx = 1; tx < map.def.w - 1; tx++) {
      if (map.def.tiles[ty][tx] !== want) continue;
      const cx = tx * 16 + 8, cy = ty * 16 + 8;
      if (mapId === "farm" && map.def.field) {
        const f = map.def.field;
        // 农田里不刷采集物，避免和锄地/播种/杂物抢格子
        if (tx >= f.x0 - 1 && tx <= f.x1 + 1 && ty >= f.y0 - 1 && ty <= f.y1 + 1) continue;
      }
      if (cx < 12 || cy < 12 || cx > map.pxW - 12 || cy > map.pxH - 12) continue;
      let blocked = false;
      for (const w of map.def.warps) {
        if (cx >= w.x - 6 && cx <= w.x + w.w + 6 && cy >= w.y - 6 && cy <= w.y + w.h + 6) { blocked = true; break; }
      }
      if (blocked) continue;
      for (const o of map.objs) {
        if (o.hit && insideHit(cx, cy, o.hit, 5)) { blocked = true; break; }
      }
      if (!blocked) out.push({ tx, ty });
    }
  }
  return out;
}

/** 只生成节点，不读存档；每日刷新和单元测试都用它。 */
export function buildDailyForage(season: SeasonId, rng: () => number): ForageNode[] {
  const out: ForageNode[] = [];
  for (const mapId of MAPS) {
    const habitat = mapId === "beach" ? "sand" : "grass";
    const kinds = GROUND_BY_SEASON[habitat][season];
    const candidates = groundCandidates(mapId);
    const count = Math.min(GROUND_SPAWN_COUNTS[mapId] || 0, candidates.length);
    for (let i = 0; i < count; i++) {
      const k = Math.floor(rng() * candidates.length);
      const p = candidates.splice(k, 1)[0];
      const x = p.tx * 16 + 8, y = p.ty * 16 + 8;
      out.push({
        key: `ground:${mapId}:${p.tx}:${p.ty}`, mapId, kind: "ground",
        itemId: pick(kinds, rng), x, y,
      });
    }
  }

  // 树果和蜂蜜：每棵树独立判定，同时保证每天至少有一种水果和一处蜂蜜。
  const anchors = FORAGE_ANCHORS.filter((a) => rng() < a.chance);
  for (const kind of ["tree", "honey"] as const) {
    if (!anchors.some((a) => a.kind === kind)) {
      const pool = FORAGE_ANCHORS.filter((a) => a.kind === kind);
      anchors.push(pick(pool, rng));
    }
  }
  for (const a of anchors) {
    const itemId = a.kind === "honey" ? "honey" : pick(FRUIT_BY_SEASON[season], rng);
    out.push({
      key: `anchor:${a.key}`, mapId: a.mapId, kind: a.kind, itemId,
      x: a.spots[0][0] + 8, y: a.spots[0][1] + 8,
    });
  }
  return out;
}

/** 进入游戏或过夜时调用；同一天不会覆盖已采集的进度（哪怕今天已经捡空）。 */
export function ensureForage(s: SaveData, season: SeasonId, day: number, rng: () => number): boolean {
  if (s.forageDay === day) return false;
  s.forageDay = day;
  s.forageNodes = buildDailyForage(season, rng);
  return true;
}

export function nodesOnMap(s: SaveData, mapId: string): ForageNode[] {
  return s.forageNodes.filter((n) => n.mapId === mapId);
}

/** 脚踩到地面采集物即可捡起（比按确认更顺手）；返回最近的节点。 */
export function groundNear(s: SaveData, mapId: string, x: number, y: number, radius = 9): ForageNode | null {
  let best: ForageNode | null = null; let bd = radius;
  for (const n of s.forageNodes) {
    if (n.mapId !== mapId || n.kind !== "ground") continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d <= bd) { bd = d; best = n; }
  }
  return best;
}

/** 面朝树时，找到树上挂着的果子/蜂蜜。 */
export function treeNodeAtFront(s: SaveData, mapId: string, fx: number, fy: number, pad = 4): ForageNode | null {
  for (const n of s.forageNodes) {
    if (n.mapId !== mapId || n.kind === "ground") continue;
    const a = FORAGE_ANCHOR_BY_KEY[n.key.replace(/^anchor:/, "")];
    if (!a) continue;
    const [hx, hy, hw, hh] = a.hit;
    if (fx >= hx - pad && fx <= hx + hw + pad && fy >= hy - pad && fy <= hy + hh + pad) return n;
  }
  return null;
}

/** 从地图上移除并记入图鉴。调用方负责先检查背包并实际把物品塞进背包。 */
export function takeNode(s: SaveData, key: string): ForageNode | null {
  const i = s.forageNodes.findIndex((n) => n.key === key);
  if (i < 0) return null;
  const [n] = s.forageNodes.splice(i, 1);
  s.collection[n.itemId] = (s.collection[n.itemId] || 0) + 1;
  return n;
}

/** 游戏里点击/触碰某个采集点（例如触屏直接点脚边的野莓）时，按屏幕位置找节点。 */
export function nodeAtPoint(s: SaveData, mapId: string, wx: number, wy: number, r = 12): ForageNode | null {
  let best: ForageNode | null = null; let bd = r;
  for (const n of s.forageNodes) {
    if (n.mapId !== mapId) continue;
    if (n.kind === "ground") {
      const d = Math.hypot(n.x - wx, n.y - wy);
      if (d <= bd) { bd = d; best = n; }
    } else {
      const a = FORAGE_ANCHOR_BY_KEY[n.key.replace(/^anchor:/, "")];
      if (!a) continue;
      for (const [sx, sy] of a.spots) {
        const d = Math.hypot(sx + 8 - wx, sy + 8 - wy);
        if (d <= bd) { bd = d; best = n; }
      }
    }
  }
  return best;
}
