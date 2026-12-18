# -*- coding: utf-8 -*-
"""v0.11.0 美术增量：
- 男主角（pm_*）行走 / 眨眼 / 挥工具帧；
- 8 位新镇民（阿岚 / 石青 / 米露 / 小葵 / 柳先生 / 桂姨 / 大川 / 小豆）行走帧与 26×26 立绘；
- 居民住宅新外墙（house_d / house_e）；
- 农舍升级外墙：二楼小屋（house_lv3）/ 别墅（house_lv4）；
- 鸡舍 / 畜棚扩大后的外墙（coop_lv2/3、barn_lv2/3）；
- 赛马节纪念品「鎏金蹄铁」图标。
配色沿用方案 A「暖阳」。"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc
import numpy as np
import up_chars as UC
import up_m6 as UM
import up_buildings as UB
import up_animals as UA

P = PAL_A
OUT = hexc(P["out"]); OUT2 = hexc(P["out2"])
WALL = [hexc(c) for c in P["wall"]]
WOOD = [hexc(c) for c in P["wood"]]
DIRT = [hexc(c) for c in P["dirt"]]
STONE = [hexc(c) for c in ("#5a5148", "#8a8074", "#b3a898", "#d6cdbc")]
ROOF_T = [hexc(c) for c in P["roof"]]
GOLD = hexc(P["misc"]["gold"]); GOLD_D = hexc(P["misc"]["gold_d"]); GOLD_L = (255, 246, 196)
RED = hexc(P["misc"]["red"]); RED_HI = hexc(P["misc"]["red_hi"])
GLASS = hexc(P["misc"]["glass"]); GLASS_HI = hexc(P["misc"]["glass_hi"])
WHITE = (255, 252, 240); CREAM = (247, 240, 222); CREAM_LO = (214, 198, 168)

ROOF_VILLA = [hexc(c) for c in ("#2f5460", "#3f6f7c", "#578b98", "#7fb0ba", "#aed4da")]
ROOF_STRAW = ["#fbe9a8", "#e8c96a", "#c9a548"]
SHOE_B = UC.SHOE_B


def mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


# =====================================================================
# 1. 男主角（短发、蓝绿工装外套，无草帽）
# =====================================================================
PM_HEAD = [
    "................",
    "................",
    "....oooooooo....",
    "...oHhhhhhhHo...",
    "..oHhhhHHhhhho..",
    "..oHhhhhhhhhho..",
]


def _pm_pal():
    UC.CFG["player_m"] = UC._cfg(
        ROOF_STRAW, ("#6b4326", "#4a2e18"), ("#f2c79e", "#d19a72"),
        ("#f7f1df", "#d8cfb4"), ("#3f7f96", "#5aa2ba", "#2c5d70"),
        SHOE_B, "#f2d06a", "#eaa083")


def build_male_player():
    _pm_pal()
    out = {}
    for i in range(3):
        rows = UC._compose(PM_HEAD + UC.FACE + [UC.NECK] + UC.BODY_MALE[:8] + UC.LEGS[i])
        cv = Cv(16, 24); UC._put(cv, rows, "player_m")
        out[f"pm_down_{i}"] = cv
        rows = UC._compose(PM_HEAD + UC.FACE_SIDE + [UC.NECK_SIDE] + UC.BODY_SIDE + UC.LEGS_SIDE[i])
        cv = Cv(16, 24); UC._put(cv, rows, "player_m")
        out[f"pm_left_{i}"] = cv
        rows = UC._compose(PM_HEAD + UC.FACE_BACK + [UC.NECK] + UC.BODY_BACK[:8] + UC.LEGS[i])
        cv = Cv(16, 24); UC._put(cv, rows, "player_m")
        out[f"pm_up_{i}"] = cv
    # 待机眨眼
    for dirn, base, pat in (
        ("down", UC._compose(PM_HEAD + UC.FACE + [UC.NECK] + UC.BODY_MALE[:8] + UC.LEGS[0]), UC._blink_patches("down")),
        ("left", UC._compose(PM_HEAD + UC.FACE_SIDE + [UC.NECK_SIDE] + UC.BODY_SIDE + UC.LEGS_SIDE[0]), UC._blink_patches("left")),
    ):
        rows = UC._patched_rows(base, pat)
        cv = Cv(16, 24); UC._put(cv, rows, "player_m")
        out[f"pm_{dirn}_blink"] = cv
    # 挥工具 3 帧 × 3 向
    for f in range(3):
        leg = UC.LEGS[0 if f == 0 else 1 if f == 1 else 2]
        rows = UC._compose(PM_HEAD + UC.FACE + [UC.NECK] + UC.BODY_MALE[:8] + leg)
        out[f"pm_down_sw{f}"] = UC._swing_cv(rows, UC.SWING_ARMS["down"][f], "player_m")
        rows = UC._compose(PM_HEAD + UC.FACE_SIDE + [UC.NECK_SIDE] + UC.BODY_SIDE + leg)
        out[f"pm_left_sw{f}"] = UC._swing_cv(rows, UC.SWING_ARMS["left"][f], "player_m")
        rows = UC._compose(PM_HEAD + UC.FACE_BACK + [UC.NECK] + UC.BODY_BACK[:8] + leg)
        out[f"pm_up_sw{f}"] = UC._swing_cv(rows, UC.SWING_ARMS["up"][f], "player_m")
    return out


# =====================================================================
# 2. 新镇民行走帧
# =====================================================================
def _new_cfgs():
    c = UC._cfg
    UC.CFG.update({
        "lan": c(("#3f7a63", "#2f5a4a", "#1f3e34"), ("#7a5638", "#5a3e2a"), ("#f2c79e", "#d19a72"),
                  ("#f7f1df", "#d8cfb4"), ("#4e8f82", "#68b0a0", "#34675c"),
                  SHOE_B, "#f2d06a", "#eaa083"),
        "shi": c(("#8a7a90", "#6a5c70", "#4a3e50"), ("#5a4632", "#3e2e20"), ("#f0c49a", "#cc9670"),
                 ("#f4efe0", "#d6cdb8"), ("#7a5a86", "#9a78a8", "#5a4064"),
                 SHOE_B, "#d9b04c", "#e39a7c"),
        "milu": c(("#f7f1df", "#e2d4b4", "#bfb08c"), ("#c98a4a", "#9a6230"), ("#f8cfa6", "#d8a480"),
                  ("#fff8ea", "#e6d8bc"), ("#e6a15c", "#f5bd7e", "#b8763c"),
                  SHOE_B, "#f2d06a", "#f29a90", ribbon="#e06a50"),
        "kui": c(("#d9644c", "#b34c38", "#8a3428"), ("#6b4a2f", "#4c3320"), ("#f6d0ac", "#d4a17e"),
                 ("#fbf1dc", "#e0c9a4"), ("#5f8f6a", "#7fb08a", "#3f6a4c"),
                 SHOE_B, "#f2c94c", "#f2a8a0", ribbon="#5f8f6a"),
        "liu": c(("#5a6a8a", "#3f4c66", "#2a3348"), ("#4a3a2e", "#33261c"), ("#f3caa0", "#d29c74"),
                 ("#f8f4e8", "#dcd2b8"), ("#4a6a8a", "#6486a8", "#334e6c"),
                 SHOE_B, "#c9a24c", "#e39a7c"),
        "gui": c(("#c97a8a", "#a85a6a", "#7a3e4c"), ("#5a4436", "#3f3028"), ("#f4cda8", "#d2a07c"),
                 ("#fbf1dc", "#e0c9a4"), ("#b85c6a", "#d9808e", "#8a3e4a"),
                 SHOE_B, "#f2d06a", "#f29a94", ribbon="#f2d06a"),
        "chuan": c(ROOF_STRAW, ("#5a4030", "#3e2a1e"), ("#e8b082", "#c48c5c"),
                   ("#f2eee0", "#cfc8b4"), ("#49627e", "#64809c", "#30465e"),
                   SHOE_B, "#f2c94c", "#dd9a72", beard="#d8cbb8"),
        "dou": c(("#d9644c", "#b34c38", "#8a3428"), ("#5a3e2a", "#3e2a1a"), ("#f8d0aa", "#d8a480"),
                 ("#fbe7a8", "#e6cc84"), ("#e08a8a", "#f5a8a8", "#b86060"),
                 ("#e8e2d6", "#c9c0ae"), "#f2d06a", "#f4a49c", ribbon="#f08a8a"),
    })


NEW_SPECS = {
    "lan": dict(kind="male", head=UC.HEAD_CAP, body=UC.BODY_MALE,
                adds=[(12, 1, "H"), (12, 14, "H")],
                patches_front=[(14, 7, "t"), (14, 8, "t"), (14, 9, "t")]),
    "shi": dict(kind="male", head=UC.HEAD_HAIR, body=UC.BODY_MALE,
                adds=[(y, 1, "h") for y in range(8, 12)] + [(y, 14, "h") for y in range(8, 12)] +
                     [(12, 1, "H"), (12, 14, "H"), (14, 8, "t")]),
    "milu": dict(kind="female", head=UC.HEAD_BUN, body=UC.BODY_FEMALE,
                 adds=[(1, 6, "r"), (1, 9, "r"), (6, 1, "r"), (6, 14, "r"), (12, 14, "H")],
                 patches_front=[(14, 4, "W"), (14, 11, "W")]),
    "kui": dict(kind="female", head=UC.HEAD_CAP, body=UC.BODY_FEMALE,
                adds=[(y, 1, "h") for y in range(6, 14)] + [(y, 14, "h") for y in range(6, 14)] +
                     [(13, 1, "H"), (13, 14, "H"), (6, 6, "r")],
                patches_side=[(7, 1, "h"), (8, 1, "h"), (9, 1, "h"), (10, 1, "h"), (11, 1, "h"), (12, 1, "h"), (13, 1, "h")]),
    "liu": dict(kind="male", head=UC.HEAD_HAIR, body=UC.BODY_APRON,
                adds=[(y, 1, "h") for y in range(8, 12)] + [(y, 14, "h") for y in range(8, 12)] +
                     [(12, 1, "H"), (12, 14, "H")],
                patches_front=[(9, 3, "H"), (9, 12, "H"), (14, 8, "t"), (14, 9, "t")]),
    "gui": dict(kind="female", head=UC.HEAD_BUN, body=UC.BODY_FEMALE,
                adds=[(1, 6, "r"), (1, 9, "r"), (12, 14, "H")],
                patches_front=[(14, 4, "W"), (14, 5, "W"), (14, 10, "W"), (14, 11, "W")]),
    "chuan": dict(kind="male", head=UC.HEAD_STRAW, body=UC.BODY_MALE,
                  adds=[(12, 1, "H"), (12, 14, "H")],
                  patches_front=[(10, 5, "f"), (10, 6, "f"), (10, 9, "f"), (10, 10, "f")],
                  adds_front=[(11, 4, "f"), (11, 5, "f"), (11, 10, "f"), (11, 11, "f"),
                              (12, 5, "f"), (12, 6, "f"), (12, 9, "f"), (12, 10, "f")]),
}


def _walk_frame(spec, direction, step, name):
    rows = UC._npc_walk_rows(spec, direction, step)
    g = [list(r) for r in rows]
    for (y, x, ch) in spec.get("adds", []):
        if 0 <= y < 24 and 0 <= x < 16:
            g[y][x] = ch
    if direction == "down":
        for (y, x, ch) in spec.get("adds_front", []):
            if 0 <= y < 24 and 0 <= x < 16:
                g[y][x] = ch
    patches = []
    if direction == "down":
        patches += spec.get("patches_front", []) + spec.get("patches_all", [])
    elif direction == "side":
        patches += spec.get("patches_side", []) + spec.get("patches_all", [])
    else:
        patches += spec.get("patches_back", []) + spec.get("patches_all", [])
    for (y, x, ch) in patches:
        g[y][x] = ch
    cv = Cv(16, 24)
    UC._put(cv, ["".join(r) for r in g], name)
    return cv


def _kid_rows():
    # 沿用《小满》的矮版型，换成小豆的配色
    kid_head = [
        "................",
        "................",
        "....oooooooo....",
        "...oCCCCCCCCo...",
        "..oCCCccCCCCCCo.",
        "..oCCccccccccCo.",
        "..oCCCCCCCCCCo..",
        "..oBBBBBBBBBBo..",
    ]
    kid_tail_upper = [
        UC.R("wwwwwwww", 3),
        UC.R("WwgGGGGgWw"),
        UC.R("sWggggggWs"),
        UC.R("ggddttddgg"),
        UC.R("ggggoogggg"),
        UC.R("GgggooGggg"),
    ]
    return kid_head + UC.FACE + [UC.NECK] + kid_tail_upper


def build_new_npcs():
    _new_cfgs()
    out = {}
    for name, spec in NEW_SPECS.items():
        out[f"npc_{name}"] = _walk_frame(spec, "down", 0, name)
        for step in (1, 2):
            out[f"npc_{name}_d{step}"] = _walk_frame(spec, "down", step, name)
        for direction, key in (("up", "u"), ("side", "s")):
            for step in (0, 1, 2):
                out[f"npc_{name}_{key}{step}"] = _walk_frame(spec, direction, step, name)
    # 小豆（矮版型，只画正面站立 + 正面行走 2 帧；背面/侧面由引擎回退）
    rows = _kid_rows()
    for step, key in ((0, "npc_dou"), (1, "npc_dou_d1"), (2, "npc_dou_d2")):
        r2 = UC._compose(rows + UC.KID_WALK[step])
        cv = Cv(16, 24); UC._put(cv, r2, "dou")
        out[key] = cv
    return out


# =====================================================================
# 3. 新镇民 26×26 立绘
# =====================================================================
NEW_PORTRAITS = {
    "lan": dict(hat="cap", hatc=("#3f7a63", "#2f5a4a", "#1f3e34"), hair=("#7a5638", "#5a3e2a"), skin=("#f2c79e", "#d19a72"),
                shirt=("#f7f1df", "#d8cfb4"), cloth=("#4e8f82", "#68b0a0", "#34675c"), accent="#f2d06a", blush="#eaa083", extra="apron"),
    "shi": dict(hat="hair", hair=("#5a4632", "#3e2e20"), skin=("#f0c49a", "#cc9670"), shirt=("#f4efe0", "#d6cdb8"),
                cloth=("#7a5a86", "#9a78a8", "#5a4064"), accent="#d9b04c", blush="#e39a7c", extra="coat"),
    "milu": dict(hat="bun", hair=("#c98a4a", "#9a6230"), skin=("#f8cfa6", "#d8a480"), shirt=("#fff8ea", "#e6d8bc"),
                 cloth=("#e6a15c", "#f5bd7e", "#b8763c"), accent="#f2d06a", blush="#f29a90", extra="apron", ribbon="#e06a50"),
    "kui": dict(hat="cap", hatc=("#d9644c", "#b34c38", "#8a3428"), hair=("#6b4a2f", "#4c3320"), skin=("#f6d0ac", "#d4a17e"),
                shirt=("#fbf1dc", "#e0c9a4"), cloth=("#5f8f6a", "#7fb08a", "#3f6a4c"), accent="#f2c94c", blush="#f2a8a0",
                extra="long", ribbon="#5f8f6a"),
    "liu": dict(hat="cap", hatc=("#5a6a8a", "#3f4c66", "#2a3348"), hair=("#4a3a2e", "#33261c"), skin=("#f3caa0", "#d29c74"),
                shirt=("#f8f4e8", "#dcd2b8"), cloth=("#4a6a8a", "#6486a8", "#334e6c"), accent="#c9a24c", blush="#e39a7c", extra="coat"),
    "gui": dict(hat="bun", hair=("#5a4436", "#3f3028"), skin=("#f4cda8", "#d2a07c"), shirt=("#fbf1dc", "#e0c9a4"),
                cloth=("#b85c6a", "#d9808e", "#8a3e4a"), accent="#f2d06a", blush="#f29a94", extra="apron", ribbon="#f2d06a"),
    "chuan": dict(hat="straw", hair=("#5a4030", "#3e2a1e"), skin=("#e8b082", "#c48c5c"), shirt=("#f2eee0", "#cfc8b4"),
                  cloth=("#49627e", "#64809c", "#30465e"), accent="#f2c94c", blush="#dd9a72", beard="#d8cbb8", extra="beard", old=True),
    "dou": dict(hat="cap", hatc=("#d9644c", "#b34c38", "#8a3428"), hair=("#5a3e2a", "#3e2a1a"), skin=("#f8d0aa", "#d8a480"),
                shirt=("#fbe7a8", "#e6cc84"), cloth=("#e08a8a", "#f5a8a8", "#b86060"), accent="#f2d06a", blush="#f4a49c", extra="kid"),
}


def build_new_portraits():
    out = {}
    for vid, st in NEW_PORTRAITS.items():
        cv = Cv(26, 26)
        UM.draw_portrait_m6(cv, 0, 0, st)
        out["portrait_" + vid] = cv
    return out


# =====================================================================
# 4. 建筑绘制小工具
# =====================================================================
def _shadow(cv, cx, cy, rx, ry, a=52, y0=0):
    UA.soft_shadow(cv, cx, cy, rx, ry, a=a, y0=y0)


def trap_roof(cv, y0, y1, xlt, xrt, xlb, xrb, ro, row_h=5, width=8, out=OUT):
    """梯形瓦屋顶：左受光右背光 + 错缝瓦列 + 瓦沿暗边"""
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, (y1 - y0))
        xl = xlt + (xlb - xlt) * t; xr = xrt + (xrb - xrt) * t
        cv.hline(int(round(xl)) - 1, y, int(round(xr)) - int(round(xl)) + 3, out)
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, (y1 - y0))
        xl = xlt + (xlb - xlt) * t; xr = xrt + (xrb - xrt) * t
        for x in range(int(round(xl)), int(round(xr)) + 1):
            f = (x - xl) / max(1.0, xr - xl)
            lit = f < 0.46
            base = ro[2] if lit else ro[1]
            if 0.40 <= f < 0.52 and (x + y) % 2 == 0:
                base = ro[2] if not lit else ro[1]
            row = (y - y0) // row_h; ry = (y - y0) % row_h
            tx = (x + (row % 2) * (width // 2)) % width
            if ry == row_h - 1:
                base = ro[0]
            elif ry == 0 and tx < width // 2 + 1:
                base = ro[3] if lit else ro[2]
            elif ry == row_h - 2 and tx == width // 2 - 1:
                base = ro[0]
            elif f < 0.10:
                base = ro[3] if lit else ro[2]
            elif f > 0.90:
                base = ro[0] if lit else ro[1]
            cv.px(x, y, base)


def _wall(cv, x0, y0, w, h, wa):
    cv.rect(x0 - 1, y0 - 1, w + 2, h + 2, OUT)
    cv.rect(x0, y0, w, h, wa[2])
    cv.rect(x0, y0, w, 2, wa[1])
    cv.vline(x0, y0, h, wa[3]); cv.vline(x0 + w - 1, y0, h, wa[1])
    for yy in range(y0 + 3, y0 + h - 2):
        for xx in range(x0 + 2, x0 + w - 2):
            if (xx * 7 + yy * 13) % 23 == 0:
                cv.px(xx, yy, mix(wa[2], wa[3], 0.5))


def _win(cv, wx, wy, ww, wh, flower=False, ro=None, tray=True):
    ro = ro or ROOF_T
    cv.rect(wx - 1, wy - 1, ww + 2, wh + 2, OUT)
    cv.rect(wx, wy, ww, wh, WOOD[1])
    cv.hline(wx, wy, ww, WOOD[3]); cv.vline(wx, wy, wh, WOOD[2])
    cv.hline(wx, wy + wh - 1, ww, WOOD[0]); cv.vline(wx + ww - 1, wy, wh, WOOD[0])
    gx, gy, gw, gh = wx + 3, wy + 3, ww - 6, wh - 6
    cv.rect(gx - 1, gy - 1, gw + 2, gh + 2, OUT)
    for yy in range(gh):
        t = yy / max(1, gh - 1)
        c = mix(GLASS_HI, GLASS, min(1.0, t * 2.1)) if t < 0.5 else mix(GLASS, mix(GLASS, (60, 100, 130), 0.5), (t - 0.5) * 2.0)
        cv.hline(gx, gy + yy, gw, c)
    for (x0, y0, ln) in ((gx + 2, gy + 2, 4), (gx + gw - 6, gy + gh - 6, 3)):
        for k in range(min(ln, gw - 2, gh - 2)):
            cv.px(x0 + k, y0 + k, (255, 255, 255))
    cv.vline(gx + gw // 2, gy, gh, WOOD[0])
    cv.hline(gx, gy + gh // 2, gw, WOOD[0])
    if tray:
        cv.rect(wx - 2, wy + wh, ww + 4, 3, OUT)
        cv.rect(wx - 1, wy + wh, ww + 2, 2, WOOD[2]); cv.hline(wx - 1, wy + wh, ww + 2, WOOD[3]); cv.hline(wx - 1, wy + wh + 1, ww + 2, WOOD[1])
    if flower:
        fx, fy = wx, wy + wh + 4
        cv.rect(fx, fy, ww, 7, OUT)
        cv.rect(fx + 1, fy + 1, ww - 2, 5, WOOD[1]); cv.hline(fx + 1, fy + 1, ww - 2, WOOD[2]); cv.hline(fx + 1, fy + 5, ww - 2, WOOD[0])
        for i, xx in enumerate(range(fx + 2, fx + ww - 2, 4)):
            col = hexc(["#f2a0b4", "#f6d86a", "#e8846a"][i % 3])
            cv.rect(xx, fy - 2, 2, 3, hexc(P["leaf"][2])); cv.px(xx, fy - 3, hexc(P["leaf"][3])); cv.px(xx + 1, fy - 3, hexc(P["leaf"][3]))
            cv.px(xx, fy - 4, col); cv.px(xx + 1, fy - 4, col); cv.px(xx + 1, fy - 5, mix(col, WHITE, 0.4))


def _door(cv, dx, dy, dw, dh, door_col=WOOD[1], plate=True, ro=None):
    ro = ro or ROOF_T
    cv.rect(dx - 2, dy - 3, dw + 4, dh + 3, OUT)
    cv.rect(dx - 1, dy - 2, dw + 2, dh + 2, WOOD[2])
    cv.hline(dx - 1, dy - 2, dw + 2, WOOD[3]); cv.vline(dx - 1, dy - 2, dh + 2, WOOD[3])
    cv.rect(dx, dy, dw, dh, OUT)
    cv.rect(dx + 1, dy + 1, dw - 2, dh - 1, door_col)
    cv.rect(dx + 1, dy + 1, dw - 2, 2, mix(door_col, WHITE, 0.25))
    cv.rect(dx + 3, dy + 4, dw - 6, 8, OUT); cv.rect(dx + 4, dy + 5, dw - 8, 6, GLASS); cv.rect(dx + 4, dy + 5, dw - 8, 2, GLASS_HI)
    cv.vline(dx + dw // 2, dy + 5, 6, WOOD[0]); cv.hline(dx + 4, dy + 8, dw - 8, WOOD[0])
    cv.rect(dx + 3, dy + 15, dw - 6, dh - 18, OUT); cv.rect(dx + 4, dy + 16, dw - 8, dh - 20, mix(door_col, WHITE, 0.12))
    cv.rect(dx + dw - 5, dy + dh // 2 - 1, 2, 4, GOLD); cv.px(dx + dw - 5, dy + dh // 2 - 1, GOLD_L)


def _steps(cv, x0, x1, H, sh=6):
    y0 = H - 8
    cv.rect(x0, y0, x1 - x0, sh, OUT)
    cv.rect(x0 + 1, y0, x1 - x0 - 2, sh - 2, DIRT[1])
    cv.hline(x0 + 1, y0, x1 - x0 - 2, DIRT[3]); cv.hline(x0 + 1, y0 + 1, x1 - x0 - 2, DIRT[2])
    for xx in range(x0 + 4, x1 - 2, 7):
        cv.vline(xx, y0 + 2, sh - 4, DIRT[0])
    cv.hline(x0 + 1, y0 + sh - 2, x1 - x0 - 2, DIRT[0])


# =====================================================================
# 5. 居民住宅新外墙（复用 draw_house_new）
# =====================================================================
def build_new_houses():
    return {
        "house_d": UB.draw_house_new(["#7a4a6a", "#9a5c84", "#b9749e", "#d48fb8", "#eab4d2"], UB.WALL),
        "house_e": UB.draw_house_new(["#3f5f80", "#547aa0", "#6e95bc", "#8fb4d6", "#b6d4ec"], UB.WALL),
    }


# =====================================================================
# 6. 农舍 Lv3：二楼小屋（108×124，底部台阶与门的位置和 Lv1/2 对齐）
# =====================================================================
def draw_house_lv3():
    W, H = 108, 124
    cv = Cv(W, H)
    ro = ROOF_T; wa = WALL
    _shadow(cv, 56, H - 4, 50, 4.6, a=48, y0=H - 6)
    _shadow(cv, 55, H - 5, 41, 2.6, a=34, y0=H - 6)

    # 烟囱
    cv.rect(78, 4, 13, 26, OUT); cv.rect(79, 5, 11, 24, (168, 98, 66))
    for yy in range(9, 29, 4):
        cv.hline(79, yy, 11, (122, 66, 44))
    cv.vline(79, 5, 24, (198, 122, 88)); cv.rect(77, 2, 15, 4, OUT); cv.rect(78, 3, 13, 2, (206, 132, 96))
    for (sx, sy, r, al) in ((84, 0, 3.0, 170), (78, -2, 2.0, 130)):
        UA.alpha_ellipse(cv, sx, sy, r, r * 0.85, (244, 240, 232), al)

    # 二层墙体（比一层窄一圈）
    _wall(cv, 25, 40, 66, 22, wa)
    # 二层山墙屋顶
    trap_roof(cv, 12, 40, 48, 68, 20, 96, ro, row_h=5, width=8)
    # 屋脊压条
    cv.rect(46, 9, 24, 5, OUT); cv.rect(47, 10, 22, 3, ro[2]); cv.hline(47, 10, 22, ro[4]); cv.hline(47, 12, 22, ro[0])
    cv.rect(44, 7, 4, 8, OUT); cv.rect(45, 8, 2, 6, ro[2]); cv.rect(67, 7, 4, 8, OUT); cv.rect(68, 8, 2, 6, ro[2])
    # 二层两扇窗
    _win(cv, 32, 44, 18, 14, ro=ro, tray=True)
    _win(cv, 72, 44, 18, 14, ro=ro, tray=True)
    # 小阳台栏杆（横跨二层正面）
    cv.rect(26, 58, 64, 3, OUT); cv.rect(27, 59, 62, 1, WOOD[3])
    for xx in range(28, 90, 5):
        cv.vline(xx, 56, 4, WOOD[1]); cv.px(xx, 56, WOOD[3])
    cv.rect(26, 60, 64, 2, OUT)

    # 一层墙体
    _wall(cv, 20, 64, 80, 50, wa)
    # 转角木柱
    for colx in (20, 96):
        cv.rect(colx, 64, 4, 42, WOOD[1]); cv.vline(colx, 64, 42, WOOD[2]); cv.vline(colx + 3, 64, 42, WOOD[0])
        cv.rect(colx - 1, 64, 6, 2, OUT); cv.hline(colx, 66, 4, WOOD[3])
    # 墙脚石墩
    cv.rect(19, H - 14, 82, 8, OUT); cv.rect(20, H - 13, 80, 6, DIRT[1]); cv.hline(20, H - 13, 80, DIRT[3])
    for i, xx in enumerate(range(20, 100, 9)):
        cv.vline(xx, H - 12, 5, DIRT[0])
    cv.hline(20, H - 8, 80, DIRT[0])

    # 一层窗
    _win(cv, 24, 78, 24, 24, flower=True, ro=ro)
    _win(cv, 76, 78, 22, 24, flower=True, ro=ro)
    # 门
    dx, dy, dw, dh = 44, 78, 20, 36
    _door(cv, dx, dy, dw, dh, WOOD[1], ro=ro)
    # 门楣上的小廊檐
    trap_roof(cv, 70, 77, 38, 70, 33, 75, ro, row_h=4, width=8)
    cv.rect(32, 77, 44, 2, OUT)
    # 门牌小灯
    cv.rect(70, 78, 4, 5, OUT); cv.rect(71, 79, 2, 3, GOLD_L); cv.px(71, 78, GOLD)
    # 石阶
    _steps(cv, 42, 66, H)
    return cv


# =====================================================================
# 7. 农舍 Lv4：别墅（112×130，蓝灰坡顶 + 白柱门廊 + 阳台 + 花坛）
# =====================================================================
def draw_house_lv4():
    W, H = 112, 130
    cv = Cv(W, H)
    ro = ROOF_VILLA
    wa = [(250, 244, 228), (238, 228, 206), (251, 246, 232), (222, 208, 180)]
    cream_w = [(232, 220, 196), (248, 242, 226), (255, 252, 240), (208, 192, 160)]
    _shadow(cv, 56, H - 4, 54, 5.0, a=52, y0=H - 6)
    _shadow(cv, 55, H - 5, 44, 2.8, a=36, y0=H - 6)

    # 老虎窗 + 屋顶主体（四坡大屋顶）
    trap_roof(cv, 6, 34, 50, 66, 16, 100, ro, row_h=5, width=8)
    # 屋脊与两端翘角
    cv.rect(48, 4, 20, 5, OUT); cv.rect(49, 5, 18, 3, ro[2]); cv.hline(49, 5, 18, ro[4]); cv.hline(49, 7, 18, ro[0])
    cv.rect(45, 2, 4, 8, OUT); cv.rect(46, 3, 2, 6, GOLD); cv.px(46, 3, GOLD_L)
    cv.rect(67, 2, 4, 8, OUT); cv.rect(68, 3, 2, 6, GOLD); cv.px(68, 3, GOLD_L)
    # 屋顶老虎窗
    trap_roof(cv, 20, 32, 50, 62, 44, 68, ro, row_h=4, width=6)
    cv.rect(50, 28, 12, 8, OUT); cv.rect(51, 29, 10, 6, WOOD[1]); cv.rect(52, 30, 8, 4, GLASS); cv.rect(52, 30, 8, 2, GLASS_HI)
    cv.vline(56, 30, 4, WOOD[0])
    # 檐口
    cv.rect(15, 33, 86, 4, OUT); cv.rect(16, 33, 84, 2, ro[2]); cv.hline(16, 33, 84, ro[4]); cv.hline(15, 36, 86, OUT)

    # 二层墙体
    _wall(cv, 18, 38, 80, 40, wa)
    # 二层长窗
    _win(cv, 24, 44, 20, 18, ro=ro)
    _win(cv, 72, 44, 20, 18, ro=ro)
    # 中间法式阳台门
    cv.rect(50, 42, 16, 26, OUT); cv.rect(51, 43, 14, 24, WOOD[1]); cv.rect(53, 45, 10, 12, GLASS); cv.rect(53, 45, 10, 5, GLASS_HI)
    cv.vline(58, 45, 12, WOOD[0]); cv.hline(53, 51, 10, WOOD[0]); cv.rect(53, 59, 10, 7, WOOD[2]); cv.hline(54, 61, 8, WOOD[0])
    cv.px(64, 56, GOLD)
    # 阳台栏杆 + 白色扶手
    cv.rect(42, 62, 32, 8, OUT); cv.rect(43, 63, 30, 6, WOOD[3])
    for xx in range(45, 72, 4):
        cv.vline(xx, 64, 5, WOOD[0]); cv.px(xx, 63, WHITE)
    cv.rect(41, 61, 34, 2, OUT); cv.rect(42, 61, 32, 1, WHITE); cv.rect(42, 69, 32, 2, OUT)

    # 一层墙体（奶油白）
    _wall(cv, 14, 76, 88, 44, cream_w)
    # 一层腰线
    cv.rect(13, 74, 90, 4, OUT); cv.rect(14, 75, 88, 2, wa[2]); cv.hline(14, 75, 88, WHITE); cv.hline(14, 77, 88, wa[3])
    # 一层大窗
    _win(cv, 20, 86, 22, 22, flower=True, ro=ro)
    _win(cv, 74, 86, 22, 22, flower=True, ro=ro)
    # 门廊：两根白柱 + 三角山花
    for colx in (40, 76):
        cv.rect(colx - 2, 80, 8, 38, OUT); cv.rect(colx, 82, 4, 34, WHITE)
        cv.vline(colx, 82, 34, CREAM); cv.vline(colx + 3, 82, 34, CREAM_LO)
        cv.rect(colx - 3, 80, 10, 3, OUT); cv.rect(colx - 1, 81, 6, 1, WHITE)
        cv.rect(colx - 3, H - 15, 10, 3, OUT); cv.rect(colx - 1, H - 15, 6, 1, CREAM)
    # 三角山花
    for y in range(68, 80):
        t = (y - 68) / 12.0
        xl = 60 - 24 * t; xr = 60 + 24 * t
        cv.hline(int(round(xl)) - 1, y, int(round(xr)) - int(round(xl)) + 3, OUT)
    for y in range(69, 80):
        t = (y - 68) / 12.0
        xl = 60 - 23 * t; xr = 60 + 23 * t
        for x in range(int(round(xl)), int(round(xr)) + 1):
            cv.px(x, y, CREAM if y % 2 else WHITE)
    cv.rect(56, 72, 8, 6, OUT); cv.rect(57, 73, 6, 4, ro[2]); cv.px(58, 74, GOLD_L); cv.px(61, 75, GOLD)
    # 大门（双开）
    dx, dy, dw, dh = 48, 86, 24, 34
    _door(cv, dx, dy, dw, dh, WOOD[2], ro=ro)
    cv.vline(dx + dw // 2, dy + 1, dh - 1, WOOD[0]); cv.vline(dx + dw // 2 + 1, dy + 1, dh - 1, WOOD[2])
    cv.rect(dx + 3, dy + 16, 6, 12, OUT); cv.rect(dx + 4, dy + 17, 4, 10, WOOD[1]); cv.rect(dx + dw - 9, dy + 16, 6, 12, OUT); cv.rect(dx + dw - 8, dy + 17, 4, 10, WOOD[1])
    # 门口两侧花槽 + 地灯
    for px in (17, 88):
        cv.rect(px, 112, 8, 8, OUT); cv.rect(px + 1, 113, 6, 6, hexc(P["roof"][2])); cv.hline(px + 1, 113, 6, hexc(P["roof"][4]))
        for (ox, oy, c) in ((2, -3, "#f2a0b4"), (5, -2, "#f6d86a"), (3, -5, "#e8846a")):
            cv.rect(px + ox, 112 + oy, 2, 3, hexc(P["leaf"][2])); cv.px(px + ox, 112 + oy - 1, hexc(c))
    # 宽石阶
    _steps(cv, 38, 82, H, sh=7)
    cv.rect(34, H - 8, 52, 2, OUT); cv.rect(35, H - 8, 50, 1, DIRT[3])
    return cv


# =====================================================================
# 8. 鸡舍扩大（Lv2 / Lv3）：更大的屋顶、侧翼与小塔楼；底部对齐 96×100 原图
# =====================================================================
def _coop_body(cv, W, H, roof_pts, wall_x0, wall_x1, wall_top, door_x, door_w, door_h,
               shelves=None, cupolas=(), sign_x=None, annex=None):
    ro = ROOF_T
    _shadow(cv, W / 2, H - 4, W * 0.47, 4.8, a=52, y0=H - 7)
    # 屋顶
    y0, y1, xlt, xrt, xlb, xrb = roof_pts
    trap_roof(cv, y0, y1, xlt, xrt, xlb, xrb, ro, row_h=5, width=8)
    # 屋脊压条
    cv.rect(int(xlt) - 2, y0 - 3, int(xrt - xlt) + 4, 5, OUT)
    cv.rect(int(xlt) - 1, y0 - 2, int(xrt - xlt) + 2, 3, ro[2])
    cv.hline(int(xlt) - 1, y0 - 2, int(xrt - xlt) + 2, ro[4]); cv.hline(int(xlt) - 1, y0, int(xrt - xlt) + 2, ro[0])
    # 檐口
    cv.rect(int(xlb) - 1, y1, int(xrb - xlb) + 3, 3, OUT)
    cv.rect(int(xlb), y1, int(xrb - xlb) + 1, 1, ro[2]); cv.hline(int(xlb), y1 + 1, int(xrb - xlb) + 1, ro[0])
    # 气楼（小塔楼）
    for (cx, cw) in cupolas:
        cxx = cx - cw // 2
        cv.rect(cxx - 1, y0 - 14, cw + 2, 14, OUT); cv.rect(cxx, y0 - 13, cw, 12, hexc(P["wall"][2]))
        for i in range(2):
            vx = cxx + 3 + i * (cw - 8)
            cv.rect(vx - 1, y0 - 10, 4, 6, OUT); cv.rect(vx, y0 - 9, 2, 4, GLASS)
        trap_roof(cv, y0 - 20, y0 - 14, cx - cw // 2 + 2, cx + cw // 2 - 2, cxx - 3, cxx + cw + 3, ro, row_h=3, width=6)
        cv.vline(cx, y0 - 27, 8, OUT); cv.vline(cx + 1, y0 - 27, 8, WOOD[2]); cv.px(cx, y0 - 28, GOLD)
    # 墙体：奶油木板
    wa = [hexc(c) for c in ("#d6c39a", "#efe2c4", "#f8efd8", "#bfa878")]
    cv.rect(wall_x0 - 1, wall_top - 1, wall_x1 - wall_x0 + 2, H - 8 - wall_top, OUT)
    cv.rect(wall_x0, wall_top, wall_x1 - wall_x0, H - 9 - wall_top, wa[2])
    cv.rect(wall_x0, wall_top, wall_x1 - wall_x0, 3, wa[1])
    for yy in range(wall_top + 5, H - 10, 4):
        cv.hline(wall_x0 + 1, yy, wall_x1 - wall_x0 - 2, wa[1])
        for xx in range(wall_x0 + 5 + (yy % 3) * 4, wall_x1 - 2, 17):
            cv.px(xx, yy, wa[3])
    # 转角木柱
    for colx in (wall_x0, wall_x1 - 4):
        cv.rect(colx, wall_top, 4, H - 9 - wall_top, WOOD[1]); cv.vline(colx, wall_top, H - 9 - wall_top, WOOD[2]); cv.vline(colx + 3, wall_top, H - 9 - wall_top, WOOD[0])
    # 石墩墙脚
    cv.rect(wall_x0 - 1, H - 15, wall_x1 - wall_x0 + 2, 8, OUT); cv.rect(wall_x0, H - 14, wall_x1 - wall_x0, 6, DIRT[1])
    cv.hline(wall_x0, H - 14, wall_x1 - wall_x0, DIRT[3]); cv.hline(wall_x0, H - 9, wall_x1 - wall_x0, DIRT[0])
    for i, xx in enumerate(range(wall_x0 + 2, wall_x1 - 2, 9)):
        cv.vline(xx, H - 13, 5, DIRT[0])
    # 窗
    for (wx, wy, ww, wh) in (shelves or []):
        _win(cv, wx, wy, ww, wh, ro=ro, tray=True)
    # 大门（圆拱鸡门 + 木门扇）
    dx0 = door_x - door_w // 2
    cv.rect(dx0 - 2, H - 12 - door_h - 1, door_w + 4, door_h + 2, OUT)
    cv.rect(dx0, H - 12 - door_h, door_w, door_h, WOOD[1])
    cv.rect(dx0, H - 12 - door_h, door_w, 3, WOOD[3])
    for i in range(1, 3):
        cv.vline(dx0 + (door_w * i) // 3, H - 12 - door_h + 3, door_h - 3, WOOD[0])
    cv.hline(dx0, H - 12 - door_h // 2, door_w, WOOD[0])
    cv.rect(dx0 + door_w // 3 + 2, H - 12 - door_h + 6, door_w // 3 - 4, door_h // 3, OUT)
    cv.rect(dx0 + door_w // 3 + 3, H - 12 - door_h + 7, door_w // 3 - 6, door_h // 3 - 2, hexc(P["wall"][1]))
    # 鸡门小斜坡
    cv.rect(door_x - 5, H - 16, 10, 4, OUT); cv.rect(door_x - 4, H - 16, 8, 2, WOOD[2]); cv.hline(door_x - 4, H - 16, 8, WOOD[3])
    # 招牌
    if sign_x is not None:
        UA.sign_plaque(cv, sign_x, wall_top + 4, 34, 14, "鸡舍" if sign_x else "鸡舍")
    # 台阶
    _steps(cv, door_x - door_w // 2 - 5, door_x + door_w // 2 + 5, H)


def draw_coop_lv2():
    W, H = 104, 112
    cv = Cv(W, H)
    ro = ROOF_T
    _coop_body(cv, W, H, (26, 46, 44, 68, 8, 100), 10, 100, 48, 50, 24, 30,
               shelves=[(18, 58, 16, 14), (70, 58, 16, 14)], cupolas=[(40, 12)], sign_x=62)
    # 右侧新搭的小侧棚（扩大后多出的鸡舍翼）
    cv.rect(86, 70, 16, 30, OUT); cv.rect(87, 71, 14, 28, hexc(P["wall"][2]))
    for yy in range(76, 96, 4):
        cv.hline(88, yy, 12, hexc(P["wall"][1]))
    trap_roof(cv, 62, 72, 94, 100, 82, 103, ro, row_h=4, width=6)
    cv.rect(90, 82, 8, 10, OUT); cv.rect(91, 83, 6, 8, WOOD[1]); cv.hline(91, 87, 6, WOOD[0])
    # 干草与蛋筐
    for i, (x, y) in enumerate(((12, H - 26), (18, H - 24))):
        cv.ellipse(x, y, 7, 4, OUT); cv.ellipse(x, y, 6, 3, hexc("#e6c66a")); cv.hline(x - 4, y - 1, 6, hexc("#f6de92"))
    return cv


def draw_coop_lv3():
    W, H = 112, 120
    cv = Cv(W, H); ro = ROOF_T
    _coop_body(cv, W, H, (30, 50, 46, 72, 6, 106), 8, 104, 52, 52, 28, 34,
               shelves=[(16, 62, 16, 16), (74, 62, 16, 16)], cupolas=[(38, 13), (62, 13)], sign_x=66)
    # 两侧花箱 + 小围栏 + 筒仓式饲料塔
    cv.rect(90, 44, 16, 60, OUT); cv.rect(91, 45, 14, 58, hexc("#d9c7a0"))
    for yy in range(52, 102, 8):
        cv.hline(91, yy, 14, hexc("#a88f62"))
    trap_roof(cv, 32, 45, 98, 104, 88, 107, hexc("#6b8a9a") if False else ro, row_h=4, width=6)
    cv.rect(95, 78, 6, 10, OUT); cv.rect(96, 79, 4, 8, WOOD[1])
    # 围栏
    for xx in range(10, 102, 8):
        cv.rect(xx, H - 20, 3, 12, OUT); cv.rect(xx + 1, H - 19, 1, 10, WOOD[2])
    cv.rect(10, H - 16, 92, 2, OUT); cv.rect(11, H - 16, 90, 1, WOOD[3])
    # 蛋筐与干草堆
    for (x, y) in ((16, H - 26), (24, H - 24)):
        cv.ellipse(x, y, 7, 4, OUT); cv.ellipse(x, y, 6, 3, hexc("#e6c66a")); cv.hline(x - 4, y - 1, 6, hexc("#f6de92"))
    for (x, y) in ((86, H - 28), (93, H - 26)):
        cv.ellipse(x, y, 6, 3.4, OUT); cv.ellipse(x, y, 5, 2.6, hexc("#e2a94a"))
    return cv


# =====================================================================
# 9. 畜棚扩大（Lv2 / Lv3）：折线红顶更大、双气楼、白边与干草
# =====================================================================
def _barn_body(cv, W, H, roof_top, roof_mid, roof_bot, wall_x0, wall_x1, wall_top, door_x, door_w, door_h, cupolas, hayloft=True, side=None):
    ro = UA.ROOF_SHINGLE; red = UA.BARN_RED
    _shadow(cv, W / 2, H - 4, W * 0.47, 4.8, a=52, y0=H - 7)
    # 上半坡
    trap_roof(cv, roof_top, roof_mid, 42, W - 42, 16, W - 16, ro, row_h=4, width=8)
    # 下半坡（更缓）
    trap_roof(cv, roof_mid, roof_bot, 16, W - 16, 4, W - 4, ro, row_h=5, width=8)
    # 折线压条
    cv.rect(15, roof_mid - 1, W - 30, 3, OUT); cv.rect(16, roof_mid, W - 32, 1, ro[3])
    # 屋脊
    cv.rect(40, roof_top - 3, W - 80, 5, OUT); cv.rect(41, roof_top - 2, W - 82, 3, ro[2]); cv.hline(41, roof_top - 2, W - 82, ro[4]); cv.hline(41, roof_top, W - 82, ro[0])
    # 气楼
    for (cx, cw) in cupolas:
        cxx = cx - cw // 2
        cv.rect(cxx - 1, roof_top - 16, cw + 2, 15, OUT); cv.rect(cxx, roof_top - 15, cw, 13, hexc(P["wall"][2]))
        for i in range(max(1, (cw - 4) // 6)):
            vx = cxx + 3 + i * 6
            cv.rect(vx - 1, roof_top - 12, 4, 6, OUT); cv.rect(vx, roof_top - 11, 2, 4, GLASS)
        trap_roof(cv, roof_top - 22, roof_top - 16, cx - cw // 2 + 2, cx + cw // 2 - 2, cxx - 3, cxx + cw + 3, ro, row_h=3, width=6)
    # 墙体：红色竖木板 + 白框
    cv.rect(wall_x0 - 1, wall_top - 1, wall_x1 - wall_x0 + 2, H - 8 - wall_top, OUT)
    cv.rect(wall_x0, wall_top, wall_x1 - wall_x0, H - 9 - wall_top, red[2])
    for xx in range(wall_x0 + 2, wall_x1 - 2, 4):
        cv.vline(xx, wall_top + 1, H - 11 - wall_top, red[1])
        cv.vline(xx + 1, wall_top + 1, H - 11 - wall_top, red[3])
    cv.rect(wall_x0, wall_top, wall_x1 - wall_x0, 2, red[3])
    # 转角白饰 + 墙脚白边
    for colx in (wall_x0, wall_x1 - 4):
        cv.rect(colx, wall_top, 4, H - 9 - wall_top, hexc("#f6f0e0")); cv.vline(colx + 3, wall_top, H - 9 - wall_top, hexc("#cfc4a8"))
    cv.rect(wall_x0, H - 15, wall_x1 - wall_x0, 6, hexc("#f6f0e0")); cv.hline(wall_x0, H - 15, wall_x1 - wall_x0, WHITE); cv.hline(wall_x0, H - 10, wall_x1 - wall_x0, hexc("#cfc4a8"))
    # 阁楼门（干草吊门）
    if hayloft:
        lx = W // 2 - 8
        cv.rect(lx - 1, wall_top - 4, 18, 18, OUT); cv.rect(lx, wall_top - 3, 16, 16, hexc("#f6f0e0"))
        cv.rect(lx + 2, wall_top - 1, 12, 12, red[1]); cv.vline(lx + 8, wall_top - 1, 12, red[0]); cv.hline(lx + 2, wall_top + 5, 12, red[0])
        cv.px(lx + 4, wall_top + 7, GOLD); cv.px(lx + 12, wall_top + 7, GOLD)
    # 双开大门
    dx0 = door_x - door_w // 2
    cv.rect(dx0 - 3, H - 12 - door_h - 2, door_w + 6, door_h + 3, OUT)
    cv.rect(dx0 - 2, H - 12 - door_h - 1, door_w + 4, door_h + 1, hexc("#f6f0e0"))
    cv.rect(dx0, H - 12 - door_h, door_w, door_h, red[1])
    cv.vline(door_x, H - 12 - door_h, door_h, OUT); cv.vline(door_x + 1, H - 12 - door_h, door_h, red[3])
    for sgn_x in (dx0, door_x + 2):
        w2 = door_w // 2 - 2
        cv.hline(sgn_x, H - 12 - door_h, w2, WHITE)
        for k in range(w2):
            yy = H - 12 - 1 - int(k * (door_h - 3) / max(1, w2 - 1))
            cv.px(sgn_x + k, yy, hexc("#f6f0e0"))
            cv.px(sgn_x + k, H - 12 - door_h + 2 + int(k * (door_h - 3) / max(1, w2 - 1)), hexc("#f6f0e0"))
    # 檐下小招牌
    UA.sign_plaque(cv, door_x - 17, roof_bot + 3, 34, 13, "畜棚")
    # 窗
    for wx in ([wall_x0 + 8] if W < 120 else [wall_x0 + 8, wall_x1 - 22]):
        _win(cv, wx, wall_top + 12, 14, 14, ro=ro, tray=False)
    # 台阶
    _steps(cv, door_x - door_w // 2 - 6, door_x + door_w // 2 + 6, H)
    # 干草堆
    for (x, y) in ((10, H - 24), (W - 14, H - 24)):
        cv.ellipse(x, y, 8, 4.4, OUT); cv.ellipse(x, y, 7, 3.4, hexc("#e2a94a")); cv.hline(x - 5, y - 1, 7, hexc("#f2cc72")); cv.px(x - 2, y, hexc("#b87c2a")); cv.px(x + 2, y + 1, hexc("#b87c2a"))
    if side:
        sx, sy, sw, sh = side
        cv.rect(sx - 1, sy - 1, sw + 2, sh + 2, OUT); cv.rect(sx, sy, sw, sh, hexc("#d9c7a0"))
        for yy in range(sy + 6, sy + sh - 2, 7):
            cv.hline(sx, yy, sw, hexc("#a88f62"))
        trap_roof(cv, sy - 12, sy, sx + sw // 2 - 2, sx + sw // 2 + 2, sx - 2, sx + sw + 2, hexc("#6b8a9a") if False else ro, row_h=4, width=6)


def draw_barn_lv2():
    W, H = 122, 112
    cv = Cv(W, H)
    _barn_body(cv, W, H, 18, 36, 54, 8, W - 30, 54, 58, 30, 40, [(46, 12)], hayloft=True, side=(W - 24, 58, 18, H - 70))
    return cv


def draw_barn_lv3():
    W, H = 132, 122
    cv = Cv(W, H)
    _barn_body(cv, W, H, 22, 42, 62, 6, W - 28, 62, 64, 34, 44, [(40, 13), (78, 13)], hayloft=True, side=(W - 24, 66, 20, H - 78))
    return cv


# =====================================================================
# 10. 鎏金蹄铁（16×16）
# =====================================================================
def make_horseshoe():
    cv = Cv(16, 16)
    cx, cy = 8.0, 8.4
    for y in range(16):
        for x in range(16):
            dx = x + 0.5 - cx; dy = y + 0.5 - cy
            r = math.hypot(dx, dy)
            if 3.6 <= r <= 6.4:
                # 底部开口
                if y >= 11 and abs(dx) < 2.4:
                    continue
                c = GOLD
                if dx > 1.6:
                    c = GOLD_D
                elif dx < -1.6 and y < 9:
                    c = GOLD_L
                cv.px(x, y, c)
    # 钉孔
    for (x, y) in ((4, 5), (4, 9), (11, 5), (11, 9), (6, 12), (9, 12)):
        cv.px(x, y, hexc("#8a6222"))
    # 红丝带蝴蝶结（左上）
    cv.rect(2, 2, 4, 2, RED); cv.rect(2, 4, 2, 3, RED_HI); cv.rect(4, 3, 2, 2, RED_HI)
    cv.px(3, 3, GOLD_L); cv.px(5, 6, RED)
    UA.auto_outline(cv, OUT)
    return cv


def build_all():
    out = {}
    out.update(build_male_player())
    out.update(build_new_npcs())
    out.update(build_new_portraits())
    out.update(build_new_houses())
    out["house_lv3"] = draw_house_lv3()
    out["house_lv4"] = draw_house_lv4()
    out["coop_lv2"] = draw_coop_lv2()
    out["coop_lv3"] = draw_coop_lv3()
    out["barn_lv2"] = draw_barn_lv2()
    out["barn_lv3"] = draw_barn_lv3()
    out["treasure_horseshoe"] = make_horseshoe()
    return out


if __name__ == "__main__":
    from PIL import Image
    sprs = build_all()
    keys = list(sprs.keys())
    cols = 10; cell = 136
    rows = (len(keys) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (58, 104, 66, 255))
    for i, k in enumerate(keys):
        im = Image.fromarray(sprs[k].a, "RGBA")
        k2 = 2 if im.width <= 40 else 1
        im = im.resize((im.width * k2, im.height * k2), Image.NEAREST)
        x = (i % cols) * cell + 6; y = (i // cols) * cell + 6
        sheet.alpha_composite(im, (x, y))
    os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".tmp"), exist_ok=True)
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".tmp", "v11_sheet.png")
    sheet.save(p)
    print("saved", p, len(keys), "sprites")
