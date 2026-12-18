// 小狗的昼夜行为：白天在院子里随机散步，也会自己钻进狗窝歇一会儿；
// 18:00 后无论在哪里都会沿最短路径回窝睡觉。纯函数，直接修改 SaveData.dog。
import type { SaveData } from "../save";
import {
  DOG_HOUSE_DOOR, DOG_SPAWN, DOG_WANDER_RECT, ANIMALS,
} from "../data/animals";

export type DogDir = "up" | "down" | "left" | "right";
export type DogPhase = "idle" | "wander" | "goHome" | "coming";

export interface DogWorldState {
  x: number;
  y: number;
  dir: DogDir;
  inside: boolean;
  phase: DogPhase;
  timer: number;
  targetX: number;
  targetY: number;
}

export const DOG_NIGHT_MIN = 720; // 相对 06:00 的 18:00
const DIRS: DogDir[] = ["up", "down", "left", "right"];
const PHASES: DogPhase[] = ["idle", "wander", "goHome", "coming"];

export function defaultDogState(inside = true): DogWorldState {
  return {
    x: inside ? DOG_HOUSE_DOOR.x : DOG_SPAWN.x,
    y: inside ? DOG_HOUSE_DOOR.y : DOG_SPAWN.y,
    dir: "down", inside, phase: "idle", timer: inside ? 9999 : 0.8,
    targetX: DOG_SPAWN.x, targetY: DOG_SPAWN.y,
  };
}

export function normalizeDogState(raw: any): DogWorldState {
  const d = defaultDogState();
  if (!raw || typeof raw !== "object") return d;
  const num = (v: any, fallback: number) => Number.isFinite(+v) ? +v : fallback;
  d.x = Math.max(8, Math.min(632, num(raw.x, d.x)));
  d.y = Math.max(8, Math.min(472, num(raw.y, d.y)));
  if (DIRS.includes(raw.dir)) d.dir = raw.dir;
  d.inside = !!raw.inside;
  if (PHASES.includes(raw.phase)) d.phase = raw.phase;
  d.timer = Math.max(0, Math.min(9999, num(raw.timer, 0.5)));
  d.targetX = Math.max(8, Math.min(632, num(raw.targetX, d.x)));
  d.targetY = Math.max(8, Math.min(472, num(raw.targetY, d.y)));
  return d;
}

export function ownedDog(s: SaveData) {
  return s.animals.find((a) => a.kind === "dog") || null;
}

export function dogOwned(s: SaveData): boolean {
  return !!ownedDog(s);
}

/** 刚领养：白天从门口出来，开始熟悉新家；夜晚仍直接进窝。 */
export function adoptDog(s: SaveData): void {
  s.dog = defaultDogState(false);
  s.dog.phase = "idle";
  s.dog.timer = 0.8;
}

/** 每个清晨重置：休息了一夜的小狗从窝里出来，白天自由活动。 */
export function resetDogForNewDay(s: SaveData): void {
  if (!dogOwned(s)) { s.dog = defaultDogState(true); return; }
  s.dog = defaultDogState(false);
  s.dog.phase = "idle";
  s.dog.timer = 0.9;
}

function pickWanderTarget(d: DogWorldState, rng: () => number, canStand: (x: number, y: number) => boolean) {
  const r = DOG_WANDER_RECT;
  for (let i = 0; i < 8; i++) {
    const tx = r.x0 + rng() * (r.x1 - r.x0);
    const ty = r.y0 + rng() * (r.y1 - r.y0);
    if (canStand(tx, ty)) return { tx, ty };
  }
  return null;
}

/**
 * 推进一帧。canStand 由场景层提供（农场地形/物件碰撞），纯逻辑测试可传 () => true。
 * 到 18:00 后，无论狗此前在散步还是刚进窝，目标都会切回狗窝；睡下后不再出来。
 */
export function updateDog(
  s: SaveData, dt: number, minutes: number, rng: () => number,
  canStand: (x: number, y: number) => boolean = () => true,
): void {
  if (!dogOwned(s)) return;
  const d = s.dog;
  const night = minutes >= DOG_NIGHT_MIN;
  dt = Math.max(0, Math.min(0.05, dt));

  if (d.inside) {
    if (night) { d.timer = 9999; return; }
    if (d.timer > 30) d.timer = 1.2 + rng() * 1.6;
    d.timer -= dt;
    if (d.timer > 0) return;
    // 睡醒/歇够了，自己走出狗窝
    d.inside = false; d.x = DOG_SPAWN.x; d.y = DOG_SPAWN.y;
    d.dir = "down"; d.phase = "idle"; d.timer = 0.7 + rng() * 1.4;
    d.targetX = d.x; d.targetY = d.y;
    return;
  }

  if (night) {
    if (d.phase !== "goHome") {
      d.phase = "goHome"; d.targetX = DOG_SPAWN.x; d.targetY = DOG_SPAWN.y; d.timer = 9;
    }
  }

  if (d.phase === "idle") {
    d.timer -= dt;
    if (d.timer > 0) return;
    if (!night && rng() < 0.28) {
      d.phase = "goHome"; d.targetX = DOG_SPAWN.x; d.targetY = DOG_SPAWN.y; d.timer = 8;
    } else {
      const p = pickWanderTarget(d, rng, canStand);
      if (!p) { d.timer = 0.5; return; }
      d.phase = "wander"; d.targetX = p.tx; d.targetY = p.ty;
      d.timer = 2.0 + rng() * 3.4;
      return;
    }
  }

  d.timer -= dt;
  if (d.phase === "wander" && d.timer <= 0) {
    d.phase = "idle"; d.timer = 0.3 + rng() * 0.8;
    d.targetX = d.x; d.targetY = d.y; return;
  }
  if (d.phase === "coming" && d.timer <= 0) {
    d.phase = "idle"; d.timer = 0.8; d.targetX = d.x; d.targetY = d.y; return;
  }

  const dx = d.targetX - d.x, dy = d.targetY - d.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) {
    if (d.phase === "goHome") {
      d.inside = true; d.x = DOG_HOUSE_DOOR.x; d.y = DOG_HOUSE_DOOR.y;
      d.dir = "up"; d.phase = "idle"; d.timer = night ? 9999 : 3.5 + rng() * 5.5;
    } else { d.phase = "idle"; d.timer = 0.5 + rng() * 1.4; }
    return;
  }
  const speed = d.phase === "coming" ? 54 : d.phase === "goHome" ? 38 : 25;
  const step = speed * dt;
  if (dist <= Math.max(step, d.phase === "goHome" ? 4 : 3)) {
    if (d.phase === "goHome") {
      d.inside = true; d.x = DOG_HOUSE_DOOR.x; d.y = DOG_HOUSE_DOOR.y;
      d.dir = "up"; d.phase = "idle"; d.timer = night ? 9999 : 3.5 + rng() * 5.5;
      d.targetX = d.x; d.targetY = d.y;
    } else { d.phase = "idle"; d.timer = 0.5 + rng() * 1.4; }
    return;
  }
  const nx = d.x + (dx / dist) * step, ny = d.y + (dy / dist) * step;
  let moved = false;
  if (canStand(nx, ny)) { d.x = nx; d.y = ny; moved = true; }
  else if (Math.abs(dx) > Math.abs(dy) && canStand(nx, d.y)) { d.x = nx; moved = true; }
  else if (canStand(d.x, ny)) { d.y = ny; moved = true; }
  if (!moved) {
    if (d.phase !== "goHome") {
      d.phase = "idle"; d.timer = 0.4 + rng() * 0.6; d.targetX = d.x; d.targetY = d.y;
    } else {
      // 被地形卡住时先在原地等一帧再继续，不能放弃回家。
      d.timer = Math.max(d.timer, 0.25);
    }
    return;
  }
  if (Math.abs(dx) > Math.abs(dy)) d.dir = dx > 0 ? "right" : "left";
  else d.dir = dy > 0 ? "down" : "up";
}

/**
 * 摇响狗窝的呼叫铃：白天的狗会从窝里跑出来、跑到主人身边；
 * 夜里不打扰它睡觉（返回 night，由界面提示“天黑了，已经回窝睡觉”）。
 */
export function callDog(
  s: SaveData, px: number, py: number, minutes: number,
  canStand: (x: number, y: number) => boolean = () => true,
): { ok: boolean; reason?: "none" | "night"; name?: string } {
  const dog = ownedDog(s);
  if (!dog) return { ok: false, reason: "none" };
  if (minutes >= DOG_NIGHT_MIN) return { ok: false, reason: "night", name: dog.name };
  const d = s.dog;
  if (d.inside) {
    d.inside = false; d.x = DOG_SPAWN.x; d.y = DOG_SPAWN.y; d.dir = "down";
  }
  const candidates: [number, number][] = [
    [px, py + 11], [px + 13, py + 10], [px - 13, py + 10],
    [px, py + 17], [px + 18, py], [px - 18, py],
  ];
  let target: [number, number] | null = null;
  for (const [x, y] of candidates) {
    const cx = Math.max(16, Math.min(624, x)), cy = Math.max(16, Math.min(464, y));
    if (canStand(cx, cy)) { target = [cx, cy]; break; }
  }
  if (!target) target = [DOG_SPAWN.x, DOG_SPAWN.y];
  d.phase = "coming"; d.targetX = target[0]; d.targetY = target[1]; d.timer = 9;
  return { ok: true, name: dog.name };
}

/** 给界面显示的小狗名字（未领养时用物种名） */
export function dogDisplayName(s: SaveData): string {
  return ownedDog(s)?.name || ANIMALS.dog.label;
}
