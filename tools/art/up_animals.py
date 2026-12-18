# -*- coding: utf-8 -*-
"""M3 牧场美术：鸡舍 / 畜棚 / 筒仓、棚内道具（食槽 / 鸡窝 / 放牧铃 / 繁育簿）、
动物（鸡 ×2 帧 / 奶牛 / 绵羊 / 马 / 小狗）、畜产品与动物小图标。
配色沿用方案 A「暖阳」；建筑与 up_buildings / up_nature 同一套画法：
瓦面错缝 + 受光/背光、墙脚石墩、门口台阶、底部烘焙接触影；动物用剪影 + 自动描边 + 细节。"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc
import numpy as np

P = PAL_A
OUT = hexc(P["out"]); OUT2 = hexc(P["out2"])
G = [hexc(c) for c in P["grass"]]
LF = [hexc(c) for c in P["leaf"]]
LEAF_D = hexc(P["leaf_d"])
WALL = [hexc(c) for c in P["wall"]]
WOOD = [hexc(c) for c in P["wood"]]
DIRT = [hexc(c) for c in P["dirt"]]
WATER = [hexc(c) for c in P["water"]]
METAL = [(232, 236, 240), (176, 184, 196), (112, 120, 136)]
STONE = [hexc(c) for c in ("#5a5148", "#8a8074", "#b3a898", "#d6cdbc")]
ROOF = [hexc(c) for c in P["roof"]]
MISC = P["misc"]
RED = hexc(MISC["red"]); RED_HI = hexc(MISC["red_hi"])
GOLD = hexc(MISC["gold"]); GOLD_D = hexc(MISC["gold_d"])
GLASS = hexc(MISC["glass"]); GLASS_HI = hexc(MISC["glass_hi"])
FLOWER = [hexc(c) for c in P["flower"]]

# 专用色阶（沿暖阳色系取色）
ROOF_SHINGLE = [hexc(c) for c in ("#5a3a2c", "#7c4f3a", "#9c674b", "#b9825e", "#d3a078")]
BARN_RED = [hexc(c) for c in ("#6e2c24", "#93402f", "#b85340", "#d9745f", "#ee977f")]
SILO_ROOF = [hexc(c) for c in ("#3a5666", "#4f7284", "#6b90a2", "#8fb2c0", "#b8d2dc")]
HAY = [(238, 206, 108), (214, 174, 74), (178, 136, 52), (252, 232, 156)]
TRIM = (250, 244, 226)
TRIM_D = (216, 202, 172)
WOOD_D = (92, 60, 38)


def mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


def soft_shadow(cv, cx, cy, rx, ry, a=70, col=(24, 18, 14), y0=0):
    H, W = cv.a.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    d = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2
    m = (d <= 1.0) & (Y >= y0)
    al = np.clip(a * (1 - 0.45 * d), 0, 255).astype(np.uint8)
    A = cv.a
    empty = m & (A[..., 3] == 0)
    A[..., 0][empty] = col[0]; A[..., 1][empty] = col[1]; A[..., 2][empty] = col[2]; A[..., 3][empty] = al[empty]


def alpha_px(cv, x, y, col, a):
    x = int(round(x)); y = int(round(y))
    if not (0 <= x < cv.w and 0 <= y < cv.h):
        return
    A = cv.a
    if A[y, x, 3] == 0:
        A[y, x, :3] = col; A[y, x, 3] = int(max(0, min(255, a)))
    else:
        af = a / 255.0
        A[y, x, :3] = (A[y, x, :3].astype(np.float32) * (1 - af) + np.array(col, dtype=np.float32) * af).astype(np.uint8)


def alpha_ellipse(cv, cx, cy, rx, ry, col, a):
    for yy in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for xx in range(int(cx - rx) - 1, int(cx + rx) + 2):
            if ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1.0:
                alpha_px(cv, xx, yy, col, a)


def auto_outline(cv, col=OUT):
    """把所有已画像素的外轮廓描 1px 深棕边（含斜角），不覆盖已有像素"""
    A = cv.a
    m = A[..., 3] > 0
    d = np.zeros_like(m)
    d[1:, :] |= m[:-1, :]; d[:-1, :] |= m[1:, :]; d[:, 1:] |= m[:, :-1]; d[:, :-1] |= m[:, 1:]
    d[1:, 1:] |= m[:-1, :-1]; d[:-1, :-1] |= m[1:, 1:]; d[1:, :-1] |= m[:-1, 1:]; d[:-1, 1:] |= m[1:, :-1]
    o = d & ~m
    A[o, 0] = col[0]; A[o, 1] = col[1]; A[o, 2] = col[2]; A[o, 3] = 255


def shingle_roof(cv, y_top, y_bot, xl_top, xr_top, xl_bot, xr_bot, ro, row_h=5, width=8):
    """瓦面梯形屋顶：左受光右背光 + 错缝瓦列 + 瓦沿暗边"""
    for y in range(y_top, y_bot + 1):
        t = (y - y_top) / max(1, (y_bot - y_top))
        xl = xl_top + (xl_bot - xl_top) * t
        xr = xr_top + (xr_bot - xr_top) * t
        cv.hline(int(round(xl)) - 1, y, int(round(xr)) - int(round(xl)) + 3, OUT)
    for y in range(y_top, y_bot + 1):
        t = (y - y_top) / max(1, (y_bot - y_top))
        xl = xl_top + (xl_bot - xl_top) * t
        xr = xr_top + (xr_bot - xr_top) * t
        for x in range(int(round(xl)), int(round(xr)) + 1):
            f = (x - xl) / max(1.0, xr - xl)
            lit = f < 0.46
            base = ro[2] if lit else ro[1]
            if 0.40 <= f < 0.52 and (x + y) % 2 == 0:
                base = ro[2] if not lit else ro[1]
            row = (y - y_top) // row_h; ry = (y - y_top) % row_h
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


def sign_plaque(cv, x, y, w, h, text):
    """小木牌（同店铺招牌画法：深边 + 木框 + 奶油字）"""
    cv.rect(x - 1, y - 1, w + 2, h + 2, OUT)
    cv.rect(x, y, w, h, WOOD[2])
    cv.hline(x, y, w, WOOD[3]); cv.hline(x, y + h - 1, w, WOOD[0]); cv.vline(x, y, h, WOOD[3]); cv.vline(x + w - 1, y, h, WOOD[1])
    cv.rect(x + 2, y + 2, w - 4, h - 4, WOOD[1])
    cv.hline(x + 2, y + 2, w - 4, WOOD[2])
    for (rx, ry) in ((x + 1, y + 1), (x + w - 2, y + 1), (x + 1, y + h - 2), (x + w - 2, y + h - 2)):
        cv.px(rx, ry, GOLD)
    tw = cv.text_w(text)
    cv.text(x + (w - tw) // 2, y + (h - 14) // 2, text, (255, 248, 224), shadow=WOOD[0])


def stone_steps(cv, x0, x1, y0=92, h=6):
    """门口石阶 + 底边影子"""
    cv.rect(x0, y0 - 1, x1 - x0, h + 1, OUT)
    cv.rect(x0 + 1, y0, x1 - x0 - 2, h - 2, DIRT[1])
    cv.hline(x0 + 1, y0, x1 - x0 - 2, DIRT[3])
    cv.hline(x0 + 1, y0 + 1, x1 - x0 - 2, DIRT[2])
    for xx in range(x0 + 4, x1 - 2, 7):
        cv.vline(xx, y0 + 2, h - 4, DIRT[0])
    cv.hline(x0 + 1, y0 + h - 3, x1 - x0 - 2, DIRT[0])


# =====================================================================
# 鸡舍（96×100）：奶油木板小屋 + 赤陶瓦屋顶 + 屋脊通风气楼 + 鸡门斜坡
# 门中心 x=48；hit [8,38,80,56]；台阶 y92..97
# =====================================================================
def draw_coop():
    cv = Cv(96, 100)
    ro = ROOF
    soft_shadow(cv, 48, 95.5, 43, 3.6, a=48, y0=93)
    soft_shadow(cv, 47, 94.5, 35, 2.2, a=32, y0=93)

    # ---- 气楼（屋脊小通风窗）----
    cv.rect(35, 3, 26, 12, OUT)
    cv.rect(36, 4, 24, 10, WALL[2])
    cv.rect(36, 4, 24, 3, WALL[1])
    cv.rect(50, 4, 10, 10, WALL[1])
    shingle_roof(cv, 0, 5, 43, 53, 34, 62, ro, row_h=4, width=6)
    cv.rect(38, 6, 4, 5, OUT); cv.rect(39, 7, 2, 3, (52, 40, 30))
    cv.rect(54, 6, 4, 5, OUT); cv.rect(55, 7, 2, 3, (52, 40, 30))
    # 小气楼里的通风百叶
    for yy in (8, 10, 12):
        cv.hline(44, yy, 8, WALL[0])
    # 风向标（小木杆 + 陶土色小鸡剪影）
    cv.rect(47, -0, 2, 5, OUT) if False else None

    # ---- 主屋顶（赤陶瓦）----
    shingle_roof(cv, 13, 40, 26, 70, 3, 93, ro, row_h=5, width=8)
    # 屋脊压条
    cv.rect(24, 10, 48, 6, OUT)
    cv.rect(25, 11, 46, 4, ro[2]); cv.hline(25, 11, 46, ro[4]); cv.hline(25, 12, 24, ro[3]); cv.hline(25, 14, 46, ro[0])
    for ex in (23, 70):
        cv.rect(ex, 8, 5, 7, OUT); cv.rect(ex + 1, 9, 3, 5, ro[2]); cv.vline(ex + 1, 9, 5, ro[3]); cv.px(ex + 2, 9, ro[4])
    # 檐口
    cv.rect(2, 40, 92, 4, OUT)
    cv.rect(3, 40, 90, 3, ro[1]); cv.hline(3, 40, 90, ro[2])
    for xx in range(5, 92, 6):
        cv.px(xx, 41, ro[3] if xx < 48 else ro[2])
    cv.hline(3, 42, 90, ro[0]); cv.hline(2, 43, 92, OUT)

    # ---- 墙体（奶油木板 + 木柱）----
    cv.rect(8, 44, 80, 49, OUT)
    cv.rect(9, 44, 78, 47, WALL[2])
    cv.rect(9, 44, 78, 4, WALL[1])           # 檐下投影
    cv.rect(61, 44, 26, 47, mix(WALL[2], WALL[1], 0.45))  # 右侧背光
    cv.vline(9, 44, 47, WALL[3])
    # 横向木板缝
    for yy in range(50, 90, 6):
        cv.hline(10, yy, 76, WALL[1]); cv.hline(10, yy + 1, 76, mix(WALL[2], WALL[3], 0.6))
    # 木柱
    for colx in (8, 84):
        cv.rect(colx, 44, 4, 47, WOOD[1])
        cv.vline(colx, 44, 47, WOOD[2] if colx == 8 else WOOD[1])
        cv.vline(colx + 1, 44, 47, WOOD[2])
        cv.vline(colx + 3, 44, 47, WOOD[0])
        cv.rect(colx - 1, 44, 6, 2, OUT)
    # 石墩墙脚
    cv.rect(8, 84, 80, 9, OUT)
    cv.rect(9, 85, 78, 7, STONE[1])
    cv.hline(9, 85, 78, STONE[3]); cv.hline(9, 86, 78, STONE[2])
    for i, xx in enumerate(range(9, 88, 9)):
        cv.vline(xx, 86, 6, STONE[0])
        if i % 2 == 0:
            cv.vline(xx + 4, 88, 4, STONE[0])
    cv.hline(9, 91, 78, STONE[0])

    # ---- 招牌（鸡舍）----
    sign_plaque(cv, 34, 45, 28, 16, "鸡舍")

    # ---- 小窗（左）----
    wx, wy, ww, wh = 14, 54, 16, 16
    cv.rect(wx - 1, wy - 1, ww + 2, wh + 2, OUT)
    cv.rect(wx, wy, ww, wh, WOOD[1])
    cv.hline(wx, wy, ww, WOOD[3]); cv.vline(wx, wy, wh, WOOD[2])
    cv.rect(wx + 3, wy + 3, ww - 6, wh - 6, GLASS)
    cv.rect(wx + 3, wy + 3, ww - 6, 4, GLASS_HI)
    cv.px(wx + 5, wy + 5, (255, 255, 255)); cv.px(wx + 6, wy + 5, (255, 255, 255)); cv.px(wx + 5, wy + 6, (255, 255, 255))
    cv.vline(wx + ww // 2, wy + 3, wh - 6, WOOD[0]); cv.hline(wx + 3, wy + wh // 2, ww - 6, WOOD[0])
    # 窗台花箱
    cv.rect(wx - 3, wy + wh + 1, ww + 6, 5, OUT)
    cv.rect(wx - 2, wy + wh + 2, ww + 4, 3, WOOD[2]); cv.hline(wx - 2, wy + wh + 2, ww + 4, WOOD[3])
    for i, fx in enumerate(range(wx, wx + ww, 3)):
        cv.px(fx, wy + wh, FLOWER[i % 4]); cv.px(fx + 1, wy + wh - 1, FLOWER[(i + 1) % 4]); cv.px(fx + 1, wy + wh, FLOWER[2])

    # ---- 鸡舍门 + 鸡门小斜坡 ----
    dx, dy, dw, dh = 37, 60, 22, 30
    cv.rect(dx - 2, dy - 3, dw + 4, dh + 3, OUT)
    cv.rect(dx - 1, dy - 2, dw + 2, dh + 2, WOOD[1])
    cv.hline(dx - 1, dy - 2, dw + 2, WOOD[3])
    cv.rect(dx, dy, dw, dh, OUT)
    cv.rect(dx + 1, dy + 1, dw - 2, dh - 1, WOOD[2])
    cv.rect(dx + 1, dy + 1, dw - 2, 2, WOOD[3])
    cv.vline(dx + dw // 2, dy + 1, dh - 1, WOOD[1])
    cv.rect(dx + 3, dy + 4, 6, 8, WOOD[1]); cv.rect(dx + 12, dy + 4, 6, 8, WOOD[1])
    cv.hline(dx + 3, dy + 4, 6, WOOD[3]); cv.hline(dx + 12, dy + 4, 6, WOOD[3])
    # 门下方鸡门（深色小洞 + 暖光）
    hx, hy, hw, hh = dx + 4, dy + 16, dw - 8, 13
    cv.rect(hx - 1, hy - 1, hw + 2, hh + 2, OUT)
    cv.rect(hx, hy, hw, hh, (58, 42, 32))
    cv.rect(hx + 1, hy + 1, hw - 2, 4, (96, 70, 48))
    cv.rect(hx, hy, hw, 1, (36, 26, 20))
    # 斜坡（从鸡门铺到台阶）
    cv.rect(hx - 2, hy + hh + 1, hw + 4, 4, OUT)
    cv.rect(hx - 1, hy + hh + 2, hw + 2, 2, WOOD[3]); cv.hline(hx - 1, hy + hh + 3, hw + 2, WOOD[1])
    # 门旁挂的小牌（一枚蛋形小木牌）
    cv.rect(62, 64, 12, 14, OUT); cv.rect(63, 65, 10, 12, TRIM); cv.hline(63, 65, 10, (255, 255, 255))
    cv.ellipse(68, 72, 2.4, 3.0, OUT); cv.ellipse(68, 72, 1.6, 2.2, (255, 250, 238)); cv.px(67, 71, (255, 255, 255))
    cv.rect(66, 61, 4, 4, OUT); cv.rect(67, 62, 2, 2, WOOD[2])

    # ---- 右侧：干草捆 + 蛋筐 ----
    cv.rect(68, 78, 18, 12, OUT)
    cv.rect(69, 79, 16, 10, HAY[1]); cv.hline(69, 79, 16, HAY[3]); cv.hline(69, 88, 16, HAY[2])
    for (x, y) in ((72, 82), (78, 81), (82, 84), (74, 86), (80, 86)):
        cv.px(x, y, HAY[0]); cv.px(x + 1, y, HAY[3])
    cv.vline(74, 79, 10, WOOD_D); cv.vline(82, 79, 10, WOOD_D)
    # 台阶
    stone_steps(cv, 33, 63, 92, 6)
    return cv


# =====================================================================
# 畜棚（112×100）：红色木板谷仓 + 折线屋顶（gambrel）+ 白边双开大门 + 干草阁楼窗
# 门中心 x=56；hit [8,38,96,56]
# =====================================================================
def draw_barn():
    cv = Cv(112, 100)
    ro = ROOF_SHINGLE
    red = BARN_RED
    soft_shadow(cv, 56, 95.5, 51, 4.2, a=50, y0=93)
    soft_shadow(cv, 55, 94.5, 42, 2.4, a=34, y0=93)

    # ---- 折线屋顶（上陡下缓）----
    upper = (8, 20, 34, 78, 16, 96)    # y_top,y_bot, xl_top,xr_top, xl_bot,xr_bot
    lower = (21, 41, 16, 96, 3, 109)
    # 上半坡
    for y in range(upper[0], upper[1] + 1):
        t = (y - upper[0]) / max(1, upper[1] - upper[0])
        xl = upper[2] + (upper[4] - upper[2]) * t; xr = upper[3] + (upper[5] - upper[3]) * t
        cv.hline(int(round(xl)) - 1, y, int(round(xr)) - int(round(xl)) + 3, OUT)
    for y in range(upper[0], upper[1] + 1):
        t = (y - upper[0]) / max(1, upper[1] - upper[0])
        xl = upper[2] + (upper[4] - upper[2]) * t; xr = upper[3] + (upper[5] - upper[3]) * t
        for x in range(int(round(xl)), int(round(xr)) + 1):
            f = (x - xl) / max(1.0, xr - xl)
            lit = f < 0.46
            base = ro[2] if lit else ro[1]
            row = (y - upper[0]) // 4; ry = (y - upper[0]) % 4
            tx = (x + (row % 2) * 4) % 8
            if ry == 3: base = ro[0]
            elif ry == 0 and tx < 5: base = ro[3] if lit else ro[2]
            elif f < 0.10: base = ro[3] if lit else ro[2]
            elif f > 0.90: base = ro[0] if lit else ro[1]
            cv.px(x, y, base)
    # 下半坡（折点处略暗，形成折线）
    for y in range(lower[0], lower[1] + 1):
        t = (y - lower[0]) / max(1, lower[1] - lower[0])
        xl = lower[2] + (lower[4] - lower[2]) * t; xr = lower[3] + (lower[5] - lower[3]) * t
        cv.hline(int(round(xl)) - 1, y, int(round(xr)) - int(round(xl)) + 3, OUT)
    for y in range(lower[0], lower[1] + 1):
        t = (y - lower[0]) / max(1, lower[1] - lower[0])
        xl = lower[2] + (lower[4] - lower[2]) * t; xr = lower[3] + (lower[5] - lower[3]) * t
        for x in range(int(round(xl)), int(round(xr)) + 1):
            f = (x - xl) / max(1.0, xr - xl)
            lit = f < 0.46
            base = ro[2] if lit else ro[1]
            row = (y - lower[0]) // 4; ry = (y - lower[0]) % 4
            tx = (x + (row % 2) * 4) % 8
            if ry == 3: base = ro[0]
            elif ry == 0 and tx < 5: base = ro[3] if lit else ro[2]
            elif y == lower[0]: base = ro[1] if lit else ro[0]
            elif f < 0.10: base = ro[3] if lit else ro[2]
            elif f > 0.90: base = ro[0] if lit else ro[1]
            cv.px(x, y, base)
    # 折线处的收边压条
    xl0, xr0 = 15, 97
    cv.hline(14, lower[0] - 1, 84, OUT)
    cv.rect(15, lower[0] - 2, 82, 3, ro[3]); cv.hline(15, lower[0] - 2, 82, ro[4]); cv.hline(15, lower[0], 82, ro[0])
    for xx in range(18, 96, 7):
        cv.px(xx, lower[0] - 1, ro[1])
    # 屋脊压条
    cv.rect(31, 5, 50, 6, OUT)
    cv.rect(32, 6, 48, 4, ro[2]); cv.hline(32, 6, 48, ro[4]); cv.hline(32, 7, 24, ro[3]); cv.hline(32, 9, 48, ro[0])
    for ex in (29, 81):
        cv.rect(ex, 3, 6, 8, OUT); cv.rect(ex + 1, 4, 4, 6, ro[2]); cv.vline(ex + 1, 4, 6, ro[3]); cv.px(ex + 2, 4, ro[4])
    # 檐口（白木饰边）
    cv.rect(1, 40, 110, 5, OUT)
    cv.rect(2, 40, 108, 4, TRIM)
    cv.hline(2, 40, 108, (255, 252, 240)); cv.hline(2, 42, 108, TRIM_D); cv.hline(2, 43, 108, (184, 168, 138))

    # ---- 墙体（红色竖木板 + 白色转角）----
    cv.rect(6, 44, 100, 47, OUT)
    cv.rect(7, 44, 98, 45, red[2])
    cv.rect(7, 44, 98, 3, red[1])          # 檐下投影
    cv.rect(70, 44, 35, 45, mix(red[2], red[1], 0.5))  # 右侧背光
    # 竖向木板缝
    for xx in range(12, 104, 6):
        cv.vline(xx, 47, 42, red[1])
        cv.vline(xx + 1, 47, 42, mix(red[2], red[3], 0.45))
    # 左侧受光
    cv.rect(10, 47, 5, 42, mix(red[2], red[3], 0.35))
    # 白色转角木饰
    for cx0 in (6, 100):
        cv.rect(cx0, 44, 6, 47, TRIM)
        cv.vline(cx0, 44, 47, (255, 252, 240)); cv.vline(cx0 + 5, 44, 47, TRIM_D)
    # 白色墙脚（防潮白边）
    cv.rect(7, 86, 98, 5, TRIM); cv.hline(7, 86, 98, (255, 252, 240)); cv.hline(7, 90, 98, TRIM_D)
    for xx in range(13, 100, 6):
        cv.px(xx, 88, TRIM_D)

    # ---- 干草阁楼窗（山墙小门 + 垂下的草料）----
    hx, hy, hw, hh = 48, 45, 16, 12
    cv.rect(hx - 1, hy - 1, hw + 2, hh + 2, OUT)
    cv.rect(hx, hy, hw, hh, (52, 38, 28))
    cv.rect(hx + 1, hy + 1, hw - 2, 4, (92, 66, 46))
    for i, sx in enumerate(range(hx + 2, hx + hw - 1, 2)):
        cv.px(sx, hy + hh - 1, HAY[i % 4]); cv.px(sx, hy + hh - 2, HAY[(i + 1) % 4])
    cv.rect(hx - 2, hy - 3, hw + 4, 3, TRIM); cv.hline(hx - 2, hy - 3, hw + 4, (255, 252, 240)); cv.hline(hx - 2, hy - 1, hw + 4, TRIM_D)
    cv.vline(hx + hw // 2, hy, hh, red[0])

    # ---- 双开大门（白框 + 交叉撑 + 铁铰链）----
    dx, dy, dw, dh = 37, 56, 38, 34
    cv.rect(dx - 3, dy - 4, dw + 6, dh + 4, OUT)
    cv.rect(dx - 2, dy - 3, dw + 4, dh + 3, TRIM)
    cv.hline(dx - 2, dy - 3, dw + 4, (255, 252, 240)); cv.hline(dx - 2, dy + dh - 2, dw + 4, TRIM_D)
    cv.rect(dx, dy, dw, dh, OUT)
    for leaf in (0, 1):
        lx = dx + 1 + leaf * (dw // 2)
        lw = dw // 2 - 1
        cv.rect(lx, dy + 1, lw, dh - 2, red[1])
        cv.rect(lx, dy + 1, lw, 2, red[2]); cv.vline(lx, dy + 1, dh - 2, red[2]); cv.vline(lx + lw - 1, dy + 1, dh - 2, red[0])
        # 竖板缝
        for xx in range(lx + 4, lx + lw - 1, 5):
            cv.vline(xx, dy + 2, dh - 3, red[0])
        # 白色 Z 形撑
        for t in range(0, lw - 2):
            fx = lx + 1 + t
            fy = int(round(dy + 4 + (1 if leaf == 0 else 0) * 0 + t * (dh - 10) / max(1, lw - 3)))
            cv.px(fx, fy, TRIM); cv.px(fx, fy + 1, TRIM)
            fy2 = int(round(dy + dh - 6 - t * (dh - 10) / max(1, lw - 3)))
            cv.px(fx, fy2, TRIM); cv.px(fx, fy2 + 1, TRIM)
        cv.hline(lx, dy + 3, lw, TRIM); cv.hline(lx, dy + dh - 5, lw, TRIM)
        cv.hline(lx, dy + 4, lw, TRIM_D); cv.hline(lx, dy + dh - 6, lw, TRIM_D)
        # 铁铰链
        for hy2 in (dy + 6, dy + dh - 8):
            cv.hline(lx, hy2, 5, (72, 68, 66)); cv.px(lx + 1, hy2, METAL[1]); cv.px(lx + 3, hy2, METAL[1])
    # 中缝与把手
    cv.vline(dx + dw // 2, dy + 1, dh - 1, OUT)
    cv.rect(dx + dw // 2 - 3, dy + 17, 2, 4, OUT); cv.rect(dx + dw // 2 - 3, dy + 18, 2, 2, GOLD)
    cv.rect(dx + dw // 2 + 2, dy + 17, 2, 4, OUT); cv.rect(dx + dw // 2 + 2, dy + 18, 2, 2, GOLD)
    # 门楣上方小横匾（畜棚）
    sign_plaque(cv, 42, 44 + 34, 28, 15, "畜棚") if False else None
    # 左侧墙：白框小窗
    wx, wy, ww, wh = 15, 56, 14, 14
    cv.rect(wx - 1, wy - 1, ww + 2, wh + 2, OUT)
    cv.rect(wx, wy, ww, wh, TRIM); cv.vline(wx, wy, wh, (255, 252, 240)); cv.vline(wx + ww - 1, wy, wh, TRIM_D); cv.hline(wx, wy + wh - 1, ww, TRIM_D)
    cv.rect(wx + 3, wy + 3, ww - 6, wh - 6, GLASS); cv.rect(wx + 3, wy + 3, ww - 6, 4, GLASS_HI)
    cv.vline(wx + ww // 2, wy + 3, wh - 6, TRIM_D); cv.hline(wx + 3, wy + wh // 2, ww - 6, TRIM_D)
    cv.px(wx + 5, wy + 5, (255, 255, 255))
    # 右侧墙：小挂匾（畜棚）+ 木叉 + 草料
    sign_plaque(cv, 80, 58, 26, 15, "畜棚")
    # 干草叉斜靠在门右边
    for i in range(22):
        cv.px(int(round(87 + i * 0.4)), 88 - i, WOOD[2]); cv.px(int(round(88 + i * 0.4)), 88 - i, WOOD[1])
    cv.rect(95, 62, 2, 5, OUT); cv.rect(94, 62, 1, 4, METAL[1]); cv.rect(97, 62, 1, 4, METAL[1]); cv.rect(95, 62, 2, 2, METAL[1])
    # 左下角草垛
    cv.rect(13, 78, 12, 9, OUT); cv.rect(14, 79, 10, 7, HAY[1]); cv.hline(14, 79, 10, HAY[3]); cv.hline(14, 85, 10, HAY[2])
    for (x, y) in ((16, 81), (19, 83), (17, 84)):
        cv.px(x, y, HAY[0]); cv.px(x + 1, y, HAY[3])
    cv.vline(18, 79, 7, WOOD_D)
    # 台阶
    stone_steps(cv, 38, 74, 92, 6)
    return cv


# =====================================================================
# 筒仓（40×100）：圆筒仓体 + 蓝灰圆锥顶 + 木梯 + 小仓门
# =====================================================================
def draw_silo():
    cv = Cv(40, 100)
    ro = SILO_ROOF
    soft_shadow(cv, 20, 95.5, 18, 3.2, a=48, y0=93)
    soft_shadow(cv, 19, 94.5, 13, 2.0, a=30, y0=93)

    # ---- 圆锥顶 ----
    top_y, bot_y = 5, 28
    for y in range(top_y, bot_y + 1):
        t = (y - top_y) / max(1, bot_y - top_y)
        half = 2 + 16 * t
        cv.hline(int(round(20 - half)) - 1, y, int(round(half * 2)) + 3, OUT)
    for y in range(top_y, bot_y + 1):
        t = (y - top_y) / max(1, bot_y - top_y)
        half = 2 + 16 * t
        xl = 20 - half; xr = 20 + half
        for x in range(int(round(xl)), int(round(xr)) + 1):
            f = (x - xl) / max(1.0, xr - xl)
            lit = f < 0.5
            base = ro[2] if lit else ro[1]
            row = (y - top_y) // 4; ry = (y - top_y) % 4
            if ry == 3: base = ro[0]
            elif ry == 0 and (x + (row % 2) * 3) % 6 < 3: base = ro[3] if lit else ro[2]
            elif f < 0.12: base = ro[3]
            elif f > 0.88: base = ro[0]
            cv.px(x, y, base)
    # 顶尖小圆球
    cv.ellipse(20, 3, 3.2, 3.2, OUT); cv.ellipse(20, 3, 2.2, 2.2, GOLD); cv.px(19, 2, (255, 250, 214)); cv.px(21, 4, GOLD_D)
    # 檐口环
    cv.rect(2, 27, 36, 5, OUT); cv.rect(3, 28, 34, 3, STONE[2]); cv.hline(3, 28, 34, STONE[3]); cv.hline(3, 30, 34, STONE[0])

    # ---- 仓体（奶油色竖木板 / 金属箍带）----
    cv.rect(5, 32, 30, 61, OUT)
    cv.rect(6, 32, 28, 59, WALL[2])
    cv.rect(6, 32, 4, 59, WALL[3])            # 左受光
    cv.rect(25, 32, 9, 59, mix(WALL[2], WALL[1], 0.55))  # 右背光
    cv.rect(6, 32, 28, 4, WALL[1])            # 顶环投影
    # 竖板缝
    for xx in range(9, 34, 4):
        cv.vline(xx, 36, 55, WALL[1])
    # 竖板上的圆弧体积感：靠右逐渐变暗
    for yy in range(36, 91):
        cv.px(33, yy, mix(WALL[1], WALL[0], 0.4)); cv.px(32, yy, mix(WALL[1], WALL[2], 0.4))
    # 三道箍带
    for hy in (46, 64, 82):
        cv.rect(5, hy, 30, 4, OUT)
        cv.rect(6, hy + 1, 28, 2, WOOD[1])
        cv.hline(6, hy, 28, WOOD[3]) if False else None
        cv.hline(6, hy + 1, 28, WOOD[2]); cv.hline(6, hy + 2, 28, WOOD[0])
        for xx in range(9, 34, 8):
            cv.px(xx, hy + 1, GOLD); cv.px(xx, hy + 2, GOLD_D)
    # 底脚
    cv.rect(5, 88, 30, 5, OUT); cv.rect(6, 89, 28, 3, STONE[1]); cv.hline(6, 89, 28, STONE[3]); cv.hline(6, 90, 28, STONE[2])
    cv.rect(7, 93, 26, 2, STONE[0])

    # 小仓门（左前） + 木梯（右前）
    dx, dy, dw, dh = 10, 52, 12, 14
    cv.rect(dx - 1, dy - 1, dw + 2, dh + 2, OUT)
    cv.rect(dx, dy, dw, dh, WOOD[1])
    cv.rect(dx + 1, dy + 1, dw - 2, 2, WOOD[3])
    for xx in (dx + 4, dx + 8):
        cv.vline(xx, dy + 1, dh - 2, WOOD[0])
    cv.hline(dx + 1, dy + 6, dw - 2, WOOD[0]); cv.px(dx + 2, dy + 8, GOLD); cv.px(dx + 2, dy + 9, GOLD_D)
    # 木梯
    for rail_x in (24, 31):
        cv.rect(rail_x - 1, 36, 3, 54, OUT)
        cv.rect(rail_x, 37, 1, 52, WOOD[2])
    for ry2 in range(42, 90, 6):
        cv.rect(24, ry2, 7, 2, OUT)
        cv.rect(24, ry2, 7, 1, WOOD[3]) if False else None
        cv.hline(24, ry2, 7, WOOD[3]); cv.hline(24, ry2 + 1, 7, WOOD[1])
    return cv


# =====================================================================
# 棚内道具
# =====================================================================
def make_trough():
    cv = Cv(64, 26)
    soft_shadow(cv, 32, 23.5, 28, 2.2, a=46, y0=21)
    # 后沿
    cv.rect(2, 5, 60, 6, OUT); cv.rect(3, 5, 58, 4, WOOD[1]); cv.hline(3, 5, 58, WOOD[2])
    # 槽内：深色 + 干草饲料
    cv.rect(4, 8, 56, 6, OUT)
    cv.rect(5, 9, 54, 4, (74, 52, 36))
    for i, (x, y) in enumerate([(8, 10), (13, 11), (17, 9), (22, 11), (27, 10), (32, 11), (37, 9), (42, 11), (47, 10), (52, 11), (56, 9)]):
        cv.px(x, y, HAY[i % 4]); cv.px(x + 1, y, HAY[(i + 1) % 4]); cv.px(x, y - 1, HAY[(i + 2) % 4])
    # 前沿（木板 + 铁箍）
    cv.rect(1, 12, 62, 10, OUT)
    cv.rect(2, 13, 60, 8, WOOD[2])
    cv.hline(2, 13, 60, WOOD[3]); cv.hline(2, 15, 60, WOOD[1]); cv.hline(2, 20, 60, WOOD[0])
    cv.vline(2, 13, 8, WOOD[3]); cv.vline(61, 13, 8, WOOD[0])
    for bx in (9, 52):
        cv.rect(bx, 13, 3, 8, METAL[2]); cv.vline(bx, 13, 8, METAL[1]); cv.px(bx + 1, 15, GOLD); cv.px(bx + 1, 19, GOLD_D)
    # 木腿
    for lx in (6, 54):
        cv.rect(lx, 21, 4, 4, OUT); cv.rect(lx + 1, 21, 2, 3, WOOD[1]); cv.vline(lx + 1, 21, 3, WOOD[2])
    return cv


def make_nest():
    cv = Cv(48, 28)
    soft_shadow(cv, 24, 25.5, 20, 2.2, a=46, y0=23)
    # 木窝箱
    cv.rect(2, 12, 44, 13, OUT)
    cv.rect(3, 13, 42, 11, WOOD[1])
    cv.hline(3, 13, 42, WOOD[2]); cv.hline(3, 22, 42, WOOD[0])
    for xx in range(8, 44, 7):
        cv.vline(xx, 14, 8, WOOD[0])
    # 窝内稻草（蓬松边）
    cv.rect(5, 5, 38, 10, OUT)
    cv.rect(6, 6, 36, 8, HAY[2])
    cv.ellipse(24, 10, 17.5, 5.0, OUT); cv.ellipse(24, 10, 16.5, 4.2, HAY[1])
    for i, (x, y) in enumerate([(9, 9), (13, 7), (17, 11), (21, 8), (26, 6), (30, 10), (35, 8), (39, 10), (11, 12), (33, 12), (24, 12), (15, 13), (28, 13)]):
        cv.px(x, y, HAY[(i * 3) % 4]); cv.px(x + 1, y + (i % 2), HAY[(i + 1) % 4])
    # 窝心凹坑
    cv.ellipse(24, 10.5, 12.5, 2.8, (150, 112, 44))
    cv.ellipse(24, 10.5, 11.0, 2.0, (104, 76, 34))
    # 前面的草梗
    for (x, y) in [(8, 6), (42, 7), (14, 4), (36, 4)]:
        cv.px(x, y, HAY[3]); cv.px(x, y - 1, HAY[0])
    return cv


def make_bell():
    cv = Cv(20, 26)
    soft_shadow(cv, 10, 23.5, 8, 1.8, a=46, y0=21)
    # 木柱 + 横臂
    cv.rect(8, 4, 4, 20, OUT); cv.rect(9, 5, 2, 18, WOOD[1]); cv.vline(9, 5, 18, WOOD[2]); cv.vline(10, 5, 18, WOOD[0])
    cv.rect(2, 2, 16, 4, OUT); cv.rect(3, 3, 14, 2, WOOD[2]); cv.hline(3, 3, 14, WOOD[3]); cv.hline(3, 4, 14, WOOD[0])
    cv.rect(6, 21, 8, 3, OUT); cv.rect(7, 21, 6, 2, WOOD[1])
    # 挂绳 + 铜铃
    cv.vline(6, 6, 3, OUT)
    cv.ellipse(6, 12, 4.6, 4.8, OUT)
    cv.ellipse(6, 12, 3.8, 4.0, GOLD_D)
    cv.ellipse(6, 11.4, 3.2, 3.4, GOLD)
    cv.hline(4, 14, 5, GOLD_D)
    cv.px(4, 10, (255, 250, 214)); cv.px(5, 9, (255, 250, 214)); cv.px(4, 11, (255, 240, 180))
    cv.rect(5, 15, 3, 2, OUT); cv.rect(5, 15, 2, 1, GOLD_D)
    cv.ellipse(6, 17.4, 1.6, 1.6, OUT); cv.px(6, 17, GOLD_D)
    # 铃舌小绳 + 红穗
    cv.vline(13, 7, 3, OUT); cv.px(13, 8, RED); cv.px(13, 9, RED); cv.px(12, 10, RED_HI); cv.px(13, 10, RED); cv.px(14, 10, RED_HI)
    return cv


def make_incubator():
    """鸡舍孵化器（36×30）：木底座 + 玻璃罩 + 暖灯 + 稻草窝，蛋由引擎按状态画在罩内"""
    cv = Cv(36, 30)
    soft_shadow(cv, 18, 27.5, 16, 2.2, a=46, y0=25)
    # 玻璃罩（先画，被底座压住下沿）
    cv.rrect(4, 2, 28, 16, 5, OUT)
    cv.rrect(5, 3, 26, 14, 4, (168, 214, 222))
    cv.rrect(5, 3, 26, 5, 4, (214, 240, 244))
    # 罩内稻草与暖光
    cv.ellipse(18, 15, 12, 3.2, (214, 174, 74))
    for i, x in enumerate(range(8, 30, 3)):
        cv.px(x, 14 - (i % 2), HAY[i % 4]); cv.px(x + 1, 15, HAY[(i + 1) % 4])
    cv.ellipse(18, 5.0, 4.6, 2.6, (255, 226, 150)); cv.ellipse(18, 4.2, 2.6, 1.4, (255, 248, 214))
    # 玻璃反光斜条
    for (x, y) in [(8, 6), (9, 5), (10, 4), (9, 7), (10, 6), (11, 5), (12, 4), (10, 8), (11, 7), (12, 6)]:
        cv.px(x, y, (255, 255, 255))
    # 小温度计（罩内右侧）
    cv.rect(27, 6, 2, 8, OUT); cv.rect(27, 7, 1, 6, (252, 246, 232))
    cv.vline(27, 9, 4, RED); cv.px(27, 13, RED); cv.px(28, 7, (214, 200, 172))
    # 木底座
    cv.rect(2, 16, 32, 10, OUT)
    cv.rect(3, 17, 30, 8, WOOD[2])
    cv.hline(3, 17, 30, WOOD[3]); cv.hline(3, 18, 30, WOOD[3]); cv.hline(3, 24, 30, WOOD[0])
    cv.vline(3, 17, 8, WOOD[3]); cv.vline(32, 17, 8, WOOD[0])
    for x in (6, 10, 14):
        cv.vline(x, 20, 3, WOOD[0]); cv.px(x + 1, 20, WOOD[3])
    # 旋钮（右侧）
    cv.rect(25, 19, 5, 4, OUT); cv.rect(26, 20, 3, 2, GOLD_D); cv.px(26, 20, GOLD); cv.px(28, 21, GOLD_D)
    # 小木腿
    for lx in (5, 27):
        cv.rect(lx, 25, 4, 4, OUT); cv.rect(lx + 1, 25, 2, 3, WOOD[1]); cv.vline(lx + 1, 25, 3, WOOD[2])
    return cv


def make_ledger():
    cv = Cv(36, 28)
    soft_shadow(cv, 18, 25.5, 15, 2.0, a=44, y0=23)
    # 木托板
    cv.rect(1, 3, 34, 22, OUT)
    cv.rect(2, 4, 32, 20, WOOD[1])
    cv.hline(2, 4, 32, WOOD[3]); cv.hline(2, 22, 32, WOOD[0]); cv.vline(2, 4, 20, WOOD[2]); cv.vline(33, 4, 20, WOOD[0])
    # 摊开的账簿（左右两页）
    cv.rect(4, 5, 28, 14, OUT)
    cv.rect(5, 6, 12, 11, (252, 246, 228)); cv.rect(19, 6, 12, 11, (252, 246, 228))
    cv.hline(5, 6, 12, (255, 255, 255)); cv.hline(19, 6, 12, (255, 255, 255))
    cv.hline(5, 16, 12, (214, 200, 172)); cv.hline(19, 16, 12, (214, 200, 172))
    # 中缝书脊
    cv.vline(17, 5, 13, OUT); cv.vline(16, 6, 12, (206, 190, 160)); cv.vline(18, 6, 12, (206, 190, 160))
    # 字迹（细线）
    for i, yy in enumerate((8, 10, 12, 14)):
        cv.hline(7, yy, 5 + (i % 2) * 2, (128, 104, 80)); cv.hline(21, yy, 6 - (i % 2) * 2, (128, 104, 80))
    for i, yy in enumerate((8, 10, 12, 14)):
        cv.px(8, yy, RED)
    # 书签红绸
    cv.rect(24, 17, 2, 5, RED); cv.px(24, 21, RED_HI); cv.px(25, 21, RED_HI)
    # 墨水瓶 + 羽毛笔
    cv.rect(29, 15, 5, 6, OUT); cv.rect(30, 16, 3, 4, (52, 58, 74)); cv.px(30, 16, (108, 132, 160)); cv.rect(30, 14, 3, 2, OUT); cv.px(31, 14, WOOD[2])
    for i in range(8):
        cv.px(int(round(29 - i * 0.8)), 13 - i, (250, 246, 236)); cv.px(int(round(30 - i * 0.8)), 13 - i, (212, 204, 186))
    # 角钉
    for (x, y) in ((3, 5), (32, 5), (3, 21), (32, 21)):
        cv.px(x, y, GOLD)
    return cv


# =====================================================================
# 动物（默认朝右；朝左时由引擎水平镜像）
# =====================================================================
def make_chicken(frame=0):
    cv = Cv(16, 16)
    W_ = (255, 250, 238); WS = (228, 216, 192); WS2 = (198, 182, 156)
    # 尾羽
    cv.ellipse(4.2, 6.8, 2.6, 2.0, W_)
    cv.ellipse(3.0, 5.6, 1.5, 1.2, W_)
    # 身体
    cv.ellipse(8.2, 8.4, 4.8, 4.0, W_)
    cv.ellipse(8.0, 10.6, 3.6, 2.0, WS)
    # 翅膀
    cv.ellipse(6.8, 8.4, 2.6, 1.7, WS)
    cv.ellipse(6.2, 7.9, 1.6, 0.9, W_)
    # 腿脚（落到最底行 y=15）
    for lx in (7, 10):
        cv.rect(lx, 11, 1, 3, GOLD_D)
        cv.rect(lx - 1, 14, 3, 1, GOLD_D)
        cv.px(lx - 1, 15, GOLD_D)
    # 头（frame 0 抬头 / frame 1 低头啄食）
    hx, hy = (11.8, 4.4) if frame == 0 else (13.0, 11.2)
    cv.ellipse(hx, hy, 2.7, 2.5, W_)
    # 鸡冠
    by = hy - 2.7
    for dx, r in ((-1.4, 1.0), (0.1, 1.25), (1.5, 1.0)):
        cv.ellipse(hx + dx, by, r, r, RED)
    cv.px(int(round(hx)), int(round(by - 0.3)), RED_HI)
    # 喙
    bxx = int(round(hx + 2.3)); byy = int(round(hy + 0.2))
    cv.rect(bxx, byy, 2, 1, GOLD); cv.px(bxx, byy, GOLD_D); cv.px(bxx + 1, byy, GOLD)
    # 肉垂
    cv.rect(int(round(hx + 1.2)), int(round(hy + 2.0)), 1, 2, RED)
    auto_outline(cv)
    # 眼睛 + 翅下暗线
    cv.px(int(round(hx + 0.7)), int(round(hy - 0.6)), OUT)
    for xx in (5, 6, 7):
        cv.px(xx, 10, WS2)
    return cv


def make_cow():
    cv = Cv(34, 28)
    WH = (252, 246, 232); WS = (226, 212, 188)
    BR = (142, 86, 52); BRD = (100, 60, 36)
    PINK = (242, 176, 164); PINK_D = (212, 136, 126)
    HOOF = (72, 50, 36); HORN = (244, 222, 166); HORN_D = (200, 172, 110)
    # 尾巴
    for (x, y) in [(4, 11), (3, 13), (3, 15), (2, 17), (2, 19)]:
        cv.ellipse(x, y, 1.1, 1.4, BR)
    cv.ellipse(2, 21, 1.6, 1.7, BRD)
    # 远侧腿（暗一档）
    for lx in (12, 24):
        cv.rect(lx, 17, 3, 9, WS); cv.rect(lx, 24, 3, 2, (56, 40, 30))
    # 身体
    cv.ellipse(15, 13, 10.2, 6.8, WH)
    cv.ellipse(15, 16.8, 8.2, 3.0, WS)
    # 斑块
    cv.ellipse(10.4, 10.4, 3.6, 3.0, BR)
    cv.ellipse(19.6, 15.0, 3.4, 2.4, BR)
    cv.ellipse(13.6, 17.0, 2.0, 1.3, BR)
    # 乳房
    cv.ellipse(17, 19.4, 2.6, 1.8, PINK)
    # 近侧腿
    for lx in (8, 20):
        cv.rect(lx, 18, 4, 8, WH); cv.rect(lx + 3, 18, 1, 8, WS)
        cv.rect(lx, 25, 4, 2, HOOF)
    # 脖子与头
    cv.ellipse(24, 12.6, 4.8, 4.4, WH)
    cv.ellipse(28.4, 11.2, 4.5, 4.2, WH)
    # 头上斑块（左眼周围）
    cv.ellipse(26.2, 9.6, 2.5, 2.5, BR)
    # 角
    cv.ellipse(26.2, 6.0, 1.2, 1.6, HORN); cv.px(26, 5, HORN_D)
    cv.ellipse(29.8, 5.6, 1.2, 1.5, HORN); cv.px(30, 4, HORN_D)
    # 耳朵
    cv.ellipse(24.0, 8.4, 2.2, 1.4, BR)
    # 鼻口
    cv.ellipse(31.2, 13.8, 2.7, 2.3, PINK)
    cv.ellipse(31.8, 13.4, 1.8, 1.6, PINK)
    auto_outline(cv)
    # 细节
    cv.px(29, 10, OUT); cv.px(28, 10, OUT)
    cv.px(30, 13, PINK_D); cv.px(32, 14, PINK_D)
    cv.hline(30, 15, 3, PINK_D)
    # 眼睛高光
    cv.px(29, 9, WH)
    # 斑块小高光、乳房乳头
    cv.px(9, 9, mix(BR, (255, 240, 220), 0.35)); cv.px(18, 14, mix(BR, (255, 240, 220), 0.3))
    cv.px(16, 21, PINK_D) if False else None
    cv.px(16, 20, PINK_D); cv.px(18, 20, PINK_D)
    # 角纹
    cv.px(26, 5, HORN_D); cv.px(29, 4, HORN_D)
    # 蹄上白环
    cv.px(9, 24, WH); cv.px(21, 24, WH)
    return cv


def make_sheep():
    cv = Cv(26, 24)
    WO = (252, 247, 236); WS = (226, 214, 194); WS2 = (198, 184, 160)
    FACE = (222, 184, 142); FD = (180, 140, 102); HOOF = (84, 60, 44); PINK = (232, 168, 156)
    # 远侧腿
    for lx in (11, 15):
        cv.rect(lx, 17, 2, 5, WS); cv.rect(lx, 21, 2, 2, (64, 48, 36))
    # 腿（近侧）
    for lx in (8, 18):
        cv.rect(lx, 17, 3, 6, WO); cv.rect(lx + 2, 18, 1, 5, WS); cv.rect(lx, 22, 3, 1, HOOF)
    # 尾球
    cv.ellipse(3.0, 11.5, 2.0, 1.8, WO)
    # 羊毛云朵
    cv.ellipse(12, 11.5, 8.2, 6.0, WO)
    cv.ellipse(7.2, 8.6, 4.0, 3.4, WO)
    cv.ellipse(16.8, 8.8, 4.0, 3.4, WO)
    cv.ellipse(9.5, 15.0, 4.4, 3.0, WO)
    cv.ellipse(15.5, 15.0, 4.4, 3.0, WO)
    # 羊毛阴影（右下）
    cv.ellipse(14.5, 14.6, 5.6, 2.4, WS)
    cv.ellipse(20.0, 12.0, 2.0, 3.2, WS)
    # 脸
    cv.ellipse(21.2, 11.8, 3.4, 3.6, FACE)
    cv.ellipse(23.4, 13.4, 1.8, 1.5, FD)
    # 耳朵
    cv.ellipse(17.2, 11.2, 2.2, 1.4, FACE)
    # 额头小卷毛
    cv.ellipse(19.8, 8.4, 2.0, 1.5, WO)
    auto_outline(cv)
    # 细节：眼睛、鼻孔、羊毛卷纹
    cv.px(22, 11, OUT); cv.px(23, 11, (255, 255, 255)); cv.px(22, 12, FD)
    cv.px(24, 13, OUT); cv.px(23, 14, FD)
    for (x, y) in [(8, 10), (11, 9), (14, 10), (10, 12), (13, 13)]:
        cv.px(x, y, WS2); cv.px(x + 1, y, WS2)
    for (x, y) in [(6, 7), (16, 7), (12, 16)]:
        cv.px(x, y, WO)
    cv.px(19, 11, FD); cv.px(18, 12, FD)
    return cv


def make_horse():
    cv = Cv(36, 30)
    H1 = (184, 122, 76); H2 = (216, 156, 106); H3 = (146, 92, 58)
    MANE = (98, 64, 42); MANE_HI = (134, 90, 60); HOOF = (68, 48, 36); PINK = (212, 164, 140)
    # 尾巴（飘在身后）
    for (x, y, rx, ry) in [(4.5, 9.5, 2.0, 2.0), (3.2, 12.5, 2.2, 2.6), (2.2, 16.0, 2.0, 3.2), (1.8, 20.0, 1.6, 3.0)]:
        cv.ellipse(x, y, rx, ry, MANE)
    cv.ellipse(2.0, 22.5, 1.5, 2.0, MANE_HI)
    # 远侧腿
    for lx in (12, 25):
        cv.rect(lx, 17, 3, 11, H3); cv.rect(lx, 27, 3, 2, HOOF)
    # 身体
    cv.ellipse(15, 13, 10.6, 6.4, H1)
    cv.ellipse(15, 16.6, 9.0, 3.0, H3)
    cv.ellipse(14.6, 10.6, 8.4, 2.6, H2)
    # 脖子
    for (x, y, rx, ry) in [(21.5, 11.0, 4.2, 4.4), (24.0, 9.0, 3.6, 4.0), (26.0, 7.4, 3.2, 3.6)]:
        cv.ellipse(x, y, rx, ry, H1)
    cv.ellipse(23.0, 10.0, 2.2, 3.6, H2)
    # 头
    cv.ellipse(29.0, 6.6, 4.2, 3.2, H1)
    cv.ellipse(32.2, 8.4, 2.6, 2.2, H1)
    cv.ellipse(33.2, 8.8, 1.4, 1.4, PINK)
    # 耳朵
    cv.ellipse(27.2, 2.8, 1.3, 2.0, H1); cv.ellipse(30.0, 2.6, 1.2, 2.0, H1)
    # 鬃毛（沿颈背）
    for (x, y, rx, ry) in [(20.6, 6.4, 2.0, 2.2), (23.4, 4.6, 2.0, 2.6), (26.2, 3.4, 1.8, 2.4), (28.4, 2.4, 1.6, 2.0)]:
        cv.ellipse(x, y, rx, ry, MANE)
    cv.px(24, 4, MANE_HI); cv.px(26, 3, MANE_HI); cv.px(22, 6, MANE_HI); cv.px(21, 8, MANE)
    # 近侧腿
    for lx in (8, 20):
        cv.rect(lx, 17, 4, 12, H1); cv.rect(lx + 3, 18, 1, 11, H3); cv.rect(lx, 27, 4, 3, HOOF)
        cv.rect(lx + 1, 27, 2, 1, (96, 70, 52))
    auto_outline(cv)
    # 细节
    cv.px(30, 6, OUT); cv.px(31, 6, OUT); cv.px(30, 5, H2)
    cv.px(33, 9, H3)  # 鼻孔
    cv.px(33, 10, PINK)
    cv.hline(31, 10, 2, H3)
    # 鬃毛亮点
    cv.px(25, 3, MANE_HI); cv.px(27, 2, MANE_HI)
    # 背部高光
    for x in (10, 12, 14, 16, 18):
        cv.px(x, 8, H2)
    return cv


def make_dog():
    cv = Cv(20, 18)
    T = (226, 162, 94); TH = (248, 198, 136); TD = (178, 120, 66)
    CREAM = (252, 242, 220); EAR = (168, 108, 58); NOSE = (60, 42, 32); PINK = (238, 150, 142)
    # 尾巴（卷在背上）
    cv.ellipse(3.0, 6.4, 1.6, 2.4, T); cv.ellipse(4.6, 5.4, 2.0, 1.2, TD)
    # 远侧腿
    poly = [(9, 12, 2, 5)]; cv.rect(9, 12, 2, 5, TD)
    # 身体
    cv.ellipse(9.2, 10.6, 5.4, 3.8, T)
    cv.ellipse(9.0, 12.6, 4.2, 1.8, TD)
    cv.ellipse(8.0, 9.2, 3.4, 1.6, TH)
    # 胸口白毛
    cv.ellipse(13.0, 11.2, 2.4, 2.6, CREAM)
    # 近侧腿（四只小短腿）
    for lx in (7, 12):
        cv.rect(lx, 12, 2, 5, T); cv.rect(lx, 16, 3, 1, TH); cv.rect(lx, 16, 3, 1, T)
    cv.rect(14, 12, 2, 5, T); cv.rect(14, 16, 3, 1, T)
    # 头
    cv.ellipse(15.0, 7.2, 3.6, 3.4, T)
    cv.ellipse(16.8, 9.0, 2.0, 1.6, CREAM)
    # 耳朵（尖耳）
    cv.ellipse(12.6, 3.8, 1.6, 2.0, EAR); cv.ellipse(16.0, 3.4, 1.5, 1.9, EAR)
    cv.ellipse(12.6, 4.2, 0.8, 1.1, TD)
    # 头顶亮毛
    cv.ellipse(14.4, 5.2, 1.8, 1.0, TH)
    auto_outline(cv)
    # 细节
    cv.px(15, 6, OUT)  # 眼
    cv.px(18, 8, NOSE); cv.px(19, 8, NOSE); cv.px(18, 9, NOSE)  # 鼻
    cv.px(16, 10, PINK); cv.px(17, 10, PINK)  # 小舌头/嘴
    # 尾巴尖白
    cv.px(2, 5, CREAM); cv.px(3, 4, CREAM)
    # 身体小斑点/毛流
    cv.px(8, 8, TH); cv.px(10, 8, TH)
    return cv


# =====================================================================
# 图标 16×16：蛋 / 奶 / 毛 / 饲料 + 动物小头像
# =====================================================================
def make_icon_egg():
    cv = Cv(16, 16)
    cv.ellipse(8, 9.0, 4.6, 5.8, (250, 240, 218))
    cv.ellipse(7.4, 7.4, 3.4, 4.4, (255, 250, 238))
    cv.ellipse(10.4, 11.2, 2.0, 2.6, (228, 208, 178))
    cv.ellipse(6.2, 6.0, 1.4, 1.8, (255, 255, 252))
    auto_outline(cv)
    cv.px(6, 5, (255, 255, 255)); cv.px(7, 5, (255, 255, 255))
    return cv


def make_icon_milk():
    cv = Cv(16, 16)
    GL = (248, 250, 248); GLS = (216, 230, 234); CAP = (79, 154, 200); CAP_D = (52, 110, 152)
    # 瓶身
    cv.rect(4, 5, 8, 10, (244, 246, 244)); cv.rect(6, 2, 4, 4, (244, 246, 244))
    cv.rect(4, 5, 2, 10, GL); cv.rect(10, 5, 2, 10, GLS)
    cv.rect(6, 2, 2, 4, GL); cv.rect(8, 2, 2, 4, GLS)
    # 瓶盖
    cv.rect(5, 1, 6, 2, CAP); cv.hline(6, 1, 4, (140, 200, 236))
    # 标签
    cv.rect(4, 9, 8, 4, CAP); cv.hline(4, 9, 8, (140, 200, 236)); cv.hline(4, 12, 8, CAP_D)
    cv.px(6, 10, (255, 255, 255)); cv.px(7, 10, (255, 255, 255)); cv.px(8, 10, (255, 255, 255)); cv.px(7, 11, (255, 255, 255))
    auto_outline(cv)
    cv.px(5, 6, (255, 255, 255)); cv.px(5, 7, (255, 255, 255))
    return cv


def make_icon_wool():
    cv = Cv(16, 16)
    A_ = (252, 247, 236); B_ = (230, 220, 200); C_ = (204, 190, 166)
    for (x, y, r) in [(8, 9.4, 4.8), (5.0, 7.4, 3.2), (11.0, 7.4, 3.2), (8.0, 5.2, 3.0), (6.2, 11.6, 3.0), (10.2, 11.4, 3.2)]:
        cv.ellipse(x, y, r, r, A_)
    cv.ellipse(9.4, 12.2, 4.0, 2.2, B_)
    cv.ellipse(11.6, 9.6, 2.0, 2.6, B_)
    auto_outline(cv)
    for (x, y) in [(6, 7), (8, 5), (10, 7), (7, 10), (9, 9), (11, 11)]:
        cv.px(x, y, C_); cv.px(x + 1, y, C_); cv.px(x, y + 1, B_)
    cv.px(5, 6, (255, 255, 255)); cv.px(8, 4, (255, 255, 255))
    return cv


def make_icon_feed():
    cv = Cv(16, 16)
    S = (214, 172, 118); SD = (176, 132, 84); SH = (238, 204, 152)
    # 麻袋
    cv.ellipse(8, 10.4, 5.2, 4.8, S)
    cv.ellipse(8, 12.6, 4.2, 2.2, SD)
    cv.ellipse(6.4, 8.8, 2.2, 2.2, SH)
    cv.rect(6, 4, 4, 3, (226, 190, 138))
    cv.rect(5, 3, 6, 2, (176, 132, 84))
    # 撒出的谷粒
    for (x, y) in [(3, 13), (12, 13), (5, 14), (11, 14), (8, 14)]:
        cv.px(x, y, HAY[1]); cv.px(x + 1, y, HAY[3])
    auto_outline(cv)
    # 小芽标
    cv.px(8, 10, (78, 143, 66)); cv.px(7, 9, (133, 194, 87)); cv.px(9, 9, (133, 194, 87)); cv.vline(8, 10, 2, (62, 122, 60))
    cv.px(8, 9, (220, 244, 176))
    return cv


def _mini_base():
    return Cv(16, 16)


def make_animal_icons():
    out = {}
    # 鸡
    cv = _mini_base()
    cv.ellipse(8, 10, 5.0, 4.6, (255, 250, 238)); cv.ellipse(7.2, 12.4, 3.6, 2.0, (228, 216, 192))
    cv.ellipse(8, 5.4, 3.0, 2.8, (255, 250, 238))
    for dx, r in ((-1.6, 1.1), (0, 1.3), (1.6, 1.1)):
        cv.ellipse(8 + dx, 2.8, r, r, RED)
    cv.rect(11, 5, 2, 2, GOLD); cv.px(12, 6, GOLD_D); cv.rect(9, 8, 1, 2, RED)
    auto_outline(cv); cv.px(9, 5, OUT); cv.px(8, 5, OUT)
    out["icon_chicken"] = cv
    # 奶牛
    cv = _mini_base()
    cv.ellipse(8, 8.6, 5.0, 5.2, (252, 246, 232))
    cv.ellipse(5.4, 6.4, 2.4, 2.2, (142, 86, 52))
    cv.ellipse(8, 11.6, 3.4, 2.4, (242, 176, 164)); cv.px(7, 12, (212, 136, 126)); cv.px(9, 12, (212, 136, 126))
    cv.ellipse(4.0, 4.0, 1.6, 1.4, (244, 222, 166)); cv.ellipse(12.0, 4.0, 1.6, 1.4, (244, 222, 166))
    cv.ellipse(2.6, 8.4, 1.8, 1.2, (142, 86, 52)); cv.ellipse(13.4, 8.4, 1.8, 1.2, (142, 86, 52))
    auto_outline(cv); cv.px(6, 8, OUT); cv.px(10, 8, OUT); cv.px(8, 12, OUT); cv.px(11, 6, OUT)
    out["icon_cow"] = cv
    # 绵羊
    cv = _mini_base()
    for (x, y, r) in [(8, 8, 5.2), (4.6, 6.2, 2.8), (11.4, 6.2, 2.8), (5.6, 11.0, 2.8), (10.4, 11.0, 2.8)]:
        cv.ellipse(x, y, r, r, (252, 247, 236))
    cv.ellipse(9.2, 11.4, 3.6, 2.0, (226, 214, 194))
    cv.ellipse(8, 8.2, 3.0, 3.2, (226, 192, 150)); cv.ellipse(8, 11.0, 2.2, 1.6, (186, 148, 110))
    cv.ellipse(3.8, 8.2, 1.6, 1.2, (226, 192, 150)); cv.ellipse(12.2, 8.2, 1.6, 1.2, (226, 192, 150))
    cv.ellipse(8, 5.2, 2.2, 1.4, (252, 247, 236))
    auto_outline(cv); cv.px(6, 8, OUT); cv.px(10, 8, OUT); cv.px(8, 11, (110, 84, 60))
    out["icon_sheep"] = cv
    # 马
    cv = _mini_base()
    cv.ellipse(8.6, 8.6, 4.2, 5.2, (184, 122, 76)); cv.ellipse(7.2, 7.0, 2.2, 3.0, (216, 156, 106))
    cv.ellipse(8.6, 12.2, 3.0, 2.2, (212, 164, 140))
    cv.ellipse(4.4, 3.4, 1.6, 2.2, (98, 64, 42)); cv.ellipse(11.6, 3.4, 1.6, 2.2, (184, 122, 76))
    for (x, y, r) in [(8, 2.8, 1.8), (10.4, 2.6, 1.6), (6.4, 3.6, 1.4)]:
        cv.ellipse(x, y, r, r * 0.9, (98, 64, 42))
    auto_outline(cv); cv.px(6, 8, OUT); cv.px(7, 8, H2_); cv.px(10, 8, OUT); cv.px(7, 12, (120, 80, 52)); cv.px(10, 12, (120, 80, 52))
    out["icon_horse"] = cv
    # 狗
    cv = _mini_base()
    cv.ellipse(8, 9.0, 4.6, 4.4, (226, 162, 94)); cv.ellipse(8, 6.6, 3.2, 2.6, (248, 198, 136))
    cv.ellipse(8, 11.4, 2.8, 2.0, (252, 242, 220))
    cv.ellipse(3.8, 4.0, 1.8, 2.2, (168, 108, 58)); cv.ellipse(12.2, 4.0, 1.8, 2.2, (168, 108, 58))
    cv.ellipse(8, 11.2, 1.8, 1.2, OUT) if False else None
    auto_outline(cv); cv.px(6, 8, OUT); cv.px(10, 8, OUT); cv.px(8, 10, OUT); cv.px(7, 10, OUT); cv.px(9, 10, OUT)
    cv.px(8, 11, (238, 150, 142))
    out["icon_dog"] = cv
    return out


H2_ = (216, 156, 106)


def make_egg_small():
    cv = Cv(6, 6)
    cv.ellipse(3, 3.4, 1.8, 2.4, (255, 250, 238)); cv.px(2, 2, (255, 255, 255)); cv.px(3, 4, (226, 210, 184))
    auto_outline(cv)
    return cv


# =====================================================================
def build_all():
    out = {}
    out["coop"] = draw_coop()
    out["barn"] = draw_barn()
    out["silo"] = draw_silo()
    out["trough"] = make_trough()
    out["nest"] = make_nest()
    out["incubator"] = make_incubator()
    out["bell"] = make_bell()
    out["ledger"] = make_ledger()
    out["chicken_0"] = make_chicken(0)
    out["chicken_1"] = make_chicken(1)
    out["cow"] = make_cow()
    out["sheep"] = make_sheep()
    out["horse"] = make_horse()
    out["dog"] = make_dog()
    out["icon_egg"] = make_icon_egg()
    out["icon_milk"] = make_icon_milk()
    out["icon_wool"] = make_icon_wool()
    out["icon_feed"] = make_icon_feed()
    out["egg_small"] = make_egg_small()
    out.update(make_animal_icons())
    return out


if __name__ == "__main__":
    import numpy as np
    from PIL import Image
    sprs = build_all()
    names = list(sprs.keys())
    # 预览：按 3 倍放大拼成一张图
    W = 760
    x = y = 0; rowh = 0; placed = []
    for n in names:
        a = sprs[n].a; h, w = a.shape[:2]
        if x + w * 3 > W:
            x = 0; y += rowh + 8; rowh = 0
        placed.append((n, x, y, a, w, h)); x += w * 3 + 8; rowh = max(rowh, h * 3)
    H = y + rowh
    sheet = Image.new("RGBA", (W, H), (156, 190, 120, 255))
    for n, x, y, a, w, h in placed:
        im = Image.fromarray(a, "RGBA").resize((w * 3, h * 3), Image.NEAREST)
        sheet.alpha_composite(im, (x, y))
    os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".tmp"), exist_ok=True)
    out_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".tmp", "animals_preview.png")
    sheet.save(out_p)
    print("preview ->", out_p, len(sprs))
