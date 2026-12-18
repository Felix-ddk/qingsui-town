// 8-bit 风 WebAudio 合成：BGM 与音效，零音频资源体积
export type Wave = OscillatorType;
export interface Track {
  bpm: number;
  wave: Wave;
  /** [midi, 拍数]；总拍数即一轮循环长度 */
  mel: [number, number][];
  bass: [number, number][];
  /** 每 4 拍一个和弦（三和弦），铺八分音符琶音 */
  arp?: number[][];
  /** 8 个八分音符一循环的打击乐：k 底鼓 / s 军鼓 / h 闭镲 / H 开镲 / . 休止 */
  perc?: string;
  leadVol?: number;
}

/**
 * 曲库（v0.8.0 扩曲）：
 * farm / town 重编为 32 拍 A+B 两段；新增 valley（山谷）、night（入夜）、rain（雨雪天）、festival（节日）；
 * 旧曲 house / beach / mine 修正拍数对齐（海滩曲原先旋律 14 拍、低音 16 拍，循环后低音会错位叠进下一轮）。
 */
export const TRACKS: Record<string, Track> = {
  // 农场：C 大调 118 bpm / 32 拍（A 8 小节 + B 8 小节）
  farm: {
    bpm: 118, wave: "square",
    mel: [
      [76, 1], [79, 1], [81, 1], [79, 1], [76, 1], [74, 1], [72, 2],
      [74, 1], [76, 1], [79, 1], [81, 1], [84, 1], [81, 1], [79, 2],
      [81, 1], [84, 1], [86, 1], [84, 1], [81, 1], [79, 1], [76, 2],
      [79, 1], [81, 1], [79, 1], [74, 1], [76, 1], [72, 1], [72, 2],
    ],
    bass: [
      [48, 1], [55, 1], [48, 1], [55, 1], [41, 1], [48, 1], [41, 1], [48, 1], [48, 1], [55, 1], [48, 1], [55, 1], [43, 1], [50, 1], [43, 1], [50, 1],
      [45, 1], [52, 1], [45, 1], [52, 1], [41, 1], [48, 1], [41, 1], [48, 1], [43, 1], [50, 1], [43, 1], [50, 1], [48, 1], [55, 1], [48, 1], [55, 1],
    ],
    arp: [[60, 64, 67], [65, 69, 72], [60, 64, 67], [55, 59, 62], [57, 60, 64], [65, 69, 72], [55, 59, 62], [60, 64, 67]],
    perc: "k...h.h.",
  },
  // 小镇：C 大调 124 bpm / 32 拍
  town: {
    bpm: 124, wave: "square",
    mel: [
      [72, 1], [76, 1], [79, 1], [76, 1], [81, 1], [79, 1], [76, 1], [72, 1], [74, 1], [77, 1], [81, 1], [77, 1], [79, 2], [76, 2],
      [79, 1], [81, 1], [84, 1], [81, 1], [79, 1], [76, 1], [72, 2], [74, 1], [76, 1], [77, 1], [79, 1], [76, 1], [74, 1], [72, 2],
    ],
    bass: [
      [48, 1], [55, 1], [48, 1], [55, 1], [45, 1], [52, 1], [45, 1], [52, 1], [41, 1], [48, 1], [41, 1], [48, 1], [43, 1], [50, 1], [43, 1], [50, 1],
      [48, 1], [55, 1], [48, 1], [55, 1], [45, 1], [52, 1], [45, 1], [52, 1], [41, 1], [48, 1], [41, 1], [48, 1], [43, 1], [50, 1], [43, 1], [50, 1],
    ],
    arp: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62], [60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62]],
    perc: "k.h.s.h.",
  },
  // 农舍：C 大调 92 bpm / 16 拍
  house: {
    bpm: 92, wave: "triangle",
    mel: [[72, 2], [76, 1], [74, 1], [72, 1], [69, 1], [71, 2], [74, 2], [72, 1], [76, 1], [74, 1], [72, 1], [74, 2]],
    bass: [[48, 4], [45, 4], [41, 4], [43, 4]],
    arp: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62]],
    perc: "..h...h.",
  },
  // 海滩：C 大调 84 bpm / 16 拍（修正旋律补足 16 拍）
  beach: {
    bpm: 84, wave: "triangle",
    mel: [[72, 1], [74, 1], [76, 2], [79, 1], [76, 1], [74, 1], [72, 1], [69, 1], [72, 1], [74, 2], [67, 2], [72, 2]],
    bass: [[48, 2], [52, 2], [53, 2], [55, 2], [48, 2], [52, 2], [43, 2], [43, 2]],
    arp: [[60, 64, 67], [52, 55, 60], [57, 60, 65], [55, 59, 62]],
    perc: "..h..h..",
  },
  // 山谷（M6 新曲）：C 大调 98 bpm / 16 拍
  valley: {
    bpm: 98, wave: "square", leadVol: 0.085,
    mel: [[74, 1], [79, 1], [81, 2], [79, 1], [74, 1], [76, 2], [72, 1], [76, 1], [79, 1], [76, 1], [74, 2], [67, 2]],
    bass: [[48, 4], [45, 4], [41, 4], [43, 4]],
    arp: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62]],
    perc: "h...h.h.",
  },
  // 矿洞：A 小调 84 bpm / 16 拍
  mine: {
    bpm: 84, wave: "triangle",
    mel: [[69, 2], [72, 2], [74, 1], [72, 1], [69, 2], [67, 1], [69, 1], [72, 2], [69, 2], [67, 2]],
    bass: [[45, 4], [41, 4], [43, 4], [45, 4]],
    arp: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [57, 60, 64]],
    perc: "k.....h.",
  },
  // 夜晚（M6 新曲）：C 大调 76 bpm / 16 拍，柔和无鼓点
  night: {
    bpm: 76, wave: "triangle", leadVol: 0.15,
    mel: [[72, 2], [76, 1], [79, 1], [81, 2], [79, 2], [76, 2], [74, 1], [76, 1], [72, 2], [67, 2]],
    bass: [[48, 4], [45, 4], [41, 4], [43, 4]],
    arp: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
  },
  // 雨雪天（M6 新曲）：C 大调 78 bpm / 16 拍
  rain: {
    bpm: 78, wave: "triangle", leadVol: 0.17,
    mel: [
      [76, 1], [74, 1], [72, 1], [74, 1], [69, 1], [72, 1], [76, 1], [74, 1],
      [72, 1], [74, 1], [72, 2], [69, 1], [67, 1], [72, 2],
    ],
    bass: [[48, 4], [45, 4], [41, 4], [43, 4]],
    arp: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62]],
    perc: "..h...h.",
  },
  // 节日（M6 新曲）：C 大调 132 bpm / 16 拍，欢快鼓点
  festival: {
    bpm: 132, wave: "square",
    mel: [
      [72, 1], [72, 1], [76, 1], [79, 1], [81, 1], [79, 1], [76, 1], [72, 1],
      [74, 1], [77, 1], [81, 1], [79, 1], [76, 1], [74, 1], [72, 2],
    ],
    bass: [
      [48, 1], [55, 1], [48, 1], [55, 1], [41, 1], [48, 1], [41, 1], [48, 1],
      [43, 1], [50, 1], [43, 1], [50, 1], [48, 1], [55, 1], [48, 1], [55, 1],
    ],
    arp: [[60, 64, 67], [53, 57, 60], [55, 59, 62], [60, 64, 67]],
    perc: "k.hks.hs",
  },
};

function hz(m: number): number { return 440 * Math.pow(2, (m - 69) / 12); }

/** 曲目信息（供测试 / 选曲校验）：总拍数、循环秒数、每轮声部音符数 */
export function trackInfo(name: string): { beats: number; seconds: number; voices: number; bassBeats: number; arpChords: number } | null {
  const tr = TRACKS[name];
  if (!tr) return null;
  const beats = tr.mel.reduce((a, b) => a + b[1], 0);
  const bassBeats = tr.bass.reduce((a, b) => a + b[1], 0);
  const arpSteps = tr.arp ? Math.round(beats * 2) : 0;
  const percPerBar = tr.perc ? tr.perc.replace(/\./g, "").length : 0;
  const bars = tr.perc ? Math.ceil(beats / (tr.perc.length / 2)) : 0;
  const percVoices = tr.perc ? percPerBar * bars : 0;
  return { beats, seconds: beats * 60 / tr.bpm, voices: tr.mel.length + tr.bass.length + arpSteps + percVoices, bassBeats, arpChords: tr.arp ? tr.arp.length : 0 };
}

export type BgmArea = "farm" | "town" | "house" | "beach" | "valley" | "mine";
/**
 * 选曲纯函数（M6）：
 *  - 节日当天且在场 → festival（最优先）
 *  - 矿洞 → mine
 *  - 室外雨 / 雪 / 台风 / 暴风雪 → rain（室内不受影响）
 *  - 18:00 之后 → night
 *  - 其余按区域 farm / town / house / beach / valley
 */
export function bgmTrackFor(area: BgmArea, minutes: number, weather: string, festival: boolean, indoor: boolean): string {
  if (festival) return "festival";
  if (area === "mine") return "mine";
  const wet = weather === "rain" || weather === "storm" || weather === "snow" || weather === "blizzard";
  if (!indoor && wet) return "rain";
  if (minutes >= 720) return "night";
  return area;
}

/** 提前排程的缓冲秒数：定时器被系统节流时也能靠已排好的音符撑过去 */
const AHEAD = 14;
/** 定时器最长间隔（巡检周期） */
const TICK_MAX_MS = 3000;
/** 切歌时旧曲总线的淡出秒数 */
const XFADE = 0.12;

export class AudioSys {
  ctx: AudioContext | null = null;
  master!: GainNode;
  bgmGain!: GainNode;
  sfxGain!: GainNode;
  bgmName: string | null = null;
  private timer: number | null = null;
  private noiseBuf: AudioBuffer | null = null;
  bgmVol = 0.5;
  sfxVol = 0.7;
  private nextLoopAt = 0;
  private lastResumeTry = 0;
  /** 当前曲目独立总线：切歌时旧总线快速淡出到 0，避免已提前排程的旧曲音符与新曲重叠 */
  private bus: GainNode | null = null;

  ensure() {
    if (this.ctx) return true;
    try {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return false;
      const ctx: AudioContext = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(ctx.destination);
      this.bgmGain = ctx.createGain(); this.bgmGain.gain.value = this.bgmVol; this.bgmGain.connect(this.master);
      this.sfxGain = ctx.createGain(); this.sfxGain.gain.value = this.sfxVol; this.sfxGain.connect(this.master);
      // 白噪声
      const len = Math.floor(ctx.sampleRate * 0.4);
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // 系统挂起 / 打断结束 / 设备切换时立刻自检续播
      try { ctx.onstatechange = () => this.update(); } catch { /* ignore */ }
      return true;
    } catch { return false; }
  }

  resume() {
    if (!this.ensure()) return;
    this.tryResume();
    this.update();
  }

  private tryResume() {
    const c = this.ctx;
    if (!c || (c.state as string) === "running") return;
    const now = Date.now();
    if (now - this.lastResumeTry < 400) return;
    this.lastResumeTry = now;
    try {
      const p = c.resume();
      if (p && typeof (p as any).catch === "function") (p as any).catch(() => { /* 需要用户手势，下次输入再试 */ });
    } catch { /* ignore */ }
  }

  setVolumes(bgm: number, sfx: number) {
    this.bgmVol = bgm; this.sfxVol = sfx;
    if (this.ctx) {
      this.bgmGain.gain.value = bgm;
      this.sfxGain.gain.value = sfx;
    }
  }

  // ---------- 音效 ----------
  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, when = 0) {
    const c = this.ctx!; const t0 = c.currentTime + when;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, q = 1, when = 0) {
    const c = this.ctx!; const t0 = c.currentTime + when;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf!;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  sfx(name: string) {
    if (!this.ctx || this.ctx.state !== "running") return;
    switch (name) {
      case "cursor": this.tone(740, 0.05, "square", 0.12); break;
      case "ok": this.tone(880, 0.06, "square", 0.14); this.tone(1320, 0.08, "square", 0.12, undefined, 0.05); break;
      case "cancel": this.tone(520, 0.07, "square", 0.12, 360); break;
      case "fail": this.tone(220, 0.12, "square", 0.14, 150); break;
      case "coin": this.tone(988, 0.07, "square", 0.13); this.tone(1319, 0.14, "square", 0.13, undefined, 0.07); break;
      case "till": this.noise(0.09, 0.35, 420, 0.8); this.tone(130, 0.08, "triangle", 0.22, 80); break;
      case "water": this.noise(0.16, 0.22, 2600, 0.7); this.tone(1200, 0.1, "sine", 0.06, 1800); break;
      case "chop": this.noise(0.07, 0.4, 900, 1.2); this.tone(180, 0.07, "square", 0.16, 90); break;
      case "harvest": this.tone(660, 0.06, "square", 0.14); this.tone(990, 0.09, "square", 0.14, undefined, 0.06); break;
      case "plant": this.tone(520, 0.05, "triangle", 0.16, 720); break;
      case "ship": this.tone(523, 0.07, "square", 0.12); this.tone(784, 0.1, "square", 0.12, undefined, 0.06); break;
      case "save": this.tone(660, 0.06, "triangle", 0.16); this.tone(990, 0.1, "triangle", 0.16, undefined, 0.07); break;
      case "door": this.noise(0.08, 0.3, 300, 0.7); this.tone(140, 0.1, "triangle", 0.2, 90); break;
      case "morning": [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.16, undefined, i * 0.1)); break;
      case "hammer": this.tone(1200, 0.04, "square", 0.13); this.noise(0.08, 0.34, 1500, 2.0); this.tone(320, 0.1, "triangle", 0.12, 140, 0.02); break;
      case "heart": [784, 988, 1175].forEach((f, i) => this.tone(f, 0.1, "triangle", 0.14, undefined, i * 0.06)); break;
      case "bell": this.tone(1175, 0.1, "triangle", 0.15); this.tone(1568, 0.16, "triangle", 0.14, undefined, 0.09); break;
      // M6 新增：挥动工具的破风声 / 镰刀割草的清脆声 / 翻页
      case "swing": this.noise(0.07, 0.16, 1500, 0.7); this.noise(0.05, 0.1, 800, 0.9, 0.03); this.tone(460, 0.08, "triangle", 0.045, 260); break;
      case "sickle": this.noise(0.06, 0.3, 3400, 1.4); this.tone(900, 0.04, "triangle", 0.06, 620); break;
      case "page": this.tone(620, 0.035, "triangle", 0.07); break;
      default: this.tone(600, 0.06, "square", 0.1); break;
    }
  }

  // ---------- BGM ----------
  playBgm(name: string | null) {
    if (this.bgmName === name) { this.update(); return; }
    this.crossfadeBus();
    this.bgmName = name;
    this.stopTimer();
    this.nextLoopAt = 0;
    this.update();
  }

  /** 旧曲总线淡出到 0（已排程的旧音符随之静音），新曲换到全新总线从头排 */
  private crossfadeBus() {
    const old = this.bus; this.bus = null;
    const c = this.ctx;
    if (!old || !c) return;
    try {
      const now = c.currentTime;
      const g: any = old.gain;
      if (typeof g.cancelScheduledValues === "function") g.cancelScheduledValues(now);
      if (typeof g.setValueAtTime === "function") g.setValueAtTime(1, now);
      if (typeof g.linearRampToValueAtTime === "function") g.linearRampToValueAtTime(0.0001, now + XFADE);
      else g.value = 0;
    } catch { /* ignore */ }
  }

  private ensureBus(): GainNode {
    const c = this.ctx!;
    if (!this.bus) {
      const b = c.createGain();
      this.bus = b;
      try { b.connect(this.bgmGain); } catch { /* ignore */ }
      try {
        const g: any = b.gain; const now = c.currentTime;
        if (typeof g.setValueAtTime === "function") g.setValueAtTime(0.0001, now);
        if (typeof g.linearRampToValueAtTime === "function") g.linearRampToValueAtTime(1, now + 0.06);
        else g.value = 1;
      } catch { try { b.gain.value = 1; } catch { /* ignore */ } }
    }
    return this.bus;
  }

  private stopTimer() {
    if (this.timer !== null) { window.clearTimeout(this.timer); this.timer = null; }
  }

  /**
   * 自愈式调度：每帧 / 状态变化时调用。
   *  - 始终提前排 AHEAD 秒的音符（通常 1~2 个完整循环），定时器只是「回来看看」；
   *  - 定时器丢失 / 断档（currentTime 越过排程点）会自动重排；
   *  - 上下文 suspended / interrupted 时尝试 resume，恢复后立刻续播。
   */
  update() {
    const c = this.ctx;
    if (!c) return;
    const tr = this.bgmName ? TRACKS[this.bgmName] : undefined;
    if (!tr) { this.stopTimer(); return; }
    if ((c.state as string) !== "running") { this.stopTimer(); this.tryResume(); return; }
    const now = c.currentTime;
    if (this.nextLoopAt < now + 0.02) this.nextLoopAt = now + 0.02; // 首次 / 断档：从当前时刻接上
    let guard = 0;
    while (this.nextLoopAt < now + AHEAD && guard++ < 4) {
      const t0 = Math.max(this.nextLoopAt, now + 0.02);
      this.nextLoopAt = t0 + this.scheduleTrack(tr, t0);
    }
    if (this.timer === null) this.arm(now);
  }

  private arm(now: number) {
    const ms = Math.max(200, Math.min((this.nextLoopAt - now - AHEAD + 3) * 1000, TICK_MAX_MS));
    this.stopTimer();
    this.timer = window.setTimeout(() => { this.timer = null; this.update(); }, ms);
  }

  /** 合成一个打击乐音（k 底鼓用正弦下滑；s 军鼓 / h 闭镲 / H 开镲用带通噪声） */
  private drum(bus: GainNode, kind: string, t: number) {
    const c = this.ctx!;
    try {
      if (kind === "k") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.16);
        return;
      }
      if (!this.noiseBuf) return;
      const src = c.createBufferSource(); src.buffer = this.noiseBuf;
      const f = c.createBiquadFilter(); const g = c.createGain();
      if (kind === "s") {
        f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.9;
        g.gain.setValueAtTime(0.17, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      } else if (kind === "H") {
        f.type = "bandpass"; f.frequency.value = 5200; f.Q.value = 0.7;
        g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      } else {
        f.type = "bandpass"; f.frequency.value = 7000; f.Q.value = 0.8;
        g.gain.setValueAtTime(0.045, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      }
      src.connect(f); f.connect(g); g.connect(bus);
      src.start(t); src.stop(t + 0.15);
    } catch { /* 个别环境缺少滤波节点时忽略打击乐 */ }
  }

  private scheduleTrack(tr: Track, t0: number): number {
    const c = this.ctx!;
    const bus = this.ensureBus();
    const beat = 60 / tr.bpm;
    const totalBeats = tr.mel.reduce((a, b) => a + b[1], 0);
    const total = totalBeats * beat;
    const leadVol = tr.leadVol ?? (tr.wave === "square" ? 0.1 : 0.19);
    // 主旋律
    let t = t0;
    for (const [m, d] of tr.mel) {
      const dur = d * beat * 0.92;
      const o = c.createOscillator(); const g = c.createGain();
      o.type = tr.wave; o.frequency.value = hz(m);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(leadVol, t + 0.01);
      g.gain.setValueAtTime(leadVol * 0.9, t + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus);
      o.start(t); o.stop(t + dur + 0.02);
      t += d * beat;
    }
    // 低音
    t = t0;
    for (const [m, d] of tr.bass) {
      if (t >= t0 + total - 0.001) break;
      const dur = Math.min(d * beat * 0.9, t0 + total - t);
      const o = c.createOscillator(); const g = c.createGain();
      o.type = "triangle"; o.frequency.value = hz(m);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus);
      o.start(t); o.stop(t + dur + 0.02);
      t += d * beat;
    }
    // 琶音（八分音符铺底）
    if (tr.arp) {
      const eighth = beat / 2;
      const total = totalBeats * beat;
      let i = 0;
      for (let tt = t0; tt < t0 + total - 0.01; tt += eighth, i++) {
        const chord = tr.arp[Math.floor(i / 8) % tr.arp.length];
        const m = chord[i % chord.length];
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "triangle"; o.frequency.value = hz(m);
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.linearRampToValueAtTime(0.05, tt + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + eighth * 0.9);
        o.connect(g); g.connect(bus);
        o.start(tt); o.stop(tt + eighth);
      }
    }
    // 打击乐
    if (tr.perc) {
      const step = beat / 2;           // 八分音符网格
      const pat = tr.perc;
      for (let tt = t0; tt < t0 + total - 0.01; tt += step) {
        const idx = Math.round((tt - t0) / step);
        const ch = pat[idx % pat.length];
        if (ch !== ".") this.drum(bus, ch, tt);
      }
    }
    return total;
  }
}
