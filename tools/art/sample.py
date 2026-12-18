# -*- coding: utf-8 -*-
"""美术样张生成：农场实景（两套配色）+ 标题画面 + 审阅页。"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import *

OUT = os.path.join(ROOT, "art_samples")
os.makedirs(OUT, exist_ok=True)

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def H(P, key):
    return hexc(P[key])


# =====================================================================
# 地面 / 植被
# =====================================================================
def draw_ground(cv, P):
    g = [hexc(c) for c in P["grass"]]
    cv.rect(0, 0, 240, 160, g[2])
    rng = random.Random(11)
    for _ in range(30):
        cx = rng.randrange(0, 240); cy = rng.randrange(12, 160)
        rx = rng.randrange(10, 28); ry = rng.randrange(5, 13)
        col = g[3] if rng.random() < 0.5 else g[1]
        for yy in range(cy - ry, cy + ry):
            for xx in range(cx - rx, cx + rx):
                if ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1 and ((xx + yy) % 2 == 0) and rng.random() < 0.5:
                    cv.px(xx, yy, col)
    for _ in range(340):
        x = rng.randrange(0, 238); y = rng.randrange(14, 159); k = rng.random()
        if k < 0.55:
            cv.px(x, y, g[1]); cv.px(x + 1, y - 1, g[1]); cv.px(x + 2, y, g[1]); cv.px(x + 1, y, g[3])
        elif k < 0.82:
            cv.px(x, y, g[3]); cv.px(x + 1, y, g[4])
        else:
            cv.px(x, y, g[1])


def leafball(cv, cx, cy, r, P, rng):
    lf = [hexc(c) for c in P["leaf"]]
    out = hexc(P["leaf_d"])
    cv.ellipse(cx, cy, r + 1, r + 1, out)
    cv.ellipse(cx, cy, r, r, lf[1])
    for yy in range(int(cy - r), int(cy + r + 1)):
        for xx in range(int(cx - r), int(cx + r + 1)):
            dx = (xx - cx) / r; dy = (yy - cy) / r
            if dx * dx + dy * dy > 1.0:
                continue
            if dx + dy > 0.42 and (xx + yy) % 2 == 0:
                cv.px(xx, yy, lf[0])
    for _ in range(max(2, int(r * r / 24))):
        ang = rng.uniform(3.25, 4.6); dist = rng.uniform(0.15, 0.62) * r
        ex = cx + math.cos(ang) * dist; ey = cy + math.sin(ang) * dist
        rr = rng.uniform(0.16, 0.3) * r
        col = lf[3] if rng.random() < 0.5 else lf[2]
        for yy in range(int(ey - rr), int(ey + rr) + 1):
            for xx in range(int(ex - rr), int(ex + rr) + 1):
                if ((xx - ex) / rr) ** 2 + ((yy - ey) / rr) ** 2 <= 1 and ((xx - cx) / r) ** 2 + ((yy - cy) / r) ** 2 < 0.9:
                    cv.px(xx, yy, col)
    for _ in range(max(1, int(r / 5))):
        ang = rng.uniform(3.5, 4.35); dist = rng.uniform(0.2, 0.55) * r
        cv.px(int(cx + math.cos(ang) * dist), int(cy + math.sin(ang) * dist), lf[4])


def draw_forest_top(cv, P):
    rng = random.Random(5)
    lf = [hexc(c) for c in P["leaf"]]
    # 后排深色树冠
    for x in range(-6, 250, 20):
        leafball(cv, x + rng.randrange(-3, 4), -2 + rng.randrange(0, 5), rng.randrange(12, 16), P, rng)
    # 前排
    for x in range(-10, 252, 17):
        leafball(cv, x + rng.randrange(-3, 4), 2 + rng.randrange(0, 4), rng.randrange(10, 14), P, rng)
    # 树下的草地阴影带
    for x in range(0, 240):
        for k in range(3):
            if (x + k) % 2 == 0:
                cv.px(x, 17 + k, lf[0], 90 - k * 25)


def draw_tree(cv, cx, top_y, r, P, rng, trunk_h=20):
    wd = [hexc(c) for c in P["wood"]]; out = hexc(P["out"])
    lf = [hexc(c) for c in P["leaf"]]; ld = hexc(P["leaf_d"])
    tw = 8; tx = cx - tw // 2; ty = top_y + r - 2
    cv.ellipse(cx, ty + trunk_h + 1, 13, 3, hexc(P["grass"][0]), 150)  # 树影
    cv.rect(tx - 1, ty, tw + 2, trunk_h + 2, out)
    cv.rect(tx, ty, tw, trunk_h, wd[1])
    cv.rect(tx, ty, 2, trunk_h, wd[2])
    cv.rect(tx + tw - 2, ty, 2, trunk_h, wd[0])
    cv.px(tx + 2, ty + 4, wd[0]); cv.px(tx + 2, ty + 5, wd[0]); cv.px(tx + 5, ty + 9, wd[0]); cv.px(tx + 5, ty + 10, wd[0])
    cv.rect(tx - 2, ty + trunk_h - 1, 3, 3, out); cv.rect(tx + tw - 1, ty + trunk_h - 1, 3, 3, out)
    cv.rect(tx - 1, ty + trunk_h - 1, 2, 2, wd[1]); cv.rect(tx + tw - 1, ty + trunk_h - 1, 2, 2, wd[1])
    balls = [(cx, top_y + r * 0.12, r * 0.56),
             (cx - r * 0.50, top_y + r * 0.50, r * 0.50), (cx + r * 0.52, top_y + r * 0.48, r * 0.52),
             (cx - r * 0.24, top_y + r * 0.90, r * 0.48), (cx + r * 0.26, top_y + r * 0.88, r * 0.46)]
    balls = [(bx, by, br) for bx, by, br in balls]
    # 先统一画轮廓，再统一填底色，避免球与球之间出现内部描边线
    for bx, by, br in balls:
        cv.ellipse(bx, by, br + 1.3, br + 1.3, ld)
    for bx, by, br in balls:
        cv.ellipse(bx, by, br, br, lf[1])
    # 整棵树右下方向统一压暗
    for bx, by, br in balls:
        for yy in range(int(by - br), int(by + br + 1)):
            for xx in range(int(bx - br), int(bx + br + 1)):
                dx = (xx - bx) / br; dy = (yy - by) / br
                if dx * dx + dy * dy > 1.0:
                    continue
                if dx + dy > 0.35 and (xx + yy) % 2 == 0:
                    cv.px(xx, yy, lf[0])
                elif dx + dy > 1.05:
                    cv.px(xx, yy, lf[0])
    # 左上方向的高光团（只落在叶面底色上）
    for _ in range(30):
        ang = rng.uniform(3.35, 4.5); dist = rng.uniform(0.15, 1.0) * r
        ex = cx + math.cos(ang) * dist * 1.05; ey = (top_y + r * 0.5) + math.sin(ang) * dist * 0.95
        rr = rng.uniform(0.09, 0.2) * r
        col = lf[3] if rng.random() < 0.5 else lf[2]
        for yy in range(int(ey - rr), int(ey + rr) + 1):
            for xx in range(int(ex - rr), int(ex + rr) + 1):
                if ((xx - ex) / rr) ** 2 + ((yy - ey) / rr) ** 2 <= 1:
                    if tuple(cv.a[yy, xx, :3]) in (lf[1], lf[0]):
                        cv.px(xx, yy, col)
    # 叶面碎纹理
    for _ in range(int(r * 1.3)):
        ang = rng.uniform(0, 6.28); d0 = rng.uniform(0.05, 0.95) * r
        ex = int(cx + math.cos(ang) * d0 * 1.1); ey = int(top_y + r * 0.5 + math.sin(ang) * d0 * 0.85)
        cur = tuple(cv.a[ey, ex, :3]) if 0 <= ex < 240 and 0 <= ey < 160 else None
        if cur in (lf[1], lf[2]):
            cv.px(ex, ey, lf[2] if (ex + ey) % 2 else lf[4])
        elif cur == lf[0] and (ex + ey) % 3 == 0:
            cv.px(ex, ey, lf[1])


def draw_house(cv, P):
    out = hexc(P["out"]); out2 = hexc(P["out2"])
    wall = [hexc(c) for c in P["wall"]]; roof = [hexc(c) for c in P["roof"]]
    wd = [hexc(c) for c in P["wood"]]; dirt = [hexc(c) for c in P["dirt"]]
    misc = P["misc"]
    glass = hexc(misc["glass"]); glass_hi = hexc(misc["glass_hi"])
    gold = hexc(misc["gold"]); gold_d = hexc(misc["gold_d"])
    g = [hexc(c) for c in P["grass"]]

    # 右侧投影
    for yy in range(54, 96):
        for xx in range(99, 108):
            if (xx + yy) % 2 == 0 and xx < 99 + (96 - yy) // 6:
                cv.px(xx, yy, g[1], 150)

    # ---- 墙 ----
    wx0, wy0, wx1, wy1 = 22, 54, 98, 94
    cv.rect(wx0 - 1, wy0, wx1 - wx0 + 2, wy1 - wy0, out)
    cv.rect(wx0, wy0, wx1 - wx0, wy1 - wy0, wall[2])
    cv.rect(wx0, wy0, wx1 - wx0, 5, wall[1])            # 檐下阴影
    cv.rect(wx0, wy0 + 5, wx1 - wx0, 1, wall[1], 120)
    cv.vline(wx0, wy0, wy1 - wy0, wall[3])
    cv.vline(wx1 - 1, wy0, wy1 - wy0, wall[1])
    # 墙脚石基
    cv.rect(wx0, 88, wx1 - wx0, 6, dirt[1])
    for xx in range(wx0, wx1, 8):
        cv.vline(xx, 88, 6, dirt[0])
        if (xx // 8) % 2 == 0:
            cv.vline(xx + 3, 91, 3, dirt[0])
    cv.hline(wx0, 88, wx1 - wx0, out2)

    # ---- 屋顶 ----
    def roof_edges(y):
        t = (y - 24) / 28.0
        xl = 38 - 28 * t
        xr = 82 + 28 * t
        return xl, xr

    for y in range(22, 54):
        xl, xr = roof_edges(y)
        cv.hline(int(round(xl)) - 1, y, int(round(xr)) - int(round(xl)) + 3, out)
    for y in range(23, 52):
        xl, xr = roof_edges(y)
        for x in range(int(round(xl)), int(round(xr)) + 1):
            f = (x - xl) / max(1, (xr - xl))
            row = (y - 23) // 5; ry = (y - 23) % 5
            tx = (x + (row % 2) * 4) % 8
            base = roof[2]
            if f > 0.52:
                base = roof[1]
            if ry == 4:
                base = roof[0]
            elif ry == 0 and tx < 5:
                base = roof[3] if f <= 0.52 else roof[2]
            elif ry == 3 and tx == 3:
                base = roof[0]
            if y == 23:
                base = roof[4] if f <= 0.52 else roof[3]
            cv.px(x, y, base)
    # 屋脊
    cv.rect(36, 20, 48, 4, roof[3])
    cv.hline(36, 20, 48, roof[4])
    cv.hline(36, 23, 48, roof[0])
    cv.vline(36, 20, 4, out); cv.vline(83, 20, 4, out)
    cv.rect(35, 19, 50, 1, out)
    # 屋檐
    cv.rect(10, 51, 102, 3, roof[0])
    cv.hline(10, 51, 102, roof[1])
    for xx in range(12, 111, 6):
        cv.px(xx, 53, roof[3])
    cv.hline(9, 54, 104, out)

    # ---- 烟囱 ----
    cv.rect(77, 7, 13, 20, out)
    cv.rect(78, 8, 11, 18, roof[1])
    cv.rect(78, 8, 3, 18, roof[3])
    cv.vline(85, 8, 18, roof[0])
    for yy in (12, 16, 20):
        cv.hline(78, yy, 11, roof[0])
    cv.hline(81, 12, 1, roof[1]); cv.hline(84, 16, 1, roof[1])
    cv.rect(75, 5, 17, 4, roof[2]); cv.hline(75, 5, 17, roof[4]); cv.hline(75, 8, 17, roof[0])
    cv.vline(75, 5, 4, out); cv.vline(91, 5, 4, out)
    # 炊烟
    for (sx, sy, sr, al) in [(86, 2, 2.4, 210), (92, -2, 3.2, 170), (99, -7, 4.0, 130)]:
        cv.ellipse(sx, sy, sr, sr, (246, 240, 230), al)

    # ---- 门 ----
    cv.rect(49, 60, 22, 34, out)
    cv.rect(50, 61, 20, 33, wd[0])
    cv.rect(52, 63, 16, 31, wd[1])
    cv.rect(52, 63, 2, 31, wd[2])
    for xx in (56, 61, 65):
        cv.vline(xx, 63, 31, wd[0])
    cv.rect(53, 64, 14, 4, wd[0])
    cv.hline(52, 74, 16, wd[0])
    cv.rect(54, 67, 12, 6, out)
    cv.rect(55, 68, 10, 4, glass); cv.hline(55, 68, 10, glass_hi); cv.px(57, 69, (255, 255, 255)); cv.px(58, 70, (255, 255, 255))
    cv.px(65, 82, gold); cv.px(65, 83, gold_d); cv.px(65, 81, gold)
    # 门前台阶
    cv.rect(46, 94, 28, 4, out)
    cv.rect(47, 94, 26, 3, dirt[2]); cv.hline(47, 94, 26, dirt[3]); cv.hline(47, 96, 26, dirt[0])

    # ---- 窗户 ----
    for (x0, y0) in ((28, 62), (76, 62)):
        cv.rect(x0 - 2, y0 - 2, 22, 22, out)
        cv.rect(x0 - 1, y0 - 1, 20, 20, wd[1])
        cv.rect(x0 + 1, y0 + 1, 16, 16, glass)
        cv.rect(x0 + 1, y0 + 1, 16, 9, glass_hi)
        cv.px(x0 + 3, y0 + 3, (255, 255, 255)); cv.px(x0 + 4, y0 + 3, (255, 255, 255)); cv.px(x0 + 3, y0 + 4, (255, 255, 255))
        cv.px(x0 + 12, y0 + 11, (255, 255, 255)); cv.px(x0 + 13, y0 + 11, (255, 255, 255))
        cv.vline(x0 + 8, y0 + 1, 16, wd[0]); cv.vline(x0 + 9, y0 + 1, 16, wd[0])
        cv.hline(x0 + 1, y0 + 8, 16, wd[0]); cv.hline(x0 + 1, y0 + 9, 16, wd[0])
        cv.rect(x0 - 3, y0 + 18, 24, 3, out); cv.rect(x0 - 2, y0 + 18, 22, 2, wd[3]); cv.hline(x0 - 2, y0 + 20, 22, wd[0])

    # 左边窗下的花箱
    fx, fy = 25, 84
    cv.rect(fx, fy, 24, 9, out)
    cv.rect(fx + 1, fy + 1, 22, 7, wd[1]); cv.hline(fx + 1, fy + 1, 22, wd[2]); cv.hline(fx + 1, fy + 6, 22, wd[0])
    rng = random.Random(3)
    for i, xx in enumerate(range(fx + 2, fx + 23, 3)):
        col = hexc(P["flower"][i % 3])
        cv.rect(xx, fy - 2, 2, 3, hexc(P["leaf"][2]))
        cv.px(xx, fy - 3, hexc(P["leaf"][3])); cv.px(xx + 1, fy - 4, col); cv.px(xx + 1, fy - 3, hexc(P["flower"][1])); cv.px(xx, fy - 4, col)


def draw_path(cv, P):
    d = [hexc(c) for c in P["dirt"]]
    rng = random.Random(21)
    # 纵向连接（门下 → 主路）
    cv.rect(48, 94, 24, 8, d[1])
    # 主路：y 96..110
    for x in range(46, 240):
        top = 96 + int(round(math.sin(x * 0.21) * 1.1 + math.sin(x * 0.07) * 0.8))
        bot = 110 + int(round(math.sin(x * 0.17 + 1.3) * 1.1))
        cv.vline(x, top, bot - top + 1, d[1])
        cv.px(x, top - 1, d[0]); cv.px(x, bot + 1, d[0])
        cv.px(x, top, d[2]) if (x * 7) % 5 < 2 else None
    # 路面细节
    for _ in range(150):
        x = rng.randrange(48, 238); y = rng.randrange(98, 110)
        k = rng.random()
        if k < 0.45:
            cv.px(x, y, d[2]); cv.px(x + 1, y, d[2])
        elif k < 0.75:
            cv.px(x, y, d[3]); cv.px(x + 1, y, d[3]); cv.px(x + 1, y + 1, d[2])
        else:
            cv.px(x, y, d[0])
    # 小石子
    for (x, y) in [(78, 104), (104, 101), (150, 106), (190, 102), (214, 107), (62, 105)]:
        cv.rect(x, y, 3, 2, d[2]); cv.px(x, y, d[3]); cv.px(x + 1, y + 1, d[0])


def soil_tile(cv, x, y, P, wet=False):
    s = [hexc(c) for c in (P["soilw"] if wet else P["soil"])]
    cv.rect(x, y, 16, 16, s[1])
    cv.hline(x, y, 16, s[2]); cv.vline(x, y, 16, s[2])
    cv.hline(x, y + 15, 16, s[0]); cv.vline(x + 15, y, 16, s[0])
    # 垄沟
    for row, yy in enumerate((y + 4, y + 9, y + 13)):
        off = (row % 2) * 2
        for xx in range(x + 2 + off, x + 14, 4):
            cv.px(xx, yy, s[0]); cv.px(xx + 1, yy, s[0])
            cv.px(xx, yy - 1, s[2]); cv.px(xx + 2, yy - 1, s[3] if not wet else s[2])


def crop_sprout(cv, x, y, P, stage):
    lf = [hexc(c) for c in P["leaf"]]
    cx = x + 8
    if stage == 1:  # 刚冒芽
        cv.px(cx, y + 9, lf[2]); cv.px(cx - 1, y + 8, lf[3]); cv.px(cx + 1, y + 8, lf[3])
        cv.px(cx, y + 10, lf[1]); cv.px(cx - 2, y + 8, lf[2]); cv.px(cx + 2, y + 8, lf[2])
    elif stage == 2:  # 半大
        cv.vline(cx, y + 6, 6, lf[1])
        for (dx, dy) in [(-3, 7), (-4, 6), (3, 7), (4, 6), (-2, 9), (2, 9), (-4, 9), (4, 9)]:
            cv.px(cx + dx, y + dy, lf[3])
        cv.px(cx - 1, y + 6, lf[4]); cv.px(cx + 1, y + 6, lf[4]); cv.px(cx, y + 5, lf[4])
        cv.px(cx - 3, y + 8, lf[2]); cv.px(cx + 3, y + 8, lf[2])


def crop_turnip(cv, x, y, P):
    out = hexc(P["out"]); lf = [hexc(c) for c in P["leaf"]]; ld = hexc(P["leaf_d"])
    cx = x + 8
    # 叶子（三片扇形展开）
    for (lx, ly, rx, ry, hi) in [(cx - 3.2, y + 5.0, 2.6, 3.4, lf[2]),
                                 (cx + 3.2, y + 5.0, 2.6, 3.4, lf[2]),
                                 (cx, y + 3.6, 2.8, 4.0, lf[3])]:
        cv.ellipse(lx, ly, rx + 1.0, ry + 1.0, ld)
    for (lx, ly, rx, ry, hi) in [(cx - 3.2, y + 5.0, 2.6, 3.4, lf[3]),
                                 (cx + 3.2, y + 5.0, 2.6, 3.4, lf[3]),
                                 (cx, y + 3.6, 2.8, 4.0, lf[4])]:
        cv.ellipse(lx, ly, rx, ry, lf[2])
        cv.ellipse(lx - 0.4, ly - 0.6, rx * 0.5, ry * 0.55, hi)
    cv.vline(cx, y + 4, 4, lf[1]); cv.px(cx - 3, y + 6, lf[1]); cv.px(cx + 3, y + 6, lf[1])
    # 白萝卜：上宽下窄
    cv.ellipse(cx, y + 11, 5.6, 4.2, out)
    cv.rect(cx - 5, y + 11, 10, 3, out)
    cv.rect(cx - 2, y + 14, 4, 2, out)
    # 内部
    cv.ellipse(cx, y + 11, 4.6, 3.3, (250, 246, 238))
    cv.rect(cx - 4, y + 11, 8, 2, (250, 246, 238))
    cv.rect(cx - 1, y + 13, 3, 2, (250, 246, 238))
    # 受光 / 背光
    cv.hline(cx - 3, y + 9, 4, (255, 255, 255)); cv.px(cx - 4, y + 10, (255, 255, 255))
    cv.hline(cx - 3, y + 13, 5, (214, 198, 190)); cv.px(cx + 3, y + 11, (214, 198, 190))
    cv.px(cx, y + 14, (214, 198, 190))
    # 顶部一点青
    cv.px(cx - 2, y + 8, (196, 226, 170)); cv.px(cx, y + 8, (196, 226, 170)); cv.px(cx + 2, y + 8, (196, 226, 170))


def crop_cabbage(cv, x, y, P):
    out = hexc(P["leaf_d"]); lf = [hexc(c) for c in P["leaf"]]
    cx, cy = x + 8, y + 9
    cv.ellipse(cx, cy, 8.2, 6.8, out)
    # 外圈叶片（一圈小鼓包）
    for i in range(9):
        ang = math.radians(200 + i * 22)
        bx = cx + math.cos(ang) * 5.4; by = cy + math.sin(ang) * 4.2
        cv.ellipse(bx, by, 2.9, 2.7, lf[2] if i % 2 else lf[1])
    cv.ellipse(cx, cy, 5.6, 4.6, lf[2])
    cv.ellipse(cx - 0.8, cy - 0.6, 4.4, 3.6, lf[3])
    cv.ellipse(cx - 1.2, cy - 1.0, 3.0, 2.4, lf[4])
    cv.hline(cx - 3, cy - 2, 3, (255, 255, 240))
    # 叶脉与褶皱
    for (dx, dy) in [(-5, 2), (5, 2), (0, 4), (-2, 5), (3, -4), (-4, -3)]:
        cv.px(cx + dx, cy + dy, lf[0])
    cv.px(cx + 2, cy + 1, lf[3]); cv.px(cx - 4, cy, lf[2])


def draw_field(cv, P):
    x0, y0 = 10, 112
    cv.rect(x0 - 2, y0 - 2, 9 * 16 + 4, 3 * 16 + 4, hexc(P["out"]), 110)
    layout = [
        # row0: 空地 / 刚播种
        ["dry", "wet", "seed", "dry", "dry", "dry", "dry", "dry", "dry"],
        ["wet", "sprout1", "sprout1", "sprout1", "wet", "sprout2", "sprout2", "dry", "dry"],
        ["turnip", "turnip", "turnip", "wet", "cabbage", "cabbage", "cabbage", "sprout2", "sprout2"],
    ]
    for r, row in enumerate(layout):
        for c, kind in enumerate(row):
            x, y = x0 + c * 16, y0 + r * 16
            wet = kind in ("wet", "sprout1")
            soil_tile(cv, x, y, P, wet)
            if kind == "seed":
                for dx, dy in [(-3, -2), (0, 1), (3, -1), (-1, -4), (2, 3), (-4, 2)]:
                    cv.px(x + 8 + dx, y + 9 + dy, (250, 240, 210))
            elif kind == "sprout1":
                crop_sprout(cv, x, y, P, 1)
            elif kind == "sprout2":
                crop_sprout(cv, x, y, P, 2)
            elif kind == "turnip":
                crop_turnip(cv, x, y, P)
            elif kind == "cabbage":
                crop_cabbage(cv, x, y, P)


def draw_fence(cv, P, x0=98, x1=152, y=100):
    wd = [hexc(c) for c in P["wood"]]; out = hexc(P["out"])
    for x in range(x0, x1, 14):
        cv.rect(x, y, 4, 11, out)
        cv.rect(x + 1, y + 1, 2, 9, wd[1]); cv.vline(x + 1, y + 1, 9, wd[2]); cv.hline(x + 1, y + 10, 2, wd[0])
    for ry in (y + 1, y + 5):
        cv.rect(x0, ry, x1 - x0 + 4, 3, out)
        cv.rect(x0, ry + 1, x1 - x0 + 4, 1, wd[2])


def draw_pond(cv, P):
    cx, cy, rx, ry = 208, 142, 36, 28
    w = [hexc(c) for c in P["water"]]; d = [hexc(c) for c in P["dirt"]]; out = hexc(P["out"])
    rng = random.Random(9)

    def wob(x, y, k=1.0):
        ang = math.atan2((y - cy) / ry, (x - cx) / rx)
        f = 1.0 + 0.045 * math.sin(ang * 3 + 0.8) + 0.02 * math.sin(ang * 5 + 2.0)
        return ((x - cx) / (rx * k * f)) ** 2 + ((y - cy) / (ry * k * f)) ** 2

    for yy in range(cy - 40, 162):
        for xx in range(cx - 48, 242):
            v = wob(xx, yy, 1.14)
            if v <= 1.0:
                cv.px(xx, yy, d[2])
            elif v <= 1.14:
                cv.px(xx, yy, d[0])
    for yy in range(cy - 40, 162):
        for xx in range(cx - 48, 242):
            v = wob(xx, yy, 1.0)
            if v <= 1.0:
                if v > 0.86:
                    cv.px(xx, yy, w[0])
                else:
                    cv.px(xx, yy, w[2])
            # 深水区
            v2 = wob(xx - 3, yy - 2, 0.68)
            if v2 <= 1.0 and v <= 0.86:
                cv.px(xx, yy, w[1] if (xx + yy) % 2 == 0 else w[2])
            v3 = wob(xx - 5, yy - 3, 0.4)
            if v3 <= 1.0:
                cv.px(xx, yy, w[0] if (xx + yy) % 2 == 0 else w[1])
    # 波纹
    for (x, y, ln) in [(188, 130, 7), (200, 122, 5), (214, 127, 8), (206, 138, 5), (222, 144, 6), (192, 150, 6), (216, 154, 5)]:
        cv.hline(x, y, ln, w[3]); cv.hline(x + 1, y + 1, ln - 2, w[4], 160)
    # 闪光
    for (x, y) in [(196, 128), (210, 132), (224, 136), (202, 146)]:
        cv.px(x, y, w[4]); cv.px(x + 1, y, w[4]); cv.px(x, y - 1, (255, 255, 255))
    # 岸边石头
    for (x, y) in [(175, 128), (183, 118), (228, 118)]:
        cv.ellipse(x, y, 4, 3, out); cv.ellipse(x, y - 1, 3, 2, d[1]); cv.px(x - 1, y - 2, d[3])
    # 香蒲
    for (bx, by, h) in [(177, 128, 13), (182, 124, 16), (171, 132, 10)]:
        lf = [hexc(c) for c in P["leaf"]]
        for i in range(h):
            cv.px(bx, by - i, lf[2] if i % 3 else lf[3])
        cv.rect(bx - 1, by - h - 1, 3, 6, hexc(P["wood"][0])); cv.px(bx - 1, by - h, hexc(P["wood"][2])); cv.hline(bx - 1, by - h - 2, 3, hexc(P["out"]))
    # 荷叶
    for (lx, ly, s) in [(196, 136, 1.0), (218, 146, 0.75)]:
        rr = 7 * s
        cv.ellipse(lx, ly, rr + 1, rr * 0.62 + 1, hexc(P["leaf_d"]))
        cv.ellipse(lx, ly, rr, rr * 0.62, hexc(P["leaf"][2]))
        cv.ellipse(lx - 1.5, ly - 1, rr * 0.55, rr * 0.3, hexc(P["leaf"][3]))
        cv.px(int(lx + rr * 0.6), int(ly), hexc(P["leaf_d"])); cv.px(int(lx + rr * 0.3), int(ly + 1), hexc(P["leaf_d"]))


def draw_bin(cv, P):
    wd = [hexc(c) for c in P["wood"]]; out = hexc(P["out"]); g = [hexc(c) for c in P["grass"]]
    gold = hexc(P["misc"]["gold"]); gold_d = hexc(P["misc"]["gold_d"])
    # 影子
    for yy in range(94, 100):
        cv.ellipse(132, yy, 20 - (yy - 95), 2, g[1], 120)
    # 箱体
    cv.rect(116, 78, 33, 19, out)
    cv.rect(117, 79, 31, 17, wd[1])
    cv.rect(117, 79, 31, 2, wd[3])
    for xx in (123, 130, 137, 143):
        cv.vline(xx, 81, 15, wd[0])
    cv.hline(117, 95, 31, wd[0])
    cv.rect(119, 84, 27, 6, wd[0]); cv.rect(120, 85, 25, 4, wd[2])
    # 打开的内腔
    cv.rect(118, 74, 29, 6, out)
    cv.rect(119, 75, 27, 4, (44, 34, 28))
    cv.hline(119, 75, 27, (70, 54, 42))
    # 掀起的盖子
    cv.rect(116, 68, 33, 8, out)
    cv.rect(117, 69, 31, 6, wd[2])
    cv.hline(117, 69, 31, wd[3]); cv.hline(117, 74, 31, wd[0])
    cv.vline(121, 70, 4, wd[0]); cv.vline(128, 70, 4, wd[0]); cv.vline(135, 70, 4, wd[0]); cv.vline(142, 70, 4, wd[0])
    # 金色箭头标记
    cv.px(132, 86, gold); cv.hline(130, 87, 5, gold); cv.px(132, 88, gold)
    cv.hline(130, 88, 5, gold_d) if False else None


def draw_mailbox(cv, P):
    out = hexc(P["out"]); wd = [hexc(c) for c in P["wood"]]; m = P["misc"]
    red = hexc(m["red"]); red_hi = hexc(m["red_hi"]); gold = hexc(m["gold"])
    cv.rect(107, 84, 4, 12, out); cv.rect(108, 84, 2, 12, wd[1]); cv.vline(108, 84, 12, wd[2])
    cv.rect(103, 75, 13, 11, out)
    cv.rect(104, 76, 11, 9, red)
    cv.rect(104, 76, 11, 2, red_hi)
    cv.rect(106, 80, 7, 2, (60, 30, 26))
    cv.rect(114, 74, 4, 5, gold); cv.px(114, 74, out); cv.px(117, 78, out)


def flower(cv, x, y, P, kind):
    fl = [hexc(c) for c in P["flower"]]; lf = [hexc(c) for c in P["leaf"]]
    gold = hexc(P["misc"]["gold"]); gold_d = hexc(P["misc"]["gold_d"])
    if kind == 0:    # 白色雏菊
        petal, center = fl[0], gold
    elif kind == 1:  # 小黄花
        petal, center = fl[1], gold_d
    else:            # 粉花
        petal, center = fl[2], fl[3]
    for dx, dy in [(0, -2), (-1, -1), (0, -1), (1, -1), (-2, 0), (-1, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)]:
        cv.px(x + dx, y + dy, petal)
    cv.px(x, y, center)
    # 茎叶
    cv.px(x, y + 3, lf[2]); cv.px(x - 1, y + 3, lf[3]); cv.px(x + 1, y + 4, lf[1]); cv.px(x - 1, y + 4, lf[2])


def draw_scatter(cv, P):
    rng = random.Random(42)
    def blocked(x, y):
        return (6 <= x <= 114 and 16 <= y <= 102) or (40 <= x <= 240 and 92 <= y <= 114) or (4 <= x <= 158 and 106 <= y <= 160) \
            or (160 <= x <= 240 and 104 <= y <= 160) or (168 <= x <= 228 and 0 <= y <= 68) or (0 <= x <= 22 and 0 <= y <= 52)
    pts = []
    tries = 0
    while len(pts) < 13 and tries < 1200:
        tries += 1
        x = rng.randrange(8, 232); y = rng.randrange(30, 156)
        if blocked(x, y) or blocked(x + 6, y + 4) or blocked(x - 5, y - 3):
            continue
        if any(abs(x - px) < 16 and abs(y - py) < 13 for px, py in pts):
            continue
        pts.append((x, y))
    for i, (x, y) in enumerate(pts):
        k = i % 5
        if k in (0, 1, 2):          # 花丛
            flower(cv, x, y, P, i % 3)
            flower(cv, x + 5, y + 2, P, (i + 1) % 3)
            if k == 0:
                flower(cv, x - 4, y + 4, P, (i + 2) % 3)
        else:                        # 小石头
            g = [hexc(c) for c in P["soil"]]
            cv.ellipse(x, y, 3.4, 2.4, hexc(P["out"])); cv.ellipse(x, y - 1, 2.4, 1.5, g[2]); cv.px(x - 1, y - 1, g[3])
            cv.px(x + 1, y + 1, g[0])
    # 蝴蝶
    y = hexc(P["flower"][1]); o = hexc(P["wood"][0])
    bx, by = 162, 70
    cv.px(bx, by, o); cv.px(bx - 2, by - 1, y); cv.px(bx - 1, by - 1, y); cv.px(bx + 1, by - 1, y); cv.px(bx + 2, by - 1, y)
    cv.px(bx - 2, by + 1, hexc(P["flower"][2])); cv.px(bx - 1, by + 1, y); cv.px(bx + 1, by + 1, y); cv.px(bx + 2, by + 1, hexc(P["flower"][2]))


# =====================================================================
# 人物 / 头像
# =====================================================================
def draw_portrait(cv, x, y, P, variant):
    """26x26 商店老板娘「阿禾」头像。x,y 为 26x26 框左上角，自动裁切。"""
    out = hexc(P["out"]); ink = hexc(P["ink"])
    st = CH_STYLE[variant]
    hair_d = hexc(st["hair_d"]); hair = hexc(st["hair"]); skin = hexc(st["skin"]); skin_s = hexc(st["skin_s"])
    shirt = hexc(st["shirt"]); shirt_s = hexc(st["shirt_s"])
    apron = hexc(st["pants"]); apron_hi = hexc(st["pants_hi"])
    hair_hi = tuple(min(255, int(c * 1.32 + 16)) for c in hair)
    blush = (240, 150, 140)
    W = H = 26
    buf = {}

    def PX(dx, dy, c):
        if 0 <= dx < W and 0 <= dy < H:
            buf[(dx, dy)] = c

    def ELL(cx, cy, rx, ry, c):
        for yy in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for xx in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1.0:
                    PX(xx, yy, c)

    def RECT(x0, y0, w, h, c):
        for yy in range(y0, y0 + h):
            for xx in range(x0, x0 + w):
                PX(xx, yy, c)

    # 肩膀 / 衣服
    ELL(13, 31, 15, 8, out); ELL(13, 31, 14, 7, shirt)
    RECT(6, 25, 14, 1, shirt); RECT(6, 25, 14, 1, shirt_s)
    RECT(8, 24, 10, 2, apron); RECT(9, 24, 8, 1, apron_hi)
    PX(7, 25, apron); PX(18, 25, apron)
    # 发髻
    ELL(13, 4, 5.2, 4.2, out); ELL(13, 4, 4.2, 3.2, hair)
    RECT(11, 0, 3, 1, hair_d); PX(10, 2, hair_hi); PX(11, 2, hair_hi); PX(12, 1, hair_hi)
    # 后发
    ELL(13, 13, 11, 10, out); ELL(13, 13, 10, 9, hair)
    # 脸
    ELL(13, 15, 8, 8, out); ELL(13, 15, 7.1, 7.2, skin)
    # 脸部右下阴影
    for dx in range(4, 22):
        for dy in range(8, 24):
            if buf.get((dx, dy)) == skin and (dx - 13) * 0.8 + (dy - 15) * 0.6 > 5.6:
                PX(dx, dy, skin_s)
    # 刘海（波浪边）
    for dx in range(4, 22):
        edge = 9 + int(round(1.3 * math.sin((dx - 4) * 0.9) + 1.0))
        for dy in range(2, edge):
            if ((dx - 13) / 10.6) ** 2 + ((dy - 13) / 10.4) ** 2 <= 1.0:
                PX(dx, dy, hair)
        PX(dx, edge - 1, hair_d) if dx % 2 == 0 else None
        if abs(dx - 13) <= 6 and dx % 4 == 1:
            PX(dx, edge, hair_d)
    # 两侧鬓发垂下
    for dy in range(9, 20):
        PX(3, dy, hair) if dy < 17 else None
        PX(4, dy, hair); PX(22, dy, hair) if dy < 17 else None
        PX(21, dy, hair)
    for dy in range(15, 20):
        PX(5, dy, hair); PX(20, dy, hair)
        if dy >= 18:
            PX(5, dy, hair_d); PX(20, dy, hair_d)
    # 头发高光
    for (dx, dy) in [(8, 5), (9, 5), (10, 5), (9, 4), (16, 4), (17, 5), (18, 6)]:
        PX(dx, dy, hair_hi)
    for (dx, dy) in [(15, 5), (16, 5)]:
        PX(dx, dy, hair_d)
    # 眼睛 + 眉
    for ex in (8, 17):
        RECT(ex, 15, 2, 3, ink)
        PX(ex, 15, (255, 255, 255))
        PX(ex, 14, hair_d); PX(ex + 1, 14, hair_d)
        PX(ex - 1, 13, hair_d); PX(ex, 13, hair_d); PX(ex + 1, 13, hair_d); PX(ex + 2, 13, hair_d)
    # 腮红
    PX(6, 18, blush); PX(7, 18, blush); PX(18, 18, blush); PX(19, 18, blush)
    # 鼻子与嘴
    PX(13, 17, skin_s)
    PX(11, 19, (168, 84, 74)); PX(12, 20, (168, 84, 74)); PX(13, 20, (168, 84, 74)); PX(14, 19, (168, 84, 74))
    PX(12, 19, skin_s); PX(13, 19, skin_s)

    for (dx, dy), c in buf.items():
        cv.px(x + dx, y + dy, c)


def draw_char(cv, P, variant, x, y):
    pal = ch_pal(P, variant)
    # 落影
    cv.ellipse(x + 8, y + 23, 7, 2.2, hexc(P["dirt"][0]), 150)
    rows = FARMER_FRONT
    assert all(len(r) == 16 for r in rows), [len(r) for r in rows]
    cv.grid(rows, x, y, pal)


# =====================================================================
# UI：HUD / 对话框
# =====================================================================
SUN_ICON = [
    "..g..g..",
    ".g.gg.g.",
    "..gyyg..",
    "ggyYygg.",
    "..gyyg..",
    ".g.gg.g.",
    "..g..g..",
]


def draw_hud(cv, P, date_s="春3日 周三", time_s="06:20", money_s="500G"):
    ui = P["ui"]; m = P["misc"]
    fill, border, hi, lo = hexc(ui["fill"]), hexc(ui["border"]), hexc(ui["hi"]), hexc(ui["lo"])
    tw = cv.text_w(time_s); dw = cv.text_w(date_s); mw = cv.text_w(money_s)
    icon_w = 7; coin_d = 8
    line2 = tw + 5 + icon_w + 6 + coin_d + 3 + mw
    w = max(dw, line2) + 14
    x, y, h = 4, 4, 36
    cv.panel(x, y, w, h, fill, border, hi, lo)
    cv.text(x + 7, y + 5, date_s, hexc(ui["text"]))
    cv.text(x + 7, y + 21, time_s, hexc(ui["accent"]))
    # 天气图标
    ix = x + 7 + tw + 5
    pal = {"g": hexc(m["gold_d"]), "y": hexc(m["gold"]), "Y": (255, 250, 210)}
    cv.grid(SUN_ICON, ix, y + 21, pal)
    # 金币
    cx, cy = ix + icon_w + 6 + 3, y + 24
    cv.ellipse(cx, cy, 4, 4, border); cv.ellipse(cx, cy, 3, 3, hexc(m["gold"]))
    cv.px(cx - 1, cy - 1, (255, 248, 200)); cv.vline(cx, cy - 1, 3, hexc(m["gold_d"]))
    cv.text(cx + 7, y + 21, money_s, hexc(ui["text"]))


def draw_dialog(cv, P, variant, name="阿禾", lines=("早上好！萝卜四天就能收，", "记得每天浇水哦。")):
    ui = P["ui"]
    fill, border, hi, lo = hexc(ui["fill"]), hexc(ui["border"]), hexc(ui["hi"]), hexc(ui["lo"])
    x, y, w, h = 8, 112, 224, 42
    # 名字标签（底部被主面板压住 1px）
    cv.panel(x + 36, y - 16, 42, 17, fill, border, hi, lo, r=3)
    cv.text(x + 47, y - 12, name, hexc(ui["accent"]))
    cv.panel(x, y, w, h, fill, border, hi, lo)
    # 头像框
    cv.rect(x + 5, y + 4, 34, 34, border)
    cv.rect(x + 7, y + 6, 30, 30, hexc(P["grass"][3]))
    cv.rect(x + 7, y + 6, 30, 6, hexc(P["grass"][4]), 140)
    draw_portrait(cv, x + 9, y + 8, P, variant)
    # 正文
    cv.text(x + 44, y + 6, lines[0], hexc(ui["text"]))
    cv.text(x + 44, y + 21, lines[1], hexc(ui["text"]))
    # 继续提示 ▼
    ax, ay = x + w - 16, y + h - 12
    ac = hexc(ui["accent"])
    for i in range(4):
        cv.hline(ax + i, ay + i, 7 - i * 2, ac)
    cv.hline(ax + 2, ay + 3, 3, ac) if False else None


# =====================================================================
# 场景合成
# =====================================================================
def build_scene(P, variant, dialog=True, time_s="06:20", date_s="春3日 周三", money_s="500G"):
    cv = Cv(240, 160)
    rng = random.Random(8)
    draw_ground(cv, P)
    draw_forest_top(cv, P)
    draw_tree(cv, 2, 18, 20, P, rng, trunk_h=14)          # 左缘被裁的树
    draw_tree(cv, 196, 8, 34, P, rng, trunk_h=20)          # 右侧大树
    draw_path(cv, P)
    draw_house(cv, P)
    draw_field(cv, P)
    draw_fence(cv, P)
    draw_pond(cv, P)
    draw_bin(cv, P)
    draw_mailbox(cv, P)
    draw_scatter(cv, P)
    draw_char(cv, P, variant, 82, 78)
    draw_hud(cv, P, date_s=date_s, time_s=time_s, money_s=money_s)
    if dialog:
        draw_dialog(cv, P, variant)
    return cv


# =====================================================================
# 标题画面
# =====================================================================
def dither_band(cv, y0, y1, c0, c1, spread=26):
    c0 = hexc(c0) if isinstance(c0, str) else c0
    c1 = hexc(c1) if isinstance(c1, str) else c1
    for y in range(y0, y1):
        t = (y - y0) / max(1, (y1 - y0 - 1))
        c = [c0[i] + (c1[i] - c0[i]) * t for i in range(3)]
        for x in range(cv.w):
            th = BAYER[y % 4][x % 4] / 16.0 - 0.5
            col = tuple(max(0, min(255, int(c[i] + th * spread))) for i in range(3))
            cv.px(x, y, col)


def cloud(cv, cx, cy, s, body, shade, hi):
    parts = [(0, 0, 10 * s), (-11 * s, 3 * s, 7 * s), (11 * s, 3 * s, 8 * s), (-4 * s, -5 * s, 7 * s), (6 * s, -4 * s, 6 * s)]
    for (dx, dy, r) in parts:
        cv.ellipse(cx + dx, cy + dy + 2, r, r * 0.72, shade)
    for (dx, dy, r) in parts:
        cv.ellipse(cx + dx, cy + dy, r, r * 0.72, body)
    for (dx, dy, r) in parts[:1]:
        cv.ellipse(cx + dx - r * 0.3, cy + dy - r * 0.35, r * 0.5, r * 0.3, hi)


def build_title(P, variant="A", with_ui=True, W=320, H=184):
    cv = Cv(W, H)
    # 天空：拂晓暖色到淡蓝（按 320×184 重新排布）
    dither_band(cv, 0, 40, "#5d9fd4", "#8cc0e0")
    dither_band(cv, 40, 70, "#8cc0e0", "#e9d9b6")
    dither_band(cv, 70, 96, "#e9d9b6", "#f6bf86")
    dither_band(cv, 96, 112, "#f6bf86", "#f9d9a0")
    # 太阳（右上）
    sx, sy = W - 40, 58
    cv.ellipse(sx, sy, 21, 21, (255, 236, 190), 64)
    cv.ellipse(sx, sy, 15, 15, (255, 242, 204), 110)
    cv.ellipse(sx, sy, 11, 11, (255, 250, 226))
    cv.ellipse(sx - 2, sy - 2, 6, 6, (255, 255, 244))
    # 云
    cloud(cv, 50, 34, 1.5, (255, 250, 240), (232, 208, 190), (255, 255, 252))
    cloud(cv, 132, 64, 0.85, (255, 244, 228), (240, 200, 176), (255, 252, 244))
    cloud(cv, 296, 26, 1.1, (255, 248, 236), (234, 206, 186), (255, 255, 250))
    cloud(cv, 228, 48, 0.62, (255, 246, 232), (238, 206, 184), (255, 255, 250))

    # 远山
    def hill(y_base, amp, freq, phase, col, edge=None):
        for x in range(W):
            y = int(y_base + math.sin(x * freq + phase) * amp + math.sin(x * freq * 2.3 + phase * 2) * amp * 0.35)
            cv.vline(x, y, H - y, col)
            if edge:
                cv.px(x, y, edge)
    hill(96, 5, 0.026, 0.5, (176, 206, 196), (206, 226, 214))
    hill(103, 6, 0.021, 2.1, (128, 172, 146), (160, 196, 168))
    # 中景：山坡农场
    hill(114, 7, 0.017, 4.0, hexc(P["grass"][1]), hexc(P["grass"][3]))

    # 右侧小农舍
    hx, hy = 232, 96
    roof = [hexc(c) for c in P["roof"]]; wall = [hexc(c) for c in P["wall"]]
    cv.rect(hx, hy, 20, 13, hexc(P["out"])); cv.rect(hx + 1, hy + 1, 18, 11, wall[2]); cv.rect(hx + 1, hy + 1, 18, 2, wall[1])
    cv.rect(hx + 8, hy + 5, 4, 7, hexc(P["wood"][1])); cv.px(hx + 11, hy + 9, hexc(P["misc"]["gold"]))
    cv.rect(hx + 3, hy + 5, 4, 4, hexc(P["misc"]["glass_hi"])); cv.rect(hx + 14, hy + 5, 3, 4, hexc(P["misc"]["glass_hi"]))
    cv.rect(hx - 3, hy - 1, 26, 2, roof[0])
    cv.rect(hx - 1, hy - 6, 22, 5, roof[2]); cv.rect(hx + 2, hy - 8, 16, 2, roof[3]); cv.hline(hx + 2, hy - 8, 16, roof[4])
    cv.rect(hx + 14, hy - 12, 4, 6, roof[1]); cv.vline(hx + 17, hy - 12, 6, roof[0]); cv.hline(hx + 13, hy - 12, 6, roof[0])
    # 农舍旁的小树
    trng = random.Random(4)
    leafball(cv, 220, 105, 6, P, trng); cv.rect(219, 109, 3, 5, hexc(P["wood"][0]))
    leafball(cv, 270, 106, 6, P, trng); cv.rect(269, 110, 3, 5, hexc(P["wood"][0]))
    # 天边飞鸟
    for (bx, by) in [(60, 48), (68, 44), (50, 56), (86, 42), (132, 34), (186, 42)]:
        c = (96, 74, 64)
        cv.px(bx, by, c); cv.px(bx - 1, by - 1, c); cv.px(bx + 1, by - 1, c); cv.px(bx - 2, by - 1, c); cv.px(bx + 2, by - 1, c)

    # 前景草坡
    g = [hexc(c) for c in P["grass"]]
    def slope_y(x):
        return int(118 - math.sin((x - 24) * 0.011) * 6 - abs(x - W / 2) * 0.018)
    for x in range(W):
        y = slope_y(x)
        for yy in range(y, H):
            cv.px(x, yy, g[2] if (yy - y) > 3 else g[3])
        cv.px(x, y, g[4])

    # 通往农舍的小路（从底部弯向农舍方向）
    d = [hexc(c) for c in P["dirt"]]
    road_y0 = 126
    def road_cx(y):
        t = (y - road_y0) / float(H - 1 - road_y0)
        return W / 2 + math.sin(t * 2.4 + 0.4) * 14 * (1 - t * 0.3) + t * 62
    def on_road(x, y):
        t = (y - road_y0) / float(H - 1 - road_y0)
        cxp = road_cx(y)
        half = 2 + t * 14
        return cxp - half - 1 <= x <= cxp + half + 1

    frng = random.Random(15)
    for _ in range(300):
        x = frng.randrange(0, W - 2); y = frng.randrange(124, H - 1)
        if on_road(x, y):
            continue
        if frng.random() < 0.6:
            cv.px(x, y, g[1]); cv.px(x + 1, y - 1, g[1]); cv.px(x + 2, y, g[1]); cv.px(x + 1, y, g[3])
        else:
            cv.px(x, y, g[4])
    # 草坡顶部的亮边小点
    for x in range(0, W, 3):
        if (x // 3) % 2 == 0:
            cv.px(x, slope_y(x) + 2, g[4])

    for y in range(road_y0, H):
        t = (y - road_y0) / float(H - 1 - road_y0)
        cxp = road_cx(y)
        half = 2 + t * 14
        for x in range(int(cxp - half), int(cxp + half) + 1):
            col = d[1]
            if x <= cxp - half + 1 or x >= cxp + half - 1:
                col = d[0]
            elif (x * 3 + y * 5) % 7 == 0:
                col = d[2]
            elif (x * 5 + y * 3) % 11 == 0:
                col = d[3]
            cv.px(x, y, col)

    # 前景田垄（左下角三行）
    lf = [hexc(c) for c in P["leaf"]]
    for row in range(3):
        y = 139 + row * 11
        for x in range(-6, 60 + row * 5, 13):
            xx = x + (row % 2) * 5
            yy = y
            cv.rect(xx, yy, 10, 3, hexc(P["soil"][1])); cv.hline(xx, yy, 10, hexc(P["soil"][2])); cv.hline(xx, yy + 2, 10, hexc(P["soil"][0]))
            cv.px(xx + 4, yy - 1, lf[2]); cv.px(xx + 3, yy - 2, lf[3]); cv.px(xx + 5, yy - 2, lf[4]); cv.px(xx + 4, yy - 3, lf[4]); cv.px(xx + 2, yy - 2, lf[2]); cv.px(xx + 6, yy - 2, lf[2])

    # 右侧栅栏
    wd = [hexc(c) for c in P["wood"]]; out = hexc(P["out"])
    fx0, fx1 = 268, W
    for x in range(fx0, fx1, 12):
        yb = 139 + int(math.sin(x * 0.06) * 2)
        cv.rect(x, yb - 12, 3, 12, out); cv.rect(x, yb - 11, 1, 10, wd[2]); cv.rect(x + 1, yb - 11, 1, 10, wd[1])
    for xx in range(fx0 - 2, fx1):
        yb = 139 + int(math.sin(xx * 0.06) * 2)
        if (xx - fx0) % 12 not in (0, 1):
            cv.hline(xx, yb - 8, 1, wd[1]); cv.hline(xx, yb - 4, 1, wd[1])
    # 花
    for (fx, fy, k) in [(184, 148, 0), (28, 148, 0), (80, 140, 1), (12, 128, 2), (296, 166, 0), (234, 146, 1), (112, 162, 2), (270, 118, 1)]:
        flower(cv, fx, fy, P, k)

    # ---- 标题 LOGO ----
    ui = P["ui"]
    title_s = "青穗小镇"
    scale = 3
    tw = cv.text_w(title_s, scale=scale)
    lx = (W - tw) // 2
    ly = 18
    outline = hexc(ui["border"])
    # 投影
    cv.text(lx + 3, ly + 3, title_s, outline, scale=scale)
    # 1px 外描边（放大后为 3px）
    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
        cv.text(lx + dx, ly + dy, title_s, outline, scale=scale)
    # 主体：奶油白 → 淡金 的纵向渐变
    cv.text(lx, ly, title_s, (255, 250, 232), scale=scale)
    cream = (255, 250, 232)
    for yy in range(ly, ly + 36):
        t = (yy - ly) / 35.0
        col = (255, int(250 - 22 * t), int(232 - 62 * t))
        for xx in range(lx - 2, lx + tw + 2):
            if tuple(cv.a[yy, xx, :3]) == cream:
                cv.px(xx, yy, col)
    # 主字顶部高光边
    for xx in range(lx - 2, lx + tw + 2):
        for yy in range(ly, ly + 36):
            if tuple(cv.a[yy, xx, :3]) == (255, 250, 232):
                cv.px(xx, yy - 1, (255, 255, 255)) if yy - 1 >= 0 else None
                break
    # 副标：FARM STORY
    sub = "F A R M   S T O R Y"
    sw = cv.text_w(sub)
    cv.text((W - sw) // 2 + 1, 65, sub, (255, 240, 214))
    cv.text((W - sw) // 2, 64, sub, outline)
    # 缎带
    rx0, rx1, ry0, ry1 = W // 2 - 50, W // 2 + 50, 84, 98
    rb = hexc(P["misc"]["red"]); rb_d = hexc(P["roof"][1]); rb_hi = hexc(P["misc"]["red_hi"])
    gold = hexc(P["misc"]["gold"])
    cv.rect(rx0, ry0, rx1 - rx0, ry1 - ry0, outline)
    cv.rect(rx0 + 1, ry0 + 1, rx1 - rx0 - 2, ry1 - ry0 - 2, rb)
    cv.hline(rx0 + 1, ry0 + 1, rx1 - rx0 - 2, rb_hi); cv.hline(rx0 + 1, ry1 - 2, rx1 - rx0 - 2, rb_d)
    # 菱形装饰
    for dx in (7, rx1 - rx0 - 8):
        cv.px(rx0 + dx, ry0 + 6, gold); cv.px(rx0 + dx - 1, ry0 + 7, gold); cv.px(rx0 + dx + 1, ry0 + 7, gold); cv.px(rx0 + dx, ry0 + 8, gold)
    ribbon_s = "牧场生活"
    cv.text((W - cv.text_w(ribbon_s)) // 2, ry0 + 2, ribbon_s, (255, 244, 220))
    # 底部提示（游戏内由运行时字体绘制，样张才烘焙进图）
    if with_ui:
        tip = "按 A 键 开始"
        tipw = cv.text_w(tip)
        tx = (W - tipw) // 2
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
            cv.text(tx + dx, H - 24 + dy, tip, outline)
        cv.text(tx + 1, H - 22, tip, outline)
        cv.text(tx, H - 24, tip, (255, 250, 236))
        cv.text(3, H - 17, "样张 v0.1", (255, 250, 236), shadow=outline)
    return cv

# =====================================================================
# 主流程
# =====================================================================
def make_board(files):
    import base64
    rows = []
    for f, cap in files:
        kind = "zoom" if f.startswith("zoom_") else "scene"
        with open(os.path.join(OUT, f), "rb") as fh:
            b64 = base64.b64encode(fh.read()).decode("ascii")
        rows.append(f'<div class="item {kind}"><div class="cap">{cap}</div><img src="data:image/png;base64,{b64}" alt="{cap}"></div>')
    html = """<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>美术样张审阅</title>
<style>
body{margin:0;background:#1c1714;color:#efe6d6;font-family:"Microsoft YaHei",sans-serif;padding:22px 26px 40px}
h1{font-size:20px;margin:0 0 6px;font-weight:600;letter-spacing:1px}
p.lead{color:#b9ab97;font-size:13px;margin:0 0 18px;line-height:1.7}
.item{display:inline-block;vertical-align:top;margin:0 22px 24px 0}
.cap{font-size:13px;color:#e5c98f;margin-bottom:8px;letter-spacing:.5px}
img{display:block;image-rendering:pixelated;border:1px solid #46392f;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.scene img{width:720px;height:480px}
.zoom img{width:auto;height:auto}
</style></head><body>
<h1>Farm Story · 美术样张（320×184 原生像素 ×3 整数放大）</h1>
<p class="lead">全部为程序逐像素绘制的原创画面，未经过 AI 生成或滤镜；中文由开源像素字体 Ark Pixel 12px 渲染。点击可看 1:1 像素。</p>
""" + "".join(rows) + """
</body></html>"""
    return html


def main():
    from PIL import Image
    files = []
    for key, P in (("A", PAL_A), ("B", PAL_B)):
        cv = build_scene(P, key, dialog=(key == "A"),
                         time_s=("06:20" if key == "A" else "17:40"),
                         money_s=("500G" if key == "A" else "1,280G"))
        cv.save(os.path.join(OUT, f"scene_{key}.png"), 1)
        cv.save(os.path.join(OUT, f"scene_{key}_x3.png"), 3)
        files.append((f"scene_{key}_x3.png", f"方案 {key} · {P['name']} · " + ("对话框开启（同时看 UI）" if key == "A" else "无对话框（看全场景）")))

    # 细节放大图
    a = Image.open(os.path.join(OUT, "scene_A.png"))
    a.crop((70, 66, 140, 108)).resize((70 * 8, 42 * 8), Image.NEAREST).save(os.path.join(OUT, "zoom_char.png"))
    a.crop((10, 112, 110, 155)).resize((100 * 7, 43 * 7), Image.NEAREST).save(os.path.join(OUT, "zoom_ui.png"))
    b = Image.open(os.path.join(OUT, "scene_B.png"))
    b.crop((8, 110, 162, 160)).resize((154 * 4, 50 * 4), Image.NEAREST).save(os.path.join(OUT, "zoom_field.png"))

    t = build_title(PAL_A, "A")
    t.save(os.path.join(OUT, "title_A.png"), 1)
    t.save(os.path.join(OUT, "title_A_x3.png"), 3)
    files.append(("title_A_x3.png", "标题画面（方案 A 配色，「青穗小镇」为暂定候选名）"))
    files.append(("zoom_char.png", "细节放大 1 · 主角与农舍门口 / 出货箱 / 邮箱（×8）"))
    files.append(("zoom_ui.png", "细节放大 2 · 对话框、头像、名字标签、HUD（×7）"))
    files.append(("zoom_field.png", "细节放大 3 · 耕地 / 浇水 / 播种 / 幼苗 / 成熟萝卜与卷心菜（×5）"))
    with open(os.path.join(OUT, "board.html"), "w", encoding="utf-8") as f:
        f.write(make_board(files))
    print("saved to", OUT)
    for f, _ in files:
        print(" -", f, os.path.getsize(os.path.join(OUT, f)) // 1024, "KB")


if __name__ == "__main__":
    main()
