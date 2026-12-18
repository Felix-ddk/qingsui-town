# -*- coding: utf-8 -*-
"""美术精修预览 · 场景与物件部分（地砖 / 建筑 / 植被 / 喷泉等），沿用方案 A 调色板。"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc
import numpy as np

P = PAL_A
OUT = hexc(P["out"])
OUT2 = hexc(P["out2"])
INK = hexc(P["ink"])
G = [hexc(c) for c in P["grass"]]
LF = [hexc(c) for c in P["leaf"]]
LEAF_D = hexc(P["leaf_d"])
WALL = [hexc(c) for c in P["wall"]]
ROOF = [hexc(c) for c in P["roof"]]
WOOD = [hexc(c) for c in P["wood"]]
DIRT = [hexc(c) for c in P["dirt"]]
SOIL = [hexc(c) for c in P["soil"]]
WATER = [hexc(c) for c in P["water"]]
STONE = [hexc(c) for c in ("#5a5148", "#8a8074", "#b3a898", "#d6cdbc")]
MISC = P["misc"]
RED = hexc(MISC["red"])
GOLD = hexc(MISC["gold"])
GOLD_D = hexc(MISC["gold_d"])
GLASS = hexc(MISC["glass"])
GLASS_HI = hexc(MISC["glass_hi"])


def mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


def shade(c, f):
    """f<0 压暗，f>0 提亮（向暖白靠）"""
    if f >= 0:
        return mix(c, (255, 248, 232), f)
    return mix(c, (40, 26, 18), -f)


# =====================================================================
# 1) 地面图块（16×16）
# =====================================================================
def t_grass(seed):
    cv = Cv(16, 16)
    rng = random.Random(seed)
    cv.rect(0, 0, 16, 16, G[2])
    # 低对比的柔和色块：按种子变「数量/大小」，打破 16px 网格的规律感
    g_mid_l = mix(G[2], G[3], 0.34)
    g_mid_d = mix(G[1], G[2], 0.40)
    mode = seed % 4
    clumps = []
    if mode == 0:
        clumps = [(rng.uniform(3, 7), rng.uniform(3, 9), rng.uniform(5.2, 6.6), rng.uniform(3.4, 4.4), g_mid_l),
                  (rng.uniform(9, 13), rng.uniform(8, 13), rng.uniform(4.6, 5.8), rng.uniform(3.0, 4.0), g_mid_d)]
    elif mode == 1:
        clumps = [(rng.uniform(4, 12), rng.uniform(4, 12), rng.uniform(4.2, 5.6), rng.uniform(2.8, 3.8), g_mid_l if rng.random() < 0.6 else g_mid_d)]
    elif mode == 2:
        clumps = []
    else:
        clumps = [(rng.uniform(3, 7), rng.uniform(3, 13), rng.uniform(3.0, 4.0), rng.uniform(2.2, 3.0), g_mid_d),
                  (rng.uniform(9, 13), rng.uniform(3, 13), rng.uniform(3.0, 4.0), rng.uniform(2.2, 3.0), g_mid_l)]
    for (cx, cy, rx, ry, col) in clumps:
        for yy in range(16):
            for xx in range(16):
                d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
                if d <= 0.42:
                    cv.px(xx, yy, col)
                elif d <= 0.95 and (xx + yy) % 2 == 0:
                    cv.px(xx, yy, col)
    # 草丛：按种子 0~2 处，大小两种（不再用一条深色横线压底，降低「印章」感）
    kinds = [[1], [1, 2], [], [2], [1], []][seed % 6]
    for ti, kind in enumerate(kinds):
        x = rng.randrange(1, 12); y = rng.randrange(5, 14)
        if kind == 1:  # 大丛：三片叶
            cv.px(x, y, G[1]); cv.px(x, y - 1, G[3])
            cv.px(x + 1, y + 1, G[1]); cv.px(x + 1, y, G[2]); cv.px(x + 1, y - 1, G[4]); cv.px(x + 1, y - 2, G[3])
            cv.px(x + 2, y, G[3]); cv.px(x + 2, y - 1, G[1])
        else:          # 小芽：两片叶
            cv.px(x, y, G[1]); cv.px(x, y - 1, G[3])
            cv.px(x + 1, y, G[2]); cv.px(x + 1, y - 1, G[4])
    # 零星草尖（少量单/双像素，不按网格对齐）
    for _ in range(2):
        x = rng.randrange(1, 14); y = rng.randrange(1, 14)
        if tuple(cv.a[y, x, :3]) == G[2]:
            cv.px(x, y, G[3] if rng.random() < 0.55 else G[1])
        if rng.random() < 0.4 and x + 1 < 14:
            cv.px(x + 1, y, G[1])
    if seed % 5 == 1:
        x = rng.randrange(2, 13); y = rng.randrange(2, 12)
        cv.px(x, y, G[4]); cv.px(x, y + 1, G[1])
    return cv


def t_grass_dark(seed):
    cv = Cv(16, 16)
    rng = random.Random(seed)
    cv.rect(0, 0, 16, 16, G[1])
    g_mid_l = mix(G[1], G[2], 0.55)
    g_mid_d = mix(G[0], G[1], 0.55)
    for i in range(2):
        cx = rng.uniform(4, 12); cy = rng.uniform(4, 12)
        rx = rng.uniform(4.0, 5.6); ry = rng.uniform(2.6, 3.8)
        col = g_mid_l if i == 0 else g_mid_d
        for yy in range(16):
            for xx in range(16):
                d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
                if d <= 0.42:
                    cv.px(xx, yy, col)
                elif d <= 0.95 and (xx + yy) % 2 == 0:
                    cv.px(xx, yy, col)
    for _ in range(1 + seed % 2):
        x = rng.randrange(1, 11); y = rng.randrange(5, 14)
        cv.px(x, y, G[0]); cv.px(x, y - 1, G[2]); cv.px(x + 1, y, G[2]); cv.px(x + 1, y - 1, G[3]); cv.px(x + 2, y, G[0])
    return cv


def t_path(seed):
    cv = Cv(16, 16)
    rng = random.Random(seed)
    cv.rect(0, 0, 16, 16, DIRT[1])
    # 横向磨损浅/深带（低对比，压掉原来的满屏碎点）
    for _ in range(2):
        y = rng.choice([2, 4, 6, 9, 11, 13])
        col = DIRT[2] if rng.random() < 0.55 else DIRT[0]
        start = rng.randrange(0, 6); ln = rng.randrange(6, 12)
        for k in range(ln):
            x = start + k
            if x < 16 and rng.random() < 0.85:
                cv.px(x, y, col)
    # 小石子（2~3 颗，带亮面与投影）
    for _ in range(rng.choice([1, 2, 2, 3])):
        x = rng.randrange(1, 13); y = rng.randrange(2, 14)
        cv.px(x, y, DIRT[0]); cv.px(x + 1, y, DIRT[0]); cv.px(x + 1, y + 1, DIRT[0])
        cv.px(x, y - 1, DIRT[3]); cv.px(x + 1, y - 1, DIRT[2])
    for _ in range(3):
        x = rng.randrange(0, 16); y = rng.randrange(0, 16)
        cv.px(x, y, DIRT[0] if rng.random() < 0.5 else DIRT[2])
    return cv


SAND = [(190, 158, 108), (210, 182, 132), (235, 213, 166), (246, 230, 192), (255, 244, 214)]


def t_sand(seed):
    cv = Cv(16, 16)
    rng = random.Random(seed)
    cv.rect(0, 0, 16, 16, SAND[2])
    if seed % 2 == 0:
        # 一道风纹（亮脊 + 暗谷，轻微错落）
        y0 = 4 + (seed * 5) % 7; x0 = (seed * 3) % 5; ln = 7 + (seed % 3) * 2
        for k in range(ln):
            x = x0 + k
            if x >= 16:
                break
            dy = 1 if (k // 3) % 2 == 0 else 0
            y = y0 + dy
            cv.px(x, y, SAND[3])
            if k % 2 == 0:
                cv.px(x, y + 1, SAND[1])
            if k in (2, 4):
                cv.px(x, y + 1, SAND[4])
    # 稀疏沙粒 + 偶尔小贝壳
    for _ in range(3 if seed % 2 == 0 else 4):
        cv.px(rng.randrange(16), rng.randrange(16), rng.choice([SAND[1], SAND[3]]))
    if seed == 1:
        cv.px(5, 10, SAND[0]); cv.px(6, 11, SAND[0]); cv.px(6, 10, SAND[4])
    return cv


def t_water(frame):
    cv = Cv(16, 16)
    cv.rect(0, 0, 16, 16, WATER[2])
    # 缓波：深色波带在下、亮点在上（两帧错位）
    deep = [(4, 2, 6), (10, 9, 5), (14, 2, 4)] if frame == 0 else [(5, 8, 6), (11, 1, 5), (2, 10, 4)]
    lite = [(3, 4, 3), (9, 11, 3), (13, 3, 3)] if frame == 0 else [(4, 10, 3), (10, 3, 3), (1, 11, 2)]
    for (y, x0, ln) in deep:
        for k in range(ln):
            cv.px((x0 + k) % 16, y, WATER[1])
    for (y, x0, ln) in lite:
        cv.hline(x0, y, ln, WATER[3])
        cv.px(x0, y, WATER[4]); cv.px(x0 + ln - 1, y, WATER[4])
        if y + 1 < 16:
            cv.px(x0 + ln // 2, y + 1, WATER[1])
    return cv


def t_soil(wet=False):
    cv = Cv(16, 16)
    if wet:
        base, ridge, dark, mid = (94, 62, 44), (120, 84, 58), (66, 42, 30), (106, 72, 50)
    else:
        base, ridge, dark, mid = (160, 112, 70), (186, 136, 90), (126, 84, 52), (172, 124, 80)
    cv.rect(0, 0, 16, 16, base)
    for y in range(16):
        r = y % 4
        if r == 0:   # 垄顶高光（断续）
            for x in range(16):
                if (x + y) % 5 != 3:
                    cv.px(x, y, ridge if (x + y) % 3 else mid)
        elif r == 3:  # 垄沟阴影
            for x in range(16):
                if (x + y) % 4 != 2:
                    cv.px(x, y, dark)
    rng = random.Random(31 if wet else 17)
    # 土块（垄面上的小凸起）
    for _ in range(6):
        x = rng.randrange(1, 14); y = rng.randrange(1, 15)
        if y % 4 in (0, 3):
            continue
        cv.px(x, y, ridge); cv.px(x + 1, y, ridge); cv.px(x, y - 1 if y % 4 == 2 else y, mid)
    for _ in range(7 if wet else 4):
        cv.px(rng.randrange(16), rng.randrange(16), dark)
    if wet:  # 湿润的反光点
        for (x, y) in [(3, 1), (9, 5), (12, 9), (5, 13), (14, 2)]:
            cv.px(x, y, (150, 132, 112)); cv.px(x + 1, y, (112, 82, 60))
    else:    # 干土的碎粒
        for (x, y) in [(4, 6), (11, 2), (8, 11), (13, 14)]:
            cv.px(x, y, (204, 160, 112))
    return cv


def t_wood(variant):
    cv = Cv(16, 16)
    hi = (238, 200, 146); lo = (190, 142, 94); joint = (150, 102, 64); hiJ = (236, 196, 140)
    tones = [(221, 177, 121), (214, 169, 113)]
    for plank, y0 in enumerate((0, 8)):
        base = tones[plank]
        cv.rect(0, y0, 16, 8, base)
        cv.hline(0, y0, 16, hi)
        cv.hline(0, y0 + 7, 16, lo)
        rng = random.Random(seed_of(variant, plank))
        for _ in range(2):  # 低对比木纹短线
            gx = rng.randrange(0, 11); gy = y0 + rng.randrange(2, 6)
            cv.px(gx, gy, lo); cv.px(gx + 1, gy, lo); cv.px(gx + 2, gy, base)
        if variant == 1 and plank == 0:  # 错缝：只有部分瓷砖的上板有竖缝
            jx = 6
            cv.vline(jx, y0 + 1, 6, joint)
            cv.vline(jx + 1, y0 + 1, 6, hiJ)
            cv.px(jx - 2, y0 + 2, (168, 120, 78)); cv.px(jx - 2, y0 + 5, (168, 120, 78))
    return cv


def seed_of(a, b):
    return a * 13 + b * 7 + 5


def t_ftile(variant):
    cv = Cv(16, 16)
    base = (239, 224, 192) if variant == 0 else (235, 219, 186)
    grout = (210, 187, 148)
    cv.rect(0, 0, 16, 16, base)
    cv.hline(0, 0, 16, grout); cv.vline(0, 0, 16, grout)
    cv.px(0, 0, (196, 170, 130))
    cv.hline(1, 1, 15, (250, 238, 212)); cv.vline(1, 1, 15, (250, 238, 212))
    cv.hline(1, 15, 15, (226, 208, 172)); cv.vline(15, 1, 15, (226, 208, 172))
    rng = random.Random(70 + variant)
    for _ in range(3):
        cv.px(rng.randrange(3, 14), rng.randrange(3, 14), (229, 212, 178))
    return cv


def t_wall(variant):
    cv = Cv(16, 16)
    cv.rect(0, 0, 16, 16, WALL[2])
    # 大片柔和的灰泥色差
    rng = random.Random(90 + variant)
    cx = rng.uniform(4, 12); cy = rng.uniform(4, 10)
    for yy in range(16):
        for xx in range(16):
            d = ((xx - cx) / 5.0) ** 2 + ((yy - cy) / 3.4) ** 2
            if d <= 0.55:
                cv.px(xx, yy, (246, 232, 196))
            elif d <= 1.0 and (xx + yy) % 2 == 0:
                cv.px(xx, yy, (246, 232, 196))
    # 顶部受光
    cv.hline(0, 0, 16, WALL[3])
    # 底部压暗 2px，替代原来夹在墙中间的木头踢脚线
    cv.hline(0, 13, 16, (233, 214, 172))
    cv.rect(0, 14, 16, 2, (220, 199, 156))
    if variant == 1:  # 木筋竖条（部分瓷砖）
        cv.vline(0, 0, 13, (214, 191, 148)); cv.vline(1, 0, 13, (252, 240, 208))
    for _ in range(2):
        cv.px(rng.randrange(2, 14), rng.randrange(2, 12), (228, 208, 166))
    return cv


def build_tiles():
    out = {}
    for i in range(6):
        out[f"g{i}"] = t_grass(100 + i)
    for i in range(2):
        out[f"gd{i}"] = t_grass_dark(200 + i)
    for i in range(4):
        out[f"path{i}"] = t_path(300 + i)
    for i in range(2):
        out[f"sand{i}"] = t_sand(350 + i)
    for i in range(2):
        out[f"water{i}"] = t_water(i)
    out["soil_dry"] = t_soil(False)
    out["soil_wet"] = t_soil(True)
    for i in range(2):
        out[f"wood{i}"] = t_wood(i)
    for i in range(2):
        out[f"ftile{i}"] = t_ftile(i)
    out["wall0"] = t_wall(0)
    out["wall1"] = t_wall(1)
    return out
