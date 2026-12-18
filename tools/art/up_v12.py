# -*- coding: utf-8 -*-
"""v0.12.0 美术增量：
- 农舍二楼木楼梯（32×48）：
  stairs_up   —— 一楼靠墙的上楼楼梯（台阶由下往上收进门洞，两侧带扶手）；
  stairs_down —— 二楼地板上的下楼楼梯口（扶手围边，台阶向下渐暗）。
配色沿用方案 A「暖阳」，与室内木地板 / 木家具同一色系。"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc

P = PAL_A
OUT = hexc(P["out"]); OUT2 = hexc(P["out2"])
WOOD = [hexc(c) for c in P["wood"]]
WALL = [hexc(c) for c in P["wall"]]
DARK = (52, 34, 26)
DARK2 = (74, 48, 34)


def mix(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


def _rail(cv, x, y0, y1, side):
    """竖向扶手：x 为栏杆左沿；side=0 左栏 / 1 右栏。"""
    cv.rect(x, y0, 4, y1 - y0, OUT)
    cv.rect(x + 1, y0 + 1, 2, y1 - y0 - 2, WOOD[1])
    if side == 0:
        cv.vline(x + 1, y0 + 1, y1 - y0 - 2, WOOD[2])
    else:
        cv.vline(x + 1, y0 + 1, y1 - y0 - 2, WOOD[3])
    # 立柱横档（木纹短线）
    for yy in range(y0 + 4, y1 - 2, 7):
        cv.hline(x + 1, yy, 2, WOOD[0])
    # 柱头
    cv.rect(x - 1, y0 - 2, 6, 4, OUT)
    cv.rect(x, y0 - 1, 4, 2, WOOD[3])
    cv.px(x + 1, y0 - 1, (255, 236, 196))


def make_stairs_up():
    cv = Cv(32, 48)
    # 底部落地影
    cv.rect(4, 44, 24, 3, (58, 40, 30))
    for xx in range(5, 27):
        cv.px(xx, 46, (70, 48, 34))
    # 门洞（伸进上方墙体）：木门框 + 深色洞口
    cv.rect(5, 0, 22, 15, OUT)
    cv.rect(6, 0, 20, 14, DARK)
    cv.hline(6, 0, 20, WOOD[1]); cv.vline(6, 0, 14, WOOD[2])
    cv.vline(25, 0, 14, WOOD[0]); cv.vline(26, 0, 15, OUT)
    cv.rect(7, 1, 18, 3, (36, 24, 18))
    # 由下往上的台阶：越往上越窄、越暗（伸进门洞）
    n = 8
    for i in range(n):
        y = 39 - i * 4
        inset = 2 + (i * 4) // 8 // 2  # 0..? 轻微收窄
        x0 = 4 + (i // 2)
        x1 = 28 - (i // 2)
        # 踏步面
        face = mix(WOOD[2], DARK2, i / (n + 2.0))
        top = mix(WOOD[3], WOOD[1], i / (n + 1.0))
        riser = mix(WOOD[1], DARK, i / (n + 1.0))
        cv.rect(x0, y, x1 - x0, 4, OUT)
        cv.hline(x0 + 1, y, x1 - x0 - 2, top)
        cv.rect(x0 + 1, y + 1, x1 - x0 - 2, 2, face)
        cv.hline(x0 + 1, y + 3, x1 - x0 - 2, riser)
        # 踏步左侧受光 / 右侧背光
        cv.px(x0 + 1, y + 1, (255, 236, 196))
        cv.px(x0 + 1, y + 2, top)
        cv.px(x1 - 2, y + 2, riser)
    # 两侧扶手
    _rail(cv, 0, 10, 40, 0)
    _rail(cv, 28, 10, 40, 1)
    # 楼梯脚下的扶手柱（圆头）
    for (px, hi) in ((1, True), (29, True)):
        cv.rect(px - 1, 38, 5, 7, OUT)
        cv.rect(px, 39, 3, 5, WOOD[1])
        cv.px(px + 1, 39, WOOD[3])
    return cv


def make_stairs_down():
    cv = Cv(32, 48)
    # 楼梯口外沿描边 + 地板上的一圈浅影
    cv.rect(2, 5, 28, 40, OUT)
    cv.rect(3, 6, 26, 38, DARK)
    # 台阶：从靠墙的上沿往下逐级变暗（越走越深）
    n = 8
    for i in range(n):
        y = 8 + i * 4
        face = mix(WOOD[2], DARK, i / (n - 1.0) * 0.85)
        top = mix(WOOD[3], DARK2, i / (n - 1.0))
        riser = mix(WOOD[1], DARK, i / (n - 1.0))
        cv.hline(4, y, 24, top)
        cv.rect(4, y + 1, 24, 2, face)
        cv.hline(4, y + 3, 24, riser)
    # 最深处压暗
    cv.rect(4, 40, 24, 3, (34, 22, 18))
    # 上沿横扶手（靠墙一边）+ 两侧竖扶手
    cv.rect(0, 4, 32, 4, OUT)
    cv.rect(1, 5, 30, 2, WOOD[2])
    cv.hline(2, 5, 28, WOOD[3])
    cv.hline(2, 6, 28, WOOD[0])
    for px in (3, 14, 25):
        cv.rect(px, 2, 4, 5, OUT)
        cv.rect(px + 1, 3, 2, 3, WOOD[1])
        cv.px(px + 1, 3, WOOD[3])
    _rail(cv, 0, 8, 41, 0)
    _rail(cv, 28, 8, 41, 1)
    # 楼梯口下沿收边
    cv.hline(3, 43, 26, OUT2)
    cv.hline(4, 44, 24, (58, 40, 30))
    return cv


def build_all():
    return {
        "stairs_up": make_stairs_up(),
        "stairs_down": make_stairs_down(),
    }


if __name__ == "__main__":
    from PIL import Image
    out = build_all()
    sheet = Image.new("RGBA", (8 * 40, 60), (214, 190, 150, 255))
    for i, (k, cv) in enumerate(out.items()):
        im = Image.fromarray(cv.a, "RGBA")
        sheet.alpha_composite(im, (8 + i * 44, 6))
    os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".tmp"), exist_ok=True)
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".tmp", "v12_stairs.png")
    sheet.save(p)
    print("saved", p)
