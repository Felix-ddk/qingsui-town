// M5 节日：判定当天是否在过节、聚在会场的镇民、出席记录
import type { SaveData } from "../save";
import { FESTIVALS, festivalAt, FestivalDef } from "../data/festivals";
import { VILLAGER_BY_ID } from "../data/villagers";
import type { WorldNpc } from "./villagers";

export function festivalOnMap(s: Pick<SaveData, "season" | "day" | "minutes">, mapId: string): FestivalDef | null {
  const f = festivalAt(s.season, s.day, s.minutes);
  return f && f.map === mapId ? f : null;
}

/** 此刻是不是正在过节（不管在哪张地图） */
export function activeFestival(s: Pick<SaveData, "season" | "day" | "minutes">): FestivalDef | null {
  return festivalAt(s.season, s.day, s.minutes);
}

export function todayFestival(s: Pick<SaveData, "season" | "day">): FestivalDef | null {
  return FESTIVALS.find((f) => f.season === s.season && f.day === s.day) || null;
}

export function festivalFlag(f: FestivalDef, year: number): string {
  return `fest_${f.id}_${year}`;
}
export function attended(s: SaveData, f: FestivalDef): boolean {
  return !!s.flags[festivalFlag(f, s.year)];
}
export function markAttended(s: SaveData, f: FestivalDef) {
  s.flags[festivalFlag(f, s.year)] = true;
}

export function crowdFor(f: FestivalDef): WorldNpc[] {
  const out: WorldNpc[] = [];
  for (const [id, x, y] of f.crowd) {
    const def = VILLAGER_BY_ID[id];
    if (!def) continue;
    out.push({ id, def, spr: def.spr, x, y, dir: "down", moving: false });
  }
  return out;
}
export { FESTIVALS };
