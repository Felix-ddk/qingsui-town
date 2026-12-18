# -*- coding: utf-8 -*-
"""M4 / M5 美术：矿洞、钓鱼、矿石、料理、厨具、山谷、小矮人、节日与信物。
配色沿用方案 A「暖阳」；规范同 M2.5：少噪点、成簇明暗、1px 深棕描边 / 落地影。"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc
import numpy as np
import up_animals as ua
import up_buildings as ub

P = PAL_A
OUT = hexc(P["out"]); OUT2 = hexc(P["out2"]); INK = hexc(P["ink"])
WOOD = [hexc(c) for c in P["wood"]]
STONE = [hexc(c) for c in ("#5a5148", "#8a8074", "#b3a898", "#d6cdbc")]
STONE_D = hexc("#3f3933")
WATER = [hexc(c) for c in P["water"]]
GRASS = [hexc(c) for c in P["grass"]]
GOLD = hexc(P["misc"]["gold"]); GOLD_D = hexc(P["misc"]["gold_d"])
RED = hexc(P["misc"]["red"]); RED_HI = hexc(P["misc"]["red_hi"])
METAL = [(232, 236, 240), (176, 184, 196), (112, 120, 136)]
CREAM = (247, 238, 214); PLATE = (250, 244, 226)
WHITE = (255, 252, 240)


def _line(cv, x0, y0, x1, y1, col, thick=1):
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1):
        f = i / n
        x = int(round(x0 + (x1 - x0) * f)); y = int(round(y0 + (y1 - y0) * f))
        for dx in range(thick):
            for dy in range(thick):
                cv.px(x + dx, y + dy, col)


# =====================================================================
# 1. 鱼（15 种，16×16 图标，同时用作图鉴立绘）
# =====================================================================
def _fish(body, light, accent, shape="normal"):
    cv = Cv(16, 16)
    if shape == "squid":
        cv.ellipse(8, 6, 3.0, 4.2, body)
        cv.rect(5, 6, 6, 3, body)
        cv.ellipse(7, 5, 1.2, 2.0, light)
        cv.px(6, 9, INK); cv.px(10, 9, INK)
        for i, x in enumerate((4, 6, 8, 10, 12)):
            cv.vline(x, 10, 2 + (i % 2), body)
            cv.px(x + (1 if i % 2 else -1), 12 + (i % 2), body)
        ua.auto_outline(cv, OUT)
        return cv
    if shape == "round":
        cv.ellipse(7, 8, 4.6, 4.4, body)
        cv.ellipse(6, 6, 2.4, 2.0, light)
        for (x, y) in [(1, 8), (7, 2), (13, 8), (5, 13), (11, 12)]:
            cv.px(x, y, accent)
        cv.rect(11, 8, 2, 2, body)
    elif shape == "long":
        cv.rect(1, 7, 11, 4, body)
        cv.rect(1, 8, 2, 2, light)
        cv.rect(11, 6, 4, 1, body); cv.rect(11, 10, 4, 1, body)
        cv.rect(12, 7, 3, 1, body); cv.rect(12, 9, 3, 1, body)
        cv.px(3, 7, accent); cv.px(6, 10, accent)
    elif shape == "big":
        cv.ellipse(7, 8, 5.3, 3.4, body)
        cv.ellipse(5, 7, 2.6, 1.4, light)
        cv.rect(11, 7, 1, 3, body); cv.rect(12, 5, 1, 7, body); cv.rect(13, 4, 2, 9, body)
    else:
        cv.ellipse(7, 8, 4.4, 2.8, body)
        cv.ellipse(5, 7, 2.2, 1.2, light)
        cv.rect(11, 7, 1, 3, body); cv.rect(12, 6, 1, 5, body); cv.rect(13, 5, 2, 7, body)
    # 背鳍
    cv.rect(5, 4 if shape == "big" else 5, 3, 1, accent)
    # 眼睛 / 嘴
    if shape == "long":
        cv.rect(3, 8, 2, 2, WHITE); cv.px(4, 9, INK)
    else:
        cv.rect(4, 7, 2, 2, WHITE); cv.px(5, 8, INK); cv.px(2, 8, accent)
    ua.auto_outline(cv, OUT)
    return cv


FISH_STYLE = {
    "fish_crucian": ((138, 154, 84), (214, 211, 168), (92, 116, 60), "normal"),
    "fish_carp": ((216, 140, 62), (244, 215, 154), (188, 74, 54), "normal"),
    "fish_loach": ((122, 90, 58), (194, 166, 125), (74, 52, 34), "long"),
    "fish_catfish": ((77, 74, 66), (176, 167, 137), (60, 56, 48), "normal"),
    "fish_eel": ((63, 107, 71), (138, 176, 118), (40, 74, 48), "long"),
    "fish_trout": ((111, 163, 141), (200, 226, 214), (224, 128, 142), "normal"),
    "fish_salmon": ((224, 122, 95), (248, 198, 166), (160, 62, 52), "normal"),
    "fish_sturgeon": ((119, 120, 90), (186, 186, 146), (74, 72, 52), "big"),
    "fish_legend": ((242, 201, 76), (255, 244, 196), (211, 76, 56), "big"),
    "fish_sardine": ((159, 184, 200), (229, 240, 246), (98, 126, 146), "normal"),
    "fish_mackerel": ((78, 127, 138), (166, 204, 198), (30, 70, 80), "normal"),
    "fish_seabream": ((224, 138, 122), (250, 214, 196), (178, 78, 70), "normal"),
    "fish_squid": ((230, 194, 200), (252, 235, 236), (172, 118, 130), "squid"),
    "fish_tuna": ((63, 95, 138), (150, 186, 214), (40, 62, 96), "big"),
    "fish_puffer": ((224, 194, 106), (250, 236, 176), (156, 120, 56), "round"),
}


# =====================================================================
# 2. 矿石 / 宝石
# =====================================================================
def _ore(col, hi):
    cv = Cv(16, 16)
    cv.ellipse(8, 10, 5.5, 3.6, STONE[1])
    cv.rect(3, 8, 10, 4, STONE[1])
    cv.ellipse(6, 8, 1.5, 1.0, STONE[2])
    cv.rect(9, 11, 3, 2, STONE[0])
    for (x, y) in ((4, 8), (7, 10), (9, 7)):
        cv.rect(x, y, 2, 2, col); cv.px(x, y, hi)
    ua.auto_outline(cv, OUT)
    return cv


def _gem(col, hi, lo):
    cv = Cv(16, 16)
    widths = [2, 4, 6, 8, 8, 8, 6, 4, 2]
    for i, w in enumerate(widths):
        cv.rect(8 - w // 2, 3 + i, w, 1, col)
    cv.px(6, 5, hi); cv.px(7, 5, hi); cv.px(5, 6, hi)
    cv.rect(7, 9, 3, 2, lo)
    ua.auto_outline(cv, OUT)
    return cv


# =====================================================================
# 3. 料理（18 种）
# =====================================================================
def _dish_soup(col, light, bit):
    cv = Cv(16, 16)
    cv.ellipse(8, 11, 5.5, 2.8, CREAM)
    cv.rect(3, 7, 10, 4, CREAM)
    cv.ellipse(8, 7, 4.5, 1.6, col)
    cv.ellipse(7, 6.7, 2.2, 0.8, light)
    cv.px(5, 7, bit); cv.px(10, 7, bit); cv.px(9, 8, light)
    cv.px(6, 4, (255, 255, 255)); cv.px(7, 3, (255, 255, 255)); cv.px(10, 4, (255, 255, 255))
    ua.auto_outline(cv, OUT)
    return cv


def _dish_plate(col, light, shape="mound"):
    cv = Cv(16, 16)
    cv.ellipse(8, 11, 6, 2.6, PLATE)
    cv.ellipse(8, 10.4, 4.6, 1.8, (236, 224, 196))
    if shape == "egg":
        cv.ellipse(8, 8, 4.2, 2.6, (255, 252, 240))
        cv.ellipse(8, 8, 1.8, 1.6, col)
    elif shape == "fish":
        cv.ellipse(7, 8, 4.0, 2.0, col)
        cv.rect(10, 7, 3, 1, col); cv.rect(10, 9, 3, 1, col); cv.rect(11, 8, 2, 1, col)
        cv.px(5, 8, INK); cv.px(4, 7, light)
    elif shape == "roast":
        cv.ellipse(6, 8, 2.2, 2.5, col); cv.ellipse(10, 8, 2.4, 2.2, light); cv.ellipse(8, 6, 2.0, 1.6, col)
    elif shape == "corn":
        cv.rect(5, 6, 6, 4, col)
        for x in (5, 7, 9): cv.vline(x, 6, 4, light)
        cv.px(4, 9, GRASS[2]); cv.px(11, 9, GRASS[2])
    else:
        cv.ellipse(8, 8, 3.8, 2.2, col)
        cv.ellipse(7, 7, 2.0, 1.0, light)
        for (x, y) in ((5, 8), (9, 7), (10, 9)):
            cv.px(x, y, light)
    ua.auto_outline(cv, OUT)
    return cv


def _dish_cake():
    cv = Cv(16, 16)
    cv.rect(3, 7, 10, 7, (250, 240, 215))
    cv.hline(3, 8, 10, (244, 190, 196)); cv.hline(3, 10, 10, (224, 160, 150))
    cv.hline(3, 12, 10, (214, 146, 130))
    cv.rect(3, 6, 10, 1, WHITE)
    for x in (5, 8, 11):
        cv.rect(x, 4, 2, 2, RED); cv.px(x, 4, RED_HI); cv.px(x + 1, 3, GRASS[2])
    ua.auto_outline(cv, OUT)
    return cv


def _dish_glass(col, light, top=None):
    cv = Cv(16, 16)
    cv.rect(4, 3, 8, 10, (232, 242, 244))
    cv.rect(5, 5, 6, 7, col)
    cv.rect(6, 6, 1, 5, light)
    cv.hline(4, 3, 8, WHITE); cv.hline(4, 12, 8, (188, 208, 212))
    if top:
        cv.px(9, 2, top); cv.px(10, 1, top)
    ua.auto_outline(cv, OUT)
    return cv


def build_dishes():
    out = {}
    out["dish_turnip_soup"] = _dish_soup((238, 222, 176), (252, 244, 214), (226, 150, 84))
    out["dish_egg_soup"] = _dish_soup((240, 214, 120), (255, 242, 176), (250, 250, 240))
    out["dish_potato_soup"] = _dish_soup((240, 232, 204), (255, 252, 236), (110, 160, 80))
    out["dish_fish_soup"] = _dish_soup((234, 228, 208), (250, 248, 236), (120, 150, 150))
    out["dish_veg_salad"] = _dish_plate((104, 164, 84), (176, 214, 118), "mound")
    out["dish_tomato_slice"] = _dish_plate((224, 92, 74), (250, 152, 130), "mound")
    out["dish_fried_egg"] = _dish_plate((248, 196, 70), (255, 232, 150), "egg")
    out["dish_grilled_fish"] = _dish_plate((200, 142, 84), (236, 190, 124), "fish")
    out["dish_tomato_egg"] = _dish_plate((236, 152, 92), (250, 220, 122), "mound")
    out["dish_stir_fry"] = _dish_plate((124, 166, 84), (236, 172, 88), "mound")
    out["dish_roast_yam"] = _dish_plate((168, 124, 78), (216, 178, 122), "roast")
    out["dish_roast_sweetpotato"] = _dish_plate((214, 134, 74), (250, 190, 116), "roast")
    out["dish_strawberry_cake"] = _dish_cake()
    out["dish_steamed_corn"] = _dish_plate((244, 208, 96), (255, 238, 160), "corn")
    out["dish_steamed_pumpkin"] = _dish_plate((236, 154, 62), (252, 196, 96), "roast")
    out["dish_milk_shake"] = _dish_glass((244, 184, 196), (252, 224, 232), (224, 92, 84))
    out["dish_corn_juice"] = _dish_glass((244, 214, 112), (255, 242, 176))
    out["dish_veg_juice"] = _dish_glass((224, 148, 72), (248, 196, 118), (104, 164, 84))
    return out


# =====================================================================
# 4. 厨具 / 鱼竿 / 诅咒工具 / 珍宝
# =====================================================================
def build_utensils():
    out = {}
    # 汤锅
    cv = Cv(16, 16)
    cv.rect(2, 6, 12, 8, OUT); cv.rect(3, 7, 10, 6, METAL[1])
    cv.rect(3, 7, 10, 2, METAL[0]); cv.vline(4, 8, 5, METAL[0])
    cv.rect(1, 5, 14, 1, OUT)
    cv.rect(6, 4, 4, 1, OUT); cv.px(8, 3, METAL[1])
    out["icon_pot"] = cv
    # 菜刀
    cv = Cv(16, 16)
    cv.rect(10, 3, 4, 2, OUT); cv.px(13, 4, WOOD[1]); cv.px(14, 5, WOOD[1]); cv.px(14, 6, WOOD[1])
    cv.rect(3, 7, 9, 4, OUT); cv.rect(4, 8, 8, 2, METAL[0]); cv.hline(4, 8, 8, WHITE); cv.hline(4, 10, 8, METAL[2])
    out["icon_knife"] = cv
    # 平底锅
    cv = Cv(16, 16)
    cv.ellipse(7, 8, 5.2, 4.4, OUT); cv.ellipse(7, 8, 4.0, 3.2, METAL[1])
    cv.ellipse(7, 8, 2.4, 1.8, METAL[0])
    cv.rect(11, 7, 5, 2, OUT); cv.rect(12, 7, 3, 1, WOOD[2])
    out["icon_pan"] = cv
    # 蒸笼
    cv = Cv(16, 16)
    cv.rect(2, 5, 12, 4, OUT); cv.rect(3, 6, 10, 2, (226, 196, 132)); cv.hline(3, 6, 10, (250, 228, 172))
    cv.rect(2, 9, 12, 5, OUT); cv.rect(3, 10, 10, 3, (210, 176, 112))
    cv.hline(3, 10, 10, (240, 214, 154)); cv.hline(3, 12, 10, (150, 116, 70))
    for x in (5, 9, 12): cv.vline(x, 10, 3, (170, 136, 82))
    cv.rect(6, 3, 4, 2, OUT); cv.px(8, 2, (226, 196, 132))
    out["icon_steamer"] = cv
    # 烤箱
    cv = Cv(16, 16)
    cv.rect(2, 3, 12, 11, OUT); cv.rect(3, 4, 10, 9, (196, 188, 176))
    cv.rect(4, 6, 8, 5, OUT); cv.rect(5, 7, 6, 3, (96, 142, 158)); cv.px(6, 7, (212, 238, 244))
    cv.px(11, 4, (120, 100, 90)); cv.px(4, 4, RED)
    out["icon_oven"] = cv
    # 搅拌机
    cv = Cv(16, 16)
    cv.rect(4, 2, 8, 9, OUT); cv.rect(5, 3, 6, 7, (212, 235, 240))
    cv.rect(6, 6, 4, 4, (244, 184, 196))
    cv.rect(3, 11, 10, 4, OUT); cv.rect(4, 12, 8, 2, METAL[1]); cv.px(6, 12, METAL[0])
    cv.px(9, 3, OUT); cv.px(8, 3, OUT)
    out["icon_mixer"] = cv
    # 鱼竿
    cv = Cv(16, 16)
    _line(cv, 2, 14, 11, 3, OUT, 2); _line(cv, 2, 13, 10, 4, WOOD[2])
    cv.px(11, 3, METAL[1]); cv.px(12, 3, METAL[1])
    _line(cv, 12, 4, 12, 12, (205, 228, 236))
    cv.px(12, 12, RED); cv.px(12, 13, OUT)
    out["icon_rod"] = cv
    return out


def build_cursed():
    out = {}
    # 诅咒的锄头
    cv = Cv(16, 16)
    _line(cv, 3, 12, 9, 6, OUT, 3); _line(cv, 3, 12, 9, 6, hexc("#5a3f5f"))
    cv.rect(9, 1, 5, 3, OUT); cv.rect(10, 2, 4, 1, hexc("#a07ab0")); cv.rect(12, 3, 3, 4, OUT); cv.rect(12, 3, 2, 3, hexc("#c8a2d8")); cv.px(13, 6, hexc("#7a5a90"))
    out["cursed_hoe"] = cv
    # 诅咒的斧头
    cv = Cv(16, 16)
    _line(cv, 3, 13, 10, 5, OUT, 3); _line(cv, 3, 13, 10, 5, hexc("#5a3f5f"))
    cv.rect(9, 2, 3, 7, OUT); cv.rect(11, 1, 4, 3, OUT); cv.rect(11, 2, 3, 1, hexc("#c8a2d8")); cv.rect(10, 3, 2, 5, hexc("#a07ab0")); cv.px(10, 4, hexc("#d8c2e8")); cv.px(11, 7, hexc("#7a5a90"))
    out["cursed_axe"] = cv
    # 诅咒的锤子
    cv = Cv(16, 16)
    _line(cv, 4, 13, 9, 8, OUT, 3); _line(cv, 4, 13, 9, 8, hexc("#5a3f5f"))
    cv.rect(7, 2, 8, 5, OUT); cv.rect(8, 3, 6, 3, hexc("#a07ab0")); cv.hline(8, 3, 6, hexc("#d8c2e8")); cv.hline(8, 5, 5, hexc("#7a5a90")); cv.px(9, 4, hexc("#7a5a90"))
    out["cursed_hammer"] = cv
    # 诅咒的镰刀
    cv = Cv(16, 16)
    _line(cv, 3, 13, 8, 8, OUT, 3); _line(cv, 3, 13, 8, 8, hexc("#5a3f5f"))
    for (x, y) in [(8, 8), (9, 5), (11, 3), (14, 3), (13, 5), (12, 5), (11, 5), (10, 7)]:
        cv.px(x, y, OUT); cv.px(x, y + 1, OUT); cv.px(x - 1, y, OUT)
    for (x, y) in [(8, 8), (9, 5), (11, 3), (14, 3), (13, 5), (12, 5), (11, 5), (10, 7)]:
        cv.px(x, y, hexc("#c8a2d8")); cv.px(x, y + 1, hexc("#a07ab0")) if y < 6 else None
    cv.px(13, 3, hexc("#e8d8f4")); cv.px(12, 4, hexc("#a07ab0"))
    out["cursed_sickle"] = cv
    return out


def build_treasures():
    out = {}
    # 蓝色羽毛
    cv = Cv(16, 16)
    for i in range(10):
        x = 5 + i // 2; y = 13 - i
        cv.px(x, y, hexc("#5b8fd0")); cv.px(x + 1, y, hexc("#8fc0f0")); cv.px(x + 2, y, hexc("#cfe6ff"))
        if i % 3 == 0: cv.px(x + 1, y, hexc("#3f6fa8"))
    _line(cv, 3, 14, 10, 6, hexc("#3f5a8a"))
    ua.auto_outline(cv, OUT)
    out["blue_feather"] = cv
    # 花祭缎带
    cv = Cv(16, 16)
    cv.ellipse(5, 7, 3.4, 2.4, RED); cv.ellipse(11, 7, 3.4, 2.4, RED)
    cv.ellipse(5, 7, 2.0, 1.2, RED_HI); cv.ellipse(11, 7, 2.0, 1.2, RED_HI)
    cv.rect(7, 6, 2, 3, GOLD); cv.rect(5, 10, 2, 4, RED); cv.rect(9, 10, 2, 4, RED_HI)
    ua.auto_outline(cv, OUT)
    out["treasure_ribbon"] = cv
    # 垂钓会徽章
    cv = Cv(16, 16)
    cv.rect(5, 2, 6, 4, hexc("#3f7fa8")); cv.rect(7, 2, 2, 4, hexc("#8fd0e0"))
    cv.ellipse(8, 10, 5, 5, GOLD_D); cv.ellipse(8, 10, 4, 4, GOLD); cv.ellipse(8, 10, 2, 2, hexc("#3f7fa8"))
    cv.px(7, 9, WHITE); cv.px(8, 9, WHITE)
    ua.auto_outline(cv, OUT)
    out["treasure_medal"] = cv
    # 秋收金穗
    cv = Cv(16, 16)
    for i in range(4):
        x = 4 + i * 3
        cv.vline(x + 1, 8, 7, GOLD_D)
        cv.ellipse(x + 1, 5, 1.8, 3.2, GOLD); cv.px(x, 3, hexc("#fff2b0")); cv.px(x + 2, 7, GOLD_D)
    cv.hline(4, 12, 9, hexc("#b8872e")); cv.hline(4, 13, 9, hexc("#8a6222"))
    ua.auto_outline(cv, OUT)
    out["treasure_sheaf"] = cv
    # 星夜灯
    cv = Cv(16, 16)
    cv.rect(7, 2, 2, 2, hexc("#c9973a")); cv.rect(4, 4, 8, 9, OUT); cv.rect(5, 5, 6, 7, hexc("#ffe27a"))
    cv.rect(6, 6, 4, 5, hexc("#fff6c0")); cv.px(8, 4, hexc("#c9973a")); cv.rect(6, 13, 4, 2, hexc("#a0702a"))
    cv.px(5, 9, hexc("#f2a94c")); cv.px(11, 8, hexc("#f2a94c"))
    for (x, y) in [(2, 3), (13, 4), (3, 11), (13, 11)]: cv.px(x, y, WHITE)
    ua.auto_outline(cv, OUT)
    out["treasure_starlamp"] = cv
    # 河童贝壳
    cv = Cv(16, 16)
    cv.ellipse(8, 9, 5.2, 4.2, hexc("#4f9a78")); cv.ellipse(8, 8, 3.8, 2.8, hexc("#8fd0b0"))
    for i in range(5):
        cv.px(4 + i * 2, 10 - (i % 2), hexc("#3a7a5c"))
    cv.rect(6, 12, 4, 2, hexc("#3a7a5c")); cv.px(7, 5, WHITE)
    ua.auto_outline(cv, OUT)
    out["treasure_kappa"] = cv
    # 女神之泪
    cv = Cv(16, 16)
    for i, w in enumerate([2, 3, 4, 4, 6, 6, 6, 4, 4, 2]):
        cv.rect(8 - w // 2, 2 + i, w, 1, hexc("#8fd0e0"))
    cv.rect(6, 5, 2, 4, hexc("#d8f3fa")); cv.px(10, 9, hexc("#57a0c4")); cv.px(7, 4, WHITE)
    ua.auto_outline(cv, OUT)
    out["treasure_goddess"] = cv
    return out


# =====================================================================
# 5. 矿洞 / 女神 / 河童
# =====================================================================
def _mine_ladder(down=True):
    cv = Cv(16, 28)
    cv.ellipse(8, 15, 7, 12, STONE[0])
    cv.ellipse(8, 16, 5, 10, INK if down else STONE_D)
    for y in range(11, 27, 4):
        cv.hline(5, y, 6, WOOD[3] if down else WOOD[2])
    cv.vline(4, 8, 19, WOOD[2]); cv.vline(11, 8, 19, WOOD[2])
    cv.hline(4, 8, 8, WOOD[3])
    if down:
        cv.px(8, 21, GOLD); cv.px(7, 22, GOLD); cv.px(9, 22, GOLD); cv.px(8, 23, GOLD)
    else:
        cv.px(8, 5, WHITE); cv.px(7, 6, WHITE); cv.px(9, 6, WHITE); cv.px(8, 7, WHITE)
    return cv


def _mine_rock_sized(k=1):
    """矿洞矿石（v0.9.0）：4 档大小 16/20/24/28px，与铜/银/金/秘银锤一一对应。k = 1..4"""
    n = (16, 20, 24, 28)[k - 1]
    cv = Cv(n, n)
    cx = n / 2.0
    rx = n * 0.35
    ry = rx * 0.62
    cy = n - 2.2 - ry            # 岩体椭圆中心（底部留 1px 给描边）
    cv.ellipse(cx, cy, rx, ry, STONE[1])
    cv.rect(int(round(cx - rx + 1.2)), int(round(cy)), int(round(2 * rx - 2.4)), int(round(ry)) + 1, STONE[1])
    # 受光面高光 + 右下暗面
    cv.ellipse(cx - rx * 0.34, cy - ry * 0.45, rx * 0.40, ry * 0.38, STONE[2])
    cv.ellipse(cx + rx * 0.46, cy + ry * 0.42, rx * 0.38, ry * 0.42, STONE[0])
    # 右下散落的小碎石
    sx = int(round(cx + rx * 0.86)); sy = n - 4
    cv.rect(sx, sy, max(2, n // 7), 2, STONE[0])
    cv.px(sx, sy, STONE[2])
    # 矿脉亮点（金 / 铜 / 银）；越大矿石矿脉越密、越多
    veins = [(-0.36, -0.45, GOLD), (-0.18, -0.45, hexc("#fff2b0")), (0.20, 0.05, (200, 140, 90)),
             (0.52, -0.42, (210, 230, 240)), (-0.68, 0.05, (200, 140, 90))]
    if k >= 2:
        veins += [(0.05, -0.62, hexc("#fff2b0")), (0.68, 0.22, GOLD)]
    if k >= 3:
        veins += [(-0.52, -0.62, (210, 230, 240)), (0.32, 0.42, GOLD)]
    if k >= 4:
        veins += [(-0.32, 0.42, GOLD), (0.48, -0.68, hexc("#fff2b0")), (-0.80, -0.30, (210, 230, 240))]
    for fx, fy, col in veins:
        cv.px(int(round(cx + fx * rx)), int(round(cy + fy * ry)), col)
    ua.auto_outline(cv, OUT)
    return cv


def _mine_rock():
    return _mine_rock_sized(1)


def _mine_fall():
    cv = Cv(12, 12)
    cv.ellipse(6, 7, 4.4, 3.4, STONE[1])
    cv.ellipse(5, 6, 1.4, 1.0, STONE[2])
    cv.rect(7, 8, 2, 2, STONE[0])
    ua.auto_outline(cv, OUT)
    return cv


def _mine_entrance():
    cv = Cv(56, 52)
    ua.soft_shadow(cv, 28, 49, 26, 3.0, 60, y0=46)
    cv.ellipse(28, 38, 26, 18, STONE[1])
    cv.rect(2, 34, 52, 16, STONE[1])
    cv.ellipse(17, 30, 11, 11, STONE[2])
    cv.ellipse(42, 36, 9, 13, STONE[0])
    # 岩石裂纹
    for (x, y) in [(8, 28), (10, 30), (11, 32), (45, 20), (43, 23), (48, 28), (47, 30)]:
        cv.px(x, y, STONE_D)
    # 洞口
    cv.ellipse(28, 39, 12, 14, INK); cv.rect(16, 37, 24, 15, INK)
    # 木支架
    cv.rect(12, 23, 4, 29, OUT); cv.rect(13, 24, 2, 28, WOOD[2])
    cv.rect(40, 23, 4, 29, OUT); cv.rect(41, 24, 2, 28, WOOD[1])
    cv.rect(11, 21, 34, 4, OUT); cv.rect(12, 22, 32, 2, WOOD[2])
    cv.px(14, 26, WOOD[3]); cv.px(42, 26, WOOD[3])
    # 灯
    cv.rect(26, 15, 4, 5, OUT); cv.rect(27, 16, 2, 3, hexc("#ffe27a")); cv.px(27, 16, WHITE)
    cv.px(27, 20, GOLD_D); cv.px(28, 20, GOLD_D)
    ua.auto_outline(cv, OUT)
    return cv


def _goddess_shrine():
    cv = Cv(32, 32)
    cv.ellipse(16, 25, 14, 5, WATER[1])
    cv.ellipse(16, 24, 11, 3.6, WATER[2])
    cv.rect(11, 17, 10, 9, OUT); cv.rect(12, 18, 8, 7, STONE[1])
    cv.rect(12, 18, 8, 1, STONE[2]); cv.rect(15, 21, 2, 3, STONE[0])
    # 女神像
    cv.ellipse(16, 10, 4.2, 6.2, (214, 236, 240))
    cv.ellipse(16, 5, 3.0, 3.0, (238, 248, 250))
    cv.rect(12, 4, 2, 6, (80, 130, 160)); cv.rect(18, 4, 2, 6, (80, 130, 160))
    cv.px(15, 5, INK); cv.px(17, 5, INK); cv.hline(15, 7, 2, (150, 120, 130))
    cv.rect(16, 12, 2, 5, (160, 206, 220))
    cv.px(12, 12, (238, 248, 250)); cv.px(20, 12, (238, 248, 250))
    for (x, y) in [(3, 5), (6, 2), (26, 4), (28, 10), (4, 15), (25, 17)]:
        cv.px(x, y, WHITE); cv.px(x + 1, y, hexc("#8fd0e0"))
    ua.auto_outline(cv, OUT)
    return cv


def _kappa_spot():
    cv = Cv(30, 18)
    for (x0, w, y) in [(2, 26, 13), (5, 20, 15), (8, 14, 17), (9, 12, 6), (12, 6, 4)]:
        cv.hline(x0, y, w, WATER[3])
        cv.hline(x0 + 2, y + 1, max(0, w - 4), WATER[2])
    # 河童的小脑袋
    cv.ellipse(15, 9, 4.6, 4.0, hexc("#3a7a5c"))
    cv.ellipse(15, 10, 3.4, 2.8, hexc("#7abf8c"))
    cv.px(13, 9, INK); cv.px(17, 9, INK); cv.px(13, 10, WHITE); cv.px(17, 10, WHITE)
    cv.hline(14, 11, 3, hexc("#2f5a45"))
    cv.ellipse(15, 6, 3.0, 1.4, GRASS[3]); cv.px(15, 5, GRASS[4]); cv.px(13, 5, GRASS[2])
    ua.auto_outline(cv, OUT)
    return cv


# =====================================================================
# 6. 小矮人 / 孩子 / 告示牌 / 节日彩旗
# =====================================================================
def _dwarf(hat, beard, coat, coat2, skin=(242, 199, 158)):
    cv = Cv(16, 24)
    # 帽子
    cv.rect(4, 1, 8, 2, hat)
    cv.rect(3, 3, 10, 2, hat)
    cv.rect(2, 5, 12, 1, ua.mix(hat, OUT, 0.35))
    cv.rect(5, 2, 2, 1, ua.mix(hat, (255, 255, 255), 0.4))
    # 脸
    cv.rect(4, 6, 8, 5, skin)
    cv.px(5, 8, INK); cv.px(10, 8, INK)
    cv.px(5, 9, INK); cv.px(10, 9, INK)
    cv.rect(7, 9, 2, 1, ua.mix(skin, OUT, 0.3))
    # 胡子
    cv.rect(4, 10, 8, 4, beard)
    cv.px(4, 14, beard); cv.px(5, 15, beard); cv.px(10, 14, beard); cv.px(11, 15, beard); cv.rect(6, 14, 4, 2, beard)
    # 身子
    cv.rect(3, 15, 10, 5, coat)
    cv.rect(3, 15, 10, 1, ua.mix(coat, (255, 255, 255), 0.25))
    cv.rect(2, 16, 2, 4, coat2); cv.rect(12, 16, 2, 4, coat2)
    cv.rect(7, 15, 2, 5, coat2)
    cv.px(7, 17, GOLD)
    # 腿脚
    cv.rect(4, 20, 3, 3, coat2); cv.rect(9, 20, 3, 3, coat2)
    cv.rect(3, 23, 4, 1, OUT2); cv.rect(9, 23, 4, 1, OUT2)
    ua.auto_outline(cv, OUT)
    return cv


def _kid():
    cv = Cv(16, 24)
    cv.rect(4, 2, 8, 3, (110, 74, 44))
    cv.rect(4, 5, 8, 5, (246, 208, 172))
    cv.px(5, 7, INK); cv.px(10, 7, INK); cv.px(5, 8, INK); cv.px(10, 8, INK)
    cv.rect(7, 8, 2, 1, (217, 139, 124))
    cv.rect(4, 10, 8, 6, (250, 243, 220))
    cv.rect(3, 11, 2, 4, (162, 183, 212)); cv.rect(11, 11, 2, 4, (162, 183, 212))
    cv.rect(5, 16, 2, 5, (78, 110, 160)); cv.rect(9, 16, 2, 5, (78, 110, 160))
    cv.rect(4, 21, 3, 2, (74, 52, 40)); cv.rect(9, 21, 3, 2, (74, 52, 40))
    ua.auto_outline(cv, OUT)
    return cv


def _dwarf_board():
    cv = Cv(32, 30)
    cv.rect(3, 8, 2, 21, OUT); cv.rect(4, 9, 1, 19, WOOD[2])
    cv.rect(27, 8, 2, 21, OUT); cv.rect(28, 9, 1, 19, WOOD[1])
    cv.rect(2, 4, 28, 14, OUT); cv.rect(3, 5, 26, 12, WOOD[2]); cv.hline(3, 5, 26, WOOD[3])
    cv.rect(5, 7, 7, 8, WHITE); cv.hline(6, 9, 5, (150, 130, 110)); cv.hline(6, 11, 4, (150, 130, 110))
    cv.rect(14, 7, 6, 5, (255, 238, 180)); cv.px(16, 9, RED); cv.px(17, 9, RED)
    cv.rect(22, 7, 5, 8, WHITE); cv.hline(23, 9, 3, (150, 130, 110)); cv.hline(23, 11, 3, (150, 130, 110))
    cv.px(13, 6, RED); cv.px(21, 6, hexc("#3f7fa8"))
    ua.auto_outline(cv, OUT)
    return cv


def _fest_banner():
    cv = Cv(72, 28)
    # 两根木柱
    for x in (1, 68):
        cv.rect(x, 1, 3, 26, OUT); cv.rect(x + 1, 2, 1, 24, WOOD[2])
    # 挂绳（下垂的弧）
    for x in range(4, 68):
        y = 5 + int(round(3 * math.sin(math.pi * (x - 4) / 64)))
        cv.px(x, y, OUT2)
    # 三角形彩旗
    cols = [RED, GOLD, GRASS[3], WATER[2], hexc(P["flower"][2]), hexc("#8f89c4")]
    for i in range(8):
        x0 = 5 + i * 8
        ty = 6 + int(round(3 * math.sin(math.pi * (x0 + 2 - 4) / 64)))
        col = cols[i % len(cols)]
        for k in range(6):
            w = 6 - k
            if w <= 0: break
            cv.hline(x0 + (6 - w) // 2, ty + k, w, col)
            cv.px(x0 + (6 - w) // 2, ty + k, ua.mix(col, (255, 255, 255), 0.3))
    ua.auto_outline(cv, OUT)
    return cv


# =====================================================================
# 7. 组装
# =====================================================================
def build_all():
    out = {}
    for k, cv in build_dishes().items():
        out[k] = cv
    for k, cv in build_utensils().items():
        out[k] = cv
    for k, cv in build_cursed().items():
        out[k] = cv
    for k, cv in build_treasures().items():
        out[k] = cv
    for fid, (body, light, accent, shape) in FISH_STYLE.items():
        out[fid] = _fish(body, light, accent, shape)
    out["ore_copper"] = _ore((196, 118, 62), (240, 166, 104))
    out["ore_iron"] = _ore((122, 116, 108), (176, 170, 158))
    out["ore_silver"] = _ore((204, 216, 224), (250, 252, 255))
    out["ore_gold"] = _ore((232, 196, 70), (255, 240, 150))
    out["ore_mithril"] = _ore((142, 216, 206), (216, 250, 244))
    out["gem_diamond"] = _gem((176, 226, 240), (244, 252, 255), (112, 170, 206))
    out["gem_ruby"] = _gem((222, 84, 86), (250, 160, 158), (150, 44, 58))
    out["gem_emerald"] = _gem((90, 180, 120), (178, 232, 190), (44, 118, 76))

    out["mine_up"] = _mine_ladder(False)
    out["mine_down"] = _mine_ladder(True)
    out["mine_rock"] = _mine_rock_sized(1)
    out["mine_rock2"] = _mine_rock_sized(2)
    out["mine_rock3"] = _mine_rock_sized(3)
    out["mine_rock4"] = _mine_rock_sized(4)
    out["mine_fall"] = _mine_fall()
    out["mine_entrance"] = _mine_entrance()
    out["goddess_shrine"] = _goddess_shrine()
    out["kappa_spot"] = _kappa_spot()

    # 小矮人七兄弟：各自的帽子 / 胡子 / 衣服配色
    dwarfs = [
        ((138, 128, 116), (214, 208, 190), (122, 98, 72), (86, 64, 46)),
        ((78, 143, 66), (226, 224, 204), (86, 116, 72), (58, 84, 52)),
        ((103, 169, 74), (238, 224, 190), (98, 132, 90), (66, 96, 60)),
        ((208, 86, 66), (236, 214, 196), (160, 86, 62), (112, 58, 44)),
        ((88, 156, 196), (222, 230, 232), (88, 124, 150), (58, 88, 112)),
        ((232, 201, 106), (246, 232, 194), (156, 124, 74), (108, 84, 50)),
        ((143, 137, 196), (228, 222, 238), (112, 102, 148), (74, 66, 108)),
    ]
    for i, (hat, beard, coat, coat2) in enumerate(dwarfs):
        out[f"dwarf_{i}"] = _dwarf(hat, beard, coat, coat2)
    out["npc_kid"] = _kid()
    out["dwarf_board"] = _dwarf_board()
    out["fest_banner"] = _fest_banner()
    out["dwarf_hut"] = ub.draw_shop(
        ["#5a5a3a", "#6f7048", "#8a8c58", "#a6a96c", "#c5c98c"],
        ["#cbb78f", "#e6d5ac", "#f7ecd0", "#fff9e8"],
        "矮人屋", awning=((110, 86, 60), (250, 240, 214)), symbol="cup",
        chimney=True, prop="woodpile", finial=0, church=False, doormat=None,
    )
    return out
