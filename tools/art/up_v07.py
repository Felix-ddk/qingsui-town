# -*- coding: utf-8 -*-
"""青穗小镇 v0.7 新素材：狗窝 / 呼叫铃 / 储物箱 / 矿洞泥土地面 / 新作物 / 鱼饵 / 采集物。"""
from pxlib import Cv, PAL_A, hexc

P = PAL_A
OUT = hexc(P["out"])
WOOD = [hexc(c) for c in P["wood"]]
ROOF = [hexc(c) for c in P["roof"]]
LEAF = [hexc(c) for c in P["leaf"]]
DIRT = [hexc(c) for c in P["dirt"]]
SOIL = [hexc(c) for c in P["soil"]]
LF_D = hexc(P["leaf_d"])
GOLD = hexc(P["misc"]["gold"])
GOLD_D = hexc(P["misc"]["gold_d"])
RED = hexc(P["misc"]["red"])
RED_HI = hexc(P["misc"]["red_hi"])
WATER = [hexc(c) for c in P["water"]]


def _leaf(cv, x, y, col, hi=None):
    cv.ellipse(x, y, 2.6, 1.6, LF_D)
    cv.ellipse(x, y, 2.0, 1.1, col)
    if hi:
        cv.px(x - 1, y - 1, hi)


# =====================================================================
# 农场设施
# =====================================================================
def doghouse():
    cv = Cv(40, 38)
    cv.ellipse(20, 35, 17, 3, (35, 26, 18), 80)
    # 屋身
    cv.rect(8, 17, 24, 19, OUT)
    cv.rect(9, 18, 22, 17, (214, 177, 118))
    cv.hline(9, 18, 22, (244, 215, 160))
    cv.vline(9, 18, 17, (236, 202, 142))
    cv.hline(9, 34, 22, WOOD[0])
    # 屋顶（三角 + 瓦片叠层）
    for i in range(16):
        half = 3 + i * 1.05
        x0 = int(round(20 - half)); x1 = int(round(20 + half))
        cv.hline(x0, 4 + i, x1 - x0 + 1, OUT if i in (0, 15) else ROOF[2])
    for j in range(1, 4):
        yy = 4 + j * 4
        half = 3 + (j * 4) * 1.05
        cv.hline(int(20 - half) + 1, yy, int(half * 2) - 1, ROOF[1])
        cv.hline(int(20 - half) + 3, yy - 1, max(2, int(half * 2) - 8), ROOF[3])
    cv.rect(3, 17, 34, 3, OUT)
    cv.rect(4, 18, 32, 1, ROOF[4])
    cv.rect(18, 2, 4, 3, OUT); cv.px(19, 2, ROOF[3]); cv.px(20, 2, ROOF[3])
    # 拱形门洞
    cv.ellipse(20, 27, 6, 7, OUT); cv.rect(14, 27, 12, 8, OUT)
    cv.ellipse(20, 28, 4.4, 5.4, (70, 43, 31)); cv.rect(16, 28, 8, 6, (70, 43, 31))
    cv.rect(15, 23, 10, 2, WOOD[2]); cv.hline(16, 22, 8, WOOD[3])
    # 小爪印门牌
    cv.rect(18, 15, 5, 5, OUT); cv.rect(19, 16, 3, 3, (250, 236, 200))
    cv.px(20, 17, WOOD[2]); cv.px(19, 16, WOOD[1])
    return cv


def dog_bell():
    cv = Cv(16, 24)
    cv.ellipse(8, 22, 6, 1.6, (35, 26, 18), 80)
    # 立柱和横杆
    cv.rect(2, 2, 4, 21, OUT)
    cv.rect(3, 3, 2, 19, WOOD[2]); cv.vline(3, 3, 19, WOOD[3])
    cv.rect(1, 23, 9, 2, OUT) if False else None
    cv.rect(1, 22, 10, 2, OUT); cv.rect(2, 22, 8, 1, WOOD[1])
    cv.rect(3, 3, 11, 3, OUT); cv.rect(4, 4, 9, 1, WOOD[2]); cv.hline(4, 5, 9, WOOD[0])
    # 挂绳
    cv.vline(9, 6, 3, WOOD[0])
    # 黄铜铃铛
    cv.ellipse(9, 14, 5, 5, OUT); cv.ellipse(9, 14, 4, 4, GOLD)
    cv.rect(4, 14, 10, 4, GOLD); cv.rect(5, 18, 8, 2, GOLD_D)
    cv.hline(5, 15, 8, GOLD_D); cv.px(6, 12, (255, 246, 191)); cv.px(7, 11, (255, 246, 191))
    cv.rect(9, 19, 2, 2, OUT); cv.px(9, 20, GOLD_D)
    return cv


def chest():
    cv = Cv(34, 30)
    cv.ellipse(17, 27, 15, 2.4, (35, 26, 18), 80)
    # 箱盖
    cv.rect(1, 2, 32, 11, OUT)
    cv.rect(2, 3, 30, 9, WOOD[2])
    cv.hline(2, 3, 30, WOOD[3]); cv.hline(2, 11, 30, WOOD[0])
    cv.vline(2, 5, 7, WOOD[1])
    for x in (10, 23):
        cv.vline(x, 4, 8, WOOD[0]); cv.vline(x + 1, 4, 8, WOOD[1])
    # 箱身
    cv.rect(2, 13, 30, 15, OUT)
    cv.rect(3, 14, 28, 13, WOOD[1])
    cv.hline(3, 14, 28, WOOD[2]); cv.hline(3, 26, 28, WOOD[0])
    cv.vline(3, 15, 11, WOOD[3]);
    cv.hline(5, 21, 24, WOOD[0]); cv.hline(5, 22, 24, WOOD[2])
    for x in (7, 25):
        cv.rect(x, 14, 3, 13, OUT); cv.vline(x + 1, 14, 12, (176, 184, 196))
        cv.px(x + 1, 16, (240, 244, 248))
    # 金色锁扣
    cv.rect(14, 12, 7, 9, OUT); cv.rect(15, 13, 5, 7, GOLD_D); cv.rect(16, 14, 3, 4, GOLD)
    cv.px(17, 16, OUT); cv.px(17, 17, OUT); cv.px(17, 18, OUT)
    cv.rect(5, 26, 4, 3, OUT); cv.rect(25, 26, 4, 3, OUT)
    return cv


# =====================================================================
# 矿洞地面（泥土/沙土，16×16 无缝图块 ×3）
# =====================================================================
def mine_floor(variant: int):
    cv = Cv(16, 16)
    base = [(126, 97, 68), (120, 91, 63), (132, 102, 71)][variant]
    cv.rect(0, 0, 16, 16, base)
    # 低对比大色块，避免满屏噪点
    dark, light, stone_d, stone_l = (105, 80, 56), (146, 114, 82), (85, 68, 52), (168, 145, 112)
    if variant == 0:
        cv.rect(2, 3, 5, 3, dark); cv.rect(10, 9, 4, 4, dark)
        cv.rect(6, 2, 3, 2, light); cv.rect(12, 4, 2, 3, light)
        cv.ellipse(5, 11, 2.2, 1.4, stone_d); cv.ellipse(5, 10, 1.4, .8, stone_l)
        cv.px(11, 13, stone_d); cv.px(12, 13, stone_d)
    elif variant == 1:
        cv.rect(0, 1, 5, 2, dark); cv.rect(9, 12, 6, 3, dark)
        cv.rect(11, 3, 4, 2, light)
        for x, y in ((4, 5), (5, 6), (6, 7), (7, 8), (8, 10), (9, 11), (11, 13)):
            cv.px(x, y, (98, 75, 52))
        cv.ellipse(12, 14, 1.8, 1.1, stone_d); cv.px(11, 13, stone_l)
        cv.px(2, 12, stone_d); cv.px(3, 13, stone_l)
    else:
        cv.rect(3, 1, 4, 3, dark); cv.rect(11, 7, 5, 4, dark)
        cv.rect(2, 10, 3, 2, light)
        cv.ellipse(8, 13, 2.2, 1.2, stone_d); cv.ellipse(7, 12, 1.2, .7, stone_l)
        cv.px(8, 4, stone_d); cv.px(9, 4, stone_d); cv.px(9, 5, stone_l)
    return cv


# =====================================================================
# 通用物品图标
# =====================================================================
def bait():
    cv = Cv(16, 16)
    cv.ellipse(8, 14, 6, 1.5, (35, 26, 18), 80)
    # 圆罐
    cv.rect(3, 4, 10, 10, OUT); cv.rrect(4, 5, 8, 8, 2, (229, 202, 146))
    cv.rect(4, 5, 8, 3, RED); cv.hline(4, 5, 8, RED_HI)
    cv.hline(5, 11, 6, (176, 136, 84))
    cv.rect(2, 3, 12, 2, OUT); cv.rect(3, 3, 10, 1, (223, 210, 184))
    # 罐里探出的蚯蚓
    for x, y in [(6, 9), (7, 8), (8, 8), (9, 9), (10, 10), (9, 11), (8, 12)]:
        cv.px(x, y, (180, 112, 98)); cv.px(x, y + 1, (122, 74, 68))
    cv.px(6, 8, (240, 180, 158)); cv.px(10, 10, (240, 180, 158))
    cv.px(7, 6, (255, 250, 224)); cv.px(8, 6, (255, 250, 224))
    return cv


def forage_berry():
    cv = Cv(16, 16)
    for x, y, col, hi in [(6, 8, (172, 56, 86), (236, 132, 156)), (10, 8, (150, 44, 86), (222, 112, 144)),
                           (8, 11, (188, 62, 82), (248, 152, 158)), (11, 12, (140, 44, 92), (208, 110, 150))]:
        cv.ellipse(x, y, 2.7, 2.7, OUT); cv.ellipse(x, y, 2.0, 2.0, col)
        cv.px(x - 1, y - 1, hi); cv.px(x, y - 2, hi)
    cv.vline(8, 3, 5, LF_D)
    _leaf(cv, 5, 4, LEAF[3], LEAF[4]); _leaf(cv, 11, 4, LEAF[2], LEAF[4])
    return cv


def forage_herb():
    cv = Cv(16, 16)
    cv.vline(8, 6, 9, LF_D)
    for dx, dy, col in [(-3, 1, LEAF[2]), (3, 0, LEAF[3]), (-2, 6, LEAF[1]), (2, 6, LEAF[2])]:
        cv.vline(8, 9, 4, LF_D)
        cv.ellipse(8 + dx, 8 + dy, 3.0, 1.7, LF_D)
        cv.ellipse(8 + dx, 8 + dy, 2.3, 1.2, col)
        cv.px(8 + dx - 1, 7 + dy, LEAF[4])
    cv.rect(6, 5, 5, 6, (126, 84, 52))
    cv.rect(6, 9, 5, 2, (213, 176, 110)); cv.vline(8, 9, 2, (143, 95, 55))
    return cv


def forage_mushroom():
    cv = Cv(16, 16)
    cv.ellipse(8, 14, 5, 1.5, (35, 26, 18), 80)
    cv.rect(6, 7, 4, 7, OUT); cv.rect(7, 7, 2, 6, (238, 220, 185))
    cv.hline(7, 12, 2, (190, 164, 128))
    cv.ellipse(8, 6, 6.2, 4.6, OUT); cv.ellipse(8, 6, 5.3, 3.8, (172, 102, 62))
    cv.ellipse(8, 5, 4.7, 2.7, (206, 130, 78))
    for x, y in [(5, 5), (9, 3), (11, 6), (7, 7)]:
        cv.px(x, y, (248, 228, 184)); cv.px(x + 1, y, (248, 228, 184))
    cv.hline(4, 9, 8, OFFSET := (115, 72, 44))
    return cv


def forage_shell():
    cv = Cv(16, 16)
    cv.ellipse(8, 14, 6, 1.4, (35, 26, 18), 80)
    cv.ellipse(8, 9, 6, 5.5, OUT)
    cv.ellipse(8, 10, 5.3, 4.4, (238, 184, 166))
    cv.ellipse(8, 11, 4.7, 3.2, (250, 218, 196))
    for x in (4, 6, 8, 10, 12):
        cv.vline(x, 7 + abs(8 - x) // 2, 6 - abs(8 - x) // 2, (211, 146, 138))
    cv.px(5, 7, (255, 244, 222)); cv.px(6, 6, (255, 244, 222))
    cv.rect(5, 12, 6, 2, (214, 142, 132)); cv.hline(5, 13, 6, (170, 104, 104))
    cv.hline(2, 13, 12, OUT) if False else None
    return cv


def forage_seaweed():
    cv = Cv(16, 16)
    cols = [(54, 122, 86), (87, 158, 104), (120, 186, 122)]
    for x0, phase, col in [(4, 0, cols[0]), (7, 1, cols[1]), (10, 2, cols[0]), (12, 3, cols[2])]:
        for y in range(3, 15):
            x = x0 + (1 if ((y + phase) // 3) % 2 else -1)
            cv.px(x, y, OUT); cv.px(x + 1, y, col)
            if y % 4 == 1:
                cv.px(x + 2, y, cols[2]); cv.px(x + 2, y - 1, col)
    cv.hline(3, 14, 10, (73, 102, 65))
    return cv


def fruit_apple():
    cv = Cv(16, 16)
    cv.ellipse(8, 14, 5, 1.5, (35, 26, 18), 80)
    cv.ellipse(8, 9, 5.6, 5.0, OUT); cv.ellipse(8, 9, 4.9, 4.3, RED)
    cv.ellipse(6.5, 8, 2.2, 2.7, RED_HI)
    cv.px(5, 6, (255, 226, 194)); cv.px(5, 7, (255, 226, 194)); cv.px(6, 5, (255, 226, 194))
    cv.ellipse(10.5, 11, 1.4, 2.0, (172, 45, 43))
    cv.vline(8, 2, 4, WOOD[0]); cv.px(9, 2, WOOD[2])
    _leaf(cv, 11, 3, LEAF[3], LEAF[4])
    return cv


def fruit_peach():
    cv = Cv(16, 16)
    cv.ellipse(8, 14, 5, 1.5, (35, 26, 18), 80)
    cv.ellipse(8, 9, 5.6, 5.2, OUT); cv.ellipse(8, 9, 4.8, 4.4, (240, 142, 128))
    cv.ellipse(6.4, 7.6, 2.4, 2.6, (255, 196, 158))
    cv.px(5, 6, (255, 236, 198));
    cv.vline(8, 4, 8, (206, 96, 102))
    cv.vline(10, 10, 3, (206, 96, 102))
    cv.vline(8, 2, 3, WOOD[0]); _leaf(cv, 11, 3, LEAF[3], LEAF[4]); _leaf(cv, 5, 4, LEAF[2])
    return cv


def fruit_pear():
    cv = Cv(16, 16)
    cv.ellipse(8, 14, 5, 1.5, (35, 26, 18), 80)
    cv.ellipse(8, 11, 4.5, 4.2, OUT); cv.ellipse(8, 7, 3.2, 3.4, OUT)
    cv.ellipse(8, 11, 3.8, 3.5, (202, 202, 100)); cv.ellipse(8, 7, 2.5, 2.7, (224, 218, 126))
    cv.ellipse(6.7, 8, 1.4, 2.2, (246, 238, 170))
    cv.px(6, 6, (255, 252, 204))
    cv.vline(8, 2, 4, WOOD[0]); _leaf(cv, 11, 3, LEAF[3], LEAF[4])
    return cv


def honey():
    cv = Cv(16, 16)
    cv.ellipse(8, 14, 6, 1.4, (35, 26, 18), 80)
    cv.rrect(3, 4, 10, 11, 3, OUT)
    cv.rrect(4, 5, 8, 9, 2, (242, 184, 54))
    cv.vline(4, 7, 6, (255, 230, 130)); cv.hline(5, 5, 6, (255, 240, 166))
    cv.hline(5, 12, 6, (196, 130, 38))
    cv.rect(3, 3, 10, 3, OUT); cv.rect(4, 3, 8, 2, (222, 206, 168)); cv.hline(4, 4, 8, (160, 124, 78))
    cv.rect(6, 8, 5, 4, (255, 244, 208)); cv.hline(6, 9, 5, (170, 112, 52)); cv.px(8, 10, GOLD_D)
    cv.hline(11, 2, 2, GOLD); cv.px(12, 1, GOLD_D)
    return cv


# =====================================================================
# v0.7 新作物（成熟态 16×16）
# =====================================================================
def crop_pea(cv):
    for dx, dy in [(3, 1), (12, 2), (8, 0)]:
        _leaf(cv, dx, dy + 4, LEAF[2], LEAF[4])
    cv.vline(8, 4, 10, LF_D)
    for x, y, col in [(3, 8, LEAF[3]), (12, 8, LEAF[2]), (5, 12, LEAF[3]), (11, 13, LEAF[2])]:
        cv.ellipse(x, y, 1.5, 3.1, OUT); cv.ellipse(x, y, 1.0, 2.5, col)
        for i in range(-1, 2):
            cv.px(x - 1, y + i * 2, LEAF[4]); cv.px(x, y + i * 2, LEAF[1])
    cv.vline(8, 2, 3, WOOD[2])
    return cv


def crop_scallion(cv):
    for x, col in [(5, LEAF[3]), (8, LEAF[4]), (11, LEAF[2])]:
        cv.rect(x - 1, 2, 3, 10, LF_D)
        cv.vline(x, 2, 9, col); cv.vline(x + 1, 5, 6, LEAF[2] if col == LEAF[4] else LEAF[3])
        cv.ellipse(x, 12, 1.7, 2.3, OUT); cv.ellipse(x, 12, 1.1, 1.7, (240, 232, 204))
        cv.px(x - 1, 12, (255, 252, 234))
    cv.hline(4, 14, 9, SOIL[0])
    return cv


def crop_watermelon(cv):
    cv.ellipse(8, 14, 6, 1.5, (35, 26, 18), 80)
    cv.ellipse(8, 10, 6.3, 4.8, OUT); cv.ellipse(8, 10, 5.5, 4.0, LEAF[2])
    for x in (4, 7, 10, 13):
        for y in range(7, 14):
            if ((x - 8) / 6.0) ** 2 + ((y - 10) / 4.6) ** 2 < 0.9:
                cv.px(x, y, LEAF[0] if x % 3 == 1 else LF_D)
    cv.ellipse(6, 7, 2.2, 1.0, LEAF[4]); cv.px(5, 6, LEAF[4])
    cv.vline(12, 4, 4, LF_D); _leaf(cv, 11, 4, LEAF[2], LEAF[4])
    return cv


def crop_blueberry(cv):
    _leaf(cv, 5, 4, LEAF[2], LEAF[4]); _leaf(cv, 11, 4, LEAF[1], LEAF[3]); _leaf(cv, 8, 6, LEAF[3], LEAF[4])
    for x, y, col in [(5, 10, (75, 89, 168)), (10, 9, (64, 78, 158)), (8, 13, (86, 102, 184)), (12, 13, (62, 76, 148))]:
        cv.ellipse(x, y, 2.2, 2.2, OUT); cv.ellipse(x, y, 1.6, 1.6, col)
        cv.px(x - 1, y - 1, (170, 190, 242))
        cv.px(x, y - 2, (40, 48, 98))
    cv.vline(8, 6, 7, LF_D)
    return cv


def crop_taro(cv):
    for dx, col in [(-4, LEAF[2]), (4, LEAF[3]), (0, LEAF[1])]:
        cv.vline(8, 6, 4, LF_D)
        cv.ellipse(8 + dx, 5, 3.4, 2.6, LF_D)
        cv.ellipse(8 + dx, 5, 2.8, 2.0, col)
        cv.px(8 + dx - 1, 4, LEAF[4])
    cv.vline(8, 8, 3, LF_D)
    cv.ellipse(8, 13, 4.5, 2.6, OUT); cv.ellipse(8, 13, 3.8, 2.0, (147, 106, 78))
    cv.px(6, 12, (202, 164, 124)); cv.px(7, 12, (202, 164, 124)); cv.hline(8, 14, 3, (102, 72, 54))
    return cv


def crop_lotus(cv):
    cv.ellipse(8, 13, 5, 2.8, OUT); cv.ellipse(8, 13, 4.2, 2.0, (226, 188, 136))
    for x in (5, 8, 11):
        cv.vline(x, 11, 3, (190, 142, 100))
    cv.px(4, 12, (248, 226, 186)); cv.px(10, 14, (166, 112, 78))
    # 荷叶与粉色荷花
    cv.ellipse(6, 5, 4.2, 2.2, LF_D); cv.ellipse(6, 5, 3.5, 1.6, LEAF[2]); cv.px(4, 4, LEAF[4])
    for x, y, col in [(11, 5, (240, 150, 166)), (9, 6, (250, 182, 190)), (13, 6, (232, 124, 148)), (11, 7, (255, 206, 204))]:
        cv.ellipse(x, y, 1.8, 1.3, col)
    cv.px(11, 5, (255, 240, 210))
    return cv


CROP_ART = {
    "pea": lambda cv: crop_pea(cv),
    "scallion": lambda cv: crop_scallion(cv),
    "watermelon": lambda cv: crop_watermelon(cv),
    "blueberry": lambda cv: crop_blueberry(cv),
    "taro": lambda cv: crop_taro(cv),
    "lotus": lambda cv: crop_lotus(cv),
}
CROP_ORDER = ["pea", "scallion", "watermelon", "blueberry", "taro", "lotus"]
SEED_COLORS = {
    "pea": "#7fb85a", "scallion": "#6ca65a", "watermelon": "#4e8a4a",
    "blueberry": "#5268a8", "taro": "#9a7652", "lotus": "#e090a4",
}


def build_all():
    out = {
        "doghouse": doghouse(),
        "dog_bell": dog_bell(),
        "chest": chest(),
        "bait": bait(),
        "forage_berry": forage_berry(),
        "forage_herb": forage_herb(),
        "forage_mushroom": forage_mushroom(),
        "forage_shell": forage_shell(),
        "forage_seaweed": forage_seaweed(),
        "fruit_apple": fruit_apple(),
        "fruit_peach": fruit_peach(),
        "fruit_pear": fruit_pear(),
        "honey": honey(),
    }
    for i in range(3):
        out[f"mine_floor{i}"] = mine_floor(i)
    return out
