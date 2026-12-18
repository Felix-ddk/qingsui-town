# -*- coding: utf-8 -*-
"""游戏资产生成总装（M6 起精简为纯编排）：各主题模块逐像素程序化绘制 → web/assets/atlas.png + atlas.json。
  up_tiles      19 块 16×16 地砖
  up_buildings  7 家店铺 + 3 种农舍（锚点 (6,-12)）
  up_nature     树 / 灌木 / 大石 / 喷泉 / 栅栏 / 出货箱 / 邮箱
  up_chars      玩家（行走 / 待机眨眼 / 挥工具）+ 12 位镇民（三向行走帧）
  up_animals    M3 牧场：鸡舍 / 畜棚 / 筒仓 / 动物 / 蛋奶毛图标
  up_m45        M4/M5：矿洞 / 钓鱼 / 矿石 / 料理 / 厨具 / 小矮人 / 节日 / 信物
  up_v07        v0.7：狗窝 / 呼叫铃 / 储物箱 / 矿洞泥土 / 鱼饵 / 采集物
  up_m6         M6：室内家具 / 路牌 / 贴花 / 杂物 / 工具·天气·界面图标 / 22 种作物与种子袋 / 12 位立绘
  up_seasons    v0.10.0：四季地砖 / 冰面 / 季相树木与灌木（春花草 / 夏浓绿 / 秋金黄 / 冬雪）
  up_v11        v0.11.0：男主角 / 8 位新镇民与立绘 / 居民住宅外墙 / 农舍二三级扩建 / 鸡舍畜棚扩大 / 鎏金蹄铁
  up_v12        v0.12.0：农舍二楼木楼梯（stairs_up / stairs_down）
旧版散落在本文件里的单件生成函数已全部迁出并删除（不再有可回落的旧图）。"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pxlib import Cv, PAL_A, hexc, ROOT
from sample import build_title
import numpy as np
from PIL import Image
import up_tiles, up_buildings, up_nature, up_chars, up_animals, up_m45, up_v07, up_m6, up_seasons, up_v11, up_v12

P = PAL_A
SPRITES = {}
HOUSE_KEYS = ("house", "house_b", "house_c")


def put(name, cv, anchor=(0, 0)):
    assert name not in SPRITES, name
    SPRITES[name] = (cv.a.copy(), anchor)


def build_all_sprites():
    for k, cv in up_tiles.build_tiles().items():
        put(k, cv)
    for k, cv in up_buildings.build_shops().items():
        put(k, cv, (6, -12) if k in HOUSE_KEYS else (0, 0))
    for k, cv in up_nature.build_nature().items():
        put(k, cv)
    for k, cv in up_chars.build_chars().items():
        put(k, cv)
    for mod in (up_animals, up_m45, up_v07, up_m6, up_seasons, up_v11, up_v12):
        for k, cv in mod.build_all().items():
            put(k, cv)


def pack():
    items = sorted(SPRITES.items(), key=lambda kv: (-kv[1][0].shape[0], kv[0]))
    W = 512
    x = y = rowh = 0
    pos = {}
    for name, (arr, anc) in items:
        h, w = arr.shape[:2]
        if x + w > W:
            x = 0; y += rowh + 1; rowh = 0
        pos[name] = [int(x), int(y), int(w), int(h)]
        x += w + 1
        rowh = max(rowh, h)
    H = 1
    while H < y + rowh:
        H *= 2
    atlas = np.zeros((H, W, 4), np.uint8)
    for name, (arr, anc) in items:
        ax, ay, w, h = pos[name]
        atlas[ay:ay + h, ax:ax + w] = arr
    anchors = {k: list(v[1]) for k, v in SPRITES.items() if tuple(v[1]) != (0, 0)}
    return atlas, {"sprites": pos, "anchors": anchors, "w": W, "h": H}


def make_app_icon():
    # 256×256 图标：暖色圆角底 + 萝卜（取 M6 新作物图）
    G = lambda i: hexc(P["grass"][i])
    OUT = hexc(P["out"])
    cv = Cv(64, 64)
    cv.rrect(2, 2, 60, 60, 12, OUT)
    cv.rrect(4, 4, 56, 56, 10, (242, 226, 184))
    cv.rect(4, 44, 56, 16, G(2)); cv.hline(4, 44, 56, G(3))
    for (x, y) in [(10, 50), (22, 54), (44, 50), (52, 55), (16, 57), (38, 56)]:
        cv.px(x, y, G(1)); cv.px(x + 1, y - 1, G(1)); cv.px(x + 2, y, G(1)); cv.px(x + 1, y, G(4))
    src = up_m6.CROPS["turnip"]()
    ys, xs = np.nonzero(src.a[:, :, 3] > 0)
    for yy, xx in zip(ys, xs):
        c = src.a[yy, xx, :3]
        for dy in range(3):
            for dx in range(3):
                cv.px(16 + xx * 3 + dx, 8 + yy * 3 + dy, tuple(int(v) for v in c))
    img = Image.fromarray(cv.a, "RGBA").resize((256, 256), Image.NEAREST)
    img.save(os.path.join(ROOT, "web", "assets", "icon.png"))
    os.makedirs(os.path.join(ROOT, "shells", "windows"), exist_ok=True)
    img.save(os.path.join(ROOT, "shells", "windows", "icon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    os.makedirs(os.path.join(ROOT, "shells", "android", "res", "mipmap-xxxhdpi"), exist_ok=True)
    img.resize((192, 192), Image.NEAREST).save(os.path.join(ROOT, "shells", "android", "res", "mipmap-xxxhdpi", "ic_launcher.png"))
    img.resize((512, 512), Image.NEAREST).save(os.path.join(ROOT, "web", "assets", "icon512.png"))


def main():
    build_all_sprites()
    atlas, meta = pack()
    out_dir = os.path.join(ROOT, "web", "assets"); gen_dir = os.path.join(ROOT, "src", "generated")
    os.makedirs(out_dir, exist_ok=True); os.makedirs(gen_dir, exist_ok=True)
    Image.fromarray(atlas, "RGBA").save(os.path.join(out_dir, "atlas.png"), optimize=True)
    with open(os.path.join(out_dir, "atlas.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(gen_dir, "atlas.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    # 标题背景（320×184，不含底部提示文字）
    t = build_title(P, "A", with_ui=False, W=320, H=184)
    t.save(os.path.join(out_dir, "title.png"))
    make_app_icon()
    print(f"[assets] {len(meta['sprites'])} sprites, atlas {meta['w']}x{meta['h']}, {os.path.getsize(os.path.join(out_dir, 'atlas.png')) // 1024} KB")
    print(f"[assets] title {os.path.getsize(os.path.join(out_dir, 'title.png')) // 1024} KB")


if __name__ == "__main__":
    main()
