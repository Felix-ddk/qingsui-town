# -*- coding: utf-8 -*-
"""扫描源码中出现的所有字符，用 Ark Pixel 12px 烘焙成位图字集（font.png + font.json）。
零抗锯齿、Windows / Android 渲染完全一致。"""
import os, sys, json, re, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import ROOT, FONT_PATH, get_font
import numpy as np
from PIL import Image, ImageDraw

EXTRA = ("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
         " !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"
         "，。、；：？！…—·～「」『』（）《》〈〉【】“”‘’￥×÷＋－＝→←↑↓▲▼◀▶★☆♪♫"
         "年月日周星期春夏秋冬晴雨雪台风暴风雪一二三四五六七八九十百千万亿元个只条件次点分秒"
         "体力金钱背包种子道具等级经验值存档读取新游戏继续设置音量关开返回确定取消")


def strip_comments(src):
    """去掉 // 行注释和 /* */ 块注释（只保留真正会显示给玩家的文案）"""
    src = re.sub(r"/\*[\s\S]*?\*/", "", src)
    return re.sub(r"//[^\n]*", "", src)


def collect_chars():
    chars = set(EXTRA)
    files = glob.glob(os.path.join(ROOT, "src", "**", "*.ts"), recursive=True)
    files += glob.glob(os.path.join(ROOT, "web", "index.html"))
    pat = re.compile(r"[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef\u2010-\u203f]")
    for fp in files:
        with open(fp, encoding="utf-8") as f:
            text = f.read()
        if fp.endswith(".ts"):
            text = strip_comments(text)
        for ch in pat.findall(text):
            chars.add(ch)
    return sorted(chars, key=ord)


def missing_glyphs(chars):
    """Ark Pixel 字库并不覆盖所有汉字（例如 然 / 热 / 即 / 药 都缺）。
    缺字会被画成空心方框，所以在这里直接拦下来，列出是哪些字。"""
    from fontTools.ttLib import TTFont
    cmap = TTFont(FONT_PATH).getBestCmap()
    return [ch for ch in chars if kind_is_cjk(ch) and ord(ch) not in cmap]


def kind_is_cjk(ch):
    return "\u4e00" <= ch <= "\u9fff"


def main():
    font = get_font(12)
    chars = collect_chars()
    missing = missing_glyphs(chars)
    if missing:
        sys.stderr.write("[font] 字库里没有这些字（会显示成方框），请换个说法：\n  " + " ".join(missing) + "\n")
        sys.exit(2)
    CELL_H = 16
    W = 512
    cx = cy = 0
    row_h = 0
    glyphs = {}
    placements = []
    for ch in chars:
        adv = int(round(font.getlength(ch)))
        if adv <= 0:
            adv = 3
        if cx + adv > W:
            cx = 0; cy += row_h; row_h = 0
        img = Image.new("L", (adv, CELL_H), 0)
        d = ImageDraw.Draw(img)
        d.text((0, 0), ch, font=font, fill=255)
        mask = np.array(img) > 127
        glyphs[ch] = [cx, cy, adv]
        placements.append((cx, cy, mask))
        cx += adv
        row_h = max(row_h, CELL_H)
    H = ((cy + row_h + 15) // 16) * 16
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    for gx, gy, mask in placements:
        h, w = mask.shape
        ys, xs = np.nonzero(mask)
        atlas[gy + ys, gx + xs, 0] = 255
        atlas[gy + ys, gx + xs, 1] = 255
        atlas[gy + ys, gx + xs, 2] = 255
        atlas[gy + ys, gx + xs, 3] = 255
    out_dir = os.path.join(ROOT, "web", "assets")
    gen_dir = os.path.join(ROOT, "src", "generated")
    os.makedirs(out_dir, exist_ok=True); os.makedirs(gen_dir, exist_ok=True)
    Image.fromarray(atlas, "RGBA").save(os.path.join(out_dir, "font.png"), optimize=True)
    data = {"cellH": CELL_H, "w": W, "h": H, "glyphs": glyphs}
    with open(os.path.join(out_dir, "font.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(gen_dir, "font.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"[font] {len(chars)} glyphs -> {W}x{H}, {os.path.getsize(os.path.join(out_dir, 'font.png')) // 1024} KB")


if __name__ == "__main__":
    main()
