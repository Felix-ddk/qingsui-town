// 存档桥：Windows(WebView2) / Android(JavascriptInterface) / 浏览器(localStorage 兜底)
// v0.7 支持按游戏内命名保存多个独立存档文件：<名字>.json
export interface WriteResult { ok: boolean; path?: string }

type Reply = { ok: boolean; data: string };
const WEB_PREFIX = "qingsui_slot:";

export class Bridge {
  kind: "win" | "android" | "web" = "web";
  private seq = 1;
  private pending = new Map<number, (r: Reply) => void>();
  private backHandler: (() => void) | null = null;

  constructor() {
    const w = window as any;
    if (w.chrome && w.chrome.webview && typeof w.chrome.webview.postMessage === "function") {
      this.kind = "win";
      w.__bridgeReply = (msg: string) => {
        const m1 = msg.indexOf("|"); const m2 = msg.indexOf("|", m1 + 1);
        if (m1 < 0 || m2 < 0) return;
        const id = parseInt(msg.slice(1, m1), 10);
        const ok = msg.slice(m1 + 1, m2) === "1";
        const data = msg.slice(m2 + 1);
        const cb = this.pending.get(id);
        if (cb) { this.pending.delete(id); cb({ ok, data }); }
      };
      try { w.chrome.webview.addEventListener("message", (e: any) => w.__bridgeReply(String(e.data))); } catch { /* ignore */ }
    } else if (w.FarmNative && typeof w.FarmNative.readSave === "function") {
      this.kind = "android";
      w.__handleBack = () => { this.backHandler?.(); };
    }
  }

  private winCall(cmd: string, payload = ""): Promise<Reply> {
    const w = window as any;
    const id = this.seq++;
    return new Promise<Reply>((resolve) => {
      let done = false;
      const finish = (r: Reply) => { if (!done) { done = true; resolve(r); } };
      this.pending.set(id, finish);
      try { w.chrome.webview.postMessage("#" + id + "|" + cmd + "|" + payload); } catch { finish({ ok: false, data: "" }); }
      window.setTimeout(() => { if (!done) { this.pending.delete(id); finish({ ok: false, data: "" }); } }, 5000);
    });
  }

  private webKeys(): string[] {
    const out: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(WEB_PREFIX)) out.push(k.slice(WEB_PREFIX.length));
      }
    } catch { /* ignore */ }
    return out;
  }

  /** 所有命名存档的名字（不保证内容有效，由上层 parseSave 过滤）。 */
  async listSaveNames(): Promise<string[]> {
    if (this.kind === "win") {
      const r = await this.winCall("list");
      if (!r.ok) return [];
      return Array.from(new Set(r.data.split(/\r?\n/).map((s) => s.replace(/\.json$/i, "").trim()).filter(Boolean)));
    }
    if (this.kind === "android") {
      try {
        const s = String((window as any).FarmNative.listSaves() || "");
        return Array.from(new Set(s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)));
      } catch { return []; }
    }
    return this.webKeys().sort((a, b) => a.localeCompare(b, "zh-CN"));
  }

  async readSaveNamed(name: string): Promise<string | null> {
    if (this.kind === "win") {
      const r = await this.winCall("read", name);
      return r.ok && r.data ? r.data : null;
    }
    if (this.kind === "android") {
      try { return (window as any).FarmNative.readSaveNamed(name) || null; } catch { return null; }
    }
    try { return localStorage.getItem(WEB_PREFIX + name); } catch { return null; }
  }

  async writeSaveNamed(name: string, json: string): Promise<WriteResult> {
    if (this.kind === "win") {
      const r = await this.winCall("write", name + "\n" + json);
      return { ok: r.ok, path: r.data || undefined };
    }
    if (this.kind === "android") {
      try { return { ok: !!(window as any).FarmNative.writeSaveNamed(name, json) }; } catch { return { ok: false }; }
    }
    try { localStorage.setItem(WEB_PREFIX + name, json); return { ok: true, path: "浏览器本地存储" }; } catch { return { ok: false }; }
  }

  async deleteSaveNamed(name: string): Promise<WriteResult> {
    if (this.kind === "win") {
      const r = await this.winCall("delete", name);
      return { ok: r.ok, path: r.data || undefined };
    }
    if (this.kind === "android") {
      try { return { ok: !!(window as any).FarmNative.deleteSaveNamed(name) }; } catch { return { ok: false }; }
    }
    try { localStorage.removeItem(WEB_PREFIX + name); return { ok: true }; } catch { return { ok: false }; }
  }

  async renameSaveNamed(oldName: string, newName: string): Promise<WriteResult> {
    if (this.kind === "win") {
      const r = await this.winCall("rename", oldName + "\n" + newName);
      return { ok: r.ok };
    }
    if (this.kind === "android") {
      try { return { ok: !!(window as any).FarmNative.renameSaveNamed(oldName, newName) }; } catch { return { ok: false }; }
    }
    try {
      const s = localStorage.getItem(WEB_PREFIX + oldName);
      if (s === null) return { ok: false };
      localStorage.setItem(WEB_PREFIX + newName, s);
      localStorage.removeItem(WEB_PREFIX + oldName);
      return { ok: true };
    } catch { return { ok: false }; }
  }

  /** 旧版单存档读取（仅用于首次升级时迁移为“旧存档”） */
  async loadLegacy(): Promise<string | null> {
    if (this.kind === "win") {
      const r = await this.winCall("load");
      return r.ok && r.data ? r.data : null;
    }
    if (this.kind === "android") {
      try { const s = (window as any).FarmNative.readSave(); return s && s.length > 10 ? s : null; } catch { return null; }
    }
    try { return localStorage.getItem("qingsui_save"); } catch { return null; }
  }

  async exportCopy(json: string, name = "存档"): Promise<WriteResult> {
    if (this.kind === "win") {
      const r = await this.winCall("export", name + "\n" + json);
      return { ok: r.ok, path: r.data || undefined };
    }
    if (this.kind === "android") {
      try {
        const native = (window as any).FarmNative;
        // 必须通过 FarmNative.xxx(...) 直接调用：把方法存进局部变量再调用会丢失接收者，
        // Android WebView 的 JS 桥会抛 Illegal invocation，表现就是「导出失败：无法写入文件」。
        const p = typeof native.exportSaveNamed === "function"
          ? String(native.exportSaveNamed(name, json) || "")
          : String(native.exportSave(json) || "");
        return p ? { ok: true, path: p } : { ok: false };
      } catch { return { ok: false }; }
    }
    try {
      const blob = new Blob([json], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name + ".json"; a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return { ok: true, path: "下载文件夹" };
    } catch { return { ok: false }; }
  }

  openFolder() {
    try {
      if (this.kind === "win") (window as any).chrome.webview.postMessage("#0|openFolder|");
      else if (this.kind === "android") (window as any).FarmNative.openFolder();
    } catch { /* ignore */ }
  }

  exit() {
    try {
      if (this.kind === "win") (window as any).chrome.webview.postMessage("#0|quit|");
      else if (this.kind === "android") (window as any).FarmNative.exitApp();
    } catch { /* ignore */ }
  }

  onBack(fn: () => void) { this.backHandler = fn; }

  savePathHint(name?: string): string {
    const n = name || "<存档名>";
    if (this.kind === "win") return `文档\\青穗小镇\\${n}.json`;
    if (this.kind === "android") return `Android/data/com.qingsuitown.game/files/saves/${n}.json`;
    return "浏览器本地存储";
  }
}
