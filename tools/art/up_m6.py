# -*- coding: utf-8 -*-
"""M6 美术遗留补齐（按 M2.5 规范）：室内家具、路牌、贴花、地头杂物、种子袋、工具 / 天气 / 界面小图标、
22 种成熟作物与 12 位镇民 26×26 对话立绘。
统一色阶：方案 A「暖阳」——深棕 1px 描边、受光面高光、背光面暗部、底部接触影；不使用满屏噪点。"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc
import up_animals as ua
import numpy as np

P = PAL_A
OUT = hexc(P["out"]); OUT2 = hexc(P["out2"]); INK = hexc(P["ink"])
WOOD = [hexc(c) for c in P["wood"]]
ROOF = [hexc(c) for c in P["roof"]]
LEAF = [hexc(c) for c in P["leaf"]]
LEAF_D = hexc(P["leaf_d"])
GRASS = [hexc(c) for c in P["grass"]]
DIRT = [hexc(c) for c in P["dirt"]]
WATER = [hexc(c) for c in P["water"]]
SOIL = [hexc(c) for c in P["soil"]]
MISC = P["misc"]
RED = hexc(MISC["red"]); RED_HI = hexc(MISC["red_hi"])
GOLD = hexc(MISC["gold"]); GOLD_D = hexc(MISC["gold_d"])
GLASS = hexc(MISC["glass"]); GLASS_HI = hexc(MISC["glass_hi"])
STONE = [(92, 84, 76), (138, 128, 114), (179, 168, 152), (214, 205, 188)]
METAL = [(234, 238, 242), (176, 184, 196), (112, 120, 136), (74, 80, 92)]
CREAM = (247, 240, 222); CREAM_HI = (255, 252, 240); CREAM_LO = (212, 198, 170)
PAPER = (248, 238, 212); WHITE = (255, 252, 240)
TEAL = (78, 146, 138); TEAL_HI = (128, 190, 178); TEAL_D = (48, 100, 98)


def mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


def lighter(c, t=0.3):
    return mix(c, (255, 250, 236), t)


def darker(c, t=0.28):
    return mix(c, (44, 30, 24), t)


def box(cv, x, y, w, h, fill, hi=None, lo=None, out=OUT):
    """1px 外描边的木箱 / 面板，带顶左高光与底右暗部。"""
    if w <= 0 or h <= 0:
        return
    cv.rect(x, y, w, h, out)
    if w <= 2 or h <= 2:
        return
    cv.rect(x + 1, y + 1, w - 2, h - 2, fill)
    if hi:
        cv.hline(x + 1, y + 1, w - 2, hi)
        cv.vline(x + 1, y + 1, h - 2, hi)
    if lo:
        cv.hline(x + 1, y + h - 2, w - 2, lo)
        cv.vline(x + w - 2, y + 1, h - 2, lo)


def rbox(cv, x, y, w, h, r, fill, hi=None, lo=None, out=OUT):
    cv.rrect(x, y, w, h, r, out)
    if w > 2 and h > 2:
        cv.rrect(x + 1, y + 1, w - 2, h - 2, max(1, r - 1), fill)
        if hi:
            cv.hline(x + r, y + 1, max(1, w - 2 * r), hi)
            cv.vline(x + 1, y + r, max(1, h - 2 * r), hi)
        if lo:
            cv.hline(x + r, y + h - 2, max(1, w - 2 * r), lo)
            cv.vline(x + w - 2, y + r, max(1, h - 2 * r), lo)


def leaf(cv, cx, cy, rx, ry, col, hi=None, lo=None):
    if lo:
        cv.ellipse(cx + 0.4, cy + 0.4, rx + 0.9, ry + 0.9, lo)
    cv.ellipse(cx, cy, rx, ry, col)
    if hi:
        cv.ellipse(cx - rx * 0.3, cy - ry * 0.32, max(0.8, rx * 0.42), max(0.6, ry * 0.36), hi)


# =====================================================================
# 1. 室内家具（尺寸与旧版完全一致，地图坐标 / 碰撞框不动）
# =====================================================================
def make_bed():
    cv = Cv(48, 48)
    # 床头板（拱角 + 木条）
    box(cv, 2, 0, 44, 13, WOOD[1], lighter(WOOD[2], 0.1), WOOD[0])
    cv.rect(4, 2, 40, 8, WOOD[0])
    for x in range(6, 44, 5):
        cv.vline(x, 2, 8, WOOD[1]); cv.vline(x + 1, 2, 8, lighter(WOOD[2], 0.12))
    for cx0 in (2, 44):
        box(cv, cx0, 0, 3, 14, WOOD[2], lighter(WOOD[2], 0.3), WOOD[0])
        cv.px(cx0 + 1, 0, GOLD); cv.px(cx0 + 1, 1, GOLD_D)
    # 床垫
    box(cv, 4, 12, 40, 29, CREAM, CREAM_HI, CREAM_LO)
    cv.hline(5, 13, 38, WHITE)
    # 枕头
    box(cv, 7, 14, 18, 11, WHITE, WHITE, (222, 212, 194))
    cv.hline(9, 19, 14, (228, 220, 204)); cv.px(9, 16, WHITE); cv.px(10, 16, WHITE)
    cv.px(20, 20, (214, 204, 188)); cv.px(21, 19, (214, 204, 188))
    # 被子（赤陶格纹 + 翻折被头）
    box(cv, 4, 25, 40, 16, ROOF[2], ROOF[3], ROOF[1])
    for x in range(11, 43, 7):
        cv.vline(x, 26, 14, ROOF[1]); cv.vline(x + 1, 26, 14, ROOF[3])
    for y in range(29, 40, 5):
        cv.hline(5, y, 38, ROOF[1]); cv.hline(5, y + 1, 38, ROOF[3])
    for (x, y) in ((8, 30), (15, 35), (29, 31), (36, 36)):
        cv.px(x, y, (255, 236, 196)); cv.px(x + 1, y, (255, 236, 196)); cv.px(x, y + 1, (255, 236, 196))
    box(cv, 29, 25, 12, 16, CREAM, WHITE, CREAM_LO)
    cv.vline(30, 26, 14, (232, 222, 202)); cv.vline(39, 26, 14, CREAM_LO)
    # 床尾板
    box(cv, 1, 40, 46, 8, WOOD[2], lighter(WOOD[3], 0.05), WOOD[1])
    cv.rect(4, 42, 40, 4, WOOD[1]); cv.hline(4, 42, 40, WOOD[0])
    cv.rect(3, 46, 5, 2, WOOD[0]); cv.rect(40, 46, 5, 2, WOOD[0])
    return cv


def make_tv():
    cv = Cv(28, 28)
    # 天线
    for i in range(6):
        cv.px(13 - i // 2, 3 - i, OUT); cv.px(14 + i // 2, 3 - i, OUT)
    cv.px(6, 0, METAL[1]); cv.px(20, 0, METAL[1])
    # 机身
    box(cv, 2, 4, 24, 20, WOOD[1], lighter(WOOD[2], 0.12), WOOD[0])
    cv.rect(3, 5, 22, 2, WOOD[2])
    # 屏幕
    box(cv, 4, 7, 16, 14, (44, 62, 80), None, None)
    for y in range(8, 20):
        t = (y - 8) / 11.0
        col = mix((96, 142, 168), (34, 48, 66), t)
        cv.hline(5, y, 14, col)
    # 玻璃反光
    for i in range(5):
        cv.px(6 + i, 15 - i, (176, 220, 236)); cv.px(8 + i, 16 - i, (128, 178, 202))
    cv.px(16, 10, (196, 228, 240)); cv.px(17, 10, (196, 228, 240))
    # 控制面板
    cv.px(22, 8, GOLD); cv.px(23, 8, GOLD_D); cv.px(24, 8, OUT)
    cv.rect(22, 11, 2, 2, METAL[1]); cv.px(22, 11, METAL[0]); cv.px(23, 12, METAL[2])
    for y in range(15, 20, 2):
        cv.hline(22, y, 3, OUT); cv.hline(22, y + 1, 3, WOOD[2])
    cv.px(24, 7, RED)
    # 底座 / 脚
    cv.rect(3, 24, 4, 4, OUT); cv.rect(4, 24, 2, 3, WOOD[1])
    cv.rect(21, 24, 4, 4, OUT); cv.rect(22, 24, 2, 3, WOOD[1])
    return cv


def make_table():
    cv = Cv(46, 32)
    # 桌面
    box(cv, 1, 1, 44, 13, WOOD[3], lighter(WOOD[3], 0.36), WOOD[2])
    cv.hline(2, 2, 42, (252, 226, 178))
    cv.hline(2, 10, 42, WOOD[2]); cv.hline(2, 11, 42, WOOD[1])
    for x in range(8, 40, 9):
        cv.hline(x, 6, 4, lighter(WOOD[3], 0.12)); cv.hline(x + 2, 8, 3, WOOD[2])
    # 桌腿 + 横撑
    for x in (5, 37):
        box(cv, x, 13, 4, 18, WOOD[1], lighter(WOOD[2], 0.1), WOOD[0])
        cv.hline(x, 29, 4, WOOD[0])
    cv.rect(9, 22, 28, 3, OUT); cv.rect(9, 22, 28, 1, WOOD[2])
    # 茶杯 + 碟
    cv.ellipse(33, 9, 5.2, 2.0, OUT); cv.ellipse(33, 8.6, 4.4, 1.5, CREAM)
    box(cv, 29, 4, 8, 5, WHITE, WHITE, (220, 210, 192))
    cv.hline(30, 5, 6, WATER[2]); cv.px(37, 5, OUT); cv.px(38, 6, OUT); cv.px(37, 7, OUT)
    cv.px(32, 2, WHITE); cv.px(33, 1, WHITE); cv.px(34, 2, WHITE)
    # 小花瓶
    box(cv, 13, 5, 5, 6, ROOF[2], ROOF[3], ROOF[1])
    cv.px(15, 4, LEAF[2]); cv.px(14, 3, LEAF[3]); cv.px(16, 3, LEAF[2]); cv.px(15, 2, hexc("#f28aa0")); cv.px(15, 1, (255, 226, 232))
    return cv


def _jar(cv, x, y, w, h, body, lid=GOLD_D):
    box(cv, x, y, w, h, body, lighter(body, 0.38), darker(body, 0.3))
    cv.rect(x + 1, y - 1, w - 2, 1, OUT); cv.rect(x + 1, y - 1, w - 2, 1, lid)
    cv.vline(x + 1, y + 1, h - 2, lighter(body, 0.5))
    cv.vline(x + 1, y + 1, h - 2, lighter(body, 0.5))
    cv.hline(x + 2, y + h // 2, w - 4, CREAM_HI)


def make_shelf():
    cv = Cv(46, 48)
    box(cv, 0, 0, 46, 48, WOOD[1], None, None)
    cv.rect(2, 3, 42, 42, WOOD[0])
    cv.hline(2, 2, 42, WOOD[3]); cv.hline(3, 1, 40, WOOD[2])
    cv.vline(2, 4, 40, lighter(WOOD[1], 0.18)); cv.vline(43, 4, 40, darker(WOOD[1], 0.25))
    # 三层搁板
    for yy in (17, 32, 45):
        cv.rect(2, yy, 42, 3, OUT); cv.hline(3, yy, 40, WOOD[2]); cv.hline(3, yy + 1, 40, WOOD[1])
    # 第一层：罐子 / 盒子 / 面包
    _jar(cv, 5, 6, 7, 11, (226, 164, 86), GOLD_D)
    _jar(cv, 14, 8, 6, 9, (176, 92, 74), METAL[1])
    box(cv, 23, 7, 8, 10, TEAL, TEAL_HI, TEAL_D); cv.hline(25, 10, 4, CREAM); cv.hline(25, 12, 4, CREAM)
    box(cv, 33, 9, 8, 8, ROOF[2], ROOF[3], ROOF[1]); cv.px(36, 12, GOLD); cv.px(37, 12, GOLD)
    # 第二层：果酱瓶 / 布袋 / 礼盒
    _jar(cv, 4, 21, 6, 11, RED, GOLD)
    _jar(cv, 11, 23, 5, 9, (150, 190, 104), WOOD[3])
    box(cv, 18, 21, 10, 11, CREAM, WHITE, CREAM_LO)
    cv.rect(21, 21, 4, 3, (206, 178, 132)); cv.hline(22, 25, 2, (170, 140, 100)); cv.hline(20, 27, 6, (188, 158, 118))
    box(cv, 31, 23, 10, 9, (160, 120, 190), lighter((160, 120, 190), 0.35), darker((160, 120, 190), 0.3))
    cv.rect(35, 22, 2, 10, GOLD); cv.hline(32, 26, 8, GOLD)
    # 第三层：罐头 / 包裹
    _jar(cv, 6, 37, 7, 8, (232, 196, 96), RED)
    box(cv, 15, 36, 9, 9, (219, 170, 124), lighter((219, 170, 124), 0.3), darker((219, 170, 124), 0.25))
    cv.vline(19, 36, 9, (176, 124, 82)); cv.hline(17, 39, 5, (250, 236, 208))
    _jar(cv, 27, 36, 6, 9, (112, 160, 190), METAL[1])
    box(cv, 35, 38, 6, 7, ROOF[3], lighter(ROOF[3], 0.3), ROOF[1]); cv.px(37, 41, GOLD); cv.px(38, 41, GOLD)
    # 柜顶小盆栽
    cv.rect(31, 0, 8, 2, OUT); cv.rect(32, 0, 6, 1, LEAF[2]); cv.px(33, 0, LEAF[4]); cv.px(36, 0, LEAF[3])
    return cv


def make_plant():
    cv = Cv(16, 24)
    # 花盆
    cv.rect(3, 15, 10, 3, OUT); cv.rect(4, 16, 8, 2, ROOF[2]); cv.hline(4, 16, 8, ROOF[3])
    cv.rect(4, 18, 8, 5, OUT); cv.rect(5, 18, 6, 4, ROOF[1]); cv.vline(5, 18, 4, ROOF[2]); cv.vline(9, 19, 3, darker(ROOF[1], 0.25))
    cv.hline(5, 22, 6, darker(ROOF[1], 0.3))
    # 叶丛
    for (cx, cy, rx, ry, col, hi) in [(8, 9, 3.6, 4.4, LEAF[1], LEAF[3]), (4.2, 11, 3.0, 2.4, LEAF[2], LEAF[4]),
                                      (11.8, 10.6, 3.0, 2.4, LEAF[2], LEAF[4]), (5.2, 6.6, 2.6, 3.2, LEAF[2], LEAF[4]),
                                      (10.8, 6.4, 2.6, 3.2, LEAF[1], LEAF[3]), (8, 4.2, 2.4, 3.0, LEAF[3], LEAF[4])]:
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    cv.px(8, 12, LEAF_D); cv.px(8, 13, LEAF_D); cv.px(8, 14, LEAF_D)
    cv.px(6, 8, LEAF[4]); cv.px(10, 6, LEAF[4]); cv.px(3, 10, LEAF[4])
    ua.auto_outline(cv, OUT)
    return cv


def make_counter():
    cv = Cv(108, 30)
    # 台面
    box(cv, 0, 1, 108, 11, WOOD[3], (252, 226, 178), WOOD[2])
    cv.hline(2, 2, 104, (255, 236, 194))
    for x in range(5, 104, 10):
        cv.hline(x, 5, 5, lighter(WOOD[3], 0.12))
    cv.hline(1, 9, 106, WOOD[2]); cv.hline(1, 10, 106, WOOD[1])
    # 柜体
    box(cv, 0, 11, 108, 19, WOOD[1], None, None)
    cv.hline(1, 11, 106, WOOD[2])
    for x0, w in ((4, 33), (40, 29), (72, 32)):
        box(cv, x0, 14, w, 12, WOOD[2], lighter(WOOD[2], 0.2), WOOD[1])
        cv.rect(x0 + 3, 16, w - 6, 8, WOOD[1]); cv.hline(x0 + 3, 16, w - 6, WOOD[0])
        cv.hline(x0 + 3, 17, w - 6, lighter(WOOD[2], 0.12))
    cv.hline(1, 27, 106, WOOD[0]); cv.hline(1, 28, 106, darker(WOOD[0], 0.2))
    # 台面物件：账本 / 小铃 / 花盆
    box(cv, 74, 4, 13, 5, RED, RED_HI, darker(RED, 0.3))
    cv.hline(75, 7, 11, CREAM); cv.px(77, 2, OUT); cv.px(78, 1, OUT); cv.px(79, 2, OUT)
    # 小铃
    cv.ellipse(94, 7, 3.2, 2.6, GOLD); cv.ellipse(93, 6, 1.4, 1.0, (255, 246, 191)); cv.px(94, 10, GOLD_D); cv.hline(92, 4, 4, OUT)
    # 盆栽
    cv.rect(12, 7, 6, 4, ROOF[2]); cv.hline(12, 7, 6, ROOF[3]); leaf(cv, 15, 5, 3.0, 2.4, LEAF[2], LEAF[4], LEAF_D)
    leaf(cv, 12, 5, 2.2, 1.8, LEAF[3], LEAF[4], LEAF_D); leaf(cv, 18, 5, 2.2, 1.8, LEAF[2], LEAF[4], LEAF_D)
    return cv


def make_rack():
    cv = Cv(54, 48)
    box(cv, 0, 0, 54, 48, WOOD[1], None, None)
    cv.hline(2, 1, 50, WOOD[3]); cv.hline(2, 2, 50, WOOD[2]); cv.hline(2, 3, 50, WOOD[1])
    cv.rect(3, 4, 48, 41, WOOD[0])
    cv.vline(2, 4, 41, lighter(WOOD[1], 0.16)); cv.vline(51, 4, 41, darker(WOOD[1], 0.24))
    pcols = [(232, 112, 96), (240, 196, 96), (124, 174, 104), (110, 152, 200), (176, 134, 208), (236, 146, 110),
             (94, 164, 150), (238, 160, 176)]
    k = 0
    for row in range(2):
        y0 = 7 + row * 20
        # 搁板
        cv.rect(3, y0 + 15, 48, 3, OUT); cv.hline(4, y0 + 15, 46, WOOD[2]); cv.hline(4, y0 + 16, 46, WOOD[1])
        for x in range(6, 46, 11):
            col = pcols[k % len(pcols)]; k += 1
            # 种子袋：纸袋 + 彩色封口 + 小芽图案
            box(cv, x, y0 + 1, 9, 14, PAPER, CREAM_HI, CREAM_LO)
            cv.rect(x + 1, y0 + 2, 7, 4, col); cv.hline(x + 1, y0 + 2, 7, lighter(col, 0.35))
            cv.hline(x + 1, y0 + 6, 7, darker(col, 0.22))
            cv.px(x + 4, y0 + 11, LEAF[2]); cv.px(x + 5, y0 + 10, LEAF[3]); cv.px(x + 3, y0 + 10, LEAF[3])
            cv.vline(x + 4, y0 + 11, 2, LEAF[1])
            cv.hline(x + 2, y0 + 13, 5, (206, 190, 164))
    # 底边踢脚
    box(cv, 0, 45, 54, 3, WOOD[2], WOOD[3], WOOD[0])
    return cv


def make_window_i():
    cv = Cv(34, 32)
    # 木框
    box(cv, 0, 0, 34, 26, WOOD[1], lighter(WOOD[2], 0.12), WOOD[0])
    # 夜空般透亮的玻璃底
    for y in range(3, 21):
        t = (y - 3) / 17.0
        cv.hline(4, y, 26, mix((146, 204, 236), (214, 240, 250), t))
    # 云
    for (cx, cy, r) in ((10, 8, 3.0), (14, 7, 3.6), (18, 8.6, 2.6)):
        cv.ellipse(cx, cy, r, r * 0.72, WHITE)
    cv.rect(8, 9, 12, 2, WHITE)
    # 玻璃高光
    for i in range(6):
        cv.px(6 + i, 19 - i, (232, 248, 255)); cv.px(7 + i, 19 - i, (232, 248, 255))
    cv.px(24, 6, WHITE); cv.px(25, 6, WHITE)
    # 窗棂
    cv.rect(16, 3, 2, 19, WOOD[0]); cv.rect(17, 3, 1, 19, WOOD[2])
    cv.rect(4, 12, 26, 2, WOOD[0]); cv.hline(4, 12, 26, WOOD[2])
    box(cv, 3, 2, 28, 21, (0, 0, 0), None, None, out=WOOD[0])
    # 重画玻璃（保留框内）
    for y in range(3, 23):
        t = (y - 3) / 19.0
        cv.hline(4, y, 26, mix((146, 204, 236), (214, 240, 250), t))
    for (cx, cy, r) in ((10, 9, 3.0), (14, 8, 3.6), (18, 9.6, 2.6)):
        cv.ellipse(cx, cy, r, r * 0.72, WHITE)
    cv.rect(8, 10, 12, 2, WHITE)
    for i in range(5):
        cv.px(6 + i, 20 - i, (232, 248, 255))
    cv.rect(16, 3, 2, 20, WOOD[0]); cv.vline(17, 3, 20, WOOD[2])
    cv.rect(4, 13, 26, 2, WOOD[0]); cv.hline(4, 13, 26, WOOD[2])
    # 窗帘（赤陶 + 褶 + 束带）
    for side in (0, 1):
        x0 = 1 if side == 0 else 26
        cv.rect(x0, 2, 7, 22, OUT); cv.rect(x0 + 1, 3, 5, 20, ROOF[2])
        cv.vline(x0 + 1, 3, 20, ROOF[3]); cv.vline(x0 + 3, 3, 20, ROOF[1]); cv.vline(x0 + 6, 3, 20, ROOF[1])
        cv.rect(x0 + 1, 12, 5, 2, GOLD); cv.hline(x0 + 1, 12, 5, (255, 240, 170))
        cv.px(x0 + 2, 16, ROOF[3]); cv.px(x0 + 4, 18, ROOF[3])
    # 窗帘杆
    cv.rect(1, 1, 32, 2, OUT); cv.hline(2, 1, 30, WOOD[3]); cv.px(0, 1, GOLD); cv.px(33, 1, GOLD)
    # 窗台
    box(cv, 1, 24, 32, 4, WOOD[3], (252, 226, 178), WOOD[1])
    cv.rect(3, 28, 3, 3, OUT); cv.rect(28, 28, 3, 3, OUT)
    cv.hline(5, 24, 24, (255, 238, 198))
    return cv


def make_clock_i():
    cv = Cv(16, 20)
    rbox(cv, 0, 0, 16, 20, 3, WOOD[2], lighter(WOOD[2], 0.28), WOOD[0])
    # 挂环
    cv.rect(7, 0, 2, 1, GOLD); cv.px(7, 0, GOLD_D)
    # 表盘
    cv.ellipse(8, 7.4, 5.6, 5.6, OUT); cv.ellipse(8, 7.4, 4.7, 4.7, CREAM); cv.ellipse(8, 7.4, 4.2, 4.2, (252, 246, 228))
    for (x, y) in ((8, 4), (8, 6), (8, 10), (8, 11), (5, 7), (6, 7), (10, 7), (11, 7)):
        cv.px(x, y, (150, 122, 94))
    cv.px(8, 7, INK); cv.vline(8, 5, 3, INK); cv.hline(8, 7, 3, INK); cv.px(11, 7, INK)
    cv.px(6, 3, WHITE); cv.px(7, 3, WHITE)
    # 摆锤窗
    cv.rect(4, 13, 8, 6, OUT); cv.rect(5, 14, 6, 4, WOOD[0])
    cv.vline(8, 14, 3, GOLD_D); cv.ellipse(8, 17, 1.6, 1.6, GOLD); cv.px(7, 16, (255, 246, 190))
    cv.hline(3, 12, 10, GOLD_D)
    return cv


def make_mat():
    cv = Cv(28, 10)
    cv.ellipse(14, 5, 13.4, 4.5, OUT)
    cv.ellipse(14, 5, 12.4, 3.7, ROOF[1])
    cv.ellipse(14, 4.6, 11.2, 3.2, ROOF[2])
    cv.ellipse(14, 4.4, 8.2, 2.3, ROOF[3])
    cv.ellipse(14, 4.4, 5.0, 1.5, ROOF[2])
    for x in range(6, 23, 3):
        cv.px(x, 5, (255, 216, 168)); cv.px(x + 1, 5, (255, 216, 168))
    for (x, y) in ((2, 5), (3, 4), (25, 5), (24, 4)):
        cv.px(x, y, GOLD_D)
    return cv


def make_anvil():
    cv = Cv(28, 20)
    # 木桩
    box(cv, 8, 11, 12, 9, WOOD[1], WOOD[2], WOOD[0])
    cv.vline(11, 12, 7, WOOD[0]); cv.vline(15, 12, 7, WOOD[0]); cv.hline(9, 19, 10, WOOD[0])
    cv.ellipse(14, 11, 6.0, 1.9, OUT); cv.ellipse(14, 11, 5.0, 1.2, WOOD[3])
    # 铁砧：砧面 + 角 + 细腰 + 底座
    cv.rect(4, 3, 21, 4, OUT); cv.rect(2, 4, 3, 3, OUT); cv.px(1, 5, OUT)
    cv.rect(5, 7, 8, 3, OUT); cv.rect(15, 7, 6, 3, OUT)
    cv.rect(6, 10, 16, 4, OUT)
    cv.rect(5, 4, 19, 3, METAL[1]); cv.hline(5, 4, 19, METAL[0]); cv.hline(5, 6, 19, METAL[2])
    cv.px(3, 5, METAL[1]); cv.px(2, 5, METAL[2]); cv.px(6, 4, METAL[0])
    cv.rect(6, 7, 6, 3, METAL[2]); cv.rect(16, 7, 5, 3, METAL[2])
    cv.rect(7, 10, 14, 3, METAL[2]); cv.hline(7, 10, 14, METAL[1]); cv.hline(7, 12, 14, METAL[3])
    cv.px(19, 5, METAL[3]); cv.px(20, 5, METAL[3])
    return cv


def make_furnace():
    cv = Cv(34, 48)
    bricks = [(132, 102, 88), (156, 122, 102), (108, 82, 74), (170, 136, 114)]
    # 烟囱
    box(cv, 11, 0, 12, 8, (118, 100, 96), (150, 130, 124), (78, 64, 62))
    cv.hline(12, 2, 10, OUT); cv.hline(12, 5, 10, OUT)
    # 烟罩（梯形）
    for y in range(6, 17):
        t = (y - 6) / 10.0
        half = 4 + t * 12
        x0 = int(round(17 - half)); x1 = int(round(17 + half))
        cv.hline(x0 - 1, y, x1 - x0 + 2, OUT)
        cv.hline(x0, y, x1 - x0, bricks[0] if (y % 3) else bricks[2])
    for y in (9, 12, 15):
        cv.hline(7 + (15 - y), y, 20 + (y - 9) * 2, bricks[1] if y == 12 else bricks[2])
    cv.hline(4, 16, 26, bricks[3]); cv.hline(4, 15, 26, (196, 160, 132))
    # 炉体
    box(cv, 2, 17, 30, 29, bricks[0], None, None)
    for r, y in enumerate(range(18, 45, 5)):
        if r % 2 == 0:
            cv.hline(3, y, 28, (100, 76, 68))
        off = 0 if r % 2 == 0 else 5
        for x in range(4 + off, 31, 10):
            cv.vline(x, y, 5, OUT2 if False else (100, 76, 68))
    for (x, y) in ((5, 20), (24, 20), (29, 25), (4, 31), (26, 38), (7, 42)):
        cv.hline(x, y, 3, bricks[1]); cv.px(x, y + 1, bricks[3])
    # 炉口（砖拱 + 火光）
    cv.rrect(9, 24, 16, 19, 6, OUT)
    cv.rrect(10, 25, 14, 17, 5, (42, 28, 24))
    for y in range(31, 41):
        t = (y - 31) / 9.0
        w = int(2 + t * 5)
        cv.hline(17 - w, y, w * 2, mix((248, 150, 50), (196, 72, 36), t))
    cv.rect(12, 36, 10, 5, (246, 142, 48)); cv.rect(14, 38, 6, 3, (255, 224, 122))
    for (x, y) in ((13, 34), (16, 33), (19, 34), (17, 32), (15, 35), (20, 31)):
        cv.px(x, y, (255, 196, 76))
    cv.hline(11, 41, 12, (70, 44, 36)); cv.px(13, 42, (52, 32, 26)); cv.px(19, 42, (52, 32, 26))
    # 炉台底座
    box(cv, 1, 44, 32, 4, (108, 86, 78), (150, 128, 116), (72, 58, 54))
    # 右侧挂着的火钳
    cv.vline(29, 25, 10, OUT); cv.vline(30, 26, 8, METAL[2]); cv.px(29, 35, METAL[1]); cv.px(30, 35, METAL[1])
    return cv


def make_workbench():
    cv = Cv(56, 30)
    # 台面
    box(cv, 0, 5, 56, 8, WOOD[3], (252, 226, 178), WOOD[2])
    cv.hline(2, 6, 52, (255, 238, 198)); cv.hline(2, 11, 52, WOOD[1])
    # 围板 + 腿
    box(cv, 2, 13, 52, 4, WOOD[1], lighter(WOOD[2], 0.1), WOOD[0])
    for x in (4, 48):
        box(cv, x, 13, 5, 17, WOOD[1], WOOD[2], WOOD[0])
    # 下层搁架
    cv.rect(8, 22, 40, 3, OUT); cv.rect(8, 22, 40, 1, WOOD[2]); cv.hline(8, 24, 40, WOOD[0])
    cv.rect(12, 25, 6, 4, OUT); cv.rect(13, 25, 4, 3, WOOD[2])
    cv.rect(27, 19, 8, 4, OUT); cv.rect(28, 20, 6, 2, RED); cv.px(30, 20, RED_HI)
    # 台面：木板
    box(cv, 7, 0, 19, 5, WOOD[3], (255, 236, 196), WOOD[2])
    cv.hline(9, 2, 14, WOOD[2]); cv.px(12, 3, WOOD[1]); cv.px(20, 2, WOOD[1])
    # 手锯
    cv.rect(28, 2, 14, 3, METAL[1]); cv.hline(28, 2, 14, METAL[0])
    for x in range(29, 42, 2):
        cv.px(x, 5, METAL[2])
    box(cv, 41, 0, 6, 5, ROOF[2], ROOF[3], ROOF[1])
    cv.px(44, 2, CREAM)
    # 小木槌 + 木屑
    cv.hline(15, 13, 3, CREAM); cv.px(14, 12, CREAM_HI); cv.px(19, 14, CREAM)
    cv.px(33, 9, (245, 214, 156)); cv.px(34, 8, WOOD[3]); cv.px(35, 9, CREAM)
    return cv


def make_bookshelf():
    cv = Cv(48, 46)
    box(cv, 0, 0, 48, 46, WOOD[1], None, None)
    cv.hline(2, 1, 44, WOOD[3]); cv.hline(2, 2, 44, WOOD[2])
    cv.rect(3, 4, 42, 38, WOOD[0])
    for x in range(4, 44, 1):
        if x % 7 == 0:
            cv.px(x, 4, (96, 66, 44))
    cv.vline(2, 4, 38, lighter(WOOD[1], 0.16)); cv.vline(45, 4, 38, darker(WOOD[1], 0.24))
    cols = [RED, WATER[2], LEAF[2], GOLD, ROOF[2], (160, 120, 190), (79, 154, 124), (226, 214, 192), (214, 142, 88)]
    rng = random.Random(23)
    for row in range(3):
        y0 = 6 + row * 13
        cv.rect(3, y0 + 10, 42, 3, OUT)
        cv.hline(4, y0 + 10, 40, WOOD[2]); cv.hline(4, y0 + 11, 40, WOOD[1])
        x = 5
        while x < 41:
            bw = rng.choice((3, 3, 4, 4, 5)); bh = rng.choice((8, 9, 10, 10, 11))
            if x + bw > 42:
                break
            if row == 1 and x == 17:
                # 平放的一摞书
                cv.rect(x, y0 + 6, 12, 2, OUT); cv.hline(x + 1, y0 + 6, 10, RED); cv.px(x + 2, y0 + 7, CREAM)
                cv.rect(x + 1, y0 + 8, 11, 2, OUT); cv.hline(x + 2, y0 + 8, 9, TEAL); cv.px(x + 3, y0 + 9, CREAM)
                x += 13
                continue
            col = rng.choice(cols)
            box(cv, x, y0 + 10 - bh, bw, bh, col, lighter(col, 0.32), darker(col, 0.3))
            if bw >= 4:
                cv.hline(x + 1, y0 + 10 - bh + 2, bw - 2, lighter(col, 0.5))
                cv.px(x + 1, y0 + 10 - bh + 5, CREAM)
                cv.hline(x + 1, y0 + 10 - bh + 7, bw - 2, GOLD_D if col is not GOLD else CREAM)
            x += bw + 1 if rng.random() < 0.7 else bw
    # 顶层小装饰
    cv.rect(34, 0, 7, 3, OUT); cv.rect(35, 0, 5, 1, LEAF[2]); cv.px(36, 0, LEAF[4]); cv.px(38, 0, LEAF[3])
    box(cv, 0, 42, 48, 4, WOOD[2], None, None)
    cv.hline(2, 43, 44, WOOD[3]); cv.hline(2, 44, 44, WOOD[1])
    return cv


def make_altar():
    cv = Cv(68, 44)
    # 背后彩窗
    box(cv, 18, 0, 32, 20, (34, 48, 82), None, None)
    cv.hline(18, 0, 32, OUT)
    panes = [(38, 52, 88), (46, 84, 128), (72, 120, 156), (216, 170, 84), (224, 196, 120)]
    for r in range(4):
        for c in range(6):
            x = 21 + c * 5; y = 2 + r * 4
            col = panes[(r * 2 + c) % len(panes)]
            cv.rect(x, y, 4, 3, col); cv.px(x + 1, y + 1, lighter(col, 0.3))
    # 中央光柱与十字
    cv.rect(31, 2, 6, 16, (255, 240, 190)); cv.rect(33, 4, 2, 12, (255, 250, 226))
    cv.rect(30, 8, 8, 2, GOLD); cv.rect(33, 5, 2, 10, GOLD)
    # 彩窗窗棂
    for x in (21, 26, 31, 36, 41, 46):
        cv.vline(x - 1, 1, 18, (186, 170, 142))
    for y in (1, 6, 11, 16, 19):
        cv.hline(19, y, 30, (186, 170, 142))
    cv.rect(17, 0, 2, 21, (150, 136, 116)); cv.rect(49, 0, 2, 21, (150, 136, 116))
    # 烛台
    for cx0 in (8, 56):
        cv.rect(cx0 + 2, 8, 3, 11, OUT); cv.rect(cx0 + 3, 9, 1, 9, CREAM)
        cv.rect(cx0, 18, 7, 2, OUT); cv.rect(cx0 + 1, 18, 5, 1, GOLD)
        cv.px(cx0 + 3, 7, (255, 206, 92)); cv.px(cx0 + 3, 6, (255, 162, 62)); cv.px(cx0 + 3, 5, (255, 230, 140))
        cv.px(cx0 + 2, 8, (255, 220, 130)); cv.px(cx0 + 4, 8, (255, 220, 130))
        cv.vline(cx0 + 3, 20, 22, OUT); cv.vline(cx0 + 4, 21, 20, GOLD_D)
    # 祭坛桌
    box(cv, 2, 18, 64, 6, (250, 246, 236), WHITE, (214, 202, 184))
    cv.hline(4, 19, 60, WHITE)
    # 桌布（紫底金边 + 日轮纹）
    cv.rect(24, 23, 20, 20, OUT); cv.rect(25, 24, 18, 18, (92, 60, 120))
    cv.vline(25, 24, 18, GOLD_D); cv.vline(42, 24, 18, GOLD_D); cv.hline(25, 41, 18, GOLD_D)
    cv.ellipse(34, 32, 4.4, 4.4, GOLD); cv.ellipse(34, 32, 2.4, 2.4, (255, 246, 200))
    for (x, y) in ((34, 26), (34, 38), (28, 32), (40, 32), (30, 28), (38, 28), (30, 36), (38, 36)):
        cv.px(x, y, (255, 232, 150))
    # 木质桌身
    box(cv, 5, 24, 14, 17, WOOD[1], WOOD[2], WOOD[0])
    box(cv, 49, 24, 14, 17, WOOD[1], WOOD[2], WOOD[0])
    cv.rect(8, 27, 8, 2, WOOD[3]); cv.hline(8, 31, 8, WOOD[0]); cv.rect(52, 27, 8, 2, WOOD[3]); cv.hline(52, 31, 8, WOOD[0])
    # 底座
    box(cv, 0, 41, 68, 3, WOOD[2], (252, 226, 178), WOOD[0])
    box(cv, 4, 43, 60, 1, WOOD[0], None, None)
    return cv


def make_pew():
    cv = Cv(42, 20)
    # 靠背
    box(cv, 4, 0, 34, 10, WOOD[1], WOOD[2], WOOD[0])
    cv.rect(8, 2, 26, 5, WOOD[2]); cv.hline(8, 2, 26, lighter(WOOD[2], 0.24)); cv.hline(8, 6, 26, WOOD[1])
    for x in (14, 21, 28):
        cv.vline(x, 2, 5, WOOD[0]); cv.vline(x + 1, 2, 5, WOOD[3])
    # 扶手端板
    for x in (1, 35):
        box(cv, x, 0, 6, 20, WOOD[2], lighter(WOOD[3], 0.05), WOOD[0])
        cv.ellipse(x + 3, 2, 2.4, 1.6, WOOD[3]); cv.px(x + 2, 1, lighter(WOOD[3], 0.4))
        cv.rect(x + 1, 15, 4, 4, WOOD[1]); cv.hline(x + 1, 16, 4, WOOD[0])
    # 坐板 + 软垫
    box(cv, 6, 9, 30, 5, ROOF[2], ROOF[3], ROOF[1])
    for x in range(10, 34, 6):
        cv.vline(x, 10, 3, ROOF[1]); cv.px(x + 1, 10, ROOF[3])
    cv.rect(6, 14, 30, 2, OUT); cv.hline(7, 14, 28, WOOD[1])
    # 前挡 / 跪凳
    cv.rect(9, 16, 24, 2, OUT); cv.hline(10, 16, 22, WOOD[2])
    cv.rect(11, 18, 20, 2, OUT); cv.hline(12, 18, 18, WOOD[1])
    return cv


def make_kitchen():
    cv = Cv(78, 46)
    # 背墙瓷砖
    cv.rect(1, 1, 76, 12, (230, 216, 190))
    for y in range(1, 13, 4):
        cv.hline(1, y, 76, (200, 180, 148))
    for x in range(1, 77, 6):
        cv.vline(x, 1, 12, (200, 180, 148))
    for (x, y) in ((8, 3), (26, 7), (44, 4), (62, 8), (68, 3), (14, 9)):
        cv.rect(x, y, 4, 3, (238, 226, 204))
    cv.rect(0, 0, 78, 1, OUT); cv.rect(0, 0, 1, 46, OUT); cv.rect(77, 0, 1, 46, OUT)
    # 挂杆与厨具
    cv.hline(31, 3, 10, OUT); cv.hline(31, 4, 10, METAL[1])
    cv.vline(34, 4, 5, METAL[2]); cv.ellipse(34, 10, 1.8, 1.8, OUT); cv.ellipse(34, 10, 1.0, 1.0, METAL[1])
    cv.vline(37, 4, 4, METAL[2]); cv.rect(36, 8, 3, 3, METAL[1]); cv.hline(36, 8, 3, METAL[0])
    # 台面
    box(cv, 0, 12, 78, 7, (248, 242, 228), WHITE, (206, 192, 168))
    cv.hline(2, 12, 74, WHITE)
    # 下柜（暖木色）
    wood = (190, 128, 78); wood_hi = (224, 164, 108); wood_lo = (142, 88, 52)
    box(cv, 0, 18, 78, 27, wood, None, None)
    cv.hline(1, 18, 76, wood_lo)
    # 左：水槽下双开门
    for x0, w in ((2, 17), (21, 17), (40, 15)):
        box(cv, x0, 21, w, 18, wood_hi, lighter(wood_hi, 0.24), wood_lo)
        cv.rect(x0 + 2, 23, w - 4, 14, wood)
        cv.vline(x0 + 2, 23, 14, wood_lo)
        cv.px(x0 + w - 4, 29, GOLD); cv.px(x0 + w - 4, 30, GOLD_D)
        if x0 == 40:
            cv.hline(x0 + 2, 27, w - 4, wood_lo)
            cv.px(x0 + w // 2, 24, GOLD); cv.px(x0 + w // 2, 31, GOLD)
            cv.px(x0 + 3, 29, GOLD); cv.px(x0 + 3, 30, GOLD_D)
    # 右：烤箱门
    box(cv, 57, 21, 18, 19, (84, 78, 76), (134, 126, 120), (52, 48, 46))
    cv.rect(60, 25, 12, 10, OUT); cv.rect(61, 26, 10, 8, (58, 50, 50))
    cv.hline(62, 31, 8, (226, 132, 62)); cv.hline(63, 30, 6, (250, 178, 88)); cv.hline(64, 29, 4, (255, 220, 140))
    cv.hline(59, 21, 14, METAL[0]); cv.hline(59, 22, 14, METAL[2])
    for x in (59, 64, 69, 74):
        cv.px(x, 20, GOLD_D)
    # 踢脚
    box(cv, 0, 42, 78, 4, wood_lo, wood, darker(wood_lo, 0.25))
    # 水槽
    cv.rrect(4, 11, 18, 7, 2, OUT); cv.rrect(5, 12, 16, 5, 1, (186, 194, 204)); cv.hline(6, 13, 14, (228, 234, 240))
    cv.rect(11, 4, 3, 8, OUT); cv.rect(12, 4, 1, 8, METAL[1]); cv.rect(12, 3, 7, 2, OUT); cv.hline(13, 3, 5, METAL[0]); cv.px(18, 5, METAL[1]); cv.px(18, 6, METAL[1])
    cv.px(16, 9, WATER[2]); cv.px(16, 10, WATER[3])
    # 灶台 + 汤锅 + 蒸汽
    cv.rect(46, 11, 28, 3, OUT); cv.rect(47, 11, 26, 2, (72, 66, 70)); cv.hline(47, 11, 26, (128, 120, 122))
    box(cv, 50, 4, 18, 8, METAL[2], METAL[1], METAL[3])
    cv.hline(51, 4, 16, METAL[0]); cv.vline(51, 5, 6, METAL[1]); cv.vline(67, 5, 6, METAL[3])
    cv.rect(47, 6, 3, 2, OUT); cv.rect(68, 6, 3, 2, OUT)
    cv.hline(51, 3, 16, OUT); cv.px(58, 2, OUT); cv.px(59, 2, OUT)
    cv.px(54, 2, WHITE); cv.px(57, 1, (255, 255, 255)); cv.px(60, 2, WHITE); cv.px(62, 0, (255, 255, 255))
    cv.px(52, 12, (248, 150, 60)); cv.px(65, 12, (248, 150, 60))
    return cv


def make_fridge():
    cv = Cv(28, 46)
    rbox(cv, 1, 0, 25, 45, 3, (240, 240, 230), (255, 255, 250), (196, 206, 196))
    # 侧面与底部阴影
    cv.vline(24, 4, 38, (204, 212, 202)); cv.vline(25, 6, 34, (180, 190, 182))
    cv.hline(4, 44, 18, (150, 158, 150))
    # 门缝
    cv.rect(3, 16, 21, 2, OUT); cv.hline(4, 16, 19, (208, 214, 206))
    # 门把手（上下两段）
    for (y0, h) in ((5, 9), (21, 17)):
        cv.rect(21, y0, 2, h, OUT); cv.vline(21, y0, h, METAL[1]); cv.px(21, y0, METAL[0]); cv.px(22, y0, OUT)
        cv.px(20, y0 + 2, OUT); cv.px(20, y0 + h - 3, OUT)
    # 冰箱贴 / 便签
    box(cv, 6, 6, 7, 6, (250, 228, 160), None, None, out=(160, 130, 72))
    cv.px(9, 5, RED); cv.hline(7, 8, 4, (196, 150, 88)); cv.hline(8, 10, 3, (196, 150, 88))
    box(cv, 10, 22, 8, 7, (196, 226, 244), None, None, out=(98, 132, 156))
    cv.px(14, 21, GOLD); cv.px(12, 25, (98, 132, 156)); cv.px(13, 26, (98, 132, 156)); cv.px(15, 24, TEAL)
    box(cv, 6, 33, 6, 5, (250, 208, 216), None, None, out=(170, 110, 122)); cv.px(8, 32, TEAL)
    # 通风栅
    for y in (40, 42):
        cv.hline(5, y, 8, (150, 160, 154))
    cv.rect(4, 45, 4, 1, OUT); cv.rect(19, 45, 4, 1, OUT)
    return cv


def make_planks():
    cv = Cv(44, 28)
    # 底层木料堆（三层）
    for (y, x0, w, col) in ((20, 3, 36, WOOD[1]), (14, 2, 38, WOOD[2])):
        box(cv, x0, y, w, 7, col, lighter(col, 0.22), darker(col, 0.28))
        cv.hline(x0 + 3, y + 2, w - 10, darker(col, 0.18))
        cv.hline(x0 + 8, y + 4, w - 18, darker(col, 0.12))
        # 端面年轮
        cv.ellipse(x0 + w - 4, y + 3.5, 2.0, 2.4, lighter(col, 0.3)); cv.ellipse(x0 + w - 4, y + 3.5, 1.0, 1.2, darker(col, 0.12))
    # 顶层两根散板
    box(cv, 17, 3, 25, 5, WOOD[3], (255, 236, 196), WOOD[1])
    cv.hline(20, 5, 12, WOOD[2]); cv.ellipse(39, 5.5, 1.2, 1.6, WOOD[1])
    box(cv, 4, 8, 15, 5, WOOD[3], (255, 236, 196), WOOD[1]); cv.hline(6, 10, 8, WOOD[2])
    # 工具箱
    box(cv, 4, 0, 11, 7, RED, RED_HI, darker(RED, 0.32))
    cv.rect(7, 0, 4, 2, OUT); cv.hline(8, 0, 2, METAL[1]); cv.px(9, 3, GOLD); cv.px(10, 3, GOLD_D)
    # 木屑
    for (x, y) in ((22, 12), (25, 11), (23, 13), (40, 11)):
        cv.px(x, y, CREAM); cv.px(x + 1, y, (228, 196, 136))
    return cv


def make_shell():
    cv = Cv(12, 10)
    cv.ellipse(6, 4.6, 5.2, 4.4, OUT)
    cv.rect(3, 5, 6, 4, OUT); cv.px(2, 5, OUT); cv.px(9, 5, OUT); cv.px(3, 9, OUT); cv.px(8, 9, OUT)
    cv.ellipse(6, 4.4, 4.3, 3.6, (250, 230, 202))
    for i, x in enumerate((3, 5, 7, 9)):
        cv.vline(x, 2, 7, (212, 168, 132))
    for y in (4, 6, 8):
        cv.px(4, y, (232, 198, 168)); cv.px(6, y, (232, 198, 168)); cv.px(8, y, (232, 198, 168))
    cv.px(4, 2, (255, 250, 238)); cv.px(5, 2, (255, 250, 238)); cv.px(3, 1, (255, 250, 238))
    cv.hline(4, 8, 4, (206, 160, 126))
    return cv


def make_sign(text="→"):
    cv = Cv(22, 26)
    # 立柱
    box(cv, 9, 13, 4, 13, WOOD[1], WOOD[2], WOOD[0])
    cv.hline(9, 25, 4, WOOD[0])
    # 牌面
    box(cv, 0, 1, 22, 13, WOOD[2], lighter(WOOD[3], 0.05), WOOD[1])
    cv.hline(2, 2, 18, (252, 226, 178)); cv.hline(2, 12, 18, WOOD[1])
    cv.hline(4, 6, 6, WOOD[1]); cv.hline(12, 9, 7, WOOD[1]); cv.px(5, 9, WOOD[1]); cv.px(16, 5, WOOD[1])
    # 顶檐 + 钉子
    box(cv, 0, 0, 22, 3, WOOD[1], lighter(WOOD[2], 0.1), WOOD[0])
    cv.px(2, 0, GOLD_D); cv.px(19, 0, GOLD_D)
    cv.px(9, 14, METAL[1]); cv.px(12, 14, METAL[1])
    tw = cv.text_w(text)
    cv.text((22 - tw) // 2, 3, text, (255, 244, 214), shadow=OUT)
    return cv


# =====================================================================
# 2. 贴花 / 杂物
# =====================================================================
def deco_flower(kind):
    cv = Cv(16, 16)
    # 草簇
    for (x, y0, h, col) in ((3, 15, 4, GRASS[2]), (5, 15, 5, GRASS[3]), (11, 15, 4, GRASS[1]), (13, 15, 5, GRASS[2]), (8, 15, 3, GRASS[1])):
        cv.vline(x, y0 - h, h, col); cv.px(x - 1, y0 - h + 1, col); cv.px(x + 1, y0 - h + 2, col)
    petals = {0: [(255, 250, 238), (255, 255, 255)], 1: [(255, 228, 120), (255, 246, 190)], 2: [(244, 152, 172), (255, 210, 222)]}[kind]
    center = GOLD if kind != 2 else (255, 246, 190)
    spots = [(6, 7, 1), (11, 10, 2)] if kind != 1 else [(5, 6, 2), (11, 8, 1), (8, 11, 1)]
    for (cx, cy, s) in spots:
        cv.vline(cx, cy + 2, 15 - cy - 2, GRASS[1])
        col, hi = petals
        if s == 1:
            cv.rect(cx - 1, cy - 1, 3, 1, col); cv.rect(cx - 1, cy + 1, 3, 1, col); cv.vline(cx - 2, cy, 1, col); cv.vline(cx + 2, cy, 1, col)
            cv.px(cx, cy, center)
        else:
            for (dx, dy) in ((0, -2), (-2, 0), (2, 0), (0, 2), (-1, -1), (1, -1), (-1, 1), (1, 1)):
                cv.px(cx + dx, cy + dy, col if abs(dx) + abs(dy) == 2 else hi)
            cv.px(cx, cy, center)
    return cv


def deco_rock():
    cv = Cv(16, 16)
    # 石身
    cv.ellipse(8, 10.5, 5.6, 3.8, OUT); cv.ellipse(8, 8.8, 4.8, 3.6, OUT)
    cv.ellipse(8, 10.2, 4.8, 2.8, STONE[1]); cv.ellipse(7.6, 8.8, 4.0, 2.8, STONE[2])
    cv.ellipse(6.4, 7.6, 1.8, 1.2, STONE[3]); cv.hline(6, 12, 6, STONE[0])
    # 青苔
    for (x, y) in ((4, 11), (5, 12), (11, 11), (10, 12), (12, 10)):
        cv.px(x, y, GRASS[2]); cv.px(x, y - 1, GRASS[3])
    for (x, y) in ((2, 14), (13, 14), (14, 13)):
        cv.px(x, y, GRASS[1])
    return cv


def deb_weed():
    cv = Cv(16, 16)
    # 三叶草 / 杂草
    for (cx, cy, r) in ((8, 8, 3.2), (4.6, 11, 2.6), (11.4, 11, 2.6), (8, 12, 2.4)):
        leaf(cv, cx, cy, r, r * 0.82, LEAF[2], LEAF[4], LEAF[1])
    cv.px(8, 11, LEAF[1]); cv.vline(8, 12, 2, LEAF[1])
    cv.px(5, 9, LEAF[4]); cv.px(11, 9, LEAF[4])
    ua.auto_outline(cv, OUT)
    return cv


def deb_branch():
    cv = Cv(16, 16)
    # 主枝
    for i in range(9):
        cv.px(3 + i, 12 - i // 2, OUT); cv.px(3 + i, 11 - i // 2, WOOD[2]); cv.px(4 + i, 12 - i // 2, WOOD[1])
    # 分叉
    for i in range(4):
        cv.px(8 + i, 8 - i, WOOD[2]); cv.px(8 + i, 9 - i, WOOD[0])
    cv.px(12, 4, LEAF[2]); cv.px(13, 4, LEAF[3]); cv.px(13, 3, LEAF[2])
    cv.px(3, 12, WOOD[3]); cv.px(4, 11, WOOD[3])
    # 截面
    cv.ellipse(11.6, 6.6, 1.5, 1.4, WOOD[3]); cv.px(11, 6, WOOD[2])
    ua.auto_outline(cv, OUT)
    return cv


def deb_stone():
    cv = Cv(16, 16)
    # 大石
    cv.ellipse(7, 10.6, 4.6, 3.4, STONE[1]); cv.ellipse(6.6, 9.6, 3.8, 2.6, STONE[2])
    cv.ellipse(5.2, 8.6, 1.6, 1.0, STONE[3]); cv.hline(4, 12, 6, STONE[0])
    # 小石
    cv.ellipse(12, 12, 2.2, 1.8, STONE[1]); cv.ellipse(11.8, 11.4, 1.6, 1.2, STONE[2]); cv.px(11, 11, STONE[3])
    cv.px(10, 8, GRASS[2]); cv.px(11, 7, GRASS[3])
    ua.auto_outline(cv, OUT)
    return cv


# =====================================================================
# 3. 图标（16×16 工具 / 天气 12×12 / 界面小图标）
# =====================================================================
def _handle(cv, x0, y0, x1, y1, thick=2):
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1):
        f = i / n
        x = int(round(x0 + (x1 - x0) * f)); y = int(round(y0 + (y1 - y0) * f))
        for dx in range(thick):
            for dy in range(thick):
                cv.px(x + dx, y + dy, WOOD[2])
    # 受光边
    for i in range(0, n + 1, 2):
        f = i / n
        x = int(round(x0 + (x1 - x0) * f)); y = int(round(y0 + (y1 - y0) * f))
        cv.px(x, y, WOOD[3])


def icon_hoe():
    cv = Cv(16, 16)
    _handle(cv, 3, 12, 9, 6, 2)
    # 锄刃：横向刃片 + 下弯刃角
    cv.rect(8, 2, 6, 3, METAL[1]); cv.hline(8, 2, 6, METAL[0]); cv.hline(8, 4, 5, METAL[2])
    cv.rect(12, 5, 2, 3, METAL[1]); cv.vline(13, 5, 3, METAL[2]); cv.px(12, 5, METAL[0])
    cv.px(8, 1, METAL[2]); cv.px(13, 6, METAL[0])
    ua.auto_outline(cv, OUT)
    return cv


def icon_can():
    cv = Cv(16, 16)
    # 壶身
    cv.rect(3, 6, 8, 8, WATER[2]); cv.hline(3, 6, 8, WATER[3]); cv.hline(3, 12, 8, WATER[1]); cv.vline(10, 7, 5, WATER[1])
    cv.px(4, 8, (255, 250, 230)); cv.px(4, 9, (255, 250, 230))
    # 提手
    cv.rect(5, 3, 5, 3, WATER[2]); cv.rect(6, 4, 3, 2, (0, 0, 0)) if False else None
    cv.vline(5, 4, 2, WATER[1]); cv.vline(9, 4, 2, WATER[1]); cv.hline(5, 3, 5, WATER[3])
    cv.rect(6, 4, 3, 1, (0, 0, 0)) if False else None
    # 壶嘴
    for i in range(4):
        cv.px(11 + i, 9 - i, WATER[2]); cv.px(11 + i, 10 - i, WATER[1])
    cv.rect(13, 4, 3, 3, WATER[2]); cv.hline(13, 4, 3, WATER[3]); cv.px(14, 6, WATER[1])
    cv.px(12, 3, WATER[3]); cv.px(15, 7, WATER[3])
    # 提手内部透明
    cv.rect(7, 4, 1, 2, (0, 0, 0), 0) if False else None
    ua.auto_outline(cv, OUT)
    # 挖空提手内孔
    cv.a[4, 7] = 0; cv.a[4, 8] = 0
    return cv


def icon_axe():
    cv = Cv(16, 16)
    _handle(cv, 3, 13, 10, 6, 2)
    # 斧刃（右侧月牙形）
    for y in range(2, 9):
        w = 1 if y in (2, 8) else 2
        x = 10 if y in (2, 3, 7, 8) else 11
        for i in range(w):
            cv.px(x + i, y, METAL[1])
    cv.px(11, 2, METAL[0]); cv.px(10, 3, METAL[0]); cv.px(11, 3, METAL[0]); cv.px(10, 4, METAL[0])
    cv.vline(12, 4, 3, METAL[2]); cv.px(12, 7, METAL[2]); cv.px(9, 5, METAL[2]); cv.px(9, 6, METAL[2])
    cv.px(12, 3, METAL[0]); cv.px(11, 8, METAL[2])
    ua.auto_outline(cv, OUT)
    return cv


def icon_hammer():
    cv = Cv(16, 16)
    _handle(cv, 3, 13, 8, 8, 2)
    cv.rect(6, 2, 8, 5, METAL[1]); cv.hline(6, 2, 8, METAL[0]); cv.hline(6, 6, 8, METAL[2]); cv.vline(13, 3, 3, METAL[2])
    cv.vline(7, 3, 3, METAL[2]); cv.px(11, 3, METAL[0]); cv.px(12, 3, METAL[0]); cv.px(6, 1, METAL[2]); cv.px(13, 1, METAL[2])
    cv.px(7, 2, METAL[2]); cv.px(12, 6, METAL[3])
    ua.auto_outline(cv, OUT)
    return cv


def icon_sickle():
    cv = Cv(16, 16)
    _handle(cv, 2, 13, 7, 9, 2)
    # 弯月刀刃
    arc = [(7, 8), (8, 6), (9, 5), (10, 4), (11, 3), (12, 2), (13, 3), (12, 4), (11, 5), (10, 6), (9, 7), (8, 8),
           (10, 3), (11, 2), (12, 1), (13, 2)]
    for (x, y) in arc:
        cv.px(x, y, METAL[1])
    for (x, y) in ((12, 2), (13, 3), (11, 3), (10, 4)):
        cv.px(x, y, METAL[0])
    for (x, y) in ((8, 7), (9, 6), (10, 5), (7, 8)):
        cv.px(x, y, METAL[2])
    ua.auto_outline(cv, OUT)
    return cv


def weather_sun():
    cv = Cv(12, 12)
    # 光芒
    for (x, y) in ((5, 1), (6, 1), (5, 10), (6, 10), (1, 5), (1, 6), (10, 5), (10, 6), (2, 2), (3, 3), (9, 2), (8, 3), (2, 9), (3, 8), (9, 9), (8, 8)):
        cv.px(x, y, GOLD_D if (x + y) % 2 else GOLD)
    cv.ellipse(6, 5.6, 3.6, 3.6, GOLD_D); cv.ellipse(6, 5.6, 2.8, 2.8, GOLD); cv.ellipse(5.2, 4.6, 1.4, 1.2, (255, 250, 200))
    cv.px(4, 4, WHITE)
    return cv


def weather_cloud(cv, base=(178, 192, 212), hi=(232, 240, 248), lo=(118, 134, 158), out=(72, 86, 108)):
    cv.ellipse(4.2, 5.6, 2.4, 2.2, out); cv.ellipse(7, 4.4, 2.6, 2.4, out); cv.ellipse(9, 5.6, 2.0, 2.0, out)
    cv.rect(2, 5, 8, 3, out)
    cv.ellipse(4.2, 5.4, 1.8, 1.6, base); cv.ellipse(7, 4.4, 2.1, 1.8, base); cv.ellipse(8.8, 5.4, 1.5, 1.5, base)
    cv.rect(2, 5, 8, 2, base)
    cv.ellipse(6.6, 3.6, 1.4, 0.9, hi); cv.ellipse(3.8, 4.6, 1.0, 0.6, hi)
    cv.hline(3, 7, 6, lo)


def weather_rain():
    cv = Cv(12, 12)
    weather_cloud(cv)
    for (x, y) in ((3, 8), (3, 9), (6, 8), (6, 9), (9, 8), (9, 9)):
        cv.px(x, y, WATER[2]); cv.px(x - 1, y - 1, WATER[3]); cv.px(x, y + 1, WATER[1])
    return cv


def weather_snow():
    cv = Cv(12, 12)
    weather_cloud(cv, base=(200, 208, 224), hi=(244, 248, 255), lo=(146, 158, 180))
    for (x, y) in ((3, 9), (6, 10), (9, 9)):
        cv.px(x, y, WHITE); cv.px(x - 1, y, GLASS_HI); cv.px(x + 1, y, GLASS_HI); cv.px(x, y - 1, WHITE); cv.px(x, y + 1, (196, 220, 240))
    return cv


def weather_storm():
    cv = Cv(12, 12)
    weather_cloud(cv, base=(142, 154, 180), hi=(190, 200, 220), lo=(92, 104, 128), out=(52, 62, 82))
    for (x, y, c) in ((7, 8, GOLD), (6, 9, GOLD), (7, 9, GOLD_D), (5, 10, GOLD), (6, 10, GOLD), (4, 11, GOLD_D)):
        cv.px(x, y, c)
    cv.px(8, 8, WHITE)
    return cv


def cursor_icon():
    # 8×10 立体箭头
    rows = [
        "oo......",
        "ohHo....",
        "ohHHo...",
        "ohHHHo..",
        "ohHHHHo.",
        "ohHHHHHo",
        "ohHHHHo.",
        "ohHHo...",
        "ohHo....",
        "oLo.....",
    ]
    cv = Cv(8, 10)
    pal = {"o": OUT, "h": hexc(P["ui"]["accent"]), "H": GOLD, "L": GOLD_D}
    cv.grid(rows, 0, 0, pal)
    cv.px(2, 2, (255, 248, 210))
    return cv


def sel_frame():
    cv = Cv(16, 16)
    c1, c2, c3 = (255, 250, 230), hexc(P["ui"]["accent"]), (255, 206, 150)
    for (x, y, dx, dy) in ((0, 0, 1, 1), (15, 0, -1, 1), (0, 15, 1, -1), (15, 15, -1, -1)):
        for i in range(5):
            cv.px(x + dx * i, y, c1); cv.px(x, y + dy * i, c1)
            if i < 4:
                cv.px(x + dx * (i + 1), y + dy, c2); cv.px(x + dx, y + dy * (i + 1), c2)
        cv.px(x + dx, y + dy, c3)
    return cv


def spark():
    cv = Cv(5, 5)
    for (x, y) in ((2, 0), (1, 1), (2, 1), (3, 1), (0, 2), (1, 2), (2, 2), (3, 2), (4, 2), (1, 3), (2, 3), (3, 3), (2, 4)):
        cv.px(x, y, (255, 240, 168))
    cv.px(2, 2, WHITE); cv.px(1, 2, WHITE); cv.px(3, 2, (255, 250, 220)); cv.px(2, 1, (255, 250, 220)); cv.px(2, 3, (255, 250, 220))
    return cv


def bang_icon():
    cv = Cv(9, 12)
    cv.rrect(0, 0, 9, 10, 3, OUT)
    cv.rrect(1, 1, 7, 8, 2, WHITE)
    cv.px(4, 10, OUT); cv.px(5, 10, OUT); cv.px(4, 9, WHITE)
    cv.rect(4, 2, 2, 4, RED); cv.rect(4, 7, 2, 2, RED)
    cv.px(4, 2, RED_HI); cv.px(4, 7, RED_HI)
    return cv


# =====================================================================
# 4. 种子袋（16×16）
# =====================================================================
def seed_packet(accent):
    a = hexc(accent) if isinstance(accent, str) else accent
    hi = lighter(a, 0.4); lo = darker(a, 0.25)
    cv = Cv(16, 16)
    # 纸袋
    box(cv, 3, 2, 10, 12, PAPER, CREAM_HI, CREAM_LO)
    # 封口彩条 + 折角
    cv.rect(4, 3, 8, 4, a); cv.hline(4, 3, 8, hi); cv.hline(4, 6, 8, lo)
    cv.px(4, 3, lighter(a, 0.5)); cv.px(11, 3, lighter(a, 0.25))
    # 标签窗 + 小芽
    cv.rect(5, 8, 6, 5, (254, 249, 234)); cv.hline(5, 8, 6, (214, 198, 172)); cv.vline(10, 8, 5, (214, 198, 172))
    cv.px(7, 11, LEAF[2]); cv.px(8, 11, LEAF[3]); cv.vline(8, 11, 2, LEAF[1]); cv.px(9, 10, LEAF[3]); cv.px(6, 10, LEAF[2])
    # 底部阴影 / 侧折
    cv.vline(11, 7, 6, darker(PAPER, 0.16)); cv.hline(4, 13, 8, darker(PAPER, 0.2))
    ua.auto_outline(cv, OUT)
    return cv


# =====================================================================
# 5. 22 种成熟作物（16×16）
# =====================================================================
def _shadow(cv, cx=8, cy=14.2, rx=4.5, ry=1.0):
    cv.ellipse(cx, cy, rx, ry, darker(GRASS[1], 0.25))


def _grass_tuft(cv, pts, col=LEAF[2]):
    for (x, y) in pts:
        cv.px(x, y, col); cv.px(x, y + 1, LEAF[1])


def _crop_turnip():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 4.2, 0.9)
    # 叶
    for (cx, cy, rx, ry, col, hi) in ((8, 4.6, 2.4, 3.2, LEAF[2], LEAF[4]), (4.6, 6.2, 2.2, 2.6, LEAF[1], LEAF[3]),
                                      (11.4, 6.2, 2.2, 2.6, LEAF[1], LEAF[3])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    cv.vline(8, 7, 3, LEAF_D)
    # 萝卜身
    cv.ellipse(8, 10.8, 4.6, 3.8, (246, 242, 228)); cv.ellipse(8, 10.0, 4.0, 3.0, (255, 252, 242))
    for y in range(7, 10):
        for x in range(4, 13):
            if ((x - 8) / 4.8) ** 2 + ((y - 10.8) / 10.6) ** 2 <= 1.0:
                cv.px(x, y, (196, 142, 208))
    cv.hline(7, 7, 4, (170, 112, 190))
    cv.px(6, 10, WHITE); cv.px(6, 11, WHITE); cv.hline(6, 13, 6, (206, 194, 172))
    cv.px(8, 14, (232, 222, 200)); cv.px(8, 15, (232, 222, 200))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_cabbage():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.2, 5.6, 1.1)
    # 外叶
    for i, ang in enumerate(range(200, 350, 30)):
        a = math.radians(ang)
        cx = 8 + math.cos(a) * 4.6; cy = 9 + math.sin(a) * 3.8
        leaf(cv, cx, cy, 3.0, 2.8, LEAF[2] if i % 2 == 0 else LEAF[1], LEAF[4] if i % 2 == 0 else LEAF[3], LEAF_D)
    # 菜心
    cv.ellipse(8, 9.2, 5.2, 4.6, LEAF_D)
    cv.ellipse(8, 9.2, 4.5, 3.9, LEAF[2]); cv.ellipse(7.4, 8.4, 3.4, 2.8, LEAF[3])
    cv.ellipse(6.6, 7.6, 1.8, 1.4, LEAF[4])
    cv.vline(8, 7, 5, LEAF[1]); cv.px(6, 10, LEAF[1]); cv.px(10, 10, LEAF[1]); cv.hline(6, 12, 5, LEAF[1])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_potato():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.2, 6.0, 1.1)
    for (cx, cy, rx, ry, col, hi) in ((8, 4.2, 3.6, 2.8, LEAF[1], LEAF[3]), (4.2, 6.6, 2.8, 2.2, LEAF[1], LEAF[3]),
                                      (11.8, 6.6, 2.8, 2.2, LEAF[2], LEAF[4]), (8, 7.6, 3.4, 2.2, LEAF[2], LEAF[4])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    cv.px(6, 3, LEAF[4]); cv.px(9, 2, LEAF[4])
    # 小白花
    for (x, y) in ((4, 9), (12, 9)):
        cv.px(x, y - 1, WHITE); cv.px(x - 1, y, WHITE); cv.px(x + 1, y, WHITE); cv.px(x, y, GOLD); cv.px(x, y + 1, WHITE)
    # 土里的土豆
    for (x, y, rx, ry) in ((5.2, 12.2, 2.6, 2.0), (10.6, 12.6, 2.8, 2.1)):
        cv.ellipse(x, y, rx, ry, OUT); cv.ellipse(x, y, rx - 0.8, ry - 0.8, (212, 162, 96))
        cv.ellipse(x - 0.7, y - 0.5, 1.2, 0.7, (244, 206, 140)); cv.px(int(x + 1), int(y + 1), (160, 112, 66))
        cv.px(int(x), int(y + 1), (160, 112, 66))
    cv.hline(3, 14, 10, (176, 118, 70))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_cucumber():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.2, 4.4, 1.0)
    # 架
    cv.rect(7, 1, 2, 10, WOOD[2]); cv.vline(7, 1, 10, WOOD[3]); cv.vline(8, 1, 10, WOOD[1])
    for (cx, cy, rx, ry, col, hi) in ((8, 3.2, 3.8, 2.4, LEAF[2], LEAF[4]), (4.4, 5.4, 2.8, 2.0, LEAF[1], LEAF[3]),
                                      (11.6, 5.4, 2.8, 2.0, LEAF[2], LEAF[4]), (5.4, 8.4, 2.4, 1.8, LEAF[2], LEAF[4]),
                                      (10.2, 8.4, 2.4, 1.8, LEAF[1], LEAF[3])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    cv.px(6, 2, LEAF[4]); cv.px(9, 1, YELLOW if False else GOLD)
    # 垂下的黄瓜
    cv.ellipse(11.8, 11.2, 2.8, 4.0, OUT); cv.ellipse(11.8, 11.2, 2.0, 3.3, LEAF[1])
    cv.ellipse(11.0, 10.4, 0.8, 2.0, LEAF[3]); cv.px(12, 8, LEAF[3]); cv.px(10, 12, LEAF_D)
    cv.px(11, 14, LEAF[3]); cv.rect(11, 6, 2, 2, LEAF[2])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_strawberry():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.3, 6.0, 1.1)
    for (cx, cy, rx, ry, col, hi) in ((8, 5.6, 4.6, 2.8, LEAF[2], LEAF[4]), (3.6, 8.0, 2.8, 2.2, LEAF[1], LEAF[3]),
                                      (12.4, 8.0, 2.8, 2.2, LEAF[1], LEAF[3]), (8, 8.4, 4.6, 2.2, LEAF[2], LEAF[4])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    cv.px(6, 4, LEAF[4]); cv.px(9, 3, LEAF[4]); cv.px(10, 4, LEAF[4])
    # 草莓
    for (x, y, r) in ((4.8, 11.4, 2.6), (11.0, 11.6, 2.8), (8.0, 12.4, 2.4)):
        cv.ellipse(x, y, r, r * 1.05, OUT)
        cv.ellipse(x, y, r - 0.8, r * 1.05 - 0.8, (226, 66, 72))
        cv.px(int(x - 1), int(y - 1), (255, 138, 120)); cv.px(int(x), int(y - 1), (255, 138, 120))
        cv.px(int(x), int(y), (255, 224, 170)); cv.px(int(x + 1), int(y + 1), (176, 40, 52)); cv.px(int(x - 1), int(y + 1), (176, 40, 52))
        cv.px(int(x), int(y - r), LEAF[2]); cv.px(int(x - 1), int(y - r), LEAF[1]); cv.px(int(x + 1), int(y - r), LEAF[1])
    # 小白花
    cv.px(13, 5, WHITE); cv.px(14, 4, WHITE); cv.px(12, 4, WHITE); cv.px(13, 4, GOLD)
    ua.auto_outline(cv, OUT)
    return cv


def _crop_tomato():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.3, 4.6, 1.0)
    # 支架 + 茎叶
    cv.rect(7, 1, 2, 8, WOOD[2]); cv.vline(7, 1, 8, WOOD[3])
    for (cx, cy, rx, ry, col, hi) in ((8, 2.8, 4.2, 2.2, LEAF[2], LEAF[4]), (4.0, 5.4, 2.8, 2.0, LEAF[1], LEAF[3]),
                                      (12.0, 5.4, 2.8, 2.0, LEAF[2], LEAF[4])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    cv.px(6, 1, LEAF[4]); cv.px(10, 2, LEAF[4])
    # 番茄
    for (x, y, r) in ((4.8, 10.8, 2.8), (11.2, 10.8, 2.8), (8.0, 7.2, 2.4)):
        cv.ellipse(x, y, r, r, OUT); cv.ellipse(x, y, r - 0.9, r - 0.9, (226, 74, 58))
        cv.ellipse(x - r * 0.3, y - r * 0.32, r * 0.45, r * 0.4, (255, 156, 122))
        cv.px(int(x + r * 0.4), int(y + r * 0.45), (168, 44, 46))
        cv.px(int(x), int(y - r), LEAF[2]); cv.px(int(x - 1), int(y - r), LEAF[1]); cv.px(int(x + 1), int(y - r), LEAF[1])
        cv.px(int(x), int(y - r - 1), LEAF[2])
    cv.vline(8, 8, 4, LEAF[1]); cv.px(6, 9, LEAF[1]); cv.px(10, 9, LEAF[1])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_corn():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 3.4, 0.9)
    # 茎
    cv.rect(7, 2, 2, 12, LEAF[1]); cv.vline(7, 2, 12, LEAF[3])
    # 长叶
    for (x0, y0, x1, y1, col, hi) in ((8, 5, 1, 3, LEAF[2], LEAF[4]), (8, 7, 15, 5, LEAF[1], LEAF[3]),
                                      (8, 10, 2, 10, LEAF[2], LEAF[4]), (8, 11, 14, 12, LEAF[1], LEAF[3])):
        for i in range(0, 9):
            f = i / 8.0
            x = int(round(x0 + (x1 - x0) * f)); y = int(round(y0 + (y1 - y0) * f - math.sin(f * math.pi) * 1.4))
            cv.px(x, y, col); cv.px(x, y + 1, hi if f < 0.6 else col)
    # 玉米棒
    cv.ellipse(10.4, 8.2, 2.6, 4.4, OUT); cv.ellipse(10.4, 8.2, 1.9, 3.6, (246, 208, 84))
    for y in range(5, 12):
        for x in range(9, 13):
            if (x + y) % 2 == 0:
                cv.px(x, y, (255, 232, 128))
    cv.px(10, 4, (255, 246, 192)); cv.px(11, 5, (208, 160, 58)); cv.px(10, 11, (208, 160, 58))
    cv.px(9, 7, LEAF[2]); cv.px(9, 9, LEAF[3]); cv.px(12, 8, LEAF[1])
    cv.px(8, 2, (236, 214, 120)); cv.px(8, 1, (236, 214, 120)); cv.px(9, 2, (236, 214, 120))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_onion():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 4.6, 1.0)
    # 葱叶管
    for (x, top, col) in ((5, 3, LEAF[2]), (6, 1, LEAF[3]), (8, 2, LEAF[2]), (10, 1, LEAF[3]), (11, 4, LEAF[1])):
        cv.vline(x, top, 8 - top, col); cv.px(x - 1, top + 1, col); cv.px(x + 1, top + 2, LEAF[1])
    cv.px(6, 1, LEAF[4]); cv.px(10, 1, LEAF[4])
    # 球茎
    cv.ellipse(8, 11.6, 4.6, 3.6, OUT); cv.ellipse(8, 11.6, 3.8, 2.9, (236, 190, 98))
    cv.ellipse(6.4, 10.4, 2.0, 1.3, (255, 224, 142))
    cv.vline(8, 9, 5, (190, 140, 62)); cv.px(10, 12, (190, 140, 62)); cv.px(10, 13, (190, 140, 62)); cv.px(5, 13, (190, 140, 62))
    cv.px(8, 14, (152, 106, 50)); cv.px(8, 15, (152, 106, 50))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_pumpkin():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 6.0, 1.1)
    # 后面大叶
    leaf(cv, 3.6, 6.4, 3.0, 2.4, LEAF[2], LEAF[4], LEAF_D)
    leaf(cv, 12.6, 5.6, 2.8, 2.2, LEAF[1], LEAF[3], LEAF_D)
    # 藤蔓
    cv.px(5, 7, LEAF[1]); cv.px(4, 8, LEAF[1]); cv.px(12, 7, LEAF[1])
    # 南瓜
    cv.ellipse(8, 10.8, 6.4, 4.6, OUT); cv.ellipse(8, 10.8, 5.6, 3.8, (232, 134, 46))
    for x in (5, 8, 11):
        cv.vline(x, 7, 7, (184, 95, 30))
    cv.vline(6, 8, 5, (252, 176, 96)); cv.vline(9, 8, 5, (252, 176, 96))
    cv.ellipse(5.2, 8.8, 1.6, 1.0, (255, 196, 120)); cv.hline(5, 14, 6, (176, 88, 32))
    # 蒂
    cv.rect(7, 4, 3, 4, OUT); cv.vline(8, 4, 3, LEAF[2]); cv.px(7, 4, LEAF[3]); cv.px(10, 3, LEAF[2]); cv.px(11, 3, LEAF[3])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_pineapple():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 4.2, 1.0)
    # 冠叶
    for (tx, ty, col) in ((3, 1, LEAF[2]), (5, 0, LEAF[3]), (8, 0, LEAF[4]), (11, 0, LEAF[3]), (13, 1, LEAF[2])):
        for i in range(0, 9):
            f = i / 8.0
            x = int(round(8 + (tx - 8) * f)); y = int(round(7 + (ty - 7) * f))
            cv.px(x, y, col); cv.px(x, y + 1, LEAF[1] if col != LEAF[3] else LEAF[2])
    # 果身
    cv.ellipse(8, 10.6, 4.6, 4.6, OUT); cv.ellipse(8, 10.6, 3.8, 3.8, (230, 178, 62))
    for yy in range(7, 15):
        for xx in range(4, 12):
            if ((xx - 8) / 4.0) ** 2 + ((yy - 10.6) / 4.0) ** 2 <= 1.0:
                if (xx + yy) % 2 == 0 and (xx - yy) % 2 == 0:
                    cv.px(xx, yy, (172, 122, 38))
                elif (xx + yy) % 2 == 1 and (xx - yy) % 2 == 1:
                    cv.px(xx, yy, (250, 214, 110))
    cv.px(6, 8, (255, 236, 160)); cv.px(7, 8, (255, 236, 160)); cv.px(6, 9, (255, 236, 160))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_eggplant():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.3, 4.6, 1.0)
    for (cx, cy, rx, ry, col, hi) in ((8, 3.6, 4.0, 2.6, LEAF[2], LEAF[4]), (4.2, 6.2, 2.8, 2.2, LEAF[1], LEAF[3]),
                                      (11.8, 6.2, 2.8, 2.2, LEAF[2], LEAF[4])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    # 茄子
    cv.ellipse(9.4, 10.8, 2.8, 3.8, OUT); cv.ellipse(9.4, 10.8, 2.0, 3.0, (126, 78, 164))
    cv.ellipse(8.6, 9.8, 0.8, 1.8, (182, 136, 218)); cv.px(10, 12, (82, 48, 108)); cv.px(10, 13, (82, 48, 108))
    # 萼片
    cv.px(8, 7, LEAF[2]); cv.px(9, 7, LEAF[3]); cv.px(10, 7, LEAF[2]); cv.px(9, 6, LEAF[2]); cv.px(11, 7, LEAF[1]); cv.px(9, 8, LEAF[1])
    cv.vline(9, 5, 2, LEAF[1])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_carrot():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 4.2, 0.9)
    # 羽状叶
    for (tx, ty) in ((3, 2), (5, 0), (8, 0), (11, 0), (13, 2)):
        for i in range(0, 8):
            f = i / 7.0
            x = int(round(8 + (tx - 8) * f)); y = int(round(8 + (ty - 8) * f))
            cv.px(x, y, LEAF[2] if i < 4 else LEAF[3])
            if i % 2 == 0 and i > 1:
                cv.px(x - 1, y, LEAF[4]); cv.px(x + 1, y, LEAF[4])
    # 露出的胡萝卜
    cv.ellipse(8, 12.4, 3.4, 2.8, OUT); cv.ellipse(8, 12.4, 2.6, 2.0, (236, 132, 46))
    cv.ellipse(6.8, 11.6, 1.4, 0.8, (255, 178, 100))
    cv.px(10, 13, (178, 86, 30)); cv.px(9, 13, (178, 86, 30)); cv.px(11, 12, (178, 86, 30)); cv.px(8, 10, LEAF[2])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_yam():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 4.4, 0.9)
    # 心形叶
    for (cx, cy, col, hi) in ((5.2, 5.2, LEAF[2], LEAF[4]), (11.2, 4.4, LEAF[1], LEAF[3]), (8.2, 7.6, LEAF[2], LEAF[4])):
        cv.ellipse(cx - 1.8, cy - 0.4, 2.2, 2.0, LEAF_D); cv.ellipse(cx + 1.8, cy - 0.4, 2.2, 2.0, LEAF_D); cv.ellipse(cx, cy + 1.4, 2.6, 2.2, LEAF_D)
        cv.ellipse(cx - 1.6, cy - 0.4, 1.6, 1.4, col); cv.ellipse(cx + 1.6, cy - 0.4, 1.6, 1.4, col); cv.ellipse(cx, cy + 1.3, 1.9, 1.6, col)
        cv.px(int(cx - 2), int(cy - 1), hi); cv.px(int(cx + 1), int(cy - 1), hi)
    cv.vline(8, 9, 3, LEAF_D); cv.px(7, 9, LEAF[1]); cv.px(9, 9, LEAF[1])
    # 山药块
    cv.ellipse(8, 12.6, 3.8, 2.4, OUT); cv.ellipse(8, 12.6, 3.0, 1.8, (176, 132, 86))
    cv.hline(6, 12, 2, (214, 176, 126)); cv.px(9, 13, (124, 88, 54)); cv.px(10, 13, (124, 88, 54)); cv.px(7, 14, (124, 88, 54))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_sweetpotato():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 5.0, 1.0)
    for (cx, cy, col, hi) in ((4.8, 5.6, LEAF[2], LEAF[4]), (11.2, 4.8, LEAF[1], LEAF[3]), (8.0, 7.8, LEAF[2], LEAF[4])):
        cv.ellipse(cx - 1.6, cy - 0.4, 2.0, 1.8, LEAF_D); cv.ellipse(cx + 1.6, cy - 0.4, 2.0, 1.8, LEAF_D); cv.ellipse(cx, cy + 1.2, 2.4, 2.0, LEAF_D)
        cv.ellipse(cx - 1.5, cy - 0.4, 1.4, 1.3, col); cv.ellipse(cx + 1.5, cy - 0.4, 1.4, 1.3, col); cv.ellipse(cx, cy + 1.2, 1.7, 1.5, col)
        cv.px(int(cx - 2), int(cy - 1), hi)
    cv.vline(8, 9, 3, LEAF_D)
    # 红薯块
    for (x, y, rx, ry) in ((6.6, 12.4, 3.2, 2.0), (10.4, 12.8, 2.8, 1.8)):
        cv.ellipse(x, y, rx, ry, OUT); cv.ellipse(x, y, rx - 0.8, ry - 0.8, (206, 86, 72))
        cv.ellipse(x - 1.0, y - 0.4, 1.4, 0.7, (250, 150, 128)); cv.px(int(x + 1), int(y + 1), (146, 52, 52))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_spinach():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 5.4, 1.0)
    leaves = [(8, 4.4, 2.6, 3.6, LEAF[1], LEAF[3]), (3.8, 7.8, 2.6, 3.4, LEAF[2], LEAF[4]),
              (12.2, 7.8, 2.6, 3.4, LEAF[2], LEAF[4]), (8, 9.0, 2.8, 3.2, LEAF[3], LEAF[4]),
              (2.8, 12.2, 2.2, 2.2, LEAF[1], LEAF[3]), (13.2, 12.2, 2.2, 2.2, LEAF[1], LEAF[3])]
    for (cx, cy, rx, ry, col, hi) in leaves:
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    for (cx, cy, rx, ry, col, hi) in leaves:
        cv.vline(int(cx), int(cy - ry * 0.6), int(ry * 1.1), LEAF[1])
        cv.px(int(cx - rx * 0.5), int(cy - 0.5), LEAF[4])
    cv.rect(6, 12, 5, 2, LEAF_D); cv.px(8, 11, LEAF[2])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_pepper():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.3, 4.4, 1.0)
    for (cx, cy, rx, ry, col, hi) in ((8, 3.2, 3.8, 2.6, LEAF[2], LEAF[4]), (4.2, 6.0, 2.8, 2.2, LEAF[1], LEAF[3]),
                                      (11.8, 6.0, 2.8, 2.2, LEAF[2], LEAF[4])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    for (x, y) in ((5.2, 10.8), (10.8, 10.8)):
        cv.ellipse(x, y, 2.7, 3.6, OUT); cv.ellipse(x, y, 1.9, 2.8, LEAF[2])
        cv.ellipse(x - 0.7, y - 0.8, 0.8, 1.6, LEAF[4]); cv.px(int(x + 0.8), int(y + 1.2), LEAF[1]); cv.px(int(x + 0.8), int(y + 2), LEAF[1])
        cv.px(int(x), int(y - 3), LEAF[1]); cv.px(int(x) + 1, int(y - 4), LEAF_D); cv.px(int(x), int(y - 4), LEAF[2])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_pea():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 3.6, 0.9)
    cv.rect(7, 2, 2, 12, WOOD[2]); cv.vline(7, 2, 12, WOOD[3]); cv.vline(8, 2, 12, WOOD[1])
    for (cx, cy, rx, ry, col, hi) in ((8, 3.2, 3.8, 2.2, LEAF[2], LEAF[4]), (4.2, 5.8, 2.6, 2.0, LEAF[1], LEAF[3]),
                                      (11.8, 6.0, 2.6, 2.0, LEAF[2], LEAF[4])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    # 豆荚
    for (x, y, fl) in ((3.6, 10.2, -1), (11.6, 10.8, 1)):
        cv.ellipse(x, y, 1.6, 3.2, OUT); cv.ellipse(x, y, 1.0, 2.5, LEAF[2])
        for dy in (-1, 1):
            cv.px(int(x + fl), int(y + dy), LEAF[4]); cv.px(int(x - fl), int(y + dy), LEAF[1])
        cv.px(int(x), int(y - 3), LEAF[3]); cv.px(int(x + fl), int(y - 4), LEAF[2])
    # 白花
    cv.px(8, 6, WHITE); cv.px(7, 7, WHITE); cv.px(9, 7, WHITE); cv.px(8, 8, WHITE); cv.px(8, 7, GOLD)
    ua.auto_outline(cv, OUT)
    return cv


def _crop_watermelon():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.3, 6.2, 1.1)
    leaf(cv, 2.8, 8.0, 2.4, 1.8, LEAF[1], LEAF[3], LEAF_D)
    cv.px(4, 9, LEAF[1]); cv.px(5, 10, LEAF[1])
    # 西瓜
    cv.ellipse(8.4, 9.8, 6.4, 4.8, OUT); cv.ellipse(8.4, 9.8, 5.6, 4.0, (92, 152, 72))
    for xoff in (-3.0, 0, 3.0):
        for y in range(6, 14):
            for x in range(3, 14):
                if ((x - 8.4) / 5.8) ** 2 + ((y - 9.8) / 4.2) ** 2 <= 1.0:
                    sx = x - (8.4 + xoff)
                    if abs(sx - (y - 9.8) * 0.28) < 0.7:
                        cv.px(x, y, (54, 108, 56))
    cv.ellipse(5.6, 7.4, 1.8, 1.0, (150, 204, 118)); cv.px(5, 7, (200, 236, 164)); cv.px(6, 7, (200, 236, 164))
    cv.px(8, 5, LEAF[1]); cv.px(9, 5, LEAF[2]); cv.px(9, 4, LEAF[2])
    ua.auto_outline(cv, OUT)
    return cv


def _crop_blueberry():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 5.0, 1.0)
    # 小灌木
    for (cx, cy, rx, ry, col, hi) in ((8, 4.6, 3.8, 2.8, LEAF[1], LEAF[3]), (4.2, 7.2, 2.8, 2.2, LEAF[1], LEAF[3]),
                                      (11.8, 7.2, 2.8, 2.2, LEAF[2], LEAF[4]), (8, 8.6, 3.4, 2.2, LEAF[2], LEAF[4])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    cv.px(6, 3, LEAF[4]); cv.px(10, 3, LEAF[4])
    # 蓝莓
    for (x, y, r) in ((4.6, 11.2, 2.4), (8.0, 12.0, 2.4), (11.4, 11.2, 2.4), (6.2, 8.8, 2.0), (9.8, 8.8, 2.0)):
        cv.ellipse(x, y, r, r, OUT); cv.ellipse(x, y, r - 0.8, r - 0.8, (74, 98, 176))
        cv.ellipse(x - r * 0.3, y - r * 0.3, r * 0.42, r * 0.38, (150, 176, 232))
        cv.px(int(x), int(y - r * 0.2), (44, 62, 128)); cv.px(int(x + 1), int(y - r * 0.2), (44, 62, 128))
        cv.px(int(x), int(y + r * 0.5), (48, 64, 132))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_scallion():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 4.6, 1.0)
    # 一丛青蒜：白茎 + 绿叶管
    for (x, top, lean) in ((4, 3, -1), (6, 1, 0), (8, 0, 0), (10, 2, 1), (12, 4, 1)):
        cv.vline(x, top + 4, 8 - top, LEAF[2] if lean % 2 == 0 else LEAF[3])
        cv.px(x + lean, top + 2, LEAF[3]); cv.px(x, top, LEAF[4] if x in (6, 8) else LEAF[3])
    for x in (4, 6, 8, 10, 12):
        cv.vline(x, 11, 4, (244, 242, 228)); cv.px(x - 1, 14, (200, 188, 164))
    cv.vline(8, 1, 9, LEAF[2]); cv.px(9, 5, LEAF[1]); cv.px(5, 7, LEAF[1])
    cv.hline(5, 15, 6, (184, 162, 128))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_taro():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 5.0, 1.0)
    # 大盾叶
    for (cx, cy, rx, ry, col, hi) in ((8, 5.0, 3.6, 3.6, LEAF[2], LEAF[4]), (3.8, 7.4, 2.8, 2.4, LEAF[1], LEAF[3]),
                                      (12.2, 7.4, 2.8, 2.4, LEAF[1], LEAF[3])):
        leaf(cv, cx, cy, rx, ry, col, hi, LEAF_D)
    cv.vline(8, 3, 6, LEAF[1]); cv.px(6, 6, LEAF[1]); cv.px(10, 6, LEAF[1])
    cv.vline(4, 6, 4, LEAF_D); cv.vline(12, 6, 4, LEAF_D)
    # 芋头块茎 + 根须
    cv.ellipse(8, 12.4, 3.8, 2.6, OUT); cv.ellipse(8, 12.4, 3.0, 1.9, (156, 114, 86))
    cv.ellipse(6.8, 11.6, 1.4, 0.8, (206, 168, 130)); cv.px(10, 13, (104, 72, 54)); cv.px(9, 13, (104, 72, 54))
    cv.px(4, 13, (150, 118, 90)); cv.px(3, 14, (170, 136, 102)); cv.px(12, 14, (150, 118, 90)); cv.px(13, 13, (170, 136, 102))
    ua.auto_outline(cv, OUT)
    return cv


def _crop_lotus():
    cv = Cv(16, 16)
    _shadow(cv, 8, 14.4, 5.4, 1.0)
    # 荷叶（左下）+ 荷花（右上）
    cv.ellipse(4.6, 9.6, 3.6, 2.0, OUT); cv.ellipse(4.6, 9.6, 2.8, 1.4, LEAF[2])
    cv.vline(4, 9, 2, LEAF[1]); cv.px(3, 9, LEAF[4]); cv.px(6, 10, LEAF[1]); cv.px(2, 10, LEAF[1])
    cv.ellipse(10.8, 11.4, 3.4, 1.8, OUT); cv.ellipse(10.8, 11.4, 2.6, 1.2, LEAF[1]); cv.px(10, 11, LEAF[3])
    # 荷花
    cv.vline(9, 6, 8, LEAF[1]); cv.px(10, 8, LEAF[2]); cv.px(8, 8, LEAF[2])
    for (x, y, col) in ((9, 5, (255, 196, 210)), (7, 5, (244, 150, 178)), (11, 5, (244, 150, 178)),
                         (8, 3, (255, 226, 234)), (10, 3, (255, 226, 234)), (9, 2, (244, 150, 178)),
                         (7, 4, (236, 130, 164)), (11, 4, (236, 130, 164))):
        cv.px(x, y, col)
    cv.px(9, 4, GOLD); cv.px(8, 4, (255, 236, 168)); cv.px(10, 4, (255, 236, 168))
    # 藕节（露出泥面）
    cv.ellipse(8, 13.8, 4.4, 1.4, (246, 226, 206)); cv.hline(5, 14, 7, (212, 180, 152))
    cv.px(6, 13, (222, 190, 162)); cv.px(10, 13, (222, 190, 162))
    ua.auto_outline(cv, OUT)
    return cv


CROPS = {
    "turnip": _crop_turnip, "cabbage": _crop_cabbage, "potato": _crop_potato, "cucumber": _crop_cucumber,
    "strawberry": _crop_strawberry, "tomato": _crop_tomato, "corn": _crop_corn, "onion": _crop_onion,
    "pumpkin": _crop_pumpkin, "pineapple": _crop_pineapple, "eggplant": _crop_eggplant, "carrot": _crop_carrot,
    "yam": _crop_yam, "sweetpotato": _crop_sweetpotato, "spinach": _crop_spinach, "pepper": _crop_pepper,
    "pea": _crop_pea, "watermelon": _crop_watermelon, "blueberry": _crop_blueberry, "scallion": _crop_scallion,
    "taro": _crop_taro, "lotus": _crop_lotus,
}

SEED_COLORS = {
    "turnip": "#e88a9a", "cabbage": "#7fb85a", "potato": "#d9a45a", "cucumber": "#5fa85a", "strawberry": "#e86060",
    "tomato": "#e8553c", "corn": "#f0c040", "onion": "#e0b25a", "pumpkin": "#e8862e", "pineapple": "#e2b23e",
    "eggplant": "#8a54b0", "carrot": "#e8822e", "yam": "#b98a5a", "sweetpotato": "#c9574a", "spinach": "#3f8a4a",
    "pepper": "#4f9a4a", "pea": "#7fb85a", "scallion": "#6ca65a", "watermelon": "#4e8a4a",
    "blueberry": "#5268a8", "taro": "#9a7652", "lotus": "#e090a4",
}


def make_crop_stage(stage):
    cv = Cv(16, 16)
    if stage == 0:  # 刚播下的种子
        for (dx, dy) in ((-2, 0), (0, 1), (2, 0), (0, -1)):
            cv.px(8 + dx, 10 + dy, (250, 240, 210)); cv.px(8 + dx, 11 + dy, (196, 170, 130))
        cv.px(8, 10, (255, 252, 240))
        return cv
    # 小土堆
    cv.ellipse(8, 14.2, 4.6, 1.3, (146, 100, 62)); cv.ellipse(8, 13.8, 3.6, 0.9, (176, 126, 82))
    if stage == 1:
        cv.vline(8, 9, 5, LEAF[1]); cv.px(7, 9, LEAF[2]); cv.px(6, 8, LEAF[3]); cv.px(9, 9, LEAF[2]); cv.px(10, 8, LEAF[3])
        cv.px(5, 8, LEAF[4]); cv.px(10, 7, LEAF[3]); cv.px(8, 8, LEAF[3])
    else:
        cv.vline(8, 7, 7, LEAF[1]); cv.vline(7, 8, 6, LEAF[2])
        for (cx, cy, rx, ry, col, hi) in ((5.2, 6.4, 2.4, 1.6, LEAF[2], LEAF[4]), (10.8, 5.8, 2.4, 1.6, LEAF[2], LEAF[4]),
                                          (8, 4.6, 2.0, 2.0, LEAF[3], LEAF[4])):
            leaf(cv, cx, cy, rx, ry, col, hi, LEAF[1])
        cv.px(4, 7, LEAF[1]); cv.px(12, 6, LEAF[1])
    ua.auto_outline(cv, OUT)
    return cv


# =====================================================================
# 6. 12 位镇民 26×26 对话立绘
# =====================================================================
# 配色与 up_chars.CFG 同步（帽 / 发 / 肤 / 衫 / 布 / 点缀 / 腮红 / 胡须 / 发带 / 头饰类型 / 发型）
PORTRAIT_STYLE = {
    "ahe":  dict(hat="straw", hair=("#8a5a34", "#6b4326"), skin=("#f3caa0", "#d29c74"), shirt=("#f7f1df", "#d8cfb4"),
                 cloth=("#4e8f66", "#68ae82", "#34674a"), accent="#f2d06a", blush="#ee9f86", extra="braid"),
    "xu":   dict(hat="cap", hatc=("#d0a468", "#a87844", "#7a5228"), hair=("#cfc8bc", "#a39b8e"), skin=("#eec39c", "#cf9a78"),
                 shirt=("#f4efe0", "#d6cdb8"), cloth=("#9a6a44", "#b58256", "#6f4a2e"), accent="#f2c94c", blush="#e59b7f", beard="#efe9dd", extra="beard", old=True),
    "tie":  dict(hat="cap", hatc=("#b0563c", "#8a3b2c", "#6a2a20"), hair=("#7a6a60", "#544840"), skin=("#ecc09a", "#c69068"),
                 shirt=("#efe6d2", "#c9b58c"), cloth=("#7a5538", "#9a6c48", "#5a3c28"), accent="#f2c94c", blush="#e39a7c", extra="apron"),
    "tong": dict(hat="cap", hatc=("#6d9c63", "#4f7a4a", "#3a5c38"), hair=("#7a5638", "#5a3e2a"), skin=("#f0c49a", "#cc9670"),
                 shirt=("#dbe7f0", "#a9c4d6"), cloth=("#c29057", "#a3743f", "#7a5228"), accent="#f2c94c", blush="#e39a7c", extra="apron"),
    "su":   dict(hat="bun", hair=("#55658c", "#3c4a6b"), skin=("#f6d0ac", "#d4a17e"), shirt=("#f8fafc", "#c9d6e2"),
                 cloth=("#a9c0d2", "#c6d8e6", "#829cb2"), accent="#6fa3c8", blush="#f0a0a0", extra="coat"),
    "wen":  dict(hat="hair", hair=("#8a6440", "#6b4a2f"), skin=("#f4cda8", "#d2a07c"), shirt=("#f7f2e4", "#d5c9ae"),
                 cloth=("#6b8db4", "#88a6c8", "#4a6a8c"), accent="#f2c94c", blush="#f2a8a0", extra="long", ribbon="#f2c94c"),
    "an":   dict(hat="hair", hair=("#5a4436", "#3f3028"), skin=("#f6d3b0", "#d6a682"), shirt=("#fffdf6", "#dfe6ec"),
                 cloth=("#ebe6d6", "#f8f5ea", "#c2bca8"), accent="#a9bcd6", blush="#f4a8a0", extra="twin", ribbon="#f08a8a", veil=True),
    "yun":  dict(hat="bun", hair=("#9c5232", "#7a3a24"), skin=("#f6cfa6", "#d4a17a"), shirt=("#fbf1dc", "#e0c9a4"),
                 cloth=("#c8553a", "#e07850", "#9c3d28"), accent="#f2c94c", blush="#f28c7c", ribbon="#f2d06a", extra="apron"),
    "chun": dict(hat="scarf", hatc=("#f7f1df", "#e2d4b4", "#bfb08c"), hair=("#98744c", "#7a5a3a"), skin=("#f4cda8", "#d2a07c"),
                 shirt=("#f7f1df", "#e2d4b4"), cloth=("#d97a94", "#f09cb2", "#b8566f"), accent="#f2d06a", blush="#f29c94", extra="apron", old=True),
    "hai":  dict(hat="straw", hair=("#f0ece2", "#cfc8bc"), skin=("#e8b082", "#c48c5c"), shirt=("#f2eee0", "#cfc8b4"),
                 cloth=("#3f6f9c", "#5b88b4", "#2c5480"), accent="#f2c94c", blush="#dd9a72", beard="#f4f0e6", extra="beard", old=True),
    "zhong": dict(hat="cap", hatc=("#6a5e68", "#4a4048", "#332b34"), hair=("#d8d4cc", "#a8a294"), skin=("#eec39c", "#cf9a78"),
                  shirt=("#f4efe0", "#d6cdb8"), cloth=("#9a7148", "#b58a5c", "#6f4f2e"), accent="#f2c94c", blush="#e59b7f", beard="#e6e0d4", extra="beard", old=True),
    "man":  dict(hat="cap", hatc=("#f4a95a", "#e08a3c", "#b8662a"), hair=("#3f2c20", "#2a1c14"), skin=("#f8cfa6", "#d8a480"),
                 shirt=("#f8d44c", "#e0b030"), cloth=("#4a6a9c", "#6486b8", "#334e78"), accent="#3f6f9c", blush="#f29a90", extra="kid"),
}


def draw_portrait_m6(cv, x, y, st):
    """26×26 胸像：头饰 + 头发 + 脸 + 衣领/围裙 + 表情。"""
    W = H = 26
    skin = hexc(st["skin"][0]); skin_s = hexc(st["skin"][1])
    hair = hexc(st["hair"][0]); hair_d = hexc(st["hair"][1]); hair_hi = lighter(hair, 0.36)
    shirt = hexc(st["shirt"][0]); shirt_s = hexc(st["shirt"][1])
    cloth = hexc(st["cloth"][0]); cloth_hi = hexc(st["cloth"][1]); cloth_d = hexc(st["cloth"][2])
    accent = hexc(st["accent"]); blush = hexc(st["blush"])
    kind = st["hat"]; extra = st.get("extra", "")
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

    # 肩 / 衣服（下缘 y 20..25）
    ELL(13, 28, 13.5, 7.2, OUT)
    ELL(13, 28, 12.3, 6.2, shirt)
    RECT(3, 23, 20, 3, shirt_s)
    # 衣领 / 围裙 / 外套
    if extra == "apron":
        RECT(8, 23, 10, 3, cloth); RECT(9, 23, 8, 1, cloth_hi)
        PX(7, 23, cloth); PX(18, 23, cloth); PX(8, 22, cloth_d); PX(17, 22, cloth_d)
    elif extra == "coat":
        RECT(11, 21, 4, 2, WHITE); PX(13, 23, accent); PX(13, 24, accent)
        RECT(6, 22, 2, 1, cloth); RECT(18, 22, 2, 1, cloth)
        PX(12, 23, shirt_s); PX(14, 23, shirt_s)
    elif extra == "kid":
        RECT(9, 22, 8, 1, cloth); RECT(10, 23, 6, 2, cloth); PX(9, 23, cloth_hi); PX(16, 23, cloth_d)
        PX(11, 22, accent); PX(14, 22, accent)
    else:
        # 衬衫领口
        RECT(11, 21, 4, 2, skin)
        PX(10, 22, shirt_s); PX(15, 22, shirt_s)
        PX(10, 23, accent); PX(15, 23, accent)
        if extra == "braid" or st.get("ribbon"):
            RECT(8, 23, 10, 2, cloth); RECT(9, 23, 8, 1, cloth_hi); PX(10, 22, accent); PX(15, 22, accent)
    # 长 / 双马尾后发
    if extra in ("long", "twin", "braid"):
        if extra == "long":
            ELL(7, 17, 4.4, 7.0, OUT); ELL(19, 17, 4.4, 7.0, OUT)
            ELL(7.4, 17, 3.4, 6.0, hair); ELL(18.6, 17, 3.4, 6.0, hair)
            for yy in range(13, 23, 2):
                PX(5, yy, hair_d); PX(21, yy, hair_d)
        elif extra == "twin":
            for cx0 in (4, 22):
                ELL(cx0, 14, 2.8, 4.4, OUT); ELL(cx0, 14, 2.0, 3.5, hair)
                PX(cx0 - 1, 11, hair_hi) if cx0 == 4 else PX(cx0 + 1, 11, hair_hi)
                PX(cx0, 17, hair_d); PX(cx0 + (1 if cx0 == 4 else -1), 18, hair_d)
                PX(cx0, 10, hexc(st.get("ribbon", "#f08a8a")))
            if st.get("veil"):
                ELL(13, 10, 9.6, 9.0, OUT); ELL(13, 10, 8.6, 8.0, shirt)
                ELL(9, 15, 2.4, 4.0, shirt); ELL(17, 15, 2.4, 4.0, shirt) if False else None
        else:
            for cx0 in (4, 22):
                ELL(cx0, 11, 2.2, 4.6, OUT); ELL(cx0, 11, 1.5, 3.8, hair)
                for yy in range(12, 18, 2):
                    PX(cx0, yy, hair_d)
                PX(cx0, 8, hexc(st.get("ribbon", "#f08a8a")))
    # 丸子头
    if kind == "bun":
        ELL(13, 4, 5.2, 4.0, OUT); ELL(13, 4, 4.2, 3.0, hair)
        RECT(11, 1, 3, 1, hair_d); PX(10, 3, hair_hi); PX(11, 2, hair_hi); PX(12, 2, hair_hi)
        if st.get("ribbon"):
            PX(9, 5, hexc(st["ribbon"])); PX(8, 6, hexc(st["ribbon"])); PX(17, 5, hexc(st["ribbon"]))
    # 后发 + 脸
    if not (extra == "twin" and st.get("veil")):
        ELL(13, 14, 9.4, 8.8, OUT); ELL(13, 14, 8.4, 7.8, hair)
    ELL(13, 15.5, 8.0, 7.8, OUT); ELL(13, 15.5, 7.1, 6.9, skin)
    # 脸部右下阴影
    for dx in range(5, 22):
        for dy in range(8, 24):
            if buf.get((dx, dy)) == skin and (dx - 13) * 0.82 + (dy - 15.5) * 0.58 > 5.4:
                PX(dx, dy, skin_s)
    # 耳朵
    PX(5, 15, OUT); PX(5, 16, skin_s); PX(21, 15, OUT); PX(21, 16, skin_s)
    # 刘海
    if kind in ("straw", "cap"):
        for dx in range(6, 21):
            edge = 10 + int(round(0.9 * math.sin((dx - 6) * 0.75)))
            for dy in range(8, edge):
                if ((dx - 13) / 8.2) ** 2 + ((dy - 13.5) / 8.0) ** 2 <= 1.0:
                    PX(dx, dy, hair)
            PX(dx, edge - 1, hair_d) if dx % 2 == 0 else None
        # 鬓角
        for dx in (6, 7, 19, 20):
            for dy in range(11, 16):
                PX(dx, dy, hair)
        PX(7, 15, skin_s); PX(19, 15, skin_s)
    elif kind == "scarf":
        for dx in range(6, 21):
            edge = 11 + int(round(0.8 * math.sin((dx - 6) * 0.6)))
            for dy in range(10, edge):
                if ((dx - 13) / 8.0) ** 2 + ((dy - 13.5) / 7.8) ** 2 <= 1.0:
                    PX(dx, dy, hair)
    elif kind == "hair":
        for dx in range(5, 22):
            edge = 11 + int(round(1.2 * math.sin((dx - 5) * 0.62 + 0.4)))
            for dy in range(8, edge):
                PX(dx, dy, hair)
            PX(dx, edge - 1, hair_d) if dx % 2 == 0 else None
        for dy in range(11, 18):
            PX(5, dy, hair); PX(6, dy, hair); PX(20, dy, hair); PX(21, dy, hair)
    else:  # bun: 中分刘海
        for dx in range(6, 21):
            edge = 10 + int(round(0.7 * math.sin((dx - 6) * 0.8)))
            for dy in range(8, edge):
                if ((dx - 13) / 8.0) ** 2 + ((dy - 13.2) / 7.8) ** 2 <= 1.0:
                    PX(dx, dy, hair)
        PX(13, 8, hair_d); PX(12, 9, hair_d); PX(14, 9, hair_d); PX(11, 10, hair_d); PX(15, 10, hair_d)
    # 头发高光
    for (dx, dy) in ((9, 10), (10, 10), (11, 10), (9, 9), (15, 10), (16, 10), (17, 11)):
        if buf.get((dx, dy)) == hair:
            PX(dx, dy, hair_hi)
    # 头饰
    if kind == "straw":
        # 宽檐草帽
        for dx in range(2, 25):
            for dy in range(4, 8):
                if (dx - 13) ** 2 / 11.0 ** 2 + (dy - 6.2) ** 2 / 1.5 ** 2 <= 1.0:
                    PX(dx, dy, OUT)
        ELL(13, 4.4, 7.2, 3.4, OUT); ELL(13, 4.2, 6.4, 2.7, (232, 201, 106)); ELL(12, 3.2, 4.2, 1.2, (251, 233, 168))
        RECT(7, 6, 12, 1, (201, 165, 72)); RECT(7, 6, 12, 1, accent) if False else None
        for dx in (8, 11, 14, 17):
            PX(dx, 5, (201, 165, 72))
    elif kind == "cap":
        hc, hm, hd = st["hatc"]
        hc = hexc(hc); hm = hexc(hm); hd = hexc(hd)
        ELL(13, 6.4, 8.0, 4.8, OUT); ELL(13, 6.2, 7.2, 4.0, hc)
        RECT(5, 7, 16, 2, hm); RECT(5, 8, 16, 1, hd)
        RECT(12, 9, 8, 2, OUT); RECT(12, 9, 7, 1, hm); PX(19, 9, hc)
        ELL(10, 4.4, 2.8, 1.2, lighter(hc, 0.34)); RECT(13, 6, 2, 2, hd)
        PX(8, 9, hc); PX(18, 9, hd)
    elif kind == "scarf":
        hc, hm, hd = [hexc(c) for c in st["hatc"]]
        ELL(13, 5.6, 8.6, 5.2, OUT); ELL(13, 5.4, 7.6, 4.4, hc)
        RECT(5, 7, 16, 2, hm); RECT(6, 9, 14, 1, hd)
        PX(18, 4, hm); PX(19, 5, hm); PX(18, 7, hd); PX(7, 4, (255, 255, 250))
        # 头巾结
        PX(21, 5, hc); PX(22, 6, hm); PX(22, 7, hd); PX(21, 6, OUT)
    # 鬓发（长发垂到脸侧）
    if kind == "hair":
        for dy in range(12, 19):
            PX(4, dy, hair); PX(5, dy, hair); PX(21, dy, hair); PX(22, dy, hair) if dy < 17 else None
    # 胡须
    if st.get("beard"):
        bc = hexc(st["beard"]); bs = darker(bc, 0.18)
        if extra == "beard":
            for dx in range(8, 19):
                top = 15 if abs(dx - 13) > 4 else 14
                for dy in range(top, 23 + (1 if 10 <= dx <= 16 else 0)):
                    if dx <= 9 or dx >= 17 or dy >= 18:
                        if buf.get((dx, dy)) in (skin, skin_s) or dy >= 19:
                            PX(dx, dy, bc if (dx + dy) % 3 else bs)
            PX(12, 19, OUT); PX(13, 19, (196, 128, 112)); PX(14, 19, OUT)
            RECT(10, 20, 6, 1, bs); RECT(11, 21, 4, 2, bc)
            PX(13, 20, OUT); PX(12, 21, OUT); PX(14, 21, OUT) if st["old"] else None
        else:
            RECT(11, 19, 4, 1, bc); PX(12, 19, (150, 92, 78)); PX(13, 19, (150, 92, 78))
    # 眼睛 + 眉毛
    ey = 15
    for ex in (8, 17):
        RECT(ex, ey, 2, 3, INK)
        PX(ex, ey, (255, 255, 255))
        if st.get("old"):
            PX(ex - 1, ey - 1, hair_d); PX(ex, ey - 1, hair_d); PX(ex + 1, ey - 1, hair_d); PX(ex + 2, ey - 1, hair_d)
        else:
            PX(ex - 1, ey - 1, hair_d); PX(ex + 2, ey - 1, hair_d)
        PX(ex - 1, ey + 3, skin_s); PX(ex + 2, ey + 3, skin_s)
    # 腮红
    PX(6, 18, blush); PX(7, 18, blush); PX(18, 18, blush); PX(19, 18, blush)
    PX(6, 19, mix(blush, skin, 0.4)); PX(19, 19, mix(blush, skin, 0.4))
    # 鼻子 / 嘴
    PX(13, 17, skin_s); PX(13, 18, skin_s)
    if not st.get("beard"):
        mouth = (168, 84, 74)
        PX(12, 20, mouth); PX(13, 20, mouth); PX(14, 20, mouth)
        PX(12, 21, mix(mouth, skin, 0.35)); PX(13, 21, mix(mouth, skin, 0.35)); PX(14, 21, mix(mouth, skin, 0.35))
    # 写回
    for (dx, dy), c in buf.items():
        cv.px(x + dx, y + dy, c)


def build_portraits():
    out = {}
    for vid, st in PORTRAIT_STYLE.items():
        cv = Cv(26, 26)
        draw_portrait_m6(cv, 0, 0, st)
        out["portrait_" + vid] = cv
    return out


# =====================================================================
# 7. 汇总
# =====================================================================
def build_all():
    out = {}
    out["bed"] = make_bed(); out["tv"] = make_tv(); out["table"] = make_table(); out["shelf"] = make_shelf()
    out["plant"] = make_plant(); out["counter"] = make_counter(); out["rack"] = make_rack()
    out["win_i"] = make_window_i(); out["clock_i"] = make_clock_i(); out["mat"] = make_mat()
    out["anvil"] = make_anvil(); out["furnace"] = make_furnace(); out["workbench"] = make_workbench()
    out["bookshelf"] = make_bookshelf(); out["altar"] = make_altar(); out["pew"] = make_pew()
    out["kitchen"] = make_kitchen(); out["fridge"] = make_fridge(); out["planks"] = make_planks()
    out["shell"] = make_shell()
    for (nm, txt) in (("sign_r", "→"), ("sign_l", "←"), ("sign_s", "田"), ("sign_sea", "海"), ("sign_valley", "谷")):
        out[nm] = make_sign(txt)
    for k, nm in ((0, "deco_fw"), (1, "deco_fy"), (2, "deco_fp")):
        out[nm] = deco_flower(k)
    out["deco_rock"] = deco_rock(); out["deb_weed"] = deb_weed(); out["deb_branch"] = deb_branch(); out["deb_stone"] = deb_stone()
    out["icon_hoe"] = icon_hoe(); out["icon_can"] = icon_can(); out["icon_axe"] = icon_axe()
    out["icon_hammer"] = icon_hammer(); out["icon_sickle"] = icon_sickle()
    out["w_sun"] = weather_sun(); out["w_rain"] = weather_rain(); out["w_snow"] = weather_snow(); out["w_storm"] = weather_storm()
    out["cursor"] = cursor_icon(); out["sel_frame"] = sel_frame(); out["spark"] = spark(); out["bang"] = bang_icon()
    out["crop_seed"] = make_crop_stage(0); out["crop_s1"] = make_crop_stage(1); out["crop_s2"] = make_crop_stage(2)
    for cid, fn in CROPS.items():
        out["crop_" + cid] = fn()
    for cid, col in SEED_COLORS.items():
        out["seed_" + cid] = seed_packet(col)
    out.update(build_portraits())
    return out


if __name__ == "__main__":
    from PIL import Image
    sprs = build_all()
    # 预览：分组排版 ×3
    keys = list(sprs.keys())
    cols = 8; cell = 70
    rows = (len(keys) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (58, 104, 66, 255))
    for i, k in enumerate(keys):
        im = Image.fromarray(sprs[k].a, "RGBA")
        im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
        x = (i % cols) * cell + 4; y = (i // cols) * cell + 4
        sheet.alpha_composite(im, (x, y))
    os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".tmp"), exist_ok=True)
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".tmp", "m6_sheet.png")
    sheet.save(p)
    print("saved", p, len(keys), "sprites")
