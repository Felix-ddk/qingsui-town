import atlasMeta from "../generated/atlas.json";
import fontMeta from "../generated/font.json";

export const VIEW_W = 320;
export const VIEW_H = 184;
/** 底部状态细条高度：世界视口 = 320×160（上方，20×10 格），细条独立占底部 24px，不遮挡地图 */
export const HUD_H = 24;
export const WORLD_H = VIEW_H - HUD_H;

export const UI = {
  fill: "#fbf1d6", border: "#5a3d2b", hi: "#fffbe9", lo: "#d8c294",
  accent: "#b34c38", text: "#4a3428", dim: "#8a6a4c", gold: "#f2c94c", goldD: "#c9973a",
  white: "#fffdf2", good: "#3e7a3c", bad: "#b34c38", blue: "#3f6f9c", shade: "rgba(24,16,10,0.42)",
};

const SPR = (atlasMeta as any).sprites as Record<string, [number, number, number, number]>;
const GLY = (fontMeta as any).glyphs as Record<string, [number, number, number]>;
const CELL_H = (fontMeta as any).cellH as number;

export class Gfx {
  ctx: CanvasRenderingContext2D;
  atlas: HTMLImageElement;
  fontImg: HTMLImageElement;
  titleImg: HTMLImageElement;
  fontData: any = fontMeta;
  private fcache = new Map<string, HTMLCanvasElement>();
  private fallbackWidthCache = new Map<string, number>();

  constructor(ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, font: HTMLImageElement, title: HTMLImageElement) {
    this.ctx = ctx;
    this.atlas = atlas;
    this.fontImg = font;
    this.titleImg = title;
    ctx.imageSmoothingEnabled = false;
  }

  // ---------- 基础 ----------
  clear(color = "#1c2a1c") {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** 画精灵；x,y 为屏幕像素坐标（左上） */
  spr(name: string, x: number, y: number, flip = false): boolean {
    const sp = SPR[name];
    if (!sp) return false;
    const [sx, sy, sw, sh] = sp;
    const c = this.ctx;
    x = Math.round(x); y = Math.round(y);
    if (flip) {
      c.save();
      c.translate(x + sw, y);
      c.scale(-1, 1);
      c.drawImage(this.atlas, sx, sy, sw, sh, 0, 0, sw, sh);
      c.restore();
    } else {
      c.drawImage(this.atlas, sx, sy, sw, sh, x, y, sw, sh);
    }
    return true;
  }

  /** 按整数倍放大绘制精灵（名册立绘等） */
  sprS(name: string, x: number, y: number, k = 2): boolean {
    const sp = SPR[name];
    if (!sp) return false;
    const [sx, sy, sw, sh] = sp;
    const c = this.ctx;
    c.imageSmoothingEnabled = false;
    c.drawImage(this.atlas, sx, sy, sw, sh, Math.round(x), Math.round(y), sw * k, sh * k);
    return true;
  }

  /** 绕中心旋转绘制精灵（弧度，顺时针；像素最近邻），用于挥动工具 / 鱼竿的朝向变化 */
  sprRot(name: string, cx: number, cy: number, angle: number, flip = false): boolean {
    const sp = SPR[name];
    if (!sp) return false;
    const [sx, sy, sw, sh] = sp;
    const c = this.ctx;
    c.save();
    c.imageSmoothingEnabled = false;
    c.translate(Math.round(cx), Math.round(cy));
    c.rotate(angle);
    if (flip) c.scale(-1, 1);
    c.drawImage(this.atlas, sx, sy, sw, sh, -Math.round(sw / 2), -Math.round(sh / 2), sw, sh);
    c.restore();
    return true;
  }

  sprW(name: string): number { return SPR[name] ? SPR[name][2] : 0; }  sprH(name: string): number { return SPR[name] ? SPR[name][3] : 0; }
  has(name: string): boolean { return !!SPR[name]; }

  /** 半透明矩形 */
  alphaRect(x: number, y: number, w: number, h: number, color: string) {
    const c = this.ctx;
    const prev = c.globalAlpha;
    c.globalAlpha = prev;
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    c.globalAlpha = prev;
  }

  // ---------- 文字（位图字集，零抗锯齿） ----------
  private glyphCanvas(color: string): HTMLCanvasElement {
    let c = this.fcache.get(color);
    if (!c) {
      c = document.createElement("canvas");
      c.width = this.fontImg.width; c.height = this.fontImg.height;
      const g = c.getContext("2d")!;
      g.imageSmoothingEnabled = false;
      g.drawImage(this.fontImg, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      this.fcache.set(color, c);
    }
    return c;
  }

  textW(s: string): number {
    let w = 0;
    for (const ch of s) {
      const g = GLY[ch];
      w += g ? g[2] : this.fallbackWidth(ch);
    }
    return w;
  }

  /**
   * 存档名可以由玩家自由输入，不一定在预烘焙的 1330 字像素字库里。
   * 缺字只用系统字体兜底，常见文案仍然全部走像素字库；否则「语」等名字会显示成问号。
   */
  private fallbackWidth(ch: string): number {
    let w = this.fallbackWidthCache.get(ch);
    if (w === undefined) {
      const c = this.ctx;
      c.save();
      c.font = '12px "Microsoft YaHei", "Noto Sans SC", "PingFang SC", sans-serif';
      w = Math.max(6, Math.ceil(c.measureText(ch).width));
      c.restore();
      this.fallbackWidthCache.set(ch, w);
    }
    return w;
  }

  private rawText(x: number, y: number, s: string, color: string) {
    const img = this.glyphCanvas(color);
    const c = this.ctx;
    let cx = x;
    for (const ch of s) {
      const g = GLY[ch];
      if (!g) {
        if (ch !== " ") {
          c.save();
          c.fillStyle = color;
          c.font = '12px "Microsoft YaHei", "Noto Sans SC", "PingFang SC", sans-serif';
          c.textBaseline = "top";
          c.fillText(ch, cx, y - 2);
          c.restore();
        }
        cx += this.fallbackWidth(ch);
        continue;
      }
      if (ch !== " ") c.drawImage(img, g[0], g[1], g[2], CELL_H, cx, y - 3, g[2], CELL_H);
      cx += g[2];
    }
  }

  /** 绘制一行文字；y 为字形（中文）顶部像素位置 */
  text(x: number, y: number, s: string, color = UI.text, opt?: { shadow?: string; align?: "left" | "center" | "right"; outline?: string }) {
    const w = this.textW(s);
    if (opt?.align === "center") x = Math.round(x - w / 2);
    else if (opt?.align === "right") x = Math.round(x - w);
    if (opt?.outline) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        this.rawText(x + dx, y + dy, s, opt.outline);
      }
    }
    if (opt?.shadow) this.rawText(x + 1, y + 1, s, opt.shadow);
    this.rawText(x, y, s, color);
  }

  /** 自动折行（按宽度，中文逐字断行；\n 强制换行） */
  wrap(s: string, maxW: number): string[] {
    const out: string[] = [];
    for (const para of s.split("\n")) {
      let cur = "";
      for (const ch of para) {
        if (this.textW(cur + ch) > maxW && cur) {
          out.push(cur); cur = ch;
        } else cur += ch;
      }
      out.push(cur);
    }
    return out;
  }

  // ---------- UI 面板 ----------
  panel(x: number, y: number, w: number, h: number, opt?: { fill?: string; border?: string; r?: number; shadow?: boolean }) {
    const c = this.ctx;
    const r = opt?.r ?? 4;
    const fill = opt?.fill ?? UI.fill;
    const border = opt?.border ?? UI.border;
    if (opt?.shadow !== false) {
      c.fillStyle = UI.shade;
      c.beginPath(); (c as any).roundRect(x + 2, y + 2, w, h, r); c.fill();
    }
    c.fillStyle = border;
    c.beginPath(); (c as any).roundRect(x, y, w, h, r); c.fill();
    c.fillStyle = fill;
    c.beginPath(); (c as any).roundRect(x + 2, y + 2, w - 4, h - 4, Math.max(1, r - 2)); c.fill();
    // 内高光 / 内暗边
    this.rect(x + r, y + 3, w - 2 * r, 1, UI.hi);
    this.rect(x + 3, y + r, 1, h - 2 * r, UI.hi);
    this.rect(x + r, y + h - 4, w - 2 * r, 1, UI.lo);
  }

  /** 小进度条 */
  bar(x: number, y: number, w: number, h: number, ratio: number, color: string, bg = "#3a2a22") {
    ratio = Math.max(0, Math.min(1, ratio));
    this.rect(x - 1, y - 1, w + 2, h + 2, UI.border);
    this.rect(x, y, w, h, bg);
    const fw = Math.round(w * ratio);
    if (fw > 0) {
      this.rect(x, y, fw, h, color);
      this.rect(x, y, fw, 1, "rgba(255,255,255,0.35)");
    }
  }
}

export function hexToRgba(hex: string, a: number): string {
  const s = hex.replace("#", "");
  const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
