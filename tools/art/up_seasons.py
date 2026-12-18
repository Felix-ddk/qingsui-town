# -*- coding: utf-8 -*-
"""v0.10.0 四季地图视觉：按季节重绘地砖 / 水面（冰面）/ 树木 / 灌木。
  - 春：嫩绿草地 + 点点野花；树冠粉白花云（樱花），灌木抽花
  - 夏：浓绿厚草 + 三叶草与小白花（沿用原版常绿树）
  - 秋：金黄草坡 + 落叶、土路落叶；树冠橙红金黄，灌木挂红果
  - 冬：白雪覆地、雪泥路、雪沙滩、结冰水面；树冠积雪压枝
所有精灵与原版同尺寸（地砖 16×16），在 gen_assets.py 里统一注册进图集。
"""
import random
import numpy as np
from pxlib import Cv, PAL_A, hexc
import up_tiles as T
import up_nature as N

OUT = hexc(PAL_A["out"])
G = [hexc(c) for c in PAL_A["grass"]]
LF = [hexc(c) for c in PAL_A["leaf"]]
LEAF_D = hexc(PAL_A["leaf_d"])

# ---- 各季节色阶（由暗到亮 5 级）----
GRASS = {
    "sp": [hexc(c) for c in ("#4a8a3a", "#5fa043", "#7cb84f", "#9bd061", "#c6ea88")],
    "su": [hexc(c) for c in ("#2c6a31", "#3a7d37", "#4f933d", "#6eac48", "#93cd62")],
    "au": [hexc(c) for c in ("#8a6a2c", "#a88234", "#c29a44", "#d8b556", "#ecd07c")],
    "wi": [hexc(c) for c in ("#aebfd0", "#c3d1de", "#d8e2eb", "#ebf1f6", "#ffffff")],
}
GRASS_DARK = {
    "sp": [hexc(c) for c in ("#3c7a34", "#4f8e3c", "#66a847", "#84c15a", "#a8dc78")],
    "su": [hexc(c) for c in ("#245a2c", "#306c31", "#448237", "#5c9a44", "#7bb457")],
    "au": [hexc(c) for c in ("#765622", "#8f6c2a", "#aa8436", "#c49c48", "#dcb964")],
    "wi": [hexc(c) for c in ("#9bb0c3", "#b4c5d5", "#cbd9e4", "#e0e9f0", "#f6fafc")],
}
PATH_COL = {
    "au": [hexc(c) for c in ("#a07c50", "#bc9664", "#d2ae7c", "#e4c798")],
    "wi": [hexc(c) for c in ("#a3b3c1", "#bfccd8", "#d8e2ea", "#edf3f8")],
}
SAND_COL = {
    "au": [hexc(c) for c in ("#b28c58", "#cfa86f", "#e2be88", "#efd2a2", "#fbe3bd")],
    "wi": [hexc(c) for c in ("#9aacbe", "#b6c5d3", "#d0dce6", "#e6eef4", "#f9fcfd")],
}
# 树冠色阶（暗部 → 高光）
LEAF_COL = {
    "sp": ([hexc(c) for c in ("#b56b86", "#cf7f9a", "#e79bb2", "#f6bfd0", "#ffe8ef")], hexc("#83495e")),
    "au": ([hexc(c) for c in ("#8a4a1e", "#b3621f", "#d4822a", "#e8a23c", "#f6c860")], hexc("#5c3418")),
    "wi": ([hexc(c) for c in ("#8fa0ad", "#aebdca", "#c9d6e0", "#e2eaf0", "#f8fbfd")], hexc("#6d7f8d")),
}
FLOWER_COLS = [hexc(c) for c in ("#fff6e0", "#ffe27a", "#f28aa0", "#e85a4a", "#d9c2f0")]
LEAF_FALL = [hexc(c) for c in ("#d4822a", "#e8a23c", "#c9532e", "#b3621f", "#f2c65a")]


def _nearest_map(cv, src_ramp, dst_ramp, threshold=1e9):
    """按最近色把 RGB 像素映射到目标色阶；threshold 限制只改绿/叶系像素，不动树干/描边。"""
    out = cv.a.copy()
    rgb = out[:, :, :3].astype(np.int32)
    mask = out[:, :, 3] > 0
    src = np.array(src_ramp, dtype=np.int32)
    dst = np.array(dst_ramp, dtype=np.int32)
    d = ((rgb[:, :, None, :] - src[None, None, :, :]) ** 2).sum(axis=3)
    idx = d.argmin(axis=2)
    mind = d.min(axis=2)
    newrgb = dst[idx].astype(np.uint8)
    ok = mask & (mind <= threshold)
    out[ok, :3] = newrgb[ok]
    return out


def _cv_like(cv, arr):
    c = Cv(cv.w, cv.h)
    c.a = arr
    return c


def _grass(seed, season, dark=False):
    base = T.t_grass_dark(seed) if dark else T.t_grass(seed)
    src = G
    dst = (GRASS_DARK if dark else GRASS)[season]
    return _cv_like(base, _nearest_map(base, src, dst))


def _flower(cv, x, y, col, big=True):
    cv.px(x, y - 1, col); cv.px(x - 1, y, col); cv.px(x + 1, y, col); cv.px(x, y + 1, col)
    cv.px(x, y, (255, 236, 150))
    if big:
        cv.px(x, y + 2, (56, 110, 54)); cv.px(x - 1, y + 2, (86, 150, 66))


def _leaf_bit(cv, x, y, col):
    cv.px(x, y, col); cv.px(x + 1, y, col); cv.px(x, y + 1, _mix(col, (60, 30, 14), 0.35))


def _mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


def _spring_grass(seed):
    cv = _grass(seed, "sp")
    rng = random.Random(seed * 17 + 3)
    n = 1 + (seed % 3)
    for i in range(n):
        x = rng.randrange(2, 13); y = rng.randrange(3, 12)
        col = [FLOWER_COLS[2], FLOWER_COLS[0], FLOWER_COLS[1], FLOWER_COLS[2]][(seed + i) % 4]
        _flower(cv, x, y, col, big=(i == 0))
    if seed in (1, 4):
        for (x, y) in ((rng.randrange(2, 13), rng.randrange(3, 12)),):
            _flower(cv, x, y, FLOWER_COLS[3], big=False)
    return cv


def _summer_grass(seed):
    cv = _grass(seed, "su")
    rng = random.Random(seed * 29 + 7)
    # 三叶草小簇 + 零星小白花
    for _ in range(1 + seed % 2):
        x = rng.randrange(2, 12); y = rng.randrange(3, 12)
        g0, g1, g2 = GRASS["su"][3], GRASS["su"][2], GRASS["su"][4]
        cv.px(x, y, g1); cv.px(x - 1, y, g2); cv.px(x + 1, y, g2); cv.px(x, y - 1, g2); cv.px(x, y + 1, g0)
    if seed in (0, 3):
        x = rng.randrange(2, 12); y = rng.randrange(3, 11)
        cv.px(x, y, (250, 248, 232)); cv.px(x - 1, y, (255, 244, 180)); cv.px(x + 1, y, (255, 244, 180)); cv.px(x, y + 1, (230, 226, 200))
    return cv


def _autumn_grass(seed):
    cv = _grass(seed, "au")
    rng = random.Random(seed * 41 + 5)
    for _ in range(2 + seed % 2):
        x = rng.randrange(1, 14); y = rng.randrange(2, 14)
        _leaf_bit(cv, x, y, LEAF_FALL[rng.randrange(len(LEAF_FALL))])
    return cv


def _winter_grass(seed):
    cv = _grass(seed, "wi")
    rng = random.Random(seed * 53 + 9)
    # 雪面起伏的亮边与浅蓝阴影点（保留原草丛亮斑）
    wi = GRASS["wi"]
    for _ in range(2):
        x = rng.randrange(1, 13); y = rng.randrange(2, 13)
        cv.px(x, y, wi[4]); cv.px(x + 1, y, wi[4]); cv.px(x, y + 1, wi[1])
    return cv


def _path(seed, season):
    base = T.t_path(300 + seed)
    cv = _cv_like(base, _nearest_map(base, T.DIRT, PATH_COL[season]))
    rng = random.Random(seed * 67 + (3 if season == "au" else 11))
    if season == "au":
        for _ in range(2 + seed % 2):
            _leaf_bit(cv, rng.randrange(1, 14), rng.randrange(2, 14), LEAF_FALL[rng.randrange(len(LEAF_FALL))])
    else:
        # 雪泥路：中间被踩实的车辙压出一点底色，两边积雪更白
        for x in range(1, 15):
            if (x + seed) % 3 != 0:
                cv.px(x, 4 + (seed % 3), PATH_COL["wi"][1])
                cv.px(x, 11 - (seed % 2), PATH_COL["wi"][1])
        for _ in range(3):
            x = rng.randrange(1, 14); y = rng.randrange(1, 14)
            cv.px(x, y, (250, 253, 255))
    return cv


def _sand(seed, season):
    base = T.t_sand(350 + seed)
    cv = _cv_like(base, _nearest_map(base, T.SAND, SAND_COL[season]))
    rng = random.Random(seed * 71 + 2)
    if season == "au":
        for _ in range(2):
            _leaf_bit(cv, rng.randrange(1, 14), rng.randrange(2, 14), LEAF_FALL[rng.randrange(len(LEAF_FALL))])
    else:
        # 冬沙滩：风吹雪纹（细白线）
        y = 5 + seed * 4
        for x in range(2 + seed * 3, min(15, 8 + seed * 3)):
            cv.px(x, y, (250, 253, 255))
            if x % 2 == 0:
                cv.px(x, y + 1, SAND_COL["wi"][2])
    return cv


def _ice(frame):
    """结冰水面：浅蓝冰面 + 冰裂纹 + 两帧错位的高光点。"""
    cv = Cv(16, 16)
    ice = [hexc(c) for c in ("#7fb2cc", "#9cc9de", "#bfe0ef", "#dcf1fa", "#f6fdff")]
    cv.rect(0, 0, 16, 16, ice[2])
    # 大块冰面色差
    cv.rect(0, 0, 8, 7, ice[3]); cv.rect(9, 8, 7, 8, ice[1])
    cv.rect(1, 11, 5, 4, ice[1]); cv.rect(11, 1, 4, 5, ice[3])
    # 冰裂纹（细斜线）
    crack = ice[0]
    for (x, y) in ((3, 2), (4, 3), (5, 4), (6, 5), (7, 6), (8, 6), (9, 7), (10, 8), (5, 5), (6, 6), (12, 10), (13, 11), (11, 12), (10, 13)):
        cv.px(x, y, crack)
    for (x, y) in ((4, 2), (8, 5), (11, 9), (12, 11)):
        cv.px(x, y, ice[4])
    # 表面高光（两帧错位体现微光）
    hi = [(2, 8), (3, 8), (3, 9), (12, 4), (13, 4), (7, 13), (8, 13)] if frame == 0 else [(2, 9), (3, 9), (12, 5), (13, 5), (7, 14), (8, 14), (14, 8)]
    for (x, y) in hi:
        cv.px(x, y, ice[4])
    # 雪粒
    for (x, y) in ((1, 1), (14, 14), (15, 6), (6, 10)):
        cv.px(x, y, (255, 255, 255))
    return cv


def _tree(kind, season):
    if kind == "tree_big":
        base = N.make_tree(92, 80, 46, 36, 33, 46, 46, 74, 8, tw=7)
    else:
        base = N.make_tree(64, 54, 32, 25, 20, 32, 33, 49, 9, tw=5)
    dst_ramp, dst_dark = LEAF_COL[season]
    src = [LEAF_D] + LF
    arr = _nearest_map(base, src, [dst_dark] + dst_ramp, threshold=78 ** 2)
    cv = _cv_like(base, arr)
    rng = random.Random(hash((kind, season)) & 0xffff)
    # 季节细节：春=花瓣点缀+几片新绿，秋=红果/深红叶，冬=枝梢垂雪
    if season == "sp":
        for _ in range(26 if kind == "tree_big" else 12):
            x = rng.randrange(4, cv.w - 4); y = rng.randrange(6, cv.h - 18)
            if cv.a[y, x, 3] > 0 and tuple(cv.a[y, x, :3]) in dst_ramp + [dst_dark]:
                cv.px(x, y, (255, 244, 248) if rng.random() < 0.6 else dst_ramp[4])
        for _ in range(8 if kind == "tree_big" else 4):
            x = rng.randrange(8, cv.w - 8); y = rng.randrange(10, cv.h - 24)
            if cv.a[y, x, 3] > 0:
                cv.px(x, y, hexc("#9bd061")); cv.px(x + 1, y, hexc("#7cb84f"))
    elif season == "au":
        red = hexc("#c9532e"); amber = hexc("#f2c65a")
        for _ in range(22 if kind == "tree_big" else 10):
            x = rng.randrange(5, cv.w - 5); y = rng.randrange(6, cv.h - 18)
            if cv.a[y, x, 3] > 0 and tuple(cv.a[y, x, :3]) in dst_ramp + [dst_dark]:
                cv.px(x, y, red if rng.random() < 0.5 else amber)
    elif season == "wi":
        # 枝梢与底部再压一层厚雪白高光 + 少量冰凌
        snow_hi = hexc("#ffffff"); snow_sh = hexc("#c9d6e0")
        for _ in range(18 if kind == "tree_big" else 9):
            x = rng.randrange(6, cv.w - 8); y = rng.randrange(5, cv.h - 26)
            if cv.a[y, x, 3] > 0 and tuple(cv.a[y, x, :3]) in dst_ramp:
                cv.px(x, y, snow_hi); cv.px(x + 1, y, snow_hi); cv.px(x, y + 1, snow_sh)
    return cv


def _bush(berries, season):
    base = N.make_bush(12 if berries else 11, berries=berries)
    dst_ramp, dst_dark = LEAF_COL[season]
    arr = _nearest_map(base, [LEAF_D] + LF, [dst_dark] + dst_ramp, threshold=78 ** 2)
    cv = _cv_like(base, arr)
    if season == "sp":
        rng = random.Random(100 + (1 if berries else 0))
        for _ in range(7 if berries else 6):
            x = rng.randrange(4, cv.w - 4); y = rng.randrange(4, cv.h - 6)
            if cv.a[y, x, 3] > 0:
                cv.px(x, y, (255, 236, 242)); cv.px(x + 1, y, dst_ramp[2])
        # 春天灌木也带点新绿
        for (x, y) in ((6, 14), (7, 14), (20, 12), (21, 12), (13, 17)):
            if cv.a[y, x, 3] > 0:
                cv.px(x, y, hexc("#7cb84f"))
    elif season == "wi":
        for (x, y) in ((9, 7), (10, 7), (13, 5), (14, 5), (18, 8), (14, 11), (6, 12)):
            if cv.a[y, x, 3] > 0:
                cv.px(x, y, (255, 255, 255)); cv.px(x + 1, y, (255, 255, 255))
    return cv


def build_all():
    out = {}
    # 地砖
    for i in range(6):
        out[f"g_sp{i}"] = _spring_grass(100 + i)
        out[f"g_su{i}"] = _summer_grass(100 + i)
        out[f"g_au{i}"] = _autumn_grass(100 + i)
        out[f"g_wi{i}"] = _winter_grass(100 + i)
    for i in range(2):
        out[f"gd_sp{i}"] = _grass(200 + i, "sp", dark=True)
        out[f"gd_su{i}"] = _grass(200 + i, "su", dark=True)
        out[f"gd_au{i}"] = _grass(200 + i, "au", dark=True)
        out[f"gd_wi{i}"] = _grass(200 + i, "wi", dark=True)
    for i in range(4):
        out[f"path_au{i}"] = _path(i, "au")
        out[f"path_wi{i}"] = _path(i, "wi")
    for i in range(2):
        out[f"sand_au{i}"] = _sand(i, "au")
        out[f"sand_wi{i}"] = _sand(i, "wi")
        out[f"ice{i}"] = _ice(i)
    # 树与灌木：春夏秋冬（夏沿用原版常绿树苗）
    for season in ("sp", "au", "wi"):
        out[f"tree_big_{season}"] = _tree("tree_big", season)
        out[f"tree_small_{season}"] = _tree("tree_small", season)
        out[f"bush_{season}"] = _bush(False, season)
        out[f"bush_b_{season}"] = _bush(True, season)
    return out
