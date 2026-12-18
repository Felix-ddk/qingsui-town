export type Btn = "up" | "down" | "left" | "right" | "a" | "b" | "c" | "menu" | "bag";

/**
 * 电脑端主操作已改为鼠标：左键=确定/互动、右键=返回/按住奔跑、滚轮=切换工具。
 * Esc 保留打开菜单；Enter、J、K、L 不再绑定；F 直接打开/关闭背包（仅电脑键盘，手机端没有）。
 * 方向键 / WASD 移动；Z/X/C/空格仅作键盘备选，不出现在新版按键指引里。
 */
export const KEYMAP: Record<string, Btn> = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  KeyZ: "a", Space: "a",
  KeyX: "b",
  KeyC: "c", KeyR: "c",
  Escape: "menu",
  KeyF: "bag",
};

export class Input {
  down = new Set<Btn>();
  private edge = new Set<Btn>();
  private rep = new Map<Btn, number>();
  onFirstInput: (() => void) | null = null;
  keyboardActive = false;

  constructor() {
    window.addEventListener("keydown", (e) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const b = KEYMAP[e.code];
      if (!b) return;
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      if (e.repeat) return;
      this.keyboardActive = true;
      this.onFirstInput?.();
      this.press(b);
    });
    window.addEventListener("keyup", (e) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const b = KEYMAP[e.code];
      if (!b) return;
      this.release(b);
    });
    window.addEventListener("blur", () => { this.down.clear(); });
  }

  /** 键盘 / 触摸按钮 按下 */
  press(b: Btn) {
    if (this.down.has(b)) return;
    this.down.add(b);
    this.edge.add(b);
    this.rep.set(b, 0.36);
  }

  release(b: Btn) {
    this.down.delete(b);
    this.rep.delete(b);
  }

  /** 每个逻辑帧开始时调用，处理自动连发 */
  tick(dt: number) {
    for (const b of Array.from(this.down)) {
      const t = this.rep.get(b);
      if (t === undefined) continue;
      const nt = t - dt;
      if (nt <= 0) {
        this.edge.add(b);
        this.rep.set(b, 0.11);
      } else this.rep.set(b, nt);
    }
  }

  isDown(b: Btn): boolean { return this.down.has(b); }
  hit(b: Btn): boolean { return this.edge.has(b); }
  endFrame() { this.edge.clear(); }
  clear() { this.down.clear(); this.edge.clear(); this.rep.clear(); }
}
