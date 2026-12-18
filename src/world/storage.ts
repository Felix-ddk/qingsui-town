// 农舍大容量储物箱：与背包之间整组存入/取出，操作直接改 SaveData。
// v0.12.0：出货箱也改成同样的「背包 ↔ 格子」整组转移（数据仍是 s.shipped，一种物品一格）。
import type { SaveData, BagSlot } from "../save";
import { ITEMS, isShippable } from "../data/items";

export interface StorageResult {
  ok: boolean;
  reason?: "empty" | "full" | "bad";
  item?: string;
  n?: number;
}

function ensureArray(s: SaveData, size: number): void {
  if (!Array.isArray(s.homeStorage)) s.homeStorage = [];
  while (s.homeStorage.length < size) s.homeStorage.push(null);
  if (s.homeStorage.length > size) s.homeStorage.length = size;
}

function nextHeldAfterClear(s: SaveData, cleared: number): void {
  if (s.held !== cleared) return;
  let next = -1;
  for (let i = 0; i < s.bagSize; i++) if (s.bag[i]) { next = i; break; }
  s.held = next >= 0 ? next : 0;
}

/** 把背包某格整组存入箱子；同类的可堆叠物品会优先叠在一起。 */
export function depositToStorage(s: SaveData, bagIdx: number, capacity = 60): StorageResult {
  ensureArray(s, capacity);
  const sl = s.bag[bagIdx];
  if (!sl || sl.n <= 0) return { ok: false, reason: "empty" };
  const d = ITEMS[sl.id];
  const stackable = !!d && d.kind !== "tool";
  let target = -1;
  if (stackable) {
    for (let i = 0; i < capacity; i++) {
      const x = s.homeStorage[i];
      if (x && x.id === sl.id) { target = i; break; }
    }
  }
  if (target < 0) {
    for (let i = 0; i < capacity; i++) if (!s.homeStorage[i]) { target = i; break; }
  }
  if (target < 0) return { ok: false, reason: "full" };
  const item = sl.id, n = sl.n;
  const dst = s.homeStorage[target];
  if (dst && dst.id === sl.id && stackable) dst.n += sl.n;
  else s.homeStorage[target] = { id: sl.id, n: sl.n };
  s.bag[bagIdx] = null;
  nextHeldAfterClear(s, bagIdx);
  return { ok: true, item, n };
}

/** 从箱子某格整组取回背包；有空位或同类可堆叠就能拿。 */
export function withdrawFromStorage(s: SaveData, chestIdx: number, capacity = 60): StorageResult {
  ensureArray(s, capacity);
  const sl = s.homeStorage[chestIdx];
  if (!sl || sl.n <= 0) return { ok: false, reason: "empty" };
  const d = ITEMS[sl.id];
  const stackable = !!d && d.kind !== "tool";
  let target = -1;
  if (stackable) {
    for (let i = 0; i < s.bagSize; i++) {
      const x = s.bag[i];
      if (x && x.id === sl.id) { target = i; break; }
    }
  }
  if (target < 0) {
    for (let i = 0; i < s.bagSize; i++) if (!s.bag[i]) { target = i; break; }
  }
  if (target < 0) return { ok: false, reason: "full" };
  const item = sl.id, n = sl.n;
  const dst = s.bag[target];
  if (dst && dst.id === sl.id && stackable) dst.n += sl.n;
  else s.bag[target] = { id: sl.id, n: sl.n };
  s.homeStorage[chestIdx] = null;
  return { ok: true, item, n };
}

export function storageCount(s: SaveData, capacity = 60): number {
  let n = 0;
  for (let i = 0; i < Math.min(capacity, s.homeStorage?.length || 0); i++) if (s.homeStorage[i]) n++;
  return n;
}

export function storageTotalUnits(s: SaveData): number {
  let n = 0;
  for (const sl of s.homeStorage || []) if (sl) n += sl.n;
  return n;
}

export type StorageSlot = BagSlot | null;

// ---------------- v0.12.0 出货箱（格子 ↔ 背包） ----------------
/** 出货箱当前占用的格数（每种物品占一格） */
export function binCount(s: Pick<SaveData, "shipped">): number {
  return Array.isArray(s.shipped) ? s.shipped.filter((x) => x && x.n > 0).length : 0;
}

/** 把背包某格的整组物品放进出货箱（同类并到同一格；只收能卖钱的物品） */
export function depositToBin(s: SaveData, bagIdx: number, capacity = 60): StorageResult {
  const sl = s.bag[bagIdx];
  if (!sl || sl.n <= 0) return { ok: false, reason: "empty" };
  if (!ITEMS[sl.id] || !isShippable(sl.id)) return { ok: false, reason: "bad" };
  if (!Array.isArray(s.shipped)) s.shipped = [];
  let target = s.shipped.find((x) => x && x.id === sl.id);
  if (!target) {
    if (s.shipped.length >= capacity) return { ok: false, reason: "full" };
    target = { id: sl.id, n: 0 };
    s.shipped.push(target);
  }
  const n = sl.n;
  target.n += n;
  s.bag[bagIdx] = null;
  nextHeldAfterClear(s, bagIdx);
  return { ok: true, item: sl.id, n };
}

/** 从出货箱某格把整组物品取回背包（同类优先叠回原格，否则找空格） */
export function withdrawFromBin(s: SaveData, binIdx: number): StorageResult {
  if (!Array.isArray(s.shipped)) s.shipped = [];
  const sl = s.shipped[binIdx];
  if (!sl || sl.n <= 0) return { ok: false, reason: "empty" };
  let target = -1;
  for (let i = 0; i < s.bagSize; i++) {
    const x = s.bag[i];
    if (x && x.id === sl.id) { target = i; break; }
  }
  if (target < 0) for (let i = 0; i < s.bagSize; i++) if (!s.bag[i]) { target = i; break; }
  if (target < 0) return { ok: false, reason: "full" };
  const item = sl.id, n = sl.n;
  const dst = s.bag[target];
  if (dst && dst.id === sl.id) dst.n += n;
  else s.bag[target] = { id: sl.id, n };
  s.shipped.splice(binIdx, 1);
  return { ok: true, item, n };
}
