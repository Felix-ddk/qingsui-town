# -*- coding: utf-8 -*-
"""美术精修预览 · 角色部分：重画 16×24 比例的玩家与 12 位镇民（沿用原配色身份）。

相对旧版：
- 头身比从「头占 15/24」调到约 11/24（含帽），露出脖子、手臂与手；
- 面部补上腮红、嘴，帽檐/刘海/衣服分受光与背光，腰带带扣；
- 12 位镇民各自有轮廓特征：草帽 / 鸭舌帽 / 丸子头 / 披发 / 双马尾 / 头巾 / 胡子 / 卷袖 / 围裙。
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, hexc

OUT = hexc("#4a3428")


def R(inner, pad=2):
    assert len(inner) == 16 - 2 * pad - 2, (len(inner), inner)
    return "." * pad + "o" + inner + "o" + "." * pad


# ---------------- 头饰（行 0..5） ----------------
HEAD_STRAW = [
    ".....oooooo.....",
    "....oCCCCCCo....",
    "...oCCCCCCCCo...",
    "...occcccccco...",
    "..oCCCCCCCCCCo..",
    "..oBBBBBBBBBBo..",
]
HEAD_CAP = [
    ".....oooooo.....",
    "....oCCCCCCo....",
    "...oCCCCCCCCo...",
    "...occcccccco...",
    "...oCCCCCCCCCo..",
    "...oBBBBBBBBBo..",
]
HEAD_HAIR = [
    "................",
    "................",
    "....oooooooo....",
    "...oHhhhhhhHo...",
    "..oHhhhHHhhhho..",
    "..oHhhhhhhhhho..",
]
HEAD_BUN = [
    "......oooo......",
    ".....oHhhHo.....",
    "....oooooooo....",
    "...oHhhhhhhHo...",
    "..oHhhhHHhhhho..",
    "..oHhhhhhhhhho..",
]

# ---------------- 脸（行 6..10） ----------------
FACE = [
    R("HHhhhhhhHH"),   # 刘海
    R("HssssssssH"),   # 额头
    R("HsessssesH"),   # 眼睛（第 5、10 列）
    R("HsbssssbsH"),   # 腮红
    R("ssSSss", 4),    # 下颌收窄（用肤色阴影代替嘴，避免红唇感）
]
NECK = R("SssS", 5)

# ---------------- 身体（行 12..23，各 12 行） ----------------
BODY_MALE = [
    R("wwwwwwww", 3),  # 12 肩（收窄，形成斜肩）
    R("WwwgwwgwwW"),   # 13 背带
    R("WwgGGGGgWw"),   # 14 胸兜
    R("sWggggggWs"),   # 15 手
    R("ggddttddgg"),   # 16 腰带
    R("dgggddgggd"),   # 17 胯
    R("ggggoogggg"),   # 18 腿
    R("GggdooGggd"),   # 19 腿明暗
    "..o" + "dddd" + "oo" + "dddd" + "o..",   # 20 裤脚
    "..o" + "kkkk" + "oo" + "kkkk" + "o..",   # 21 鞋面
    R("KkkkooKkkk"),   # 22 鞋高光
    "...ooo....ooo...",  # 23 鞋底
]
BODY_FEMALE = [
    R("wwwwwwww", 3),  # 12 肩（收窄，形成斜肩）
    R("WwgwwwwgWw"),   # 13 围裙带
    R("WwgGGGGgWw"),   # 14 围裙上
    R("sWgGGGGgWs"),   # 15 手
    R("wwddttddww"),   # 16 腰带
    R("dggGgggggd"),   # 17 裙上
    ".o" + "dgggGwwGgggd" + "o.",  # 18 裙摆
    ".o" + "dgGgwwwwgGgd" + "o.",  # 19
    ".o" + "dgggwwwwgggd" + "o.",  # 20 裙边
    "..o" + "kkkk" + "oo" + "kkkk" + "o..",   # 21 鞋面
    R("KkkkooKkkk"),   # 22 鞋高光
    "...ooo....ooo...",  # 23 鞋底
]
BODY_ELDER = [
    R("wwwwwwww", 3),  # 12 肩（收窄，形成斜肩）
    R("WwwwwwwwwW"),   # 13 衬衫
    R("WwggGGggWw"),   # 14 马甲
    R("sWggGGggWs"),   # 15 手
    R("gwddttddwg"),   # 16 腰带
    R("pppqqqqppp"),   # 17 裤腰
    "..o" + "pppp" + "oo" + "pppp" + "o..",   # 18 裤腿
    R("PppqooPppq"),   # 19
    "..o" + "qqqq" + "oo" + "qqqq" + "o..",   # 20
    "..o" + "kkkk" + "oo" + "kkkk" + "o..",   # 21 鞋面
    R("KkkkooKkkk"),   # 22
    "...ooo....ooo...",  # 23
]
BODY_APRON = [
    R("wwwwwwww", 3),
    R("WwwwwwwwwW"),
    R("WwggGGggWw"),
    R("sWggGGggWs"),
    R("ggddttddgg"),
    R("dgggddgggd"),
    R("ggggoogggg"),
    R("GggdooGggd"),
    "..o" + "dddd" + "oo" + "dddd" + "o..",
    "..o" + "kkkk" + "oo" + "kkkk" + "o..",
    R("KkkkooKkkk"),
    "...ooo....ooo...",
]

# 三向通用腿脚帧（行 20..23）：0 站立 / 1 左脚抬 / 2 右脚抬
LEGS = {
    0: [
        "..o" + "dddd" + "oo" + "dddd" + "o..",
        "..o" + "kkkk" + "oo" + "kkkk" + "o..",
        R("KkkkooKkkk"),
        "...ooo....ooo...",
    ],
    1: [
        "..o" + "dddd" + "oo" + "ddd" + "." + "o..",
        "..o" + "kkkk" + "oo" + "kkk" + "." + "o..",
        R("KkkkooKkk."),
        "...ooo....oo....",
    ],
    2: [
        "..o" + "ddd" + "." + "oo" + "dddd" + "o..",
        "..o" + "kkk" + "." + "oo" + "kkkk" + "o..",
        R(".kkkooKkkk"),
        "....oo....ooo...",
    ],
}

# ---------------- 背面（玩家朝上） ----------------
FACE_BACK = [
    R("HHhhhhhhHH"),
    R("HhhhhhhhhH"),
    R("HhhhHHhhhh"),
    R("HhhhhhhhhH"),
    R("HhhhHHhhhh"),
]
BODY_BACK = [
    R("wwwwwwww", 3),
    R("WwwgwwgwwW"),
    R("WwgGggGgWw"),
    R("sWggggggWs"),
    R("ggddddddgg"),
    R("dgggddgggd"),
    R("ggggoogggg"),
    R("GggdooGggd"),
    "..o" + "dddd" + "oo" + "dddd" + "o..",
    "..o" + "kkkk" + "oo" + "kkkk" + "o..",
    R("KkkkooKkkk"),
    "...ooo....ooo...",
]

# ---------------- 侧面（朝右；朝左由引擎镜像） ----------------
FACE_SIDE = [
    R("HHhhhhhhHH"),    # 6 刘海
    R("Hhhhhhssss"),    # 7 额头（右侧露肤）
    R("Hhhhhhsess"),    # 8 眼（第 10 列）
    R("Hhhhhhsbss"),    # 9 脸颊
    R("Hhhsms", 4),    # 10 下颌 + 嘴
]
NECK_SIDE = "....oHHsssso...."
BODY_SIDE = [
    R("wwwwwwww", 3),
    R("WwwgwwgwwW"),
    R("WwgGGGGgWw"),
    R("sWggggggWs"),
    R("ggddttddgg"),
    R("dgggddgggd"),
    R("ggggoogggg"),
    R("GggdooGggd"),
]
# 侧面腿帧：与正面通用（此比例下侧面只看得到前后错开的鞋）
LEGS_SIDE = LEGS


def _compose(rows):
    assert len(rows) == 24, len(rows)
    for i, r in enumerate(rows):
        assert len(r) == 16, (i, len(r), r)
    return rows


def _pal(d):
    out = {"o": OUT, "K": d["shoes"][0], "k": d["shoes"][1],
           "H": d["hair"][1], "h": d["hair"][0], "C": d["hat"][0], "c": d["hat"][1], "B": d["hat"][2],
           "s": d["skin"][0], "S": d["skin"][1], "b": d["blush"], "e": hexc("#3a2a22"), "m": d["mouth"],
           "w": d["shirt"][0], "W": d["shirt"][1], "g": d["cloth"][0], "G": d["cloth"][1], "d": d["cloth"][2],
           "t": d["accent"], "f": d.get("beard") or "#e6e0d4", "r": d.get("ribbon") or "#d9534a"}
    return {k: (v if isinstance(v, tuple) else hexc(v)) for k, v in out.items()}


def _cfg(hat, hair, skin, shirt, cloth, shoes, accent, blush, mouth="#bd7c64", beard=None, ribbon=None):
    return dict(hat=hat, hair=hair, skin=skin, shirt=shirt, cloth=cloth, shoes=shoes,
                accent=accent, blush=blush, mouth=mouth, beard=beard, ribbon=ribbon)


STRAW = ("#fbe9a8", "#e8c96a", "#c9a548")
SHOE_B = ("#6b4a35", "#4a3428")
CFG = {
    "player": _cfg(STRAW, ("#7a5030", "#5c3a24"), ("#f2c79e", "#d19a72"),
                   ("#f7f1df", "#d8cfb4"), ("#4e7fb5", "#6b9bd0", "#33598a"),
                   SHOE_B, "#f2d06a", "#eaa083"),
    "ahe": _cfg(STRAW, ("#8a5a34", "#6b4326"), ("#f3caa0", "#d29c74"),
                ("#f7f1df", "#d8cfb4"), ("#4e8f66", "#68ae82", "#34674a"),
                SHOE_B, "#f2d06a", "#ee9f86"),
    "xu": _cfg(("#d0a468", "#a87844", "#7a5228"), ("#cfc8bc", "#a39b8e"), ("#eec39c", "#cf9a78"),
               ("#f4efe0", "#d6cdb8"), ("#9a6a44", "#b58256", "#6f4a2e"),
               SHOE_B, "#f2c94c", "#e59b7f", beard="#efe9dd"),
    "tie": _cfg(("#b0563c", "#8a3b2c", "#6a2a20"), ("#7a6a60", "#544840"), ("#ecc09a", "#c69068"),
                ("#efe6d2", "#c9b58c"), ("#7a5538", "#9a6c48", "#5a3c28"),
                SHOE_B, "#f2c94c", "#e39a7c"),
    "tong": _cfg(("#6d9c63", "#4f7a4a", "#3a5c38"), ("#7a5638", "#5a3e2a"), ("#f0c49a", "#cc9670"),
                 ("#dbe7f0", "#a9c4d6"), ("#c29057", "#a3743f", "#7a5228"),
                 SHOE_B, "#f2c94c", "#e39a7c"),
    "su": _cfg(("#55658c", "#3c4a6b", "#2a3554"), ("#55658c", "#3c4a6b"), ("#f6d0ac", "#d4a17e"),
               ("#f8fafc", "#c9d6e2"), ("#a9c0d2", "#c6d8e6", "#829cb2"),
               SHOE_B, "#6fa3c8", "#f0a0a0"),
    "wen": _cfg(("#8a6440", "#6b4a2f", "#4c3320"), ("#8a6440", "#6b4a2f"), ("#f4cda8", "#d2a07c"),
                ("#f7f2e4", "#d5c9ae"), ("#6b8db4", "#88a6c8", "#4a6a8c"),
                SHOE_B, "#f2c94c", "#f2a8a0", ribbon="#f2c94c"),
    "an": _cfg(("#5a4436", "#3f3028", "#2a201a"), ("#5a4436", "#3f3028"), ("#f6d3b0", "#d6a682"),
               ("#fffdf6", "#dfe6ec"), ("#ebe6d6", "#f8f5ea", "#c2bca8"),
               SHOE_B, "#a9bcd6", "#f4a8a0", ribbon="#f08a8a"),
    "yun": _cfg(("#9c5232", "#7a3a24", "#5c2a1a"), ("#9c5232", "#7a3a24"), ("#f6cfa6", "#d4a17a"),
                ("#fbf1dc", "#e0c9a4"), ("#c8553a", "#e07850", "#9c3d28"),
                SHOE_B, "#f2c94c", "#f28c7c", ribbon="#f2d06a"),
    "chun": _cfg(("#f7f1df", "#e2d4b4", "#bfb08c"), ("#98744c", "#7a5a3a"), ("#f4cda8", "#d2a07c"),
                 ("#f7f1df", "#e2d4b4"), ("#d97a94", "#f09cb2", "#b8566f"),
                 SHOE_B, "#f2d06a", "#f29c94"),
    "hai": _cfg(STRAW, ("#f0ece2", "#cfc8bc"), ("#e8b082", "#c48c5c"),
                ("#f2eee0", "#cfc8b4"), ("#3f6f9c", "#5b88b4", "#2c5480"),
                SHOE_B, "#f2c94c", "#dd9a72", beard="#f4f0e6"),
    "zhong": _cfg(("#6a5e68", "#4a4048", "#332b34"), ("#d8d4cc", "#a8a294"), ("#eec39c", "#cf9a78"),
                  ("#f4efe0", "#d6cdb8"), ("#9a7148", "#b58a5c", "#6f4f2e"),
                  SHOE_B, "#f2c94c", "#e59b7f", beard="#e6e0d4"),
    "man": _cfg(("#f4a95a", "#e08a3c", "#b8662a"), ("#3f2c20", "#2a1c14"), ("#f8cfa6", "#d8a480"),
                ("#f8d44c", "#e0b030"), ("#4a6a9c", "#6486b8", "#334e78"),
                ("#e8e2d6", "#c9c0ae"), "#3f6f9c", "#f29a90"),
}


def _put(cv, rows, name, patches=None, adds=None, pal=None):
    g = [list(r) for r in rows]
    for y, x, t in (patches or []):
        assert g[y][x] != ".", ("patch 落空", y, x, rows[y])
        g[y][x] = t
    for y, x, t in (adds or []):
        if 0 <= y < 24 and 0 <= x < 16:
            g[y][x] = t
    cv.grid(["".join(r) for r in g], 0, 0, pal or _pal(CFG[name]))


def make_player():
    out = {}
    for i in range(3):
        cv = Cv(16, 24)
        _put(cv, _compose(HEAD_STRAW + FACE + [NECK] + BODY_MALE[:8] + LEGS[i]), "player")
        out[f"p_down_{i}"] = cv
    for i in range(3):
        cv = Cv(16, 24)
        _put(cv, _compose(HEAD_STRAW + FACE_SIDE + [NECK_SIDE] + BODY_SIDE + LEGS_SIDE[i]), "player")
        out[f"p_left_{i}"] = cv
    for i in range(3):
        cv = Cv(16, 24)
        _put(cv, _compose(HEAD_STRAW + FACE_BACK + [NECK] + BODY_BACK[:8] + LEGS[i]), "player")
        out[f"p_up_{i}"] = cv
    return out


def _npcs():
    res = {}

    def mk(name, head, body, face=None, neck=None, patches=None, adds=None):
        rows = _compose(head + (face or FACE) + [neck or NECK] + body[:8] + body[8:12])
        cv = Cv(16, 24); _put(cv, rows, name, patches, adds)
        res[name] = cv

    # 阿禾：草帽、双麻花辫、绿围裙裙
    adds = []
    for y in range(6, 11):
        adds += [(y, 1, "H"), (y, 14, "H")]
    adds += [(10, 1, "h"), (10, 14, "h"), (11, 1, "H"), (12, 1, "h"), (12, 2, "H"),
             (11, 14, "H"), (12, 14, "h"), (12, 13, "H"), (7, 1, "r"), (7, 14, "r")]
    mk("ahe", HEAD_STRAW, BODY_FEMALE, adds=adds)

    # 老许：鸭舌帽、灰发、小胡子、棕马甲
    mk("xu", HEAD_CAP, BODY_ELDER,
       patches=[(10, 5, "f"), (10, 6, "f"), (10, 9, "f"), (10, 10, "f")],
       adds=[(12, 1, "H"), (12, 14, "H")])

    # 铁川：红工帽、卷袖、皮围裙
    sleeve = [(13, 3, "s"), (13, 4, "w"), (14, 3, "S"), (14, 4, "s"),
              (13, 11, "w"), (13, 12, "s"), (14, 11, "s"), (14, 12, "S")]
    mk("tie", HEAD_CAP, BODY_APRON, patches=sleeve, adds=[(12, 1, "H"), (12, 14, "H")])

    # 阿桐：绿工帽、卷袖、木匠围裙
    mk("tong", HEAD_CAP, BODY_APRON, patches=sleeve, adds=[(12, 1, "H"), (12, 14, "H")])

    # 苏医生：丸子头、白大褂
    mk("su", HEAD_BUN, BODY_FEMALE, adds=[(11, 13, "h"), (11, 14, "H"), (12, 14, "H")])

    # 文静：披肩长发、蓝裙、发带
    adds = []
    for y in range(6, 14):
        adds += [(y, 1, "h"), (14, y, "h")]
    adds += [(13, 1, "H"), (13, 14, "H"), (6, 1, "r"), (6, 14, "r")]
    mk("wen", HEAD_HAIR, BODY_FEMALE, adds=adds)

    # 安安：双马尾、奶油围裙
    adds = []
    for y in (9, 10, 11, 12):
        adds += [(y, 1, "h"), (14, y, "h")]
    adds += [(8, 1, "r"), (8, 14, "r"), (11, 1, "H"), (11, 14, "H")]
    mk("an", HEAD_HAIR, BODY_FEMALE, adds=adds)

    # 芸姐：丸子头 + 红发带 + 赤陶裙
    mk("yun", HEAD_BUN, BODY_FEMALE, adds=[(1, 6, "r"), (1, 9, "r"), (12, 14, "H")])

    # 春婶：头巾、玫红围裙裙
    mk("chun", HEAD_CAP, BODY_FEMALE,
       patches=[(6, 2, "C")],
       adds=[(6, 1, "c"), (6, 14, "c"), (7, 1, "c"), (7, 14, "c"), (8, 1, "c"), (8, 14, "c"),
             (12, 1, "H"), (12, 14, "H")])

    # 老海：草帽、白胡子、蓝马甲
    mk("hai", HEAD_STRAW, BODY_ELDER,
       patches=[(10, 4, "f"), (10, 5, "f"), (10, 6, "f"), (10, 9, "f"), (10, 10, "f"), (10, 11, "f")],
       adds=[(11, 4, "f"), (11, 5, "f"), (11, 10, "f"), (11, 11, "f"),
             (12, 5, "f"), (12, 6, "f"), (12, 9, "f"), (12, 10, "f")])

    # 老钟：深灰鸭舌帽、灰胡子、棕马甲
    mk("zhong", HEAD_CAP, BODY_ELDER,
       patches=[(10, 5, "f"), (10, 6, "f"), (10, 9, "f"), (10, 10, "f")],
       adds=[(12, 1, "H"), (12, 14, "H")])

    # 小满：小孩（整体矮 2px：帽 6 行 + 脸 5 行 + 颈 + 短身 + 短裤 + 小腿 + 鞋）
    kid_head = [
        "................",
        "................",
        ".....oooooo.....",
        "....oCCCCCCo....",
        "...oCCCCCCCCo...",
        "...occcccccco...",
        "...oCCCCCCCCCo..",
        "...oBBBBBBBBBo..",
    ]
    kid_tail_body = [
        R("wwwwwwww", 3),        # 14 肩
        R("WwgGGGGgWw"),        # 15 胸兜
        R("sWggggggWs"),        # 16 手
        R("ggddttddgg"),        # 17 腰带
        R("ggggoogggg"),        # 18 短裤
        R("GgggooGggg"),        # 19
        "..o" + "ssss" + "oo" + "ssss" + "o..",  # 20 小腿
        "..o" + "Ssss" + "oo" + "Ssss" + "o..",  # 21
        "..o" + "kkkk" + "oo" + "kkkk" + "o..",  # 22 鞋
        "...ooo....ooo...",  # 23 鞋底
    ]
    rows = kid_head + FACE + [NECK] + kid_tail_body
    rows = _compose(rows)
    cv = Cv(16, 24); _put(cv, rows, "man")
    res["man"] = cv
    return res


def build_chars():
    out = {}
    out.update(make_player())
    out.update(make_player_idle())
    out.update(make_player_swing())
    for k, cv in _npcs().items():
        out["npc_" + k] = cv
    out.update(make_npc_walk())
    out.update(make_kid_walk())
    return out


# =====================================================================
# M6：玩家待机眨眼帧 / 挥工具帧
# =====================================================================
def _patched_rows(rows, patches):
    g = [list(r) for r in rows]
    for y, x, ch in patches:
        g[y][x] = ch
    return ["".join(r) for r in g]


def _rows_cv(rows, name):
    cv = Cv(16, 24)
    _put(cv, _compose(rows), name)
    return cv


def _blink_patches(direction):
    if direction == "down":
        # 双眼从 1px 竖点变成 2px 横线（闭眼）
        return [(8, 4, "e"), (8, 5, "e"), (8, 10, "e"), (8, 11, "e")]
    # 侧脸（朝右）眼在 x=10
    return [(8, 9, "e"), (8, 10, "e"), (8, 11, "s")]


def make_player_idle():
    out = {}
    base_down = _compose(HEAD_STRAW + FACE + [NECK] + BODY_MALE[:8] + LEGS[0])
    base_left = _compose(HEAD_STRAW + FACE_SIDE + [NECK_SIDE] + BODY_SIDE + LEGS_SIDE[0])
    out["p_down_blink"] = _rows_cv(_patched_rows(base_down, _blink_patches("down")), "player")
    out["p_left_blink"] = _rows_cv(_patched_rows(base_left, _blink_patches("left")), "player")
    # 朝上（背面）待机只靠呼吸起伏，不另画帧；后续如需可复用 p_up_0
    return out


# 挥动工具的躯干姿态：每帧 (手的位置 patches)，其余部分沿用站立帧与行走腿
SWING_PATCHES = {
    "down": {
        0: [(15, 3, "W"), (15, 12, "W"), (13, 10, "s"), (13, 12, "s")],
        1: [(15, 3, "W"), (15, 12, "W"), (16, 4, "s"), (16, 11, "s")],
        2: [(15, 3, "W"), (15, 12, "W"), (18, 4, "s"), (18, 11, "s")],
    },
    "left": {
        0: [(15, 3, "W"), (15, 12, "W"), (12, 10, "s"), (12, 11, "s")],
        1: [(15, 3, "W"), (15, 12, "W"), (16, 11, "s"), (17, 11, "s")],
        2: [(15, 3, "W"), (15, 12, "W"), (18, 11, "s"), (19, 11, "s")],
    },
    "up": {
        0: [(15, 3, "W"), (15, 12, "W"), (12, 5, "s"), (12, 10, "s")],
        1: [(15, 3, "W"), (15, 12, "W"), (14, 4, "s"), (14, 11, "s")],
        2: [(15, 3, "W"), (15, 12, "W"), (16, 4, "s"), (16, 11, "s")],
    },
}


def _paint_extra(rows, extra):
    """在点阵行上叠加新像素（可超出原轮廓）；返回 (rows, 新像素坐标)。"""
    g = [list(r) for r in rows]
    pts = []
    for (y, x, ch) in extra:
        if 0 <= y < 24 and 0 <= x < 16:
            g[y][x] = ch
            if ch != ".":
                pts.append((y, x))
    return ["".join(r) for r in g], pts


def _swing_cv(rows, extra, name="player"):
    rows2, pts = _paint_extra(rows, extra)
    cv = Cv(16, 24)
    _put(cv, rows2, name)
    # 只给新增像素外沿补 1px 深棕描边（不覆盖已有像素）
    a = cv.a
    for (y, x) in pts:
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                yy, xx = y + dy, x + dx
                if 0 <= yy < 24 and 0 <= xx < 16 and a[yy, xx, 3] == 0:
                    a[yy, xx, :3] = OUT
                    a[yy, xx, 3] = 255
    return cv


def _strip_hands(rows):
    """把站立帧的两只手收进袖口（后续由挥动的手臂替换）。"""
    g = [list(r) for r in rows]
    g[15][3] = "g"; g[15][12] = "g"
    return ["".join(r) for r in g]


# 各朝向 3 帧的新增手臂像素（frames: 0 抬起蓄力 / 1 挥下击中 / 2 收势）
SWING_ARMS = {
    "down": {
        0: [(15, 3, "g"), (15, 12, "g"),
            # 右臂高举（握柄）
            (13, 13, "w"), (14, 12, "w"), (14, 11, "W"), (14, 10, "s"),
            # 左手收在胸前扶柄
            (14, 6, "w"), (13, 6, "s")],
        1: [(15, 3, "g"), (15, 12, "g"),
            # 双臂向斜下挥出
            (13, 15, "w"), (14, 16, "W"), (14, 17, "s"),
            (2, 15, "w"), (1, 16, "W"), (1, 17, "s")],
        2: [(15, 3, "g"), (15, 12, "g"),
            (13, 16, "w"), (13, 17, "W"), (14, 18, "s"),
            (2, 16, "w"), (2, 17, "W"), (1, 18, "s")],
    },
    "left": {
        0: [(15, 3, "g"), (15, 12, "g"),
            (13, 13, "w"), (14, 12, "w"), (14, 11, "W"), (14, 10, "s")],
        1: [(15, 3, "g"), (15, 12, "g"),
            (13, 14, "w"), (14, 14, "W"), (14, 15, "s")],
        2: [(15, 3, "g"), (15, 12, "g"),
            (13, 16, "w"), (14, 17, "W"), (14, 18, "s")],
    },
    "up": {
        0: [(15, 3, "g"), (15, 12, "g"),
            (13, 13, "w"), (14, 12, "w"), (14, 11, "W"), (14, 10, "s"),
            (14, 6, "w"), (13, 6, "s")],
        1: [(15, 3, "g"), (15, 12, "g"),
            (13, 12, "w"), (14, 11, "w"), (14, 9, "W"), (14, 8, "s"),
            (2, 12, "w"), (1, 11, "w"), (1, 9, "W"), (1, 8, "s")],
        2: [(15, 3, "g"), (15, 12, "g"),
            (13, 14, "w"), (14, 15, "W"), (14, 16, "s"),
            (2, 14, "w"), (1, 15, "W"), (1, 16, "s")],
    },
}


def make_player_swing():
    out = {}
    for f in range(3):
        leg = LEGS[0 if f == 0 else 1 if f == 1 else 2]
        rows = _compose(HEAD_STRAW + FACE + [NECK] + BODY_MALE[:8] + leg)
        out[f"p_down_sw{f}"] = _swing_cv(rows, SWING_ARMS["down"][f])
        rows = _compose(HEAD_STRAW + FACE_SIDE + [NECK_SIDE] + BODY_SIDE + leg)
        out[f"p_left_sw{f}"] = _swing_cv(rows, SWING_ARMS["left"][f])
        rows = _compose(HEAD_STRAW + FACE_BACK + [NECK] + BODY_BACK[:8] + leg)
        out[f"p_up_sw{f}"] = _swing_cv(rows, SWING_ARMS["up"][f])
    return out


# =====================================================================
# M6：12 位镇民三向行走帧（正面 / 背面 / 侧面（朝右，朝左由引擎镜像）各 3 帧）
# 命名：npc_<id>_d1/_d2（正面行走）、npc_<id>_u0/_u1/_u2、npc_<id>_s0/_s1/_s2
# =====================================================================
BODY8_BACK = {
    "male": [
        R("wwwwwwww", 3),
        R("WwwwwwwwwW"),
        R("WwwgwwgwwW"),
        R("sWggggggWs"),
        R("ggddttddgg"),
        R("dgggddgggd"),
        R("ggggoogggg"),
        R("GggdooGggd"),
    ],
    "elder": [
        R("wwwwwwww", 3),
        R("WwwwwwwwwW"),
        R("WwwgwwgwwW"),
        R("sWggggggWs"),
        R("ggddttddgg"),
        R("ppqqqqqqpp"),
        "..o" + "pppp" + "oo" + "pppp" + "o..",
        R("PppqooPppq"),
    ],
    "female": [
        R("wwwwwwww", 3),
        R("WwwwwwwwwW"),
        R("WwwgggggwW"),
        R("sWggggggWs"),
        R("wwddttddww"),
        R("dggGgggggd"),
        ".o" + "dgggGggggggd" + "o.",
        ".o" + "dgGgggggggGd" + "o.",
    ],
    "apron": [
        R("wwwwwwww", 3),
        R("WwwwwwwwwW"),
        R("WwwgwwgwwW"),
        R("sWggggggWs"),
        R("ggddttddgg"),
        R("dgggddgggd"),
        R("ggggoogggg"),
        R("GggdooGggd"),
    ],
}
# 裙装背面下摆（行 18..19 用背面模板）—— 上面 BODY8_BACK["female"] 已含 8 行，无需额外
FEMALE_LEGS = {
    0: BODY_FEMALE[8:12],
    1: [BODY_FEMALE[8],
        "..o" + "kkkk" + "oo" + "kkk" + "." + "o..",
        R("KkkkooKkk."),
        "...ooo....oo...."],
    2: [BODY_FEMALE[8],
        "..o" + "kkk" + "." + "oo" + "kkkk" + "o..",
        R(".kkkooKkkk"),
        "....oo....ooo..."],
}
KID_WALK = {
    0: [
        "..o" + "ssss" + "oo" + "ssss" + "o..",
        "..o" + "Ssss" + "oo" + "Ssss" + "o..",
        "..o" + "kkkk" + "oo" + "kkkk" + "o..",
        "...ooo....ooo...",
    ],
    1: [
        "..o" + "ssss" + "oo" + "sss" + "." + "o..",
        "..o" + "kkkk" + "oo" + "kkk" + "." + "o..",
        R("KkkkooKkk."),
        "...ooo....oo....",
    ],
    2: [
        "..o" + "sss" + "." + "oo" + "ssss" + "o..",
        "..o" + "kkk" + "." + "oo" + "kkkk" + "o..",
        R(".kkkooKkkk"),
        "....oo....ooo...",
    ],
}

# 每位镇民的行走帧附加配置：
# kind 决定躯干模板；adds 在所有朝向通用；patches_front / patches_side / patches_back 分别叠加
WALK_SPECS = {
    "ahe": dict(
        kind="female", head=HEAD_STRAW, body=BODY_FEMALE,
        adds=[(y, 1, "H") for y in range(6, 11)] + [(y, 14, "H") for y in range(6, 11)] +
             [(10, 1, "h"), (10, 14, "h"), (11, 1, "H"), (12, 1, "h"), (12, 2, "H"),
              (11, 14, "H"), (12, 14, "h"), (12, 13, "H"), (7, 1, "r"), (7, 14, "r")],
    ),
    "xu": dict(
        kind="elder", head=HEAD_CAP, body=BODY_ELDER,
        adds=[(12, 1, "H"), (12, 14, "H")],
        patches_front=[(10, 5, "f"), (10, 6, "f"), (10, 9, "f"), (10, 10, "f")],
    ),
    "tie": dict(
        kind="apron", head=HEAD_CAP, body=BODY_APRON,
        adds=[(12, 1, "H"), (12, 14, "H")],
        patches_all=[(13, 3, "s"), (13, 4, "w"), (14, 3, "S"), (14, 4, "s"),
                     (13, 11, "w"), (13, 12, "s"), (14, 11, "s"), (14, 12, "S")],
    ),
    "tong": dict(
        kind="apron", head=HEAD_CAP, body=BODY_APRON,
        adds=[(12, 1, "H"), (12, 14, "H")],
        patches_all=[(13, 3, "s"), (13, 4, "w"), (14, 3, "S"), (14, 4, "s"),
                     (13, 11, "w"), (13, 12, "s"), (14, 11, "s"), (14, 12, "S")],
    ),
    "su": dict(
        kind="female", head=HEAD_BUN, body=BODY_FEMALE,
        adds=[(11, 13, "h"), (11, 14, "H"), (12, 14, "H")],
    ),
    "wen": dict(
        kind="female", head=HEAD_HAIR, body=BODY_FEMALE,
        adds=[(y, 1, "h") for y in range(6, 14)] + [(14, y, "h") for y in range(6, 14)] +
             [(13, 1, "H"), (13, 14, "H"), (6, 1, "r"), (6, 14, "r")],
        patches_side=[(6, 1, "r"), (7, 1, "r"), (8, 1, "h"), (9, 1, "h"), (10, 1, "h"), (11, 1, "h"), (12, 1, "h"), (13, 1, "h")],
    ),
    "an": dict(
        kind="female", head=HEAD_HAIR, body=BODY_FEMALE,
        adds=[(y, 1, "h") for y in (9, 10, 11, 12)] + [(14, y, "h") for y in (9, 10, 11, 12)] +
             [(8, 1, "r"), (8, 14, "r"), (11, 1, "H"), (11, 14, "H")],
    ),
    "yun": dict(
        kind="female", head=HEAD_BUN, body=BODY_FEMALE,
        adds=[(1, 6, "r"), (1, 9, "r"), (12, 14, "H")],
    ),
    "chun": dict(
        kind="female", head=HEAD_CAP, body=BODY_FEMALE,
        patches_all=[(6, 2, "C")],
        adds=[(6, 1, "c"), (6, 14, "c"), (7, 1, "c"), (7, 14, "c"), (8, 1, "c"), (8, 14, "c"),
              (12, 1, "H"), (12, 14, "H")],
    ),
    "hai": dict(
        kind="elder", head=HEAD_STRAW, body=BODY_ELDER,
        adds_front=[(11, 4, "f"), (11, 5, "f"), (11, 10, "f"), (11, 11, "f"),
                    (12, 5, "f"), (12, 6, "f"), (12, 9, "f"), (12, 10, "f")],
        patches_front=[(10, 4, "f"), (10, 5, "f"), (10, 6, "f"), (10, 9, "f"), (10, 10, "f"), (10, 11, "f")],
        patches_side=[(10, 8, "f"), (10, 9, "f"), (11, 8, "f"), (11, 9, "f"), (12, 8, "f")],
    ),
    "zhong": dict(
        kind="elder", head=HEAD_CAP, body=BODY_ELDER,
        adds=[(12, 1, "H"), (12, 14, "H")],
        patches_front=[(10, 5, "f"), (10, 6, "f"), (10, 9, "f"), (10, 10, "f")],
    ),
}


def _npc_walk_rows(spec, direction, step):
    kind = spec["kind"]
    head = spec["head"]
    body = spec["body"]
    face = FACE if direction == "down" else FACE_BACK if direction == "up" else FACE_SIDE
    neck = NECK if direction != "side" else NECK_SIDE
    if direction == "up":
        upper = BODY8_BACK[kind]
    else:
        upper = body[:8]
    if kind == "female":
        lower = FEMALE_LEGS[step]
    else:
        lower = LEGS[step]
    rows = _compose(head + face + [neck] + upper + lower)
    return rows


def make_npc_walk():
    out = {}
    for name, spec in WALK_SPECS.items():
        for direction, key in (("down", "d"), ("up", "u"), ("side", "s")):
            steps = (1, 2) if direction == "down" else (0, 1, 2)
            for step in steps:
                rows = _npc_walk_rows(spec, direction, step)
                # 0) 附加在底层；再叠加朝向 patch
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
                _put(cv, ["".join(r) for r in g], name)
                out[f"npc_{name}_{key}{step}"] = cv
    return out


def make_kid_walk():
    """小满（矮 2px 版型）仅做正面 2 帧行走 + 待机底图；背面 / 侧面在引擎里回退到正面帧。"""
    out = {}
    rows_head = kid_rows_base()
    for step in (1, 2):
        rows = _compose(rows_head + KID_WALK[step])
        out[f"npc_man_d{step}"] = _rows_cv(rows, "man")
    return out


def kid_rows_base():
    kid_head = [
        "................",
        "................",
        ".....oooooo.....",
        "....oCCCCCCo....",
        "...oCCCCCCCCo...",
        "...occcccccco...",
        "...oCCCCCCCCCo..",
        "...oBBBBBBBBBo..",
    ]
    kid_tail_upper = [
        R("wwwwwwww", 3),
        R("WwgGGGGgWw"),
        R("sWggggggWs"),
        R("ggddttddgg"),
        R("ggggoogggg"),
        R("GgggooGggg"),
    ]
    return kid_head + FACE + [NECK] + kid_tail_upper
