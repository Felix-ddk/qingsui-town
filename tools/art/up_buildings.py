# -*- coding: utf-8 -*-
"""美术精修预览 · 店铺建筑重绘（104×101，前 96px 与旧版同位，底部多 5px 落地阴影）。

相对旧版：
- 屋顶：左侧受光 / 右侧背光 + 瓦缝错位 + 屋脊高光压顶；木筋边柱与檐下投影；
- 墙面：灰泥底 + 转角木柱 + 石墩墙脚；遮阳篷有厚度与垂边阴影；
- 橱窗：木框 + 玻璃上浅下深 + 斜向反光 + 窗台板 + 花箱（枝叶与花更饱满）；
- 门：木框门套 + 门楣 + 嵌板 + 黄铜把手；石阶带亮边；
- 右侧留白墙按店放一件小道具（柴堆 / 木板 / 种子袋 / 药草盆 / 书堆 / 灯笼木桶 / 烛台），
  各家轮廓与细节不再像同一个模子换色；
- 底部烘焙柔和的地面接触阴影。
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc
import numpy as np

P = PAL_A
OUT = hexc(P["out"])
OUT2 = hexc(P["out2"])
G = [hexc(c) for c in P["grass"]]
LF = [hexc(c) for c in P["leaf"]]
WALL = [hexc(c) for c in P["wall"]]
WOOD = [hexc(c) for c in P["wood"]]
DIRT = [hexc(c) for c in P["dirt"]]
STONE = [hexc(c) for c in ("#5a5148", "#8a8074", "#b3a898", "#d6cdbc")]
WATER = [hexc(c) for c in P["water"]]
MISC = P["misc"]
RED = hexc(MISC["red"]); RED_HI = hexc(MISC["red_hi"])
GOLD = hexc(MISC["gold"]); GOLD_D = hexc(MISC["gold_d"])
GLASS = hexc(MISC["glass"]); GLASS_HI = hexc(MISC["glass_hi"])
FLOWER = [hexc(c) for c in P["flower"]]


def mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


def HC(c):
    return hexc(c) if isinstance(c, str) else tuple(c)


def alpha_px(cv, x, y, col, a):
    """带透明度的像素：透明处写半透明色；已有像素处做颜色混合（保持不透明）"""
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


def soft_shadow(cv, cx, cy, rx, ry, a=70, col=(24, 18, 14), y0=0, y1=1000):
    H, W = cv.a.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    d = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2
    m = (d <= 1.0) & (Y >= y0) & (Y < y1)
    al = np.clip(a * (1 - 0.45 * d), 0, 255).astype(np.uint8)
    A = cv.a
    empty = m & (A[..., 3] == 0)
    A[..., 0][empty] = col[0]; A[..., 1][empty] = col[1]; A[..., 2][empty] = col[2]; A[..., 3][empty] = al[empty]


def draw_prop(cv, kind):
    """右墙留白区（x 83..95, y 66..90）的小道具"""
    if kind == "woodpile":
        # 铁匠铺：柴堆（三根圆木 + 截面年轮）
        for i, (x, y, ln) in enumerate([(84, 80, 10), (86, 84, 9), (83, 88, 11)]):
            cv.rect(x - 1, y - 1, ln + 2, 5, OUT)
            cv.rect(x, y, ln, 3, WOOD[1]); cv.hline(x, y, ln, WOOD[2]); cv.hline(x, y + 2, ln, WOOD[0])
            cv.rect(x + 1, y + 1, 2, 1, WOOD[3])
            cv.ellipse(x + ln - 1, y + 1, 1.6, 2.0, OUT); cv.ellipse(x + ln - 1, y + 1, 1.0, 1.3, DIRT[3]); cv.px(x + ln - 1, y + 1, DIRT[1])
    elif kind == "planks":
        # 木匠铺：斜靠墙的三块木板
        for i, (x, y, ln) in enumerate([(84, 78, 6), (87, 80, 7), (90, 79, 5)]):
            cv.rect(x - 1, y - 1, ln + 2, 12, OUT)
            cv.rect(x, y, ln, 10, WOOD[2]); cv.vline(x, y, 10, WOOD[3]); cv.vline(x + ln - 1, y, 10, WOOD[0])
            cv.px(x + 2, y + 3, WOOD[1]); cv.px(x + 2, y + 6, WOOD[1])
        cv.hline(83, 89, 14, (60, 40, 28))
    elif kind == "sack":
        # 种苗铺：鼓鼓的种子麻袋
        cv.rect(84, 78, 11, 12, OUT)
        cv.rrect(85, 79, 9, 10, 2, DIRT[2])
        cv.rect(85, 80, 2, 7, DIRT[3]); cv.vline(92, 80, 8, DIRT[1])
        cv.rect(87, 76, 5, 4, OUT); cv.rect(88, 76, 3, 3, DIRT[1]); cv.hline(87, 77, 5, RED)
        cv.px(88, 74, DIRT[2]); cv.px(89, 75, DIRT[2])
        for (x, y) in [(88, 83), (91, 85), (87, 86)]:
            cv.px(x, y, RED); cv.px(x + 1, y, RED_HI)
    elif kind == "herb":
        # 诊所：陶盆草药（小白花）
        cv.rect(85, 84, 10, 6, OUT); cv.rect(86, 85, 8, 4, hexc(P["roof"][2])); cv.hline(86, 85, 8, hexc(P["roof"][4])); cv.hline(86, 88, 8, hexc(P["roof"][0]))
        for (x, y) in [(86, 80), (88, 78), (90, 79), (92, 81), (87, 83), (91, 84)]:
            cv.ellipse(x, y, 2.0, 1.6, LF[1]); cv.px(x - 1, y - 1, LF[3]); cv.px(x, y - 1, LF[2])
        for (x, y) in [(88, 77), (91, 79), (86, 81)]:
            cv.px(x, y, FLOWER[0]); cv.px(x, y - 1, FLOWER[1])
    elif kind == "books":
        # 图书馆：地上的一摞书
        cols = [(79, 154, 124), RED, hexc(P["roof"][2]), hexc(P["water"][2])]
        for i, (y, x, w) in enumerate([(85, 84, 10), (81, 86, 9), (77, 85, 10), (73, 87, 8)]):
            c = cols[i % 4]
            cv.rect(x - 1, y - 1, w + 2, 5, OUT)
            cv.rect(x, y, w, 3, c); cv.hline(x, y, w, mix(c, (255, 248, 232), 0.35)); cv.hline(x, y + 2, w, mix(c, (40, 30, 20), 0.3))
            cv.vline(x + w - 2, y, 3, (250, 240, 210))
    elif kind == "inn":
        # 旅馆：挂灯笼 + 小酒桶
        cv.hline(84, 58, 8, OUT); cv.px(92, 59, OUT); cv.px(92, 60, OUT)
        cv.rect(85, 61, 8, 10, OUT); cv.rect(86, 62, 6, 8, RED); cv.rect(87, 63, 4, 6, (255, 208, 120)); cv.rect(88, 64, 2, 4, (255, 244, 200))
        cv.hline(85, 61, 8, GOLD_D); cv.hline(85, 70, 8, GOLD); cv.px(88, 72, GOLD)
        cv.rect(84, 80, 11, 10, OUT); cv.rrect(85, 81, 9, 8, 2, WOOD[2])
        cv.vline(86, 81, 8, WOOD[3]); cv.vline(92, 81, 8, WOOD[0]); cv.hline(85, 83, 9, OUT2); cv.hline(85, 87, 9, OUT2); cv.px(89, 84, GOLD)
    elif kind == "candle":
        # 教堂：落地烛台
        cv.rect(88, 84, 5, 6, OUT); cv.rect(89, 85, 3, 4, GOLD_D); cv.hline(87, 90, 7, OUT); cv.rect(88, 90, 5, 1, GOLD_D)
        cv.rect(87, 82, 7, 3, OUT); cv.rect(88, 82, 5, 2, GOLD); cv.hline(88, 82, 5, (255, 232, 150))
        cv.rect(89, 72, 3, 10, OUT); cv.rect(90, 72, 1, 10, (255, 248, 220))
        alpha_ellipse(cv, 90, 69, 3.0, 4.2, (255, 200, 90), 150); alpha_ellipse(cv, 90, 69.5, 1.8, 2.6, (255, 240, 180), 220); cv.px(90, 67, (255, 255, 240))
        alpha_px(cv, 85, 70, (255, 220, 140), 140); alpha_px(cv, 95, 71, (255, 220, 140), 120)


def draw_shop(roof, wall, sign_text, awning=None, symbol="plants", chimney=False, prop=None, finial=0,
              church=False, doormat=None):
    W, H = 104, 101
    cv = Cv(W, H)
    ro = [HC(c) for c in roof]; wa = [HC(c) for c in wall]

    # ---------- 0. 地面接触阴影 ----------
    soft_shadow(cv, 55, 95.5, 48, 3.6, a=46, y0=94)
    soft_shadow(cv, 54, 95, 40, 2.2, a=34, y0=94)

    # ---------- 烟囱（在屋顶后面） ----------
    if chimney:
        bx0 = 85
        cv.rect(bx0 - 1, 5, 13, 28, OUT)
        cv.rect(bx0, 6, 11, 26, (168, 98, 66))
        for yy in range(10, 30, 4):
            cv.hline(bx0, yy, 11, (122, 66, 44))
            for xx in (bx0 + 3, bx0 + 7):
                cv.px(xx, yy + 1, (122, 66, 44)); cv.px(xx + 1, yy + 2, (122, 66, 44))
        cv.vline(bx0, 6, 26, (198, 122, 88))
        cv.rect(bx0 - 2, 3, 15, 4, OUT); cv.rect(bx0 - 1, 4, 13, 2, (206, 132, 96)); cv.hline(bx0 - 1, 4, 13, (232, 164, 122))
        cv.px(bx0 - 1, 7, OUT); cv.px(bx0 + 12, 7, OUT)
        # 炊烟：三团带亮芯
        for (sx, sy, r, al) in [(bx0 + 2, 2.6, 3.0, 185), (bx0 - 3, 1.8, 2.0, 150), (bx0 + 7, 0.8, 2.2, 140)]:
            alpha_ellipse(cv, sx, sy, r, r * 0.85, (244, 240, 232), al)
            alpha_ellipse(cv, sx - 0.5, sy - 0.5, r * 0.55, r * 0.45, (255, 253, 248), min(245, al + 50))

    # ---------- 1. 屋顶 ----------
    def roof_edges(y):
        t = (y - 6) / 30.0
        return 24 - 21 * t, 80 + 21 * t

    ridge_top = 3
    for y in range(6, 37):
        xl, xr = roof_edges(y)
        cv.hline(int(round(xl)) - 1, y, int(round(xr)) - int(round(xl)) + 3, OUT)
    for y in range(6, 37):
        xl, xr = roof_edges(y)
        for x in range(int(round(xl)), int(round(xr)) + 1):
            f = (x - xl) / max(1.0, xr - xl)
            lit = f < 0.46
            base = ro[2] if lit else ro[1]
            # 受光/背光过渡带做 2px 抖动
            if 0.40 <= f < 0.52 and (x + y) % 2 == 0:
                base = ro[2] if not lit else ro[1]
            row = (y - 6) // 5; ry = (y - 6) % 5
            tx = (x + (row % 2) * 4) % 8
            if ry == 4:                          # 每排瓦下沿阴影
                base = ro[0]
            elif ry == 0 and tx < 5:             # 瓦面上沿反光
                base = ro[3] if lit else ro[2]
            elif ry == 3 and tx == 3:            # 瓦缝缺口
                base = ro[0]
            elif f < 0.10:
                base = ro[3] if lit else ro[2]
            elif f > 0.90:
                base = ro[0] if lit else ro[1]
            cv.px(x, y, base)
    # 屋脊压条
    cv.rect(23, ridge_top, 58, 5, OUT)
    cv.rect(24, ridge_top + 1, 56, 3, ro[2])
    cv.hline(24, ridge_top + 1, 56, ro[4]); cv.hline(24, ridge_top + 2, 28, ro[3])
    cv.hline(24, ridge_top + 3, 56, ro[1]); cv.hline(24, ridge_top + 4, 56, ro[0])
    # 脊端小柱（教堂/图书馆略高）
    for (ex, eh) in ((22, finial), (80, finial)):
        top = ridge_top - eh
        cv.rect(ex - 1, top - 1, 6, 5 + eh, OUT)
        cv.rect(ex, top, 4, 4 + eh, ro[2]); cv.vline(ex, top, 4 + eh, ro[3]); cv.px(ex + 1, top, ro[4])

    # ---------- 2. 檐口 ----------
    cv.rect(1, 36, 102, 4, OUT)
    cv.rect(2, 36, 100, 3, ro[1])
    cv.hline(2, 36, 100, ro[2])
    for xx in range(4, 100, 6):
        cv.px(xx, 37, ro[3] if xx < 50 else ro[2])
    cv.hline(2, 38, 100, ro[0])
    cv.hline(1, 39, 102, OUT)

    # ---------- 3. 墙 ----------
    cv.rect(7, 40, 90, 51, OUT)
    cv.rect(8, 40, 88, 50, wa[2])
    # 檐下投影（由深到浅两段 + 抖动）
    cv.rect(8, 40, 88, 3, wa[1])
    for xx in range(8, 96):
        cv.px(xx, 43, wa[1] if (xx % 2 == 0) else mix(wa[1], wa[2], 0.5))
    # 左侧受光、右侧背光
    cv.vline(8, 40, 50, wa[3]); cv.vline(95, 40, 50, wa[1])
    # 灰泥的柔和色斑
    for (cx, cy, rx, ry) in ((30, 48, 9, 4), (70, 76, 11, 4), (50, 62, 6, 5)):
        for yy in range(int(cy - ry), int(cy + ry) + 1):
            for xx in range(int(cx - rx), int(cx + rx) + 1):
                d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
                if 40 <= yy < 84 and 9 <= xx < 95:
                    if d <= 0.5:
                        cv.px(xx, yy, mix(wa[2], wa[3], 0.5))
                    elif d <= 1.0 and (xx + yy) % 2 == 0:
                        cv.px(xx, yy, mix(wa[2], wa[3], 0.5))
    # 转角木柱
    for colx in (8, 92):
        cv.rect(colx, 40, 4, 44, WOOD[1])
        cv.vline(colx, 40, 44, WOOD[2] if colx == 8 else WOOD[1])
        cv.vline(colx + 1, 40, 44, WOOD[2])
        cv.vline(colx + 3, 40, 44, WOOD[0])
        cv.rect(colx - 1, 40, 6, 2, OUT)
        cv.hline(colx, 42, 4, WOOD[3])
    # 石墩墙脚
    cv.rect(7, 83, 90, 8, OUT)
    cv.rect(8, 84, 88, 6, DIRT[1])
    cv.hline(8, 84, 88, DIRT[3]); cv.hline(8, 85, 88, DIRT[2])
    for i, xx in enumerate(range(8, 96, 9)):
        cv.vline(xx, 85, 5, DIRT[0])
        if i % 2 == 0:
            cv.vline(xx + 4, 87, 3, DIRT[0])
    cv.hline(8, 89, 88, DIRT[0])
    cv.rect(8, 89, 88, 1, OUT2)

    # ---------- 4. 遮阳篷 ----------
    if awning:
        a1, a2 = HC(awning[0]), HC(awning[1])
        cv.rect(3, 39, 98, 14, OUT)
        for x in range(4, 100):
            stripe = ((x - 4) // 6) % 2 == 0
            dx = (x - 4) % 6
            col = a1 if stripe else a2
            bottom = 51 + (2 if dx in (1, 2, 3, 4) else 0)
            for y in range(40, bottom + 1):
                c = col
                if y == 40:
                    c = mix(col, (255, 250, 238), 0.45)
                elif dx == 0 and y > 40:
                    c = mix(col, (40, 28, 20), 0.28)       # 褶缝
                if y >= bottom - 1:
                    c = mix(c, (40, 26, 18), 0.22)         # 垂边压暗
                cv.px(x, y, c)
        # 篷下在墙上的投影（窗顶上方 2 行）
        for xx in range(8, 96):
            cv.px(xx, 53, mix(wa[2], (40, 30, 22), 0.20))
            cv.px(xx, 54, mix(wa[2], (40, 30, 22), 0.14) if xx % 2 == 0 else mix(wa[2], (40, 30, 22), 0.09))
            cv.px(xx, 55, mix(wa[2], (40, 30, 22), 0.07))

    # ---------- 5. 招牌 ----------
    sx, sy, sw, sh = 28, 18, 48, 20
    for (dx, dy, al) in ((2, 3, 90), (1, 3, 70), (2, 2, 80)):   # 招牌投影落在瓦面上
        for yy in range(sh):
            for xx in range(sw):
                cv.px(sx + xx + dx, sy + yy + dy, (36, 24, 18), al)
    cv.rect(sx, sy, sw, sh, OUT)
    cv.rect(sx + 1, sy + 1, sw - 2, sh - 2, WOOD[1])
    cv.hline(sx + 1, sy + 1, sw - 2, WOOD[3]); cv.vline(sx + 1, sy + 1, sh - 2, WOOD[2])
    cv.rect(sx + 2, sy + 2, sw - 4, sh - 4, WOOD[2])
    cv.hline(sx + 2, sy + sh - 4, sw - 4, WOOD[0]); cv.vline(sx + sw - 3, sy + 2, sh - 4, WOOD[1])
    cv.hline(sx + 2, sy + 2, sw - 4, WOOD[3])
    for (rx, ry) in ((sx + 2, sy + 2), (sx + sw - 4, sy + 2), (sx + 2, sy + sh - 5), (sx + sw - 4, sy + sh - 5)):
        cv.px(rx, ry, GOLD); cv.px(rx + 1, ry + 1, GOLD_D)
    tw = cv.text_w(sign_text)
    cv.text(sx + (sw - tw) // 2, sy + 4, sign_text, (255, 248, 224), shadow=WOOD[0])

    # ---------- 6. 橱窗 ----------
    wx, wy, ww, wh = 14, 56, 40, 27       # 窗框外框 14..54, 56..83
    cv.rect(wx - 1, wy - 1, ww + 2, wh + 2, OUT)
    cv.rect(wx, wy, ww, wh, WOOD[1])
    cv.hline(wx, wy, ww, WOOD[3]); cv.vline(wx, wy, wh, WOOD[2])
    cv.hline(wx, wy + wh - 1, ww, WOOD[0]); cv.vline(wx + ww - 1, wy, wh, WOOD[0])
    gx, gy, gw, gh = wx + 3, wy + 3, ww - 6, wh - 6   # 玻璃 17..51 × 59..80
    cv.rect(gx - 1, gy - 1, gw + 2, gh + 2, OUT)
    # 玻璃：上浅下深
    for yy in range(gh):
        t = yy / (gh - 1)
        c = mix(GLASS_HI, GLASS, min(1.0, t * 2.1)) if t < 0.5 else mix(GLASS, mix(GLASS, WATER[2], 0.55), (t - 0.5) * 2.0)
        cv.hline(gx, gy + yy, gw, c)
    # 反光斜条
    for (x0, y0, ln) in ((gx + 3, gy + 3, 5), (gx + 7, gy + 3, 3), (gx + 22, gy + 11, 4)):
        for k in range(ln):
            alpha_px(cv, x0 + k, y0 + k, (255, 255, 255), 230 if k < 2 else 150)
    alpha_px(cv, gx + 5, gy + 9, (255, 255, 255), 160); alpha_px(cv, gx + 6, gy + 10, (255, 255, 255), 130)
    # 竖横窗棂
    cv.vline(gx + gw // 2, gy, gh, WOOD[0]); cv.vline(gx + gw // 2 + 1, gy, gh, mix(WOOD[2], GLASS, 0.35))
    cv.hline(gx, gy + gh // 2, gw, WOOD[0]); cv.hline(gx, gy + gh // 2 + 1, gw, mix(WOOD[2], GLASS, 0.25))
    # 窗内陈设（符号）
    cy0 = gy + gh - 3
    if symbol == "anvil":
        # 炉火余晖 + 铁砧剪影
        for (fx, fy, r, col, al) in ((gx + 26, cy0 - 4, 7, (236, 120, 56), 130), (gx + 26, cy0 - 4, 4.5, (255, 176, 84), 150), (gx + 26, cy0 - 5, 2.4, (255, 224, 150), 190)):
            alpha_ellipse(cv, fx, fy, r, r * 0.85, col, al)
        dk = (52, 44, 42); hi = (136, 128, 122)
        cv.rect(gx + 16, cy0 - 13, 20, 4, dk); cv.hline(gx + 17, cy0 - 13, 18, hi)
        cv.rect(gx + 21, cy0 - 9, 10, 4, dk); cv.rect(gx + 24, cy0 - 6, 4, 2, hi)
        cv.rect(gx + 18, cy0 - 5, 16, 4, dk); cv.hline(gx + 19, cy0 - 5, 14, hi); cv.px(gx + 24, cy0 - 14, hi)
        for (x, y) in ((gx + 8, cy0 - 9), (gx + 10, cy0 - 13), (gx + 36, cy0 - 12), (gx + 38, cy0 - 8)):
            cv.px(gx + 0 + x - gx, y, (255, 220, 130))
    elif symbol == "wood":
        # 码好的木板
        for (x, y, ln) in ((gx + 5, cy0 - 4, 20), (gx + 8, cy0 - 9, 19), (gx + 4, cy0 - 14, 17)):
            cv.rect(gx + x, y, ln, 5, OUT); cv.rect(gx + x + 1, y + 1, ln - 2, 3, WOOD[2]); cv.hline(gx + x + 1, y + 1, ln - 2, WOOD[3])
            cv.px(gx + x + ln - 3, y + 2, WOOD[1]); cv.px(gx + x + 4, y + 2, WOOD[1])
    elif symbol == "books":
        cols_b = [RED, (79, 154, 124), GOLD_D, (122, 74, 156), hexc(P["water"][2]), hexc(P["roof"][2]), (79, 154, 124), hexc(P["roof"][3])]
        x = gx + 4
        for i, bw in enumerate([4, 3, 5, 3, 4, 5, 3, 4]):
            if x + bw > gx + gw - 3:
                break
            bh = 11 + (i * 3) % 4
            col = cols_b[i % len(cols_b)]
            cv.rect(x, cy0 - bh, bw, bh, col)
            cv.hline(x, cy0 - bh, bw, mix(col, (255, 250, 235), 0.4)); cv.vline(x + bw - 1, cy0 - bh, bh, mix(col, (40, 30, 20), 0.3))
            if bw >= 4:
                cv.px(x + 1, cy0 - bh + 3, (252, 244, 220)); cv.px(x + 1, cy0 - bh + 4, (252, 244, 220))
            x += bw + 1
        cv.rect(gx + 2, cy0, gw - 4, 2, WOOD[0]); cv.hline(gx + 2, cy0, gw - 4, WOOD[2])
    elif symbol == "cup":
        # 热茶壶 + 茶杯 + 蒸汽
        cx0, cy0b = gx + 15, cy0 - 1
        cv.rect(cx0 + 2, cy0b - 10, 12, 9, OUT); cv.rect(cx0 + 3, cy0b - 9, 10, 7, (246, 236, 218))
        cv.hline(cx0 + 3, cy0b - 9, 10, (255, 250, 236)); cv.hline(cx0 + 3, cy0b - 4, 10, RED)
        cv.px(cx0 + 7, cy0b - 7, RED); cv.px(cx0 + 8, cy0b - 7, RED); cv.px(cx0 + 7, cy0b - 6, RED)
        cv.rect(cx0, cy0b - 8, 3, 4, OUT); cv.rect(cx0 + 1, cy0b - 7, 1, 2, OUT)   # 壶嘴
        cv.rect(cx0 + 14, cy0b - 8, 3, 5, OUT); cv.rect(cx0 + 15, cy0b - 7, 1, 3, WOOD[2])
        cv.rect(cx0 + 5, cy0b - 12, 6, 2, OUT); cv.rect(cx0 + 6, cy0b - 12, 4, 1, WOOD[2]); cv.px(cx0 + 8, cy0b - 13, GOLD)
        # 茶杯
        cv.rect(cx0 + 20, cy0b - 5, 6, 5, OUT); cv.rect(cx0 + 21, cy0b - 4, 4, 3, (252, 246, 236)); cv.hline(cx0 + 21, cy0b - 4, 4, (214, 190, 160)); cv.hline(cx0 + 21, cy0b - 2, 4, RED)
        cv.px(cx0 + 26, cy0b - 3, OUT)
        for (sx2, sy2) in ((cx0 + 4, cy0b - 13), (cx0 + 6, cy0b - 15), (cx0 + 8, cy0b - 13), (cx0 + 22, cy0b - 8), (cx0 + 24, cy0b - 10)):
            alpha_px(cv, sx2, sy2, (255, 255, 255), 200)
        cv.rect(gx + 2, cy0, gw - 4, 2, WOOD[0]); cv.hline(gx + 2, cy0, gw - 4, WOOD[2])
    elif church:
        # 彩绘玻璃：三竖条彩色玻璃 + 金十字
        cols_g = [hexc(P["water"][2]), RED, GOLD_D]
        for i, cx2 in enumerate((gx + 4, gx + 13, gx + 22)):
            cv.rect(cx2, gy + 2, 7, gh - 3, cols_g[i])
            cv.hline(cx2, gy + 2, 7, mix(cols_g[i], (255, 250, 235), 0.4))
            cv.rect(cx2, gy + 2, 2, gh - 3, mix(cols_g[i], (255, 250, 235), 0.25))
            cv.vline(cx2 + 6, gy + 2, gh - 3, mix(cols_g[i], (40, 30, 20), 0.3))
        # 金色十字
        cv.rect(gx + 13, gy + 5, 3, 13, (255, 236, 170)); cv.rect(gx + 8, gy + 9, 13, 3, (255, 236, 170))
        cv.rect(gx + 14, gy + 6, 1, 11, (255, 250, 224)); cv.rect(gx + 9, gy + 10, 11, 1, (255, 250, 224))
    elif symbol == "cross" or symbol == "clinic":
        # 绿十字 + 药草
        for (cx2, cy2, rx, ry) in ((gx + 17, gy + 10, 5, 11), (gx + 17, gy + 10, 11, 5)):
            pass
        cv.rect(gx + 14, gy + 4, 7, 17, LF[2]); cv.rect(gx + 15, gy + 4, 5, 17, LF[3])
        cv.rect(gx + 9, gy + 9, 17, 7, LF[2]); cv.rect(gx + 9, gy + 10, 17, 5, LF[3])
        cv.hline(gx + 15, gy + 4, 5, LF[4]); cv.vline(gx + 15, gy + 4, 17, LF[4])
        cv.vline(gx + 20, gy + 4, 17, mix(LF[2], LF[1], 0.5))
        # 左格药草小盆
        cv.rect(gx + 3, cy0 - 4, 8, 5, OUT); cv.rect(gx + 4, cy0 - 3, 6, 3, hexc(P["roof"][2]))
        cv.px(gx + 5, cy0 - 6, LF[2]); cv.px(gx + 6, cy0 - 7, LF[3]); cv.px(gx + 7, cy0 - 6, LF[3]); cv.px(gx + 8, cy0 - 6, LF[2]); cv.px(gx + 6, cy0 - 5, LF[2]); cv.px(gx + 7, cy0 - 5, LF[2])
        cv.px(gx + 6, cy0 - 8, FLOWER[0]); cv.px(gx + 8, cy0 - 7, FLOWER[0])
        cv.rect(gx + 2, cy0, gw - 4, 2, WOOD[0]); cv.hline(gx + 2, cy0, gw - 4, WOOD[2])
    else:
        # 种苗铺：三盆小苗
        for i, xx in enumerate((gx + 5, gx + 15, gx + 25)):
            cv.rect(xx, cy0 - 4, 9, 5, OUT); cv.rect(xx + 1, cy0 - 3, 7, 3, hexc(P["roof"][2])); cv.hline(xx + 1, cy0 - 3, 7, hexc(P["roof"][4])); cv.hline(xx + 1, cy0 - 1, 7, hexc(P["roof"][0]))
            cv.px(xx + 4, cy0 - 6, LF[2]); cv.px(xx + 3, cy0 - 7, LF[3]); cv.px(xx + 5, cy0 - 7, LF[3])
            cv.px(xx + 4, cy0 - 8, LF[4]); cv.px(xx + 2, cy0 - 5, LF[2]); cv.px(xx + 6, cy0 - 5, LF[2])
            if i == 1:
                cv.px(xx + 4, cy0 - 9, FLOWER[1]); cv.px(xx + 3, cy0 - 9, FLOWER[2]); cv.px(xx + 5, cy0 - 9, FLOWER[0])
        cv.rect(gx + 2, cy0, gw - 4, 2, WOOD[0]); cv.hline(gx + 2, cy0, gw - 4, WOOD[2])
    # 窗台板
    cv.rect(wx - 2, wy + wh, ww + 4, 3, OUT)
    cv.rect(wx - 1, wy + wh, ww + 2, 2, WOOD[2]); cv.hline(wx - 1, wy + wh, ww + 2, WOOD[3]); cv.hline(wx - 1, wy + wh + 1, ww + 2, WOOD[1])
    for xx in range(8, 96):
        cv.px(xx, wy + wh + 3, mix(wa[2], (40, 30, 22), 0.18))
    # 花箱
    fx, fy = 15, 86
    cv.rect(fx, fy, 38, 9, OUT)
    cv.rect(fx + 1, fy + 1, 36, 7, WOOD[1]); cv.hline(fx + 1, fy + 1, 36, WOOD[2]); cv.vline(fx + 1, fy + 1, 7, WOOD[2])
    cv.hline(fx + 1, fy + 6, 36, WOOD[0]); cv.vline(fx + 36, fy + 1, 7, WOOD[0])
    for xx in (fx + 9, fx + 19, fx + 29):
        cv.vline(xx, fy + 2, 5, WOOD[0])
    rng = random.Random(7)
    for i, xx in enumerate(range(fx + 2, fx + 36, 4)):
        col = FLOWER[i % 3] if symbol != "cross" else FLOWER[0]
        cv.rect(xx, fy - 2, 2, 3, LF[2]); cv.px(xx, fy - 3, LF[3]); cv.px(xx + 1, fy - 3, LF[3])
        cv.px(xx, fy - 4, col); cv.px(xx + 1, fy - 4, col); cv.px(xx + 1, fy - 5, mix(col, (255, 255, 255), 0.4))
        cv.px(xx, fy - 3, FLOWER[1] if symbol != "cross" else col)
        if i % 2 == 0:
            cv.px(xx - 1, fy - 1, LF[3]); cv.px(xx + 2, fy, LF[2])
    # 花箱落在墙脚的投影
    for xx in range(fx + 1, fx + 37):
        cv.px(xx, fy + 8, DIRT[0])

    # ---------- 7. 门 ----------
    dx, dy, dw, dh = 59, 56, 20, 34
    # 门套（木框）
    cv.rect(dx - 2, dy - 3, dw + 4, dh + 3, OUT)
    cv.rect(dx - 1, dy - 2, dw + 2, dh + 2, WOOD[1])
    cv.hline(dx - 1, dy - 2, dw + 2, WOOD[3]); cv.vline(dx - 1, dy - 2, dh + 2, WOOD[2])
    cv.hline(dx - 1, dy + dh - 1, dw + 2, WOOD[0]); cv.vline(dx + dw, dy - 2, dh + 2, WOOD[0])
    # 门楣
    cv.rect(dx - 4, dy - 6, dw + 8, 4, OUT); cv.rect(dx - 3, dy - 5, dw + 6, 2, WOOD[2]); cv.hline(dx - 3, dy - 5, dw + 6, WOOD[3]); cv.hline(dx - 3, dy - 3, dw + 6, WOOD[0])
    # 门扇
    cv.rect(dx, dy, dw, dh, OUT)
    cv.rect(dx + 1, dy + 1, dw - 2, dh - 1, WOOD[1])
    cv.rect(dx + 1, dy + 1, dw - 2, 2, WOOD[2])
    for xx in (dx + 6, dx + 13):
        cv.vline(xx, dy + 2, dh - 3, WOOD[0])
    # 门玻璃
    cv.rect(dx + 3, dy + 4, 13, 9, OUT); cv.rect(dx + 4, dy + 5, 11, 7, GLASS)
    cv.rect(dx + 4, dy + 5, 11, 3, GLASS_HI); cv.hline(dx + 4, dy + 8, 11, mix(GLASS, WATER[2], 0.4))
    cv.px(dx + 6, dy + 6, (255, 255, 255)); cv.px(dx + 7, dy + 6, (255, 255, 255)); cv.px(dx + 6, dy + 7, (255, 255, 255))
    cv.px(dx + 11, dy + 10, (255, 255, 255)); cv.px(dx + 12, dy + 10, (255, 255, 255))
    cv.vline(dx + 9, dy + 5, 7, WOOD[0]); cv.hline(dx + 4, dy + 9, 11, WOOD[0])
    # 门中嵌板
    cv.rect(dx + 3, dy + 16, 13, 13, OUT); cv.rect(dx + 4, dy + 17, 11, 11, WOOD[2])
    cv.hline(dx + 4, dy + 17, 11, WOOD[3]); cv.vline(dx + 4, dy + 17, 11, WOOD[2]); cv.hline(dx + 4, dy + 27, 11, WOOD[0]); cv.vline(dx + 14, dy + 17, 11, WOOD[1])
    cv.hline(dx + 4, dy + 22, 11, WOOD[1])
    # 踢脚板
    cv.rect(dx + 1, dy + dh - 3, dw - 2, 3, WOOD[0]); cv.hline(dx + 2, dy + dh - 3, dw - 4, WOOD[1])
    # 把手
    cv.rect(dx + 15, dy + 15, 2, 5, OUT); cv.rect(dx + 15, dy + 16, 2, 3, GOLD); cv.px(dx + 15, dy + 16, (255, 246, 190)); cv.px(dx + 16, dy + 18, GOLD_D)
    # 墙灯（挂在门右侧、道具上方的墙上）
    if prop != "inn":
        lx, ly = dx + dw + 2, dy - 3
        cv.px(lx + 1, ly + 1, OUT); cv.px(lx + 2, ly, OUT)
        cv.rect(lx, ly + 1, 6, 8, OUT)
        cv.rect(lx + 1, ly + 2, 4, 6, GOLD_D); cv.rect(lx + 1, ly + 3, 4, 4, (255, 236, 164)); cv.px(lx + 2, ly + 4, (255, 252, 226)); cv.px(lx + 3, ly + 5, (255, 248, 208))
        cv.hline(lx + 1, ly + 8, 4, GOLD); cv.px(lx, ly + 2, mix(wa[2], (40, 30, 22), 0.3))

    # 地垫
    if doormat:
        m1, m2 = HC(doormat[0]), HC(doormat[1])
        cv.rect(dx, 92, dw, 2, m1)
        for xx in range(dx + 1, dx + dw - 1, 2):
            cv.px(xx, 92, m2)

    # ---------- 8. 石阶 ----------
    sx0, sx1 = 53, 85
    cv.rect(sx0, 90, sx1 - sx0, 5, OUT)
    cv.rect(sx0 + 1, 90, sx1 - sx0 - 2, 4, DIRT[1])
    cv.hline(sx0 + 1, 90, sx1 - sx0 - 2, DIRT[3])
    cv.hline(sx0 + 1, 91, sx1 - sx0 - 2, DIRT[2])
    for xx in range(sx0 + 4, sx1 - 2, 7):
        cv.vline(xx, 92, 2, DIRT[0])
    cv.hline(sx0 + 1, 93, sx1 - sx0 - 2, DIRT[0])

    # ---------- 9. 右侧道具 ----------
    if prop:
        draw_prop(cv, prop)
        cv.hline(82, 90, 13, OUT2)

    return cv


# =====================================================================
# 农舍（108×108，锚点沿用 [6,-12]；大门/窗/烟囱位置与旧版对齐，命中框不变）
# =====================================================================
def draw_house_new(roof, wall):
    W, H = 108, 108
    cv = Cv(W, H)
    ro = [HC(c) for c in roof]; wa = [HC(c) for c in wall]

    soft_shadow(cv, 56, 101, 50, 4.6, a=48, y0=99)
    soft_shadow(cv, 55, 100, 41, 2.6, a=34, y0=99)

    # ---- 烟囱 ----
    bx0 = 79
    cv.rect(bx0 - 1, 6, 14, 30, OUT)
    cv.rect(bx0, 7, 12, 28, (168, 98, 66))
    for yy in range(11, 32, 4):
        cv.hline(bx0, yy, 12, (122, 66, 44))
        for xx in (bx0 + 3, bx0 + 8):
            cv.px(xx, yy + 1, (122, 66, 44)); cv.px(xx + 1, yy + 2, (122, 66, 44))
    cv.vline(bx0, 7, 28, (198, 122, 88))
    cv.rect(bx0 - 2, 4, 16, 4, OUT); cv.rect(bx0 - 1, 5, 14, 2, (206, 132, 96)); cv.hline(bx0 - 1, 5, 14, (232, 164, 122))
    cv.px(bx0 - 1, 8, OUT); cv.px(bx0 + 13, 8, OUT)
    for (sx, sy, r, al) in [(bx0 + 2, 2.8, 3.0, 185), (bx0 - 4, 1.6, 2.2, 150), (bx0 + 7, 1.0, 2.0, 140)]:
        alpha_ellipse(cv, sx, sy, r, r * 0.85, (244, 240, 232), al)
        alpha_ellipse(cv, sx - 0.5, sy - 0.5, r * 0.55, r * 0.45, (255, 253, 248), min(245, al + 50))

    # ---- 屋顶 ----
    def edges(y):
        t = (y - 23) / 28.0
        return 38 - 29 * t, 82 + 29 * t

    for y in range(23, 52):
        xl, xr = edges(y)
        cv.hline(int(round(xl)) - 1, y, int(round(xr)) - int(round(xl)) + 3, OUT)
    for y in range(23, 52):
        xl, xr = edges(y)
        for x in range(int(round(xl)), int(round(xr)) + 1):
            f = (x - xl) / max(1.0, xr - xl)
            lit = f < 0.46
            base = ro[2] if lit else ro[1]
            if 0.40 <= f < 0.52 and (x + y) % 2 == 0:
                base = ro[2] if not lit else ro[1]
            row = (y - 23) // 5; ry = (y - 23) % 5
            tx = (x + (row % 2) * 4) % 8
            if ry == 4:
                base = ro[0]
            elif ry == 0 and tx < 5:
                base = ro[3] if lit else ro[2]
            elif ry == 3 and tx == 3:
                base = ro[0]
            elif f < 0.10:
                base = ro[3] if lit else ro[2]
            elif f > 0.90:
                base = ro[0] if lit else ro[1]
            cv.px(x, y, base)
    # 屋脊
    cv.rect(35, 18, 50, 6, OUT)
    cv.rect(36, 19, 48, 4, ro[2]); cv.hline(36, 19, 48, ro[4]); cv.hline(36, 20, 26, ro[3]); cv.hline(36, 22, 48, ro[0])
    for ex, eh in ((34, 3), (85, 3)):
        top = 19 - eh
        cv.rect(ex - 1, top - 1, 5, 4 + eh, OUT)
        cv.rect(ex, top, 3, 3 + eh, ro[2]); cv.vline(ex, top, 3 + eh, ro[3]); cv.px(ex + 1, top, ro[4])
    # 阁楼圆窗（山墙小窗，带暖光）
    ax, ay = 60, 33
    cv.ellipse(ax, ay, 7.4, 7.4, OUT)
    cv.ellipse(ax, ay, 6.4, 6.4, WOOD[2]); cv.ellipse(ax - 1, ay - 1, 6.0, 6.0, WOOD[3]) if False else None
    cv.ellipse(ax, ay, 5.4, 5.4, WOOD[1]); cv.ellipse(ax, ay, 4.4, 4.4, mix(GLASS, WATER[2], 0.25))
    cv.ellipse(ax, ay, 4.4, 2.6, GLASS_HI) if False else None
    for (dx, dy) in ((-2, -2), (-3, -1), (-1, -3)):
        cv.px(ax + dx, ay + dy, GLASS_HI)
    cv.vline(ax, ay - 4, 9, WOOD[0]); cv.hline(ax - 4, ay, 9, WOOD[0])
    cv.vline(ax + 1, ay - 4, 9, WOOD[2]); cv.hline(ax - 4, ay + 1, 9, WOOD[2])
    cv.px(ax - 2, ay + 2, (255, 246, 190)); cv.px(ax + 2, ay - 2, (255, 246, 190)); cv.px(ax - 2, ay - 2, (255, 250, 214))

    # ---- 檐口 ----
    cv.rect(8, 50, 92, 4, OUT)
    cv.rect(9, 50, 90, 3, ro[1]); cv.hline(9, 50, 90, ro[2])
    for xx in range(11, 99, 6):
        cv.px(xx, 51, ro[3] if xx < 55 else ro[2])
    cv.hline(9, 52, 90, ro[0]); cv.hline(8, 53, 92, OUT)

    # ---- 墙 ----
    cv.rect(21, 54, 78, 43, OUT)
    cv.rect(22, 54, 76, 41, wa[2])
    cv.rect(22, 54, 76, 3, wa[1])
    for xx in range(22, 98):
        cv.px(xx, 57, wa[1] if xx % 2 == 0 else mix(wa[1], wa[2], 0.5))
    cv.vline(22, 54, 41, wa[3]); cv.vline(97, 54, 41, wa[1])
    for (cx, cy, rx, ry) in ((34, 60, 8, 3), (82, 58, 8, 3), (60, 58, 7, 3), (76, 72, 6, 3)):
        for yy in range(int(cy - ry), int(cy + ry) + 1):
            for xx in range(int(cx - rx), int(cx + rx) + 1):
                d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
                if 22 <= xx < 98 and 54 <= yy < 88:
                    if d <= 0.5:
                        cv.px(xx, yy, mix(wa[2], wa[3], 0.5))
                    elif d <= 1.0 and (xx + yy) % 2 == 0:
                        cv.px(xx, yy, mix(wa[2], wa[3], 0.5))
    for colx in (22, 94):
        cv.rect(colx, 54, 4, 36, WOOD[1])
        cv.vline(colx, 54, 36, WOOD[2]); cv.vline(colx + 1, 54, 36, WOOD[2]); cv.vline(colx + 3, 54, 36, WOOD[0])
        cv.rect(colx - 1, 54, 6, 2, OUT); cv.hline(colx, 56, 4, WOOD[3])
    # 墙脚石墩
    cv.rect(21, 88, 78, 8, OUT)
    cv.rect(22, 89, 76, 6, DIRT[1]); cv.hline(22, 89, 76, DIRT[3]); cv.hline(22, 90, 76, DIRT[2])
    for i, xx in enumerate(range(22, 98, 9)):
        cv.vline(xx, 90, 5, DIRT[0])
        if i % 2 == 0:
            cv.vline(xx + 4, 92, 3, DIRT[0])
    cv.hline(22, 94, 76, DIRT[0]); cv.rect(22, 94, 76, 1, OUT2)

    # ---- 窗户（左右各一） ----
    def window(wx, wy, ww, wh, tray):
        cv.rect(wx - 1, wy - 1, ww + 2, wh + 2, OUT)
        cv.rect(wx, wy, ww, wh, WOOD[1])
        cv.hline(wx, wy, ww, WOOD[3]); cv.vline(wx, wy, wh, WOOD[2])
        cv.hline(wx, wy + wh - 1, ww, WOOD[0]); cv.vline(wx + ww - 1, wy, wh, WOOD[0])
        gx, gy, gw, gh = wx + 3, wy + 3, ww - 6, wh - 6
        cv.rect(gx - 1, gy - 1, gw + 2, gh + 2, OUT)
        for yy in range(gh):
            t = yy / (gh - 1)
            c = mix(GLASS_HI, GLASS, min(1.0, t * 2.1)) if t < 0.5 else mix(GLASS, mix(GLASS, WATER[2], 0.55), (t - 0.5) * 2.0)
            cv.hline(gx, gy + yy, gw, c)
        for (x0, y0, ln) in ((gx + 2, gy + 2, 4), (gx + 5, gy + 2, 2), (gx + gw - 7, gy + gh - 7, 3)):
            for k in range(ln):
                alpha_px(cv, x0 + k, y0 + k, (255, 255, 255), 230 if k < 2 else 140)
        # 窗内小盆栽 + 帘边
        cv.px(gx + 3, gy + 2, (255, 248, 224)); cv.px(gx + 2, gy + 3, (255, 248, 224)); cv.px(gx + 3, gy + 3, (240, 230, 204))
        cv.px(gx + gw - 4, gy + 2, (255, 248, 224)); cv.px(gx + gw - 3, gy + 3, (255, 248, 224))
        px0 = gx + gw - 7 if tray else gx + 4
        cv.rect(px0, gy + gh - 5, 5, 4, mix(hexc(P["roof"][2]), (200, 140, 100), 0.2)); cv.hline(px0, gy + gh - 5, 5, hexc(P["roof"][4]))
        cv.px(px0 + 2, gy + gh - 7, LF[2]); cv.px(px0 + 1, gy + gh - 8, LF[3]); cv.px(px0 + 3, gy + gh - 8, LF[3]); cv.px(px0 + 2, gy + gh - 9, LF[4])
        cv.px(px0 + 1, gy + gh - 6, LF[2]); cv.px(px0 + 3, gy + gh - 6, LF[2])
        # 十字窗棂
        cv.vline(gx + gw // 2, gy, gh, WOOD[0]); cv.vline(gx + gw // 2 + 1, gy, gh, mix(WOOD[2], GLASS, 0.35))
        cv.hline(gx, gy + gh // 2, gw, WOOD[0]); cv.hline(gx, gy + gh // 2 + 1, gw, mix(WOOD[2], GLASS, 0.25))
        # 窗台板
        cv.rect(wx - 2, wy + wh, ww + 4, 3, OUT)
        cv.rect(wx - 1, wy + wh, ww + 2, 2, WOOD[2]); cv.hline(wx - 1, wy + wh, ww + 2, WOOD[3]); cv.hline(wx - 1, wy + wh + 1, ww + 2, WOOD[1])
        for xx in range(wx - 1, wx + ww + 1):
            cv.px(xx, wy + wh + 3, mix(wa[2], (40, 30, 22), 0.18))
        # 花箱
        fx, fy = wx, wy + wh + 4
        cv.rect(fx, fy, ww, 8, OUT)
        cv.rect(fx + 1, fy + 1, ww - 2, 6, WOOD[1]); cv.hline(fx + 1, fy + 1, ww - 2, WOOD[2]); cv.vline(fx + 1, fy + 1, 6, WOOD[2])
        cv.hline(fx + 1, fy + 6, ww - 2, WOOD[0]); cv.vline(fx + ww - 2, fy + 1, 6, WOOD[0])
        for xx in (fx + ww // 3, fx + 2 * ww // 3):
            cv.vline(xx, fy + 2, 4, WOOD[0])
        for i, xx in enumerate(range(fx + 2, fx + ww - 2, 4)):
            col = FLOWER[i % 3]
            cv.rect(xx, fy - 2, 2, 3, LF[2]); cv.px(xx, fy - 3, LF[3]); cv.px(xx + 1, fy - 3, LF[3])
            cv.px(xx, fy - 4, col); cv.px(xx + 1, fy - 4, col); cv.px(xx + 1, fy - 5, mix(col, (255, 255, 255), 0.4))
            cv.px(xx, fy - 3, FLOWER[1])
            if i % 2 == 0:
                cv.px(xx - 1, fy - 1, LF[3]); cv.px(xx + 2, fy, LF[2])
        for xx in range(fx + 1, fx + ww - 1):
            cv.px(xx, fy + 8, DIRT[0])

    window(26, 62, 24, 22, False)
    window(75, 62, 23, 22, True)

    # ---- 门 ----
    dx, dy, dw, dh = 50, 60, 20, 34
    cv.rect(dx - 2, dy - 3, dw + 4, dh + 3, OUT)
    cv.rect(dx - 1, dy - 2, dw + 2, dh + 2, WOOD[1])
    cv.hline(dx - 1, dy - 2, dw + 2, WOOD[3]); cv.vline(dx - 1, dy - 2, dh + 2, WOOD[2])
    cv.hline(dx - 1, dy + dh - 1, dw + 2, WOOD[0]); cv.vline(dx + dw, dy - 2, dh + 2, WOOD[0])
    cv.rect(dx - 4, dy - 6, dw + 8, 4, OUT); cv.rect(dx - 3, dy - 5, dw + 6, 2, WOOD[2]); cv.hline(dx - 3, dy - 5, dw + 6, WOOD[3]); cv.hline(dx - 3, dy - 3, dw + 6, WOOD[0])
    cv.rect(dx, dy, dw, dh, OUT)
    cv.rect(dx + 1, dy + 1, dw - 2, dh - 1, WOOD[1])
    cv.rect(dx + 1, dy + 1, dw - 2, 2, WOOD[2])
    for xx in (dx + 6, dx + 13):
        cv.vline(xx, dy + 2, dh - 3, WOOD[0])
    cv.rect(dx + 3, dy + 4, 13, 9, OUT); cv.rect(dx + 4, dy + 5, 11, 7, GLASS)
    cv.rect(dx + 4, dy + 5, 11, 3, GLASS_HI); cv.hline(dx + 4, dy + 8, 11, mix(GLASS, WATER[2], 0.4))
    cv.px(dx + 6, dy + 6, (255, 255, 255)); cv.px(dx + 7, dy + 6, (255, 255, 255)); cv.px(dx + 6, dy + 7, (255, 255, 255))
    cv.px(dx + 11, dy + 10, (255, 255, 255)); cv.px(dx + 12, dy + 10, (255, 255, 255))
    cv.vline(dx + 9, dy + 5, 7, WOOD[0]); cv.hline(dx + 4, dy + 9, 11, WOOD[0])
    cv.rect(dx + 3, dy + 16, 13, 13, OUT); cv.rect(dx + 4, dy + 17, 11, 11, WOOD[2])
    cv.hline(dx + 4, dy + 17, 11, WOOD[3]); cv.hline(dx + 4, dy + 27, 11, WOOD[0]); cv.vline(dx + 14, dy + 17, 11, WOOD[1])
    cv.hline(dx + 4, dy + 22, 11, WOOD[1])
    cv.rect(dx + 1, dy + dh - 3, dw - 2, 3, WOOD[0]); cv.hline(dx + 2, dy + dh - 3, dw - 4, WOOD[1])
    cv.rect(dx + 15, dy + 15, 2, 5, OUT); cv.rect(dx + 15, dy + 16, 2, 3, GOLD); cv.px(dx + 15, dy + 16, (255, 246, 190)); cv.px(dx + 16, dy + 18, GOLD_D)
    # 门上花环（常青环 + 红结）
    wxc, wyc = dx + dw // 2, dy + 22
    cv.ellipse(wxc, wyc, 5.2, 5.2, OUT); cv.ellipse(wxc, wyc, 4.4, 4.4, LF[1]); cv.ellipse(wxc, wyc, 2.6, 2.6, WOOD[2])
    for (ox, oy) in ((-3, -2), (-2, -3), (3, -2), (3, 1), (-3, 2), (-1, 3), (2, 3), (0, -4)):
        cv.px(wxc + ox, wyc + oy, LF[3]); cv.px(wxc + ox + 1, wyc + oy, LF[2])
    cv.px(wxc - 1, wyc + 4, RED); cv.px(wxc, wyc + 4, RED_HI); cv.px(wxc + 1, wyc + 5, RED); cv.px(wxc - 2, wyc + 5, RED)
    # 门右侧壁灯
    lx, ly = dx + dw + 3, dy - 2
    cv.px(lx + 1, ly + 1, OUT); cv.px(lx + 2, ly, OUT); cv.hline(lx, ly + 1, 5, OUT)
    cv.rect(lx, ly + 2, 6, 8, OUT); cv.rect(lx + 1, ly + 3, 4, 6, GOLD_D); cv.rect(lx + 1, ly + 4, 4, 4, (255, 236, 164)); cv.px(lx + 2, ly + 5, (255, 252, 226)); cv.px(lx + 3, ly + 6, (255, 248, 208))
    cv.hline(lx + 1, ly + 9, 4, GOLD)

    # ---- 石阶 ----
    sx0, sx1 = 45, 75
    cv.rect(sx0, 95, sx1 - sx0, 5, OUT)
    cv.rect(sx0 + 1, 95, sx1 - sx0 - 2, 4, DIRT[1])
    cv.hline(sx0 + 1, 95, sx1 - sx0 - 2, DIRT[3]); cv.hline(sx0 + 1, 96, sx1 - sx0 - 2, DIRT[2])
    for xx in range(sx0 + 4, sx1 - 2, 7):
        cv.vline(xx, 97, 2, DIRT[0])
    cv.hline(sx0 + 1, 98, sx1 - sx0 - 2, DIRT[0])
    return cv


def build_shops():
    """生成 7 家店铺 + 3 种农舍（名称与旧图集一致）"""
    defs = {
        "shop": (["#2f5a4a", "#3f7a63", "#549a7c", "#74b995", "#a0d9b0"], WALL, "种苗铺",
                 ((182, 76, 56), (255, 243, 214)), "plants", False, "sack", 0, False, None),
        "clinic": (["#3a6f8a", "#4f8fae", "#69aecb", "#8fcbe0", "#bce6f2"],
                   ["#9fb0b8", "#cfdde2", "#f2f8f6", "#ffffff"], "诊所",
                   ((79, 154, 124), (250, 246, 232)), "cross", False, "herb", 0, False, None),
        "forge": (["#6b3a2a", "#8f4f33", "#b76a3e", "#d98c55", "#f0b274"],
                  ["#d9c7a8", "#efe2c8", "#f7eedb", "#fffaf0"], "铁匠铺",
                  ((92, 84, 80), (240, 232, 214)), "anvil", True, "woodpile", 0, False, None),
        "carpenter": (["#5a4a36", "#7a6448", "#9a805c", "#b99c72", "#d6bb90"], WALL, "木匠铺",
                      ((150, 102, 58), (250, 240, 214)), "wood", False, "planks", 0, False, None),
        "library": (["#3d3a6b", "#544f8a", "#6e68a8", "#8f89c4", "#b8b2e0"],
                    ["#d8cfc0", "#efe7d6", "#f8f2e4", "#fffdf6"], "图书馆",
                    ((78, 70, 130), (248, 244, 232)), "books", False, "books", 2, False, None),
        "church": (["#4a6a8a", "#5f86a8", "#7ba6c6", "#9ec4dc", "#c8e2f2"],
                   ["#e2e0d8", "#f4f2ea", "#fbfaf4", "#ffffff"], "教堂",
                   None, "church", False, "candle", 2, True, None),
        "inn": (["#8a3a2a", "#b04c34", "#cf6644", "#e8865c", "#f6ad7c"], WALL, "旅馆",
                ((212, 150, 60), (250, 238, 206)), "cup", False, "inn", 0, False,
                ((170, 66, 50), (232, 210, 170))),
    }
    out = {}
    for name, a in defs.items():
        out[name] = draw_shop(a[0], a[1], a[2], awning=a[3], symbol=a[4], chimney=a[5],
                              prop=a[6], finial=a[7], church=a[8], doormat=a[9])
    out["house"] = draw_house_new(P["roof"], WALL)
    out["house_b"] = draw_house_new(["#4a3a6b", "#63508c", "#7f6ab0", "#9c88c9", "#c0aee6"], WALL)
    out["house_c"] = draw_house_new(["#2f5a4a", "#3f7a63", "#549a7c", "#74b995", "#a0d9b0"], WALL)
    return out
