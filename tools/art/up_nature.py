# -*- coding: utf-8 -*-
"""美术精修预览 · 自然物与街道小件：树 / 灌木 / 大石 / 喷泉 / 栅栏 / 出货箱 / 邮箱。"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc
import numpy as np

P = PAL_A
OUT = hexc(P["out"]); OUT2 = hexc(P["out2"])
G = [hexc(c) for c in P["grass"]]
LF = [hexc(c) for c in P["leaf"]]
LEAF_D = hexc(P["leaf_d"])
WOOD = [hexc(c) for c in P["wood"]]
DIRT = [hexc(c) for c in P["dirt"]]
WATER = [hexc(c) for c in P["water"]]
STONE = [hexc(c) for c in ("#5a5148", "#8a8074", "#b3a898", "#d6cdbc")]
MISC = P["misc"]
RED = hexc(MISC["red"]); RED_HI = hexc(MISC["red_hi"])
GOLD = hexc(MISC["gold"]); GOLD_D = hexc(MISC["gold_d"])
METAL = [(232, 236, 240), (176, 184, 196), (112, 120, 136)]


def mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


def disc(X, Y, cx, cy, rx, ry=None):
    ry = rx if ry is None else ry
    return ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 <= 1.0


def soft_shadow(arr, cx, cy, rx, ry, a=70, col=(22, 20, 14)):
    H, W = arr.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    d = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2
    m = d <= 1.0
    al = np.clip(a * (1 - 0.45 * d), 0, 255).astype(np.uint8)
    # 只叠加在透明处（或与已有像素混合）
    rgb = arr[..., :3].astype(np.float32)
    af = (al.astype(np.float32) / 255.0)[..., None]
    blended = rgb * (1 - af * 0.9) + np.array(col, dtype=np.float32) * (af * 0.9)
    arr[..., :3] = np.where(m[..., None], blended.astype(np.uint8), arr[..., :3])
    arr[..., 3] = np.where(m, np.maximum(arr[..., 3], al), arr[..., 3])


def erode(m, n=1):
    for _ in range(n):
        e = m.copy()
        e[1:, :] &= m[:-1, :]; e[:-1, :] &= m[1:, :]; e[:, 1:] &= m[:, :-1]; e[:, :-1] &= m[:, 1:]
        m = e
    return m


def dilate(m, n=1):
    for _ in range(n):
        d = m.copy()
        d[1:, :] |= m[:-1, :]; d[:-1, :] |= m[1:, :]; d[:, 1:] |= m[:, :-1]; d[:, :-1] |= m[:, 1:]
        d[1:, 1:] |= m[:-1, :-1]; d[:-1, :-1] |= m[1:, 1:]; d[1:, :-1] |= m[:-1, 1:]; d[:-1, 1:] |= m[1:, :-1]
        m = d
    return m


# =====================================================================
# 树：多叶团云朵轮廓 + 左上受光 / 右下背光 + 叶簇高光，深绿轮廓而非棕描边
# =====================================================================
def make_tree(w, h, cx, cy, r, trunk_x, trunk_top, trunk_bot, seed, tw=6):
    cv = Cv(w, h); arr = cv.a
    rng = random.Random(seed)
    X, Y = np.meshgrid(np.arange(w), np.arange(h))
    soft_shadow(arr, cx + 5, trunk_bot + 1, r * 0.62, max(2.6, r * 0.10), a=78, col=(24, 34, 22))

    # ---- 树干（带根部外张、受光面、树瘤）----
    tx = trunk_x
    cv.rect(tx - tw // 2 - 1, trunk_top, tw + 2, trunk_bot - trunk_top + 1, OUT)
    cv.rect(tx - tw // 2, trunk_top, tw, trunk_bot - trunk_top, WOOD[1])
    cv.vline(tx - tw // 2, trunk_top, trunk_bot - trunk_top, WOOD[2])
    cv.vline(tx - tw // 2 + 1, trunk_top, trunk_bot - trunk_top, WOOD[2])
    cv.vline(tx + tw // 2 - 1, trunk_top, trunk_bot - trunk_top, WOOD[0])
    for yy in range(trunk_top + 4, trunk_bot - 2, 5):
        cv.px(tx + 1, yy, WOOD[0]); cv.px(tx + 1, yy + 1, WOOD[0]); cv.px(tx + 2, yy + 2, WOOD[0])
    # 根部外张
    for (dx, dy, ww) in ((-2, trunk_bot - 2, 2), (-3, trunk_bot - 1, 3), (tw // 2 - 1, trunk_bot - 2, 2), (tw // 2, trunk_bot - 1, 3)):
        cv.rect(tx - tw // 2 - 1 + dx + 2, dy, ww, 2, WOOD[1])
    cv.rect(tx - tw // 2 - 2, trunk_bot - 1, 3, 2, OUT); cv.rect(tx + tw // 2 - 1, trunk_bot - 1, 3, 2, OUT)
    cv.rect(tx - tw // 2 - 1, trunk_bot - 1, 2, 2, WOOD[2]); cv.rect(tx + tw // 2, trunk_bot - 1, 2, 2, WOOD[1])

    # ---- 树冠：叶团列表 (dx, dy, rr, tone) tone: -1 亮团 / 0 中性 / 1 暗团 ----
    lobes = [
        (0.00, 0.12, 0.60, 0),      # 中心
        (-0.30, -0.40, 0.46, -1),   # 左上
        (0.34, -0.34, 0.44, 0),     # 右上
        (-0.56, 0.02, 0.42, -1),    # 左
        (0.58, 0.04, 0.40, 1),      # 右
        (-0.24, 0.46, 0.44, 1),     # 左下
        (0.34, 0.48, 0.42, 1),      # 右下
        (0.02, -0.58, 0.34, -1),    # 顶
        (0.04, 0.60, 0.36, 1),      # 底
    ]
    lp = [(cx + dx * r + rng.uniform(-0.04, 0.04) * r, cy + dy * r + rng.uniform(-0.03, 0.03) * r, rr * r, tone)
          for dx, dy, rr, tone in lobes]
    mask = np.zeros((h, w), bool)
    for lx, ly, lr, _ in lp:
        mask |= disc(X, Y, lx, ly, lr + 1.2)
    # 叶面缺口（轮廓不完美圆）
    for _ in range(int(r / 6)):
        ang = rng.uniform(0, 6.283); dist = r * rng.uniform(0.86, 0.98)
        nx = cx + math.cos(ang) * dist * 1.05; ny = cy + math.sin(ang) * dist
        notch = disc(X, Y, nx, ny, rng.uniform(1.2, 2.4))
        mask &= ~(notch & ~erode(mask, 2))
    ring = mask & ~erode(mask, 1)
    arr[mask] = (*LF[1], 255)
    # 暗团（右下）→ LF[0] 核心 + 抖动过渡
    def jitter_ring(core, outer, col, density=0.5, seedk=0):
        rr = np.random.RandomState(seedk)
        edge = outer & ~core
        take = edge & (rr.rand(h, w) < density)
        arr[take] = (*col, 255)
    for lx, ly, lr, tone in lp:
        core = mask & disc(X, Y, lx, ly, lr * 0.80, lr * 0.72)
        outer = mask & disc(X, Y, lx, ly, lr * 0.98, lr * 0.90)
        if tone == 1:
            arr[core] = (*LF[0], 255)
            jitter_ring(core, outer, LF[0], 0.42, seed + int(lx))
        elif tone == -1:
            arr[core] = (*LF[2], 255)
            jitter_ring(core, outer, LF[2], 0.42, seed + int(lx) + 7)
    # 底部一圈再压暗（体积感）
    low = mask & (Y > cy + r * 0.34) & ~disc(X, Y, cx - r * 0.5, cy - r * 0.1, r * 0.7, r * 0.9)
    arr[low] = (*mix(LF[0], LF[1], 0.35), 255)
    # 受光面叶簇高光（左上）：亮叶团上叠 LF[3] 小簇 + LF[4] 叶尖
    lights = [l for l in lp if l[3] == -1]
    for lx, ly, lr, _ in lights:
        for _ in range(2):
            ox = lx + rng.uniform(-0.22, 0.05) * lr; oy = ly + rng.uniform(-0.22, 0.05) * lr
            ox -= lr * 0.16; oy -= lr * 0.18
            cl = mask & disc(X, Y, ox, oy, lr * 0.30, lr * 0.24)
            arr[cl] = (*LF[3], 255)
            rr2 = np.random.RandomState(seed + int(ox * 3) + int(oy))
            edge = mask & disc(X, Y, ox, oy, lr * 0.42, lr * 0.34) & ~cl & (rr2.rand(h, w) < 0.4)
            arr[edge] = (*LF[3], 255)
            gl = mask & disc(X, Y, ox - lr * 0.08, oy - lr * 0.06, max(1.2, lr * 0.12), max(1.0, lr * 0.09))
            arr[gl] = (*LF[4], 255)
    # 叶面零星叶片笔触（短横 2px，低对比）
    for _ in range(int(r * 1.1)):
        ang = rng.uniform(0, 6.283); d0 = rng.uniform(0.1, 0.95) * r
        px = int(cx + math.cos(ang) * d0 * 1.04); py = int(cy + math.sin(ang) * d0 * 0.92)
        if 1 <= px < w - 2 and 1 <= py < h - 1 and mask[py, px]:
            cur = tuple(arr[py, px, :3])
            r0 = rng.random()
            if cur == LF[2]:
                col = LF[4] if r0 < 0.18 else (LF[3] if r0 < 0.5 else LF[2])
                arr[py, px] = (*col, 255)
            elif cur == LF[1]:
                arr[py, px + 1] = (*(LF[2] if r0 < 0.6 else LF[1]), 255)
            elif cur == LF[0]:
                arr[py, px + 1] = (*mix(LF[0], LF[1], 0.5), 255)
    # 轮廓（深绿，非棕色粗描边）与底部轮廓更暗
    arr[ring] = (*LEAF_D, 255)
    low_ring = ring & (Y > cy + r * 0.25)
    arr[low_ring] = (*mix(LEAF_D, (0, 0, 0), 0.18), 255)
    return cv


# =====================================================================
# 灌木：三团叶簇 + 可选浆果
# =====================================================================
def make_bush(seed, berries=False):
    cv = Cv(28, 22); arr = cv.a
    rng = random.Random(seed)
    X, Y = np.meshgrid(np.arange(28), np.arange(22))
    soft_shadow(arr, 15, 18.5, 12.5, 3.0, a=84, col=(24, 34, 22))
    balls = [(9.5, 11.5, 6.6, -1), (18.5, 11.8, 6.2, 0), (14.0, 8.6, 6.8, 0), (13.8, 14.4, 5.2, 1)]
    mask = np.zeros((22, 28), bool)
    for bx, by, br, _ in balls:
        mask |= disc(X, Y, bx, by, br + 1.1)
    ring = mask & ~erode(mask, 1)
    arr[mask] = (*LF[1], 255)
    for bx, by, br, tone in balls:
        core = mask & disc(X, Y, bx, by, br * 0.78)
        outer = mask & disc(X, Y, bx, by, br * 0.95)
        rr = np.random.RandomState(seed + int(bx) + (50 if berries else 0))
        if tone == 1:
            arr[core] = (*LF[0], 255); arr[outer & ~core & (rr.rand(22, 28) < 0.45)] = (*LF[0], 255)
        elif tone == -1:
            arr[core] = (*LF[2], 255); arr[outer & ~core & (rr.rand(22, 28) < 0.45)] = (*LF[2], 255)
    low = mask & (Y > 14.5)
    arr[low] = (*mix(LF[0], LF[1], 0.35), 255)
    # 高光叶簇
    for (ox, oy, rx, ry) in ((10.5, 8.2, 2.8, 2.0), (13.8, 6.0, 2.2, 1.6), (19.0, 9.0, 1.8, 1.3)):
        cl = mask & disc(X, Y, ox, oy, rx, ry)
        arr[cl] = (*LF[3], 255)
        arr[mask & disc(X, Y, ox - 0.5, oy - 0.4, 1.0, 0.8)] = (*LF[4], 255)
    arr[ring] = (*LEAF_D, 255)
    if berries:
        rr = np.random.RandomState(seed * 3 + 1)
        spots = [(8.0, 10.5), (15.5, 12.5), (11.5, 15.0), (20.0, 14.0), (13.5, 8.5)]
        for (bx, by) in spots:
            for (dx, dy, col) in ((-1, 0, RED), (0, 0, RED), (1, 0, RED), (-1, 1, RED), (0, 1, mix(RED, (60, 20, 20), 0.3)), (1, 1, mix(RED, (60, 20, 20), 0.3)), (0, -1, RED_HI), (-1, -1, RED_HI)):
                xx = int(bx + dx); yy = int(by + dy)
                if 0 <= xx < 28 and 0 <= yy < 22 and mask[yy, xx]:
                    arr[yy, xx] = (*col, 255)
    return cv


# =====================================================================
# 大石
# =====================================================================
def make_rock_big():
    cv = Cv(26, 21); arr = cv.a
    X, Y = np.meshgrid(np.arange(26), np.arange(21))
    soft_shadow(arr, 14, 18.0, 11.5, 2.6, a=84, col=(24, 34, 22))
    mask = disc(X, Y, 13, 11.5, 10.2, 6.8) | disc(X, Y, 8.5, 13.0, 5.5, 4.0) | disc(X, Y, 18.0, 13.5, 4.8, 3.6)
    mask &= ~disc(X, Y, 24.5, 9.0, 2.4)  # 打破对称
    ring = mask & ~erode(mask, 1)
    arr[mask] = (*STONE[1], 255)
    # 背光面（右下）
    dark = mask & disc(X, Y, 17, 15, 8, 5) & ~disc(X, Y, 9, 9, 7, 4)
    arr[dark] = (*mix(STONE[0], STONE[1], 0.35), 255)
    # 受光顶部
    lit = mask & disc(X, Y, 9.5, 8.2, 6.5, 3.6)
    arr[lit] = (*STONE[2], 255)
    arr[mask & disc(X, Y, 8.2, 7.4, 3.4, 1.8)] = (*STONE[3], 255)
    # 棱线 / 裂缝
    for (x, y) in [(12, 9), (13, 10), (14, 11), (14, 12), (15, 13), (15, 14), (16, 15), (17, 16)]:
        if mask[y, x]:
            arr[y, x] = (*STONE[0], 255)
    for (x, y) in [(20, 10), (21, 11), (21, 12)]:
        arr[y, x] = (*mix(STONE[0], STONE[1], 0.4), 255)
    arr[ring] = (*OUT, 255)
    arr[ring & (Y > 14)] = (*mix(OUT, STONE[0], 0.25), 255)
    # 石面苔点
    for (x, y) in [(5, 14), (6, 15), (9, 16), (4, 15)]:
        if mask[y, x]:
            arr[y, x] = (*LF[2], 255)
    return cv


# =====================================================================
# 喷泉（76×62）：石沿砖缝 + 两层水盘 + 水柱/水花
# =====================================================================
def make_fountain():
    cv = Cv(76, 62); arr = cv.a
    X, Y = np.meshgrid(np.arange(76), np.arange(62))
    soft_shadow(arr, 40, 54, 37, 6.0, a=80, col=(22, 28, 24))
    cx = 38

    # 池壁（可见的下半侧壁）
    side = disc(X, Y, cx, 42.5, 35, 16.0)
    arr[side] = (*STONE[1], 255)
    wall_lo = side & (Y > 43) & ~disc(X, Y, cx, 33, 35, 16)
    arr[wall_lo & (Y > 50)] = (*STONE[0], 255)
    # 池壁砖缝（沿下弧的竖向短缝）
    for ang in range(20, 161, 20):
        a = math.radians(ang)
        for rr in (30.5, 32.5):
            x = int(round(cx + math.cos(a) * 34.5)); y = int(round(42.5 + math.sin(a) * 15.0))
            if 0 <= x < 76 and 0 <= y < 62 and side[y, x]:
                arr[y, x] = (*STONE[0], 255)
        # 砖块顶部高光
    for x in range(4, 73):
        y = int(round(43 + 15.8 * math.sqrt(max(0.0, 1 - ((x - cx) / 35.0) ** 2))))
        if 0 <= y < 62 and side[min(61, y), x]:
            arr[min(61, y), x] = (*STONE[0], 255)
    # 池沿（顶面椭圆环）
    rim_out = disc(X, Y, cx, 40.0, 35, 15.2)
    rim_in = disc(X, Y, cx, 40.0, 30.2, 12.4)
    rim = rim_out & ~rim_in
    arr[rim_out] = (*STONE[2], 255)
    arr[rim & (disc(X, Y, cx, 39.5, 35, 15.2)) & (Y > 46)] = (*STONE[1], 255)
    # 受光弧（左上）
    hi_rim = rim & disc(X, Y, 22, 31, 20, 6.5)
    arr[hi_rim] = (*STONE[3], 255)
    # 砖缝：池沿上按角度切
    for ang in range(0, 360, 18):
        a = math.radians(ang)
        for rr in (30.8, 31.8, 32.8, 33.8, 34.6):
            x = int(round(cx + math.cos(a) * rr)); y = int(round(40.0 + math.sin(a) * rr * 0.434))
            if 0 <= x < 76 and 0 <= y < 62 and rim[y, x]:
                arr[y, x] = (*mix(STONE[1], STONE[0], 0.4), 255)
    # 水槽内壁（阴影）
    arr[rim_in & disc(X, Y, cx, 40.0, 30.2, 12.4)] = (*STONE[0], 255)
    # 水面
    water = disc(X, Y, cx, 41.0, 28.4, 11.2)
    arr[water] = (*WATER[2], 255)
    arr[water & ~disc(X, Y, cx, 40.0, 27.5, 10.0)] = (*WATER[1], 255)
    arr[water & disc(X, Y, cx + 6, 44.0, 18, 6.5)] = (*mix(WATER[1], WATER[2], 0.45), 255)
    # 涟漪：同心弧（高光）
    for (rx, ry, a0, a1) in ((22, 8.2, 200, 330), (15, 5.6, 210, 340), (9, 3.4, 200, 330), (24, 9.0, 20, 120)):
        for deg in range(a0, a1 + 1, 6):
            a = math.radians(deg)
            x = int(round(cx + math.cos(a) * rx)); y = int(round(41.0 + math.sin(a) * ry))
            if 0 <= x < 76 and 0 <= y < 62 and water[y, x]:
                arr[y, x] = (*WATER[3], 255)
    # 水面亮点
    for (x, y) in [(19, 37), (21, 38), (48, 35), (56, 42), (30, 46), (45, 47), (25, 42)]:
        if water[y, x]:
            arr[y, x] = (*WATER[4], 255); arr[y, min(61, y + 1)] = (*WATER[3], 255)

    # 中央石柱（有凹槽）
    cv.rect(34, 21, 9, 21, OUT)
    cv.rect(35, 22, 7, 20, STONE[2])
    cv.vline(35, 22, 20, STONE[3]); cv.vline(36, 22, 20, STONE[3])
    cv.vline(38, 22, 20, STONE[1]); cv.vline(40, 22, 20, STONE[1]); cv.vline(41, 22, 20, STONE[0])
    cv.rect(33, 40, 11, 4, OUT); cv.rect(34, 40, 9, 3, STONE[2]); cv.hline(34, 40, 9, STONE[3]); cv.hline(34, 42, 9, STONE[0])

    # 上层小水盘
    basin = disc(X, Y, cx, 18.0, 16.5, 6.2)
    arr[basin] = (*STONE[2], 255)
    arr[basin & ~disc(X, Y, cx, 16.2, 15.0, 5.2)] = (*STONE[1], 255)
    arr[basin & (Y > 21)] = (*STONE[0], 255)
    bw = disc(X, Y, cx, 17.2, 13.0, 4.2)
    arr[bw] = (*WATER[2], 255)
    arr[bw & disc(X, Y, cx, 18.6, 11.5, 3.0)] = (*WATER[1], 255)
    for (dx, y, ln) in ((-9, 17, 5), (-2, 15, 5), (5, 18, 5), (-5, 20, 4), (8, 16, 3)):
        for k in range(ln):
            xx = cx + dx + k
            if 0 <= xx < 76 and bw[y, xx]:
                arr[y, xx] = (*WATER[3], 255)
    arr[17, cx - 7] = (*WATER[4], 255); arr[17, cx + 5] = (*WATER[4], 255)
    # 小水盘边缘高光
    rim_hi = basin & ~erode(basin, 1)
    arr[rim_hi] = (*STONE[0], 255)
    arr[rim_hi & (Y < 17)] = (*STONE[3], 255)

    # 顶部小柱 + 圆球
    cv.rect(36, 8, 5, 8, OUT); cv.rect(37, 9, 3, 7, STONE[2]); cv.vline(37, 9, 7, STONE[3]); cv.vline(39, 9, 7, STONE[0])
    arr[disc(X, Y, cx, 6.0, 3.6, 3.6)] = (*OUT, 255)
    arr[disc(X, Y, cx, 6.0, 2.6, 2.6)] = (*STONE[2], 255)
    arr[disc(X, Y, cx - 0.7, 5.3, 1.4, 1.2)] = (*STONE[3], 255)
    arr[disc(X, Y, cx - 1.0, 5.0, 0.7, 0.6)] = (*mix(STONE[3], (255, 255, 255), 0.5), 255)

    # 水柱：从顶部/上层盘沿落下的弧线水帘
    streams = [
        [(cx - 14, 15), (cx - 15, 17), (cx - 16, 20), (cx - 17, 23), (cx - 18, 26), (cx - 19, 29), (cx - 20, 32), (cx - 21, 35)],
        [(cx + 14, 15), (cx + 15, 17), (cx + 16, 20), (cx + 17, 23), (cx + 18, 26), (cx + 19, 29), (cx + 20, 32), (cx + 21, 35)],
        [(cx - 9, 20), (cx - 10, 23), (cx - 11, 26), (cx - 12, 29), (cx - 12, 32), (cx - 13, 35)],
        [(cx + 9, 21), (cx + 10, 24), (cx + 11, 27), (cx + 12, 30), (cx + 12, 33), (cx + 13, 35)],
    ]
    for si, pts in enumerate(streams):
        for i, (x, y) in enumerate(pts):
            if 0 <= x < 76 and 0 <= y < 62:
                arr[y, x] = (*WATER[4], 255)
                if i % 2 == 0 and 0 <= y + 1 < 62:
                    arr[y + 1, x] = (*WATER[3], 255)
                if 0 <= y + 2 < 62 and water[y + 2, x] and i >= len(pts) - 3:
                    arr[y + 2, x] = (*WATER[4], 255)
    # 落水点水花
    for (sx, sy) in [(cx - 21, 36), (cx + 21, 36), (cx - 12, 37), (cx + 13, 37)]:
        for (dx, dy) in ((0, 0), (-2, 1), (2, 1), (-1, -1), (1, -1)):
            xx, yy = sx + dx, sy + dy
            if 0 <= xx < 76 and 0 <= yy < 62 and water[yy, xx]:
                arr[yy, xx] = (*WATER[4], 255)
    # 盘沿溢水（上层盘前缘）
    for x in range(cx - 12, cx + 13, 3):
        arr[22, x] = (*WATER[3], 255)
    # 外轮廓（池底）
    allm = side | rim_out | basin
    arr[allm & ~erode(allm, 1)] = (*OUT, 255)
    arr[(side) & ~erode(side | disc(X, Y, cx, 33, 35, 16), 1)] = (*OUT, 255)
    return cv


# =====================================================================
# 栅栏（16×14）
# =====================================================================
def make_fence():
    cv = Cv(16, 15); arr = cv.a
    soft_shadow(arr, 8.5, 13.2, 8.0, 1.8, a=70, col=(24, 34, 22))
    # 两道横栏（先画，柱子压在前）
    for ry in (3, 8):
        cv.rect(0, ry, 16, 4, OUT)
        cv.rect(0, ry + 1, 16, 2, WOOD[1])
        cv.hline(0, ry + 1, 16, WOOD[2])
        cv.hline(0, ry + 2, 16, WOOD[0])
        cv.px(3, ry + 1, WOOD[3]); cv.px(11, ry + 1, WOOD[3])
        cv.px(7, ry + 2, WOOD[0]); cv.px(8, ry + 2, WOOD[0])
    # 立柱
    cv.rect(5, 1, 6, 13, OUT)
    cv.rect(6, 2, 4, 12, WOOD[1])
    cv.vline(6, 2, 12, WOOD[2]); cv.vline(7, 2, 12, WOOD[2])
    cv.vline(9, 2, 12, WOOD[0])
    cv.rect(6, 1, 4, 2, WOOD[2]); cv.hline(6, 1, 4, WOOD[3]); cv.hline(6, 2, 4, WOOD[3])
    cv.px(6, 1, OUT); cv.px(9, 1, OUT)
    cv.px(7, 6, WOOD[0]); cv.px(8, 10, WOOD[0])
    # 柱脚边
    cv.rect(4, 13, 8, 1, OUT)
    return cv


# =====================================================================
# 出货箱（44×42）
# =====================================================================
def make_bin():
    cv = Cv(44, 44); arr = cv.a
    X, Y = np.meshgrid(np.arange(44), np.arange(44))
    soft_shadow(arr, 23, 38.5, 21, 3.4, a=80, col=(24, 30, 20))
    # 箱体
    cv.rect(4, 20, 37, 19, OUT)
    cv.rect(5, 21, 35, 17, WOOD[1])
    for y in (26, 31):
        cv.hline(5, y, 35, WOOD[0]); cv.hline(5, y + 1, 35, WOOD[2])
    cv.vline(5, 21, 17, WOOD[2]); cv.vline(6, 21, 17, WOOD[2])
    cv.vline(38, 21, 17, WOOD[0]); cv.vline(39, 21, 17, WOOD[0])
    for (x, y) in ((12, 24), (29, 28), (17, 33), (25, 23)):
        cv.px(x, y, WOOD[0]); cv.px(x + 1, y, WOOD[0])
    # 铁包角 / 箍带
    for bx in (9, 32):
        cv.rect(bx, 21, 3, 17, METAL[2]); cv.vline(bx, 21, 17, METAL[1]); cv.vline(bx + 2, 21, 17, mix(METAL[2], OUT, 0.35))
        cv.px(bx + 1, 24, GOLD); cv.px(bx + 1, 34, GOLD)
    # 箱盖（斜面 + 顶面）
    cv.rect(2, 12, 41, 9, OUT)
    cv.rect(3, 13, 39, 7, WOOD[2])
    cv.hline(3, 13, 39, WOOD[3])
    cv.hline(3, 16, 39, WOOD[1])
    cv.rect(3, 17, 39, 3, WOOD[1]); cv.hline(3, 17, 39, WOOD[0])
    for bx in (9, 32):
        cv.rect(bx, 13, 3, 7, METAL[2]); cv.vline(bx, 13, 7, METAL[1])
    # 投递口（深色带亮边）
    cv.rect(15, 18, 16, 3, OUT); cv.hline(16, 18, 14, WOOD[0]); cv.hline(16, 20, 14, WOOD[2])
    cv.hline(16, 19, 14, (34, 22, 16))
    # 盖子提手 / 小木牌
    cv.rect(20, 9, 6, 4, OUT); cv.rect(21, 10, 4, 2, WOOD[2]); cv.px(21, 10, WOOD[3])
    cv.rect(15, 23, 14, 8, OUT); cv.rect(16, 24, 12, 6, (250, 240, 214)); cv.hline(16, 24, 12, (255, 252, 238))
    cv.px(18, 26, (120, 80, 54)); cv.px(19, 27, (120, 80, 54)); cv.px(21, 26, (120, 80, 54)); cv.px(22, 27, (120, 80, 54)); cv.px(24, 26, (120, 80, 54)); cv.px(25, 27, (120, 80, 54))
    # 底脚
    cv.rect(6, 38, 4, 2, OUT); cv.rect(35, 38, 4, 2, OUT); cv.hline(8, 39, 29, (20, 20, 16), 80)
    return cv


def make_mailbox():
    cv = Cv(22, 30); arr = cv.a
    X, Y = np.meshgrid(np.arange(22), np.arange(30))
    soft_shadow(arr, 11, 26.5, 8.5, 2.2, a=80, col=(24, 34, 22))
    # 木桩
    cv.rect(9, 13, 5, 14, OUT)
    cv.rect(10, 14, 3, 12, WOOD[1]); cv.vline(10, 14, 12, WOOD[2]); cv.vline(12, 14, 12, WOOD[0])
    cv.rect(7, 26, 9, 2, OUT); cv.rect(8, 26, 7, 1, WOOD[2])
    # 信箱体（圆顶）
    cv.rect(2, 5, 16, 10, OUT)
    cv.rrect(3, 6, 14, 8, 3, RED)
    cv.rect(4, 6, 12, 3, RED_HI)
    cv.rect(4, 12, 12, 2, mix(RED, (60, 20, 20), 0.3))
    cv.hline(4, 9, 12, OUT); cv.hline(5, 9, 3, GOLD)
    cv.px(6, 11, mix(RED, (60, 20, 20), 0.35)); cv.px(7, 11, mix(RED, (60, 20, 20), 0.35))
    # 小旗
    cv.rect(17, 3, 3, 9, OUT); cv.rect(17, 4, 2, 6, WOOD[2]); cv.rect(15, 3, 4, 4, OUT); cv.hline(15, 4, 4, GOLD); cv.px(16, 4, (255, 250, 210))
    # 底托
    cv.rect(3, 14, 14, 2, OUT); cv.rect(4, 14, 12, 1, WOOD[2])
    return cv


def build_nature():
    out = {}
    out["tree_big"] = make_tree(92, 80, 46, 36, 33, 46, 46, 74, 8, tw=7)
    out["tree_small"] = make_tree(64, 54, 32, 25, 20, 32, 33, 49, 9, tw=5)
    out["bush"] = make_bush(11)
    out["bush_b"] = make_bush(12, berries=True)
    out["rock_big"] = make_rock_big()
    out["fountain"] = make_fountain()
    out["fence"] = make_fence()
    out["bin"] = make_bin()
    out["mailbox"] = make_mailbox()
    return out
