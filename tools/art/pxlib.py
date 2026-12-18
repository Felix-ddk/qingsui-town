# -*- coding: utf-8 -*-
"""像素画基础库：画布、调色板、圆角面板、点阵精灵、像素字体。"""
import os, sys, math, random
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, ".tools", "py"))
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT_PATH = os.path.join(ROOT, ".tools", "fonts", "ark12", "ark-pixel-12px-proportional-zh_hans.ttf")
_fonts = {}


def hexc(s):
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def get_font(size=12):
    if size not in _fonts:
        _fonts[size] = ImageFont.truetype(FONT_PATH, size)
    return _fonts[size]


class Cv:
    def __init__(self, w=240, h=160):
        self.w, self.h = w, h
        self.ox = 0
        self.oy = 0
        self.a = np.zeros((h, w, 4), dtype=np.uint8)

    # ---------- 基础绘制 ----------
    def px(self, x, y, c, a=255):
        x += self.ox
        y += self.oy
        if 0 <= x < self.w and 0 <= y < self.h:
            if a >= 255:
                self.a[y, x, :3] = c
                self.a[y, x, 3] = 255
            else:
                af = a / 255.0
                old = self.a[y, x, :3].astype(np.float32)
                self.a[y, x, :3] = (old * (1 - af) + np.array(c, dtype=np.float32) * af).astype(np.uint8)
                self.a[y, x, 3] = max(int(self.a[y, x, 3]), 255)

    def rect(self, x, y, w, h, c, a=255):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.px(xx, yy, c, a)

    def hline(self, x, y, w, c, a=255):
        self.rect(x, y, w, 1, c, a)

    def vline(self, x, y, h, c, a=255):
        self.rect(x, y, 1, h, c, a)

    def mask(self, m, x, y, c, a=255):
        ys, xs = np.nonzero(m)
        for yy, xx in zip(ys, xs):
            self.px(x + int(xx), y + int(yy), c, a)

    def grid(self, rows, x, y, pal):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                c = pal.get(ch)
                if c is not None:
                    self.px(x + i, y + j, c)

    # ---------- 几何 ----------
    def ellipse(self, cx, cy, rx, ry, c, a=255):
        for yy in range(int(cy - ry - 1), int(cy + ry + 2)):
            for xx in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1.0:
                    self.px(xx, yy, c, a)

    def rrect_mask(self, x, y, w, h, r):
        X, Y = np.meshgrid(np.arange(w), np.arange(h))
        m = np.ones((h, w), dtype=bool)
        for (ox, oy, cond) in (
            (slice(0, r), slice(0, r), None),
        ):
            pass
        # 四角
        yy, xx = np.mgrid[0:h, 0:w]
        inx = (xx < r) & (yy < r)
        iny = (xx < r) & (yy >= h - r)
        inz = (xx >= w - r) & (yy < r)
        inw = (xx >= w - r) & (yy >= h - r)
        for cond, cx, cy in (
            (inx, r - 0.5, r - 0.5),
            (iny, r - 0.5, h - r - 0.5),
            (inz, w - r - 0.5, r - 0.5),
            (inw, w - r - 0.5, h - r - 0.5),
        ):
            inside = ((xx - cx) ** 2 + (yy - cy) ** 2) <= (r - 0.1) ** 2
            m = np.where(cond, inside, m)
        return m

    def rrect(self, x, y, w, h, r, c, a=255):
        self.mask(self.rrect_mask(x, y, w, h, r), x, y, c, a)

    def panel(self, x, y, w, h, fill, border, hi, lo, shadow=(30, 24, 20), r=4):
        """GBA 风对话框：投影 + 深色描边 + 内高光/内暗边。"""
        self.rrect(x + 2, y + 2, w, h, r, shadow, 96)
        self.rrect(x, y, w, h, r, border)
        self.rrect(x + 2, y + 2, w - 4, h - 4, max(1, r - 2), fill)
        # 内侧高光/暗边
        m = self.rrect_mask(x + 3, y + 3, w - 6, h - 6, max(1, r - 2))
        # 上、左一列用 hi，下、右用 lo
        inner = np.zeros_like(m)
        inner[0, :] = True
        inner[:, 0] = True
        self.mask(m & inner, x + 3, y + 3, hi)
        inner2 = np.zeros_like(m)
        inner2[-1, :] = True
        inner2[:, -1] = True
        self.mask(m & inner2, x + 3, y + 3, lo)

    # ---------- 文字 ----------
    def text(self, x, y, s, c, font=None, shadow=None, scale=1):
        font = font or get_font(12)
        pad = 4
        tw = int(font.getlength(s)) + pad * 2
        th = font.size + pad * 2
        img = Image.new("L", (tw, th), 0)
        d = ImageDraw.Draw(img)
        d.text((pad, pad - 3), s, font=font, fill=255)  # 让 y 对齐到字形像素顶部
        m = np.array(img) > 127
        if scale > 1:
            m = np.repeat(np.repeat(m, scale, axis=0), scale, axis=1)
        ox, oy = x - pad * scale, y - pad * scale
        if shadow is not None:
            self.mask(m, ox + scale, oy + scale, shadow)
        self.mask(m, ox, oy, c)

    def text_w(self, s, font=None, scale=1):
        font = font or get_font(12)
        return int(round(font.getlength(s))) * scale

    def save(self, path, scale=1):
        img = Image.fromarray(self.a, "RGBA")
        if scale > 1:
            img = img.resize((self.w * scale, self.h * scale), Image.NEAREST)
        img.save(path)
        return path


# =====================================================================
# 调色板
# =====================================================================
PAL_A = dict(
    name="暖阳（矿石镇式柔和暖色）",
    out="#4a3428", out2="#6b4a35", ink="#3a2a22",
    grass=["#3e7a3c", "#4e8f42", "#67a94a", "#85c257", "#aed96a"],
    leaf_d="#27512f", leaf=["#2f6338", "#3e7a3c", "#4e8f42", "#67a94a", "#85c257"],
    soil=["#7d5234", "#9c6a42", "#b88455", "#d0a06c"],
    soilw=["#4a3123", "#5e3f2c", "#734d35", "#8a5f42"],
    dirt=["#b98c56", "#d2a86e", "#e2bd88", "#f0d4a2"],
    wall=["#b89a68", "#d6bd8a", "#f2e2b8", "#fff5dc"],
    roof=["#7e3328", "#a84434", "#d0614a", "#ec8360", "#ffab7c"],
    wood=["#6b3f27", "#9c5f38", "#c07d48", "#dcae74"],
    water=["#2c5f8c", "#3f7fa8", "#57a0c4", "#8fd0e0", "#e8fbff"],
    ui=dict(fill="#fbf1d6", border="#5a3d2b", hi="#fffbe9", lo="#d8c294", accent="#b34c38", text="#4a3428", dim="#8a6a4c"),
    flower=["#fff6e0", "#ffe27a", "#f28aa0", "#e85a4a"],
    misc=dict(red="#d9534a", red_hi="#f4836e", gold="#f2c94c", gold_d="#c9973a", glass="#9fd6e6", glass_hi="#d8f3f8"),
)

PAL_B = dict(
    name="清风（清亮薄荷 + 蓝瓦白墙）",
    out="#2f3b46", out2="#46586a", ink="#26323c",
    grass=["#2f8a5e", "#3ea56a", "#56bd79", "#7fd690", "#aeeab0"],
    leaf_d="#1f5a48", leaf=["#26705a", "#2f8a5e", "#3ea56a", "#56bd79", "#7fd690"],
    soil=["#6d5145", "#8d6c58", "#a98670", "#c5a68e"],
    soilw=["#3f3330", "#544440", "#6a5650", "#806a62"],
    dirt=["#b79a7c", "#d3b999", "#e6d0b2", "#f5e6cd"],
    wall=["#8ea3b0", "#c3d3dc", "#eef4f4", "#ffffff"],
    roof=["#2c466e", "#3d5c8c", "#5479ae", "#7398c8", "#a3c0e6"],
    wood=["#5d4232", "#876048", "#ac8060", "#cfa680"],
    water=["#1f6a9c", "#2f8cc0", "#4fb0d8", "#8fe0f0", "#e8fdff"],
    ui=dict(fill="#f6fbf7", border="#33424e", hi="#ffffff", lo="#c6d8d2", accent="#2f7f8c", text="#2f3b46", dim="#6d818c"),
    flower=["#ffffff", "#ffe98a", "#f7a8b8", "#f06a6a"],
    misc=dict(red="#e0594f", red_hi="#f78b7c", gold="#f4d05a", gold_d="#c9a23e", glass="#a9e2ee", glass_hi="#e0f8fb"),
)

CH_PAL = {
    "o": "out", "a": "hat_d", "y": "hat", "Y": "hat_hi",
    "h": "hair_d", "H": "hair", "s": "skin", "S": "skin_s", "e": "ink",
    "w": "shirt", "W": "shirt_s", "b": "pants", "B": "pants_hi", "d": "pants_d",
    "t": "btn", "k": "boot", "K": "boot_hi",
}

CH_STYLE = {
    "A": dict(hat_d="#c9a548", hat="#e8c96a", hat_hi="#fbe9a8", hair_d="#5c3a24", hair="#7a5030",
              skin="#f2c79e", skin_s="#d19a72", shirt="#f7f1df", shirt_s="#d8cfb4",
              pants="#4e7fb5", pants_hi="#6b9bd0", pants_d="#33598a", btn="#f2d06a",
              boot="#4a3428", boot_hi="#6b4a35"),
    "B": dict(hat_d="#c9a04a", hat="#efd27a", hat_hi="#fff2b8", hair_d="#4a3b34", hair="#6b5548",
              skin="#f6d0b0", skin_s="#d6a182", shirt="#fbfbf3", shirt_s="#d5dfe0",
              pants="#2f7f8c", pants_hi="#4aa0ac", pants_d="#1f5c68", btn="#f4d05a",
              boot="#3a342e", boot_hi="#5c534a"),
}


def ch_pal(P, variant):
    st = CH_STYLE[variant]
    out = {}
    for k, v in CH_PAL.items():
        out[k] = hexc(st.get(v, P.get(v, "#ff00ff"))) if not (isinstance(P.get(v), str)) else hexc(P[v])
    return out


# =====================================================================
# 点阵精灵
# =====================================================================
FARMER_FRONT = [
    ".....oooooo.....",
    "....oYYYYYYo....",
    "...oYYyyyyyYo...",
    "...oYyyyyyyyo...",
    "..oYyyyyyyyyyo..",
    ".oYYYYYYYYYYYYo.",
    ".oyyyyyyyyyyyyo.",
    "..oooooooooooo..",
    "..ohHHssssHHho..",
    "..oHHssssssSSo..",
    "..oHssessessSo..",
    "..oHssssssssSo..",
    "..oHsssSSsssSo..",
    "...oSssssssSo...",
    "....oossssoo....",
    "...owwwwwwwwo...",
    "..owwWWwwWWwwo..",
    "..obBBbbbbbbbo..",
    "..obBbbttbbdbo..",
    "..obbbbbbbbbdo..",
    "..obbbdbbdbbdo..",
    "..obbbdbbdbbdo..",
    "..oKKdoooodKko..",
    "...ooo....ooo...",
]
