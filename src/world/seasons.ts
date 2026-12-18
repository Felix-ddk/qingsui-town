// v0.10.0 四季地图视觉：按季节选择地砖 / 水面（冰面）/ 树木灌木精灵，以及室外季节氛围粒子。
import type { SeasonId } from "../data/crops";

/** 地面 / 水面图块按季节换皮；非室外地图 season 传 null 时沿用原版图块 */
const SP: Record<SeasonId, string> = { spring: "sp", summer: "su", autumn: "au", winter: "wi" };

export function tileSpriteFor(ch: string, hash: number, season: SeasonId | null, waterFrame: number, iceFrame: number): string | null {
  if (ch === ".") return season ? `g_${SP[season]}${hash % 6}` : `g${hash % 6}`;
  if (ch === "T") return season ? `gd_${SP[season]}${hash % 2}` : `gd${hash % 2}`;
  if (ch === "p") {
    if (season === "autumn") return `path_au${hash % 4}`;
    if (season === "winter") return `path_wi${hash % 4}`;
    return `path${hash % 4}`;
  }
  if (ch === "s") {
    if (season === "autumn") return `sand_au${hash % 2}`;
    if (season === "winter") return `sand_wi${hash % 2}`;
    return `sand${hash % 2}`;
  }
  if (ch === "w") {
    if (season === "winter") return `ice${iceFrame}`;
    return `water${waterFrame}`;
  }
  return null;
}

const SEASON_OBJ: Record<string, string> = {
  tree_big: "tree_big", tree_small: "tree_small", bush: "bush", bush_b: "bush_b",
};

/** 室外树木 / 灌木按季节换季相（夏沿用原版常绿）；其它物件原样返回 */
export function seasonObjSprite(spr: string, season: SeasonId | null): string {
  if (!season || season === "summer") return spr;
  if (!SEASON_OBJ[spr]) return spr;
  if (season === "spring") return `${spr}_sp`;
  if (season === "autumn") return `${spr}_au`;
  return `${spr}_wi`;
}

/** 冬季雪会把地面上的小野花盖住（仅隐藏 deco_f* 贴花） */
export function seasonDecoHidden(spr: string, season: SeasonId | null): boolean {
  return season === "winter" && spr.startsWith("deco_f");
}
