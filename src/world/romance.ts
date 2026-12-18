// M5 恋爱 / 婚姻 / 家庭（纯函数，直接读写 SaveData）
// v0.11.0：加入主角性别与镇民性别——异性才能结缘；未成年 / 长辈 / 已婚镇民不可追求。
import type { SaveData } from "../save";
import { VillagerDef, VILLAGER_BY_ID, isMarriageable } from "../data/villagers";
import {
  CANDIDATES, HEART_EVENTS, PROPOSE_AFF, PROPOSE_ITEM, WED_DAYS, CHILD_NAME, CHILD_BABY_DAYS,
  HeartEvent,
} from "../data/romance";

/** 是否为恋爱候选（成年、未婚、且在候选名单里） */
export function isCandidate(id: string): boolean {
  const def = VILLAGER_BY_ID[id];
  return (CANDIDATES as readonly string[]).includes(id) && !!def && isMarriageable(def);
}

/** 与指定性别的主角可以结缘的候选（异性） */
export function candidatesFor(playerGender: "m" | "f"): string[] {
  return CANDIDATES.filter((id) => {
    const def = VILLAGER_BY_ID[id];
    return !!def && isMarriageable(def) && def.gender !== playerGender;
  });
}

export function candidateList(playerGender?: "m" | "f"): string[] {
  return playerGender ? candidatesFor(playerGender) : [...CANDIDATES];
}

/** 该镇民能否与当前存档的主角谈婚论嫁（候选 + 异性） */
export function canRomance(s: Pick<SaveData, "gender">, def: VillagerDef): boolean {
  return isCandidate(def.id) && def.gender !== s.gender;
}

/** 好感达到门槛、但还没看过的恋爱心事件（取最低一档；同性 / 非候选不触发） */
export function dueHeartEvent(s: SaveData, def: VillagerDef): { idx: number; at: number; pages: string[] } | null {
  if (!canRomance(s, def)) return null;
  const a = s.npc[def.id]?.a || 0;
  const evs = HEART_EVENTS[def.id] || [];
  for (let i = 0; i < evs.length; i++) {
    if (a >= evs[i].at && !s.flags[`heart_${def.id}_${i}`]) return { idx: i, at: evs[i].at, pages: evs[i].pages };
  }
  return null;
}
export function markHeartEvent(s: SaveData, defId: string, idx: number) {
  s.flags[`heart_${defId}_${idx}`] = true;
}

export type ProposeFail = "notCandidate" | "married" | "gender" | "aff" | "house";
export function canPropose(s: SaveData, defId: string): { ok: boolean; reason?: ProposeFail } {
  const def = VILLAGER_BY_ID[defId];
  if (!def || !isCandidate(defId)) return { ok: false, reason: "notCandidate" };
  if (s.married) return { ok: false, reason: "married" };
  if (def.gender === s.gender) return { ok: false, reason: "gender" };
  if ((s.npc[defId]?.a || 0) < PROPOSE_AFF) return { ok: false, reason: "aff" };
  if ((s.houseLv || 1) < 2) return { ok: false, reason: "house" };
  return { ok: true };
}
export function propose(s: SaveData, defId: string, today: number): { ok: boolean; reason?: ProposeFail } {
  const c = canPropose(s, defId);
  if (!c.ok) return { ok: false, reason: c.reason };
  s.married = true; s.spouse = defId; s.weddingDay = today;
  return { ok: true };
}

/** 过夜后推进家庭：婚后满 WED_DAYS 天迎来孩子 */
export function advanceFamily(s: SaveData): { born: boolean; name?: string } {
  if (!s.married || !s.spouse) return { born: false };
  if (s.childBorn > 0) return { born: false };
  if (absToday(s) - s.weddingDay < WED_DAYS) return { born: false };
  s.childBorn = absToday(s);
  s.childName = s.childName || CHILD_NAME;
  return { born: true, name: s.childName };
}

function absToday(s: SaveData): number {
  return (s.year - 1) * 120 + s.season * 30 + s.day;
}

export type ChildStage = "none" | "baby" | "kid";
export function childStage(s: SaveData): ChildStage {
  if (!s.childBorn) return "none";
  return absToday(s) - s.childBorn < CHILD_BABY_DAYS ? "baby" : "kid";
}
/** 孩子几岁（按天） */
export function childAgeDays(s: SaveData): number {
  return s.childBorn ? Math.max(0, absToday(s) - s.childBorn) : 0;
}
export { PROPOSE_AFF, PROPOSE_ITEM, WED_DAYS, CHILD_NAME };
