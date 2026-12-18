import { Gfx, UI, VIEW_W, VIEW_H, HUD_H, WORLD_H } from "./render/gfx";
import { Input, Btn } from "./input";
import { AudioSys, bgmTrackFor, BgmArea } from "./audio";
import { Bridge } from "./bridge";
import {
  SaveData, BagSlot, newSave, parseSave, serializeSave, seasonOf, dateText, rngNext, absDay,
  CAN_CAPACITY, BAG_BASE, BAG_UPGRADED, BACKPACK_PRICE, BASE_STAMINA, CHEST_CAPACITY, BIN_CAPACITY,
} from "./save";
import { CROPS, CROP_LIST, SEASON_NAMES, SEASON_ORDER, SeasonId, cropsOfSeason } from "./data/crops";
import { ITEMS, TOOL_IDS, ItemDef, cropOfSeed, isGiftItem, isShippable } from "./data/items";
import { getMap, MapRT, Warp, Inter, isIndoorMap, stairLanding } from "./data/maps";
import { ObjRT } from "./data/maps";
import * as Farm from "./world/farm";
import * as Workshops from "./world/workshops";
import * as Villagers from "./world/villagers";
import * as Animals from "./world/animals";
import * as Fishing from "./world/fishing";
import * as Cooking from "./world/cooking";
import * as TV from "./world/tv";
import * as Dwarves from "./world/dwarves";
import * as Romance from "./world/romance";
import * as Festivals from "./world/festivals";
import * as Mines from "./data/mines";
import * as Collection from "./data/collection";
import * as Forage from "./world/forage";
import * as Dog from "./world/dog";
import * as Storage from "./world/storage";
import { tileSpriteFor, seasonObjSprite, seasonDecoHidden } from "./world/seasons";
import { FORAGE_ANCHOR_BY_KEY } from "./data/forage";
import { askSaveName } from "./nameui";
import { validateSaveName, cleanSaveName, uniqueSaveName, fileNameToSaveName } from "./savefiles";
import { DWARVES, DWARF_BY_ID, DWARF_POS, DWARF_HELP_MIN, DwarfDef } from "./data/dwarves";
import { PlacedAnimal, BuildingKind } from "./world/animals";
import {
  ANIMALS, AnimalKind, AnimalState, BREED_COST, BREED_AFF, PREG_DAYS, BABY_DAYS, INCUBATE_DAYS, FEED_PACKS,
  animalAffLevelName, SILO_FEED_MAX, RIDE_AFF, COOP_CAPS, BARN_CAPS,
} from "./data/animals";
import { WorldNpc } from "./world/villagers";
import { VILLAGERS, VILLAGER_BY_ID, bdayText, genderText, stageText, isMarriageable } from "./data/villagers";
import { tierOf, tieredName, tierName, tierEffect, toolCostAt } from "./data/tools";
import { LIBRARY_TIPS } from "./data/tips";
import { RECIPES, RECIPE_BY_ID, UTENSILS, UTENSIL_BY_ID, dishItemId, recipeIdOfDish } from "./data/cooking";
import { CURSED_IDS, CURSED_TO_TOOL, brokenKey } from "./data/mines";
import {
  WEATHER_NAMES, WEATHER_ICON, Weather, clockText, isStoreOpen, weekdayOf, shippingTotal,
  shopSeedList, isRainy, isBadOutdoor, nextWeather, DAY_MINUTES, STORE_OPEN, STORE_CLOSE,
  isShopOpen, shopClosedText, weekdayName,
  timeLighting,
} from "./world/day";
import { clamp, fmtMoney, hash2 } from "./core/rng";

export interface Settings { bgm: number; sfx: number; touch: "auto" | "on" | "off" }
type Mode = "title" | "saves" | "play" | "menu" | "bag" | "chest" | "shop" | "bin" | "settings" | "npcs" | "fishing" | "cook" | "book";
type ShopKind = "seed" | "forge" | "carpenter" | "silo" | "breed" | "tvshop" | "dwarf";
const CLINIC_FEE = 30;
const TEA_FEE = 10, TEA_STAMINA = 20;
const INN_FEE = 50;
const PRAY_STAMINA = 10;
const HUD_INFO_W = 188;   // 底部细条左侧信息区宽度（右侧 130px = 6 个物品格）
const HUD_SLOT_N = 6;     // 细条上显示背包前几件物品
const HUD_SLOT_X = 190;   // 第一格左上角 x
const HUD_SLOT_Y = WORLD_H + 2;
const HUD_SLOT_STEP = 21; // 相邻物品格间距（格宽 20 + 间隙 1）
const HUD_SLOT_W = 20;
const HUD_SLOT_H = 20;
const NPCS_VIS = 7;       // 镇民名册左列可见行数（12 人自动滚动）
// 镜头：在角色上方多留的像素（站在路上也能看见整栋房子与招牌）；朝上/朝下各微调一点并平滑过渡
const CAM_UP_BIAS = 40;
const CAM_DIR_BIAS = 8;
const CAM_LERP = 12;
interface DialogState {
  name?: string; portrait?: string;
  pages: string[]; pageIdx: number; shown: number;
  choices?: string[]; choiceIdx?: number;
  onClose?: (choice?: number) => void;
}
type Fade = { phase: "none" | "out" | "in"; t: number; dur: number; after?: () => void };
/** 挥动工具动作（M6）：tool = 工具物品 id；t/dur 以秒计，期间暂停走时，可被移动或下一次行动打断 */
interface SwingState { tool: string; t: number; dur: number }
interface FxP { x: number; y: number; vx: number; vy: number; t: number; life: number; spr: string }
interface MineHazard { x: number; y: number; t: number; warn: number; hit: boolean }
interface SaveSlot { name: string; data: SaveData }
interface BagDrag { from: number; startX: number; startY: number; x: number; y: number; moved: boolean; wasSelected: boolean }
/** 列表界面（商店/名册/图鉴/料理/出货箱/存档/储物箱）的按住滑动状态：滑动翻看，未滑动则抬手时当点击 */
interface ListDrag { mode: Mode; startX: number; startY: number; lastY: number; acc: number; moved: boolean; rowH: number }
/** v0.11.0 份数选择浮层：购买 / 做料理 / 出货时选 1~99 份（默认 1） */
interface QtyState {
  title: string; sub: string;
  cur: number; min: number; max: number;
  /** 焦点：0 -10 / 1 -1 / 2 当前数量（确定）/ 3 +1 / 4 +10 / 5 确定 / 6 取消 */
  focus: number;
  note: (n: number) => string;
  onOk: (n: number) => void;
}
const QTY_STEPS = [-10, -1, 0, 1, 10];
const HOME_ACCESS_AFF = 35;       // 与房主好感达到「友善」（35）才能进居民住宅*/
const RIDING_SPEED = 100;         // 骑马移动速度（像素 / 秒）

const FIELD = getMap("farm").def.field!;

export class Game {
  g: Gfx; inp: Input; audio: AudioSys; bridge: Bridge;
  save!: SaveData;
  saveName = "";
  saves: SaveSlot[] = [];
  saveMode: "load" | "new" = "load";
  saveIdx = 0; saveScroll = 0;
  mode: Mode = "title";
  t = 0;
  fade: Fade = { phase: "none", t: 0, dur: 0 };
  dialog: DialogState | null = null;
  toast: { text: string; life: number } | null = null;
  fx: FxP[] = [];
  camX = 0; camY = 0;
  moving = false; animT = 0; warpLock = 0; swing: SwingState | null = null;
  titleIdx = 0; menuIdx = 0; bagSel = 0; shopIdx = 0; shopScroll = 0; binIdx = 0; setIdx = 0;
  chestCol: "bag" | "chest" = "bag"; chestIdx = 0; chestScroll = 0;
  /** v0.12.0 出货箱双栏格子界面：左背包 / 右出货箱 */
  binCol: "bag" | "bin" = "bag";
  bagDrag: BagDrag | null = null;
  listDrag: ListDrag | null = null;
  bookScroll = 0; binScroll = 0;
  shopKind: ShopKind = "seed";
  npcIdx = 0; npcScroll = 0;
  shopList: { id: string; name: string; price: number; desc: string; icon?: string }[] = [];
  clockAcc = 0;
  lastHour = 0;
  settings: Settings = { bgm: 0.6, sfx: 0.8, touch: "auto" };
  private saveTimer: number | null = null;
  private importing = false;
  private legacyText: string | null = null;
  private busyAction = false;
  private forageFullNoticeT = -99;
  heldToast = 0;
  fishGame: Fishing.FishGame | null = null;
  /** 抛竿后等鱼咬钩的计时（v0.9.0）：2~20 秒随机，到点才进入时机小游戏 */
  fishWait: { t: number; delay: number; fishId: string } | null = null;
  cookIdx = 0; cookScroll = 0;
  bookCat = 0; bookIdx = 0;
  mineHazards: MineHazard[] = [];
  mineTimer = 3.5;
  qty: QtyState | null = null;

  constructor(g: Gfx, inp: Input, audio: AudioSys, bridge: Bridge, saveText: string | null) {
    this.g = g; this.inp = inp; this.audio = audio; this.bridge = bridge;
    this.legacyText = saveText;
    this.settings = this.loadSettings();
    this.audio.setVolumes(this.settings.bgm, this.settings.sfx);
    this.applyTouchClass();
    this.inp.onFirstInput = () => this.audio.resume();
    bridge.onBack(() => this.handleBack());
    const onHide = () => { if (this.mode !== "title" && this.save) this.autosave(); };
    document.addEventListener("visibilitychange", () => { if (document.hidden) onHide(); });
    window.addEventListener("pagehide", onHide);
    audio.playBgm("farm");
  }

  // =====================================================================
  // 设置
  // =====================================================================
  loadSettings(): Settings {
    const vol = (v: any, d: number) => (typeof v === "number" && isFinite(v) ? Math.round(clamp(v, 0, 1) * 5) / 5 : d);
    try {
      const raw = JSON.parse(localStorage.getItem("qingsui_settings") || "null");
      if (raw && typeof raw === "object") {
        return {
          bgm: vol(raw.bgm, 0.6), sfx: vol(raw.sfx, 0.8),
          touch: raw.touch === "on" || raw.touch === "off" ? raw.touch : "auto",
        };
      }
    } catch { /* ignore */ }
    return { bgm: 0.6, sfx: 0.8, touch: "auto" };
  }
  saveSettings() {
    try { localStorage.setItem("qingsui_settings", JSON.stringify(this.settings)); } catch { /* ignore */ }
    this.audio.setVolumes(this.settings.bgm, this.settings.sfx);
    this.applyTouchClass();
  }
  touchEnabled(): boolean {
    const s = this.settings;
    if (s.touch === "on") return true;
    if (s.touch === "off") return false;
    return (navigator.maxTouchPoints || 0) > 0 && !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  }
  applyTouchClass() {
    document.body.classList.toggle("touch", this.touchEnabled());
    this.syncTouchUi();
  }
  /** 手机在整屏菜单里隐藏虚拟按键，只留一个不挡内容的「返回」按钮；场景内保留完整按键。 */
  syncTouchUi() {
    const overlay = this.mode !== "play" && this.mode !== "fishing";
    document.body.classList.toggle("ui-overlay", overlay);
    document.body.dataset.mode = this.mode;
  }
  confirmLabel(): string { return this.touchEnabled() ? "A" : "左键"; }
  private touchOverlayMode(): boolean {
    return this.touchEnabled() && this.mode !== "play" && this.mode !== "fishing";
  }
  backLabel(): string { return this.touchEnabled() ? (this.touchOverlayMode() ? "右上角" : "B") : "右键"; }
  /** 电脑：鼠标滑轮切换手持工具；手机：直接点底部 HUD 物品格（v0.10.0 起取消虚拟「换」键） */
  switchLabel(): string { return this.touchEnabled() ? "点物品格" : "滑轮"; }
  /** 电脑 / 手机两端区分开的按键指引 */
  uiHint(action: string, back: string, extra = ""): string {
    const head = extra ? extra + " · " : "";
    if (this.touchEnabled()) {
      if (this.touchOverlayMode()) return `${head}点选可${action} · 右上角返回`;
      return `${head}A ${action} · B ${back}`;
    }
    return `${head}${this.confirmLabel()} ${action} · ${this.backLabel()} ${back}`;
  }

  // =====================================================================
  // 存档
  // =====================================================================
  autosave(delay = 350) {
    if (!this.save || !this.saveName) return;
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => { this.saveTimer = null; this.saveNow(false); }, delay);
  }
  async saveNow(loud: boolean) {
    if (!this.save || !this.saveName) return;
    const text = serializeSave(this.save);
    const name = this.saveName;
    const r = await this.bridge.writeSaveNamed(name, text);
    const entry = this.saves.find((x) => x.name === name);
    if (entry) entry.data = this.save;
    if (loud) {
      if (r.ok) { this.audio.sfx("save"); this.showToast(`已保存「${name}」。`); } else this.showToast("保存失败：无法写入存档文件。");
    }
  }
  async exportSave() {
    const text = serializeSave(this.save);
    const r = await this.bridge.exportCopy(text, this.saveName || "存档");
    if (r.ok) {
      this.audio.sfx("save");
      this.say(undefined, `存档已导出：\n${r.path || "完成"}\n文件名与游戏内存档名一致，方便直接拷贝。`);
    } else this.say(undefined, "导出失败：无法写入文件。");
  }
  /** 启动时读取命名存档列表；若只有旧版单存档，先自动迁移为“旧存档”。 */
  async refreshSaves(): Promise<void> {
    const names = await this.bridge.listSaveNames();
    const entries: SaveSlot[] = [];
    for (const name of names) {
      const txt = await this.bridge.readSaveNamed(name);
      const data = parseSave(txt);
      if (data) entries.push({ name, data });
    }
    if (!entries.length) {
      let legacy = this.legacyText;
      if (!legacy) legacy = await this.bridge.loadLegacy();
      const data = parseSave(legacy);
      if (data) {
        const name = uniqueSaveName("旧存档", entries.map((x) => x.name));
        const r = await this.bridge.writeSaveNamed(name, serializeSave(data));
        if (r.ok) entries.push({ name, data });
      }
    }
    entries.sort((a, b) => (b.data.ts || 0) - (a.data.ts || 0) || a.name.localeCompare(b.name, "zh-CN"));
    this.saves = entries;
    if (this.mode === "title") this.titleIdx = Math.min(this.titleIdx, Math.max(0, this.titleOptions().length - 1));
    this.clampSaveView();
  }
  async initSaves(): Promise<void> { await this.refreshSaves(); }
  private clampSaveView() {
    const n = this.saves.length;
    this.saveIdx = Math.max(0, Math.min(Math.max(0, n - 1), this.saveIdx));
    const VIS = this.saveVis();
    if (this.saveIdx < this.saveScroll) this.saveScroll = this.saveIdx;
    if (this.saveIdx >= this.saveScroll + VIS) this.saveScroll = this.saveIdx - VIS + 1;
    this.saveScroll = Math.max(0, Math.min(Math.max(0, n - VIS), this.saveScroll));
  }
  saveVis(): number { return 4; }
  openSaveScreen(mode: "load" | "new") {
    this.saveMode = mode; this.mode = "saves"; this.saveIdx = 0; this.saveScroll = 0;
    this.dialog = null; this.bagDrag = null;
    this.audio.sfx("ok");
    if (mode === "new") void this.promptNewSave();
  }
  async promptNewSave() {
    if (this.busyAction) return;
    this.busyAction = true;
    try {
      const names = this.saves.map((x) => x.name);
      let n = 1; while (names.includes("新存档" + (n === 1 ? "" : n))) n++;
      const initial = "新存档" + (n === 1 ? "" : n);
      const name = await askSaveName("新建存档", initial, (v) => validateSaveName(v, names));
      if (name) this.askNewGender(name.trim());
    } finally { this.busyAction = false; }
  }
  /** v0.11.0：新建存档时自由选择主角性别（默认女孩；男孩和女孩只能与异性镇民结缘） */
  askNewGender(name: string) {
    this.say(undefined, "选择主角的样子：\n（只能和异性居民交往、成家）", {
      choices: ["女孩", "男孩", "取消"],
      onClose: (c) => {
        if (c === 0) this.startNewGame(name, "f");
        else if (c === 1) this.startNewGame(name, "m");
      },
    });
  }
  startNewGame(name = "试玩存档", gender: "f" | "m" = "f") {
    const s = newSave(20261215, gender);
    s.forecast = nextWeather(() => rngNext(s), seasonOf(s));
    Farm.spawnDebris(s.farm, () => rngNext(s), FIELD, 12);
    this.save = s;
    this.saveName = cleanSaveName(name, "新存档");
    const text = serializeSave(s);
    const entry = this.saves.find((x) => x.name === this.saveName);
    if (entry) entry.data = s; else this.saves.unshift({ name: this.saveName, data: s });
    void this.bridge.writeSaveNamed(this.saveName, text);
    this.enterPlay(true);
  }
  loadSlot(name: string) {
    const slot = this.saves.find((x) => x.name === name);
    if (!slot) { this.showToast("这个存档已经不存在了。"); return; }
    const data = parseSave(JSON.stringify(slot.data));
    if (!data) { this.showToast("存档内容损坏，无法读取。"); return; }
    this.save = data; this.saveName = name; this.dialog = null; this.bagDrag = null;
    this.enterPlay(false);
    this.showToast(`已读取「${name}」。`);
  }
  async promptRenameSave() {
    const slot = this.saves[this.saveIdx];
    if (!slot || this.busyAction) return;
    this.busyAction = true;
    try {
      const names = this.saves.map((x) => x.name);
      const name = await askSaveName("重命名存档", slot.name, (v) => validateSaveName(v, names, slot.name));
      if (!name || name.trim() === slot.name) return;
      const newName = name.trim();
      const r = await this.bridge.renameSaveNamed(slot.name, newName);
      if (!r.ok) { this.showToast("重命名失败：可能已有同名文件。"); return; }
      if (this.saveName === slot.name) this.saveName = newName;
      this.audio.sfx("save");
      await this.refreshSaves();
      const i = this.saves.findIndex((x) => x.name === newName);
      if (i >= 0) this.saveIdx = i;
      this.showToast(`已改名为「${newName}」。`);
    } finally { this.busyAction = false; }
  }
  confirmDeleteSave() {
    const slot = this.saves[this.saveIdx];
    if (!slot) return;
    this.say(undefined, `确定删除存档「${slot.name}」吗？\n删除后无法恢复。`, {
      choices: ["删除", "取消"],
      onClose: (c) => { if (c === 0) void this.deleteSave(slot.name); },
    });
  }
  async deleteSave(name: string) {
    const r = await this.bridge.deleteSaveNamed(name);
    if (!r.ok) { this.showToast("删除失败：找不到这个存档文件。"); return; }
    this.audio.sfx("cancel");
    await this.refreshSaves();
    this.clampSaveView();
    this.showToast(`已删除存档「${name}」。`);
  }
  async returnToTitle() {
    await this.saveNow(false);
    this.mode = "title"; this.titleIdx = 0; this.dialog = null; this.bagDrag = null; this.fishGame = null; this.fishWait = null;
    this.audio.sfx("ok"); this.audio.playBgm("farm");
    await this.refreshSaves();
  }
  importSaveFromFile(inMenu = false) {
    if (this.importing) return;
    this.importing = true;
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".json,application/json";
    inp.style.display = "none";
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      document.body.removeChild(inp);
      this.importing = false;
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const parsed = parseSave(String(rd.result || ""));
        if (!parsed) { this.say(undefined, "这不是有效的存档文件。"); return; }
        void this.finishImport(parsed, f.name, inMenu);
      };
      rd.readAsText(f);
    };
    document.body.appendChild(inp);
    inp.click();
  }
  private async finishImport(parsed: SaveData, fileName: string, inMenu: boolean) {
    const name = uniqueSaveName(fileNameToSaveName(fileName), this.saves.map((x) => x.name));
    const r = await this.bridge.writeSaveNamed(name, serializeSave(parsed));
    if (!r.ok) { this.showToast("导入失败：无法写入存档文件。"); return; }
    await this.refreshSaves();
    if (inMenu) {
      this.loadSlot(name);
      this.showToast(`已导入并读取「${name}」。`);
    } else {
      const i = this.saves.findIndex((x) => x.name === name);
      if (i >= 0) this.saveIdx = i;
      this.audio.sfx("save");
      this.showToast(`已导入为存档「${name}」。`);
    }
  }
  syncAfterLoad() {
    this.camX = 0; this.camY = 0; this.swing = null; this.fishGame = null; this.fishWait = null; this.qty = null;
    this.save.riding = false; this.unstickFromNpcs(); this.updateCamera(true);
    this.audio.playBgm(this.bgmForMap());
    this.clockAcc = 0; this.lastHour = Math.floor(this.save.minutes / 60);
  }

  // =====================================================================
  // 对话 / 提示
  // =====================================================================
  say(name: string | undefined, text: string | string[], opt?: { portrait?: string; choices?: string[]; onClose?: (c?: number) => void }) {
    this.toast = null;
    const raw = Array.isArray(text) ? text.join("\n") : text;
    const hasPortrait = !!opt?.portrait;
    const maxW = (VIEW_W - 16) - (hasPortrait ? 54 : 20);
    const lines = this.g.wrap(raw, maxW);
    const pages: string[] = [];
    for (let i = 0; i < lines.length; i += 2) pages.push(lines.slice(i, i + 2).join("\n"));
    if (pages.length === 0) pages.push("");
    this.dialog = { name, portrait: opt?.portrait, pages, pageIdx: 0, shown: 0, choices: opt?.choices, choiceIdx: 0, onClose: opt?.onClose };
  }
  showToast(text: string, life = 1.6) {
    this.toast = { text, life };
  }
  spawnFx(x: number, y: number, n: number, spr = "spark", spread = 14) {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.6;
      this.fx.push({ x, y, vx: Math.cos(a) * spread * (0.5 + Math.random() * 0.7), vy: Math.sin(a) * spread * (0.4 + Math.random() * 0.6) - 10, t: 0, life: 0.45 + Math.random() * 0.25, spr });
    }
  }

  // =====================================================================
  // 主循环入口
  // =====================================================================
  update(dt: number) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    if (this.swing) { this.swing.t += dt; if (this.swing.t >= this.swing.dur) this.swing = null; }
    this.syncTouchUi();
    this.audio.update(); // BGM 每帧巡检（自愈式续播）
    this.inp.tick(dt);
    if (this.fade.phase !== "none") {
      const f = this.fade; f.t += dt;
      if (f.t >= f.dur) {
        if (f.phase === "out") {
          const after = f.after; f.after = undefined;
          f.phase = "in"; f.t = 0; f.dur = 0.3;
          after?.();
        } else { f.phase = "none"; }
      }
      this.inp.endFrame();
      return;
    }
    if (this.qty) { this.updateQty(); this.inp.endFrame(); return; }
    if (this.toast) { this.toast.life -= dt; if (this.toast.life <= 0) this.toast = null; }
    if (this.heldToast > 0) this.heldToast -= dt;
    for (const p of this.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.t += dt; }
    this.fx = this.fx.filter((p) => p.t < p.life);

    this.normalizeScrolls();
    switch (this.mode) {
      case "title": this.updateTitle(dt); break;
      case "saves": this.updateSaves(); break;
      case "play": this.updatePlay(dt); break;
      case "menu": this.updateMenu(); break;
      case "bag": this.updateBag(); break;
      case "chest": this.updateChest(); break;
      case "shop": this.updateShop(); break;
      case "bin": this.updateBin(); break;
      case "settings": this.updateSettings(); break;
      case "npcs": this.updateNpcs(); break;
      case "fishing": this.updateFishing(dt); break;
      case "cook": this.updateCook(); break;
      case "book": this.updateBook(); break;
    }
    this.inp.endFrame();
  }

  handleBack() {
    if (this.fade.phase !== "none") return;
    if (this.mode === "title") {
      this.say(undefined, "要退出青穗小镇吗？", { choices: ["退出", "再玩会儿"], onClose: (c) => { if (c === 0) this.bridge.exit(); } });
      return;
    }
    if (this.qty) { this.closeQty(); return; }
    if (this.dialog) { this.inp.press("b"); window.setTimeout(() => this.inp.release("b"), 60); return; }
    if (this.mode === "saves") { this.mode = "title"; this.saveIdx = 0; this.audio.sfx("cancel"); return; }
    if (this.mode === "fishing") { this.fishGame = null; this.fishWait = null; }
    if (this.mode !== "play") { this.audio.sfx("cancel"); this.mode = "play"; return; }
    this.openMenu();
  }

  // =====================================================================
  // 标题
  // =====================================================================
  titleOptions(): string[] {
    return this.saves.length > 0 ? ["continue", "new"] : ["new"];
  }
  updateTitle(dt: number) {
    if (this.dialog) { this.updateDialog(dt); return; }
    const opts = this.titleOptions();
    if (this.inp.hit("up") || this.inp.hit("down")) { this.titleIdx = (this.titleIdx + 1) % opts.length; this.audio.sfx("cursor"); }
    if (this.inp.hit("a")) this.confirmTitle();
  }
  confirmTitle() {
    const opts = this.titleOptions();
    this.audio.resume();
    const opt = opts[this.titleIdx % opts.length];
    if (opt === "continue") {
      this.openSaveScreen("load");
    } else {
      this.openSaveScreen("new");
    }
  }

  /**
   * 画布上的鼠标左键 / 触屏点击总入口。返回 true 表示这次点击已被界面消费；
   * 返回 false 时，main.ts 会把它当成一次“确认键”（例如钓鱼小游戏、场景中互动）。
   */
  // =====================================================================
  // v0.10.0 菜单滚动：电脑滚轮 / 手机手指滑动共用同一套列表滚动参数
  // =====================================================================
  /** 当前界面列表的滚动规格（scroll=当前起始行，vis=可见行数）；不支持滚动的界面返回 null */
  listScrollSpec(): { count: number; vis: number; rowH: number; get: () => number; set: (v: number) => void } | null {
    const clampTo = (v: number, count: number, vis: number) => Math.max(0, Math.min(Math.max(0, count - vis), v));
    switch (this.mode) {
      case "shop": {
        const count = this.shopList.length, vis = 6;
        return { count, vis, rowH: 17, get: () => this.shopScroll, set: (v) => { this.shopScroll = clampTo(v, count, vis); } };
      }
      case "npcs": {
        const count = VILLAGERS.length, vis = NPCS_VIS;
        return { count, vis, rowH: 17, get: () => this.npcScroll, set: (v) => { this.npcScroll = clampTo(v, count, vis); } };
      }
      case "cook": {
        const count = RECIPES.length, vis = 6;
        return { count, vis, rowH: 15, get: () => this.cookScroll, set: (v) => { this.cookScroll = clampTo(v, count, vis); } };
      }
      case "book": {
        const count = Collection.itemsInCollection(Collection.COLLECTION_CATS[this.bookCat].key).length, vis = 7;
        return { count, vis, rowH: 16, get: () => this.bookScroll, set: (v) => { this.bookScroll = clampTo(v, count, vis); } };
      }
      case "saves": {
        const count = this.saves.length, vis = this.saveVis();
        return { count, vis, rowH: 27, get: () => this.saveScroll, set: (v) => { this.saveScroll = clampTo(v, count, vis); } };
      }
      // v0.12.0：出货箱改成和储物箱一样的双栏格子界面，不再按行滚动（滑轮/滑动改为翻页）
      default: return null;
    }
  }
  /** 把各列表的滚动值夹回合法范围（列表变短 / 切换分类 / 取出物品后调用） */
  normalizeScrolls() {
    const sp = this.listScrollSpec();
    if (sp) sp.set(sp.get());
  }
  /** 列表滚动 delta 行；已到头或不足一屏返回 false */
  scrollListBy(delta: number): boolean {
    const sp = this.listScrollSpec(); if (!sp) return false;
    if (sp.count <= sp.vis) return false;
    const cur = sp.get(); const max = Math.max(0, sp.count - sp.vis);
    const nv = Math.max(0, Math.min(max, cur + delta));
    if (nv === cur) return false;
    sp.set(nv);
    this.audio.sfx("cursor");
    return true;
  }
  /** 抬手时未滑动：按原来的点击逻辑处理（商店确认框、名册选中、出货等） */
  private performListTap(mode: Mode, vx: number, vy: number) {
    switch (mode) {
      case "saves": this.pointerSaves(vx, vy); break;
      case "shop": {
        const i = this.shopRowAt(vx, vy);
        if (i >= 0) { this.shopIdx = i; this.audio.sfx("cursor"); this.activateShopItem(); }
        break;
      }
      case "npcs": this.pointerNpcs(vx, vy); break;
      case "cook": this.pointerCook(vx, vy); break;
      case "book": this.pointerBook(vx, vy); break;
      case "bin": this.pointerBin(vx, vy); break;
      case "chest": this.pointerChest(vx, vy); break;
    }
  }
  onPointerDown(vx: number, vy: number, button = 0): boolean {
    if (this.fade.phase !== "none") return true;
    if (button !== 0) return false;
    this.audio.resume();
    if (this.dialog) { this.pointerDialog(vx, vy); return true; }
    if (this.qty) { this.pointerQty(vx, vy); return true; }
    if (this.mode === "title") {
      const p = this.titlePanel();
      if (vx >= p.px && vx <= p.px + p.pw) {
        const row = Math.floor((vy - (p.py + 10) + 3) / 17);
        if (row >= 0 && row < p.n) {
          this.titleIdx = row; this.audio.sfx("ok"); this.confirmTitle();
        }
      }
      return true;
    }
    // v0.10.0：可滚动列表按下时先只记录起点——手指/鼠标按住上下滑 = 滚动列表，原地抬手才算点击
    if (this.mode === "shop" || this.mode === "npcs" || this.mode === "cook" || this.mode === "book" || this.mode === "bin" || this.mode === "chest" || this.mode === "saves") {
      const sp = this.listScrollSpec();
      const rowH = this.mode === "chest" || this.mode === "bin" ? 24 : sp ? sp.rowH : 17;
      const inList = this.mode !== "saves" || (vy >= 40 && vy <= 148);
      if (inList) {
        this.listDrag = { mode: this.mode, startX: vx, startY: vy, lastY: vy, acc: 0, moved: false, rowH };
        return true;
      }
    }
    switch (this.mode) {
      case "saves": this.pointerSaves(vx, vy); return true;
      case "menu": {
        const i = this.menuRowAt(vx, vy);
        if (i >= 0) this.activateMenuItem(i);
        return true;
      }
      case "bag": this.pointerBagDown(vx, vy); return true;
      case "chest": this.pointerChest(vx, vy); return true;
      case "shop": {
        const i = this.shopRowAt(vx, vy);
        if (i >= 0) { this.shopIdx = i; this.audio.sfx("cursor"); this.activateShopItem(); }
        return true;
      }
      case "bin": this.pointerBin(vx, vy); return true;
      case "settings": this.pointerSettings(vx, vy); return true;
      case "npcs": this.pointerNpcs(vx, vy); return true;
      case "cook": this.pointerCook(vx, vy); return true;
      case "book": this.pointerBook(vx, vy); return true;
      case "play": {
        if (vy >= WORLD_H) {
          for (const sl of this.hudSlots()) {
            if (vx >= sl.x && vx < sl.x + sl.w && vy >= sl.y && vy < sl.y + sl.h) {
              this.save.held = sl.bagIdx; this.heldToast = 2.2; this.audio.sfx("ok");
              return true;
            }
          }
          return false; // 点状态栏空白 = 确认一下手持物
        }
        return false;
      }
      default: return false;
    }
  }
  onPointerMove(vx: number, vy: number) {
    if (this.mode === "bag" && this.bagDrag) {
      this.bagDrag.x = vx; this.bagDrag.y = vy;
      if (Math.hypot(vx - this.bagDrag.startX, vy - this.bagDrag.startY) > 5) this.bagDrag.moved = true;
      return;
    }
    const d = this.listDrag;
    if (!d || d.mode !== this.mode) return;
    if (!d.moved && Math.abs(vy - d.startY) > 6) {
      d.moved = true;
      d.lastY = d.startY;
      d.acc = vy - d.startY;
    }
    if (!d.moved) return;
    d.acc += vy - d.lastY;
    d.lastY = vy;
    if (d.mode === "chest" || d.mode === "bin") {
      // 储物箱 / 出货箱：按住上下滑，每 24px 翻一页（与滚轮翻页一致）
      if (d.mode === "chest") {
        while (d.acc <= -d.rowH) { d.acc += d.rowH; this.pageChest(1); }
        while (d.acc >= d.rowH) { d.acc -= d.rowH; this.pageChest(-1); }
      } else {
        while (d.acc <= -d.rowH) { d.acc += d.rowH; this.pageBin(1); }
        while (d.acc >= d.rowH) { d.acc -= d.rowH; this.pageBin(-1); }
      }
      return;
    }
    // 手指上推（vy 变小）→ 看后面的行；下拉 → 看前面的行
    while (d.acc <= -d.rowH) { d.acc += d.rowH; this.scrollListBy(1); }
    while (d.acc >= d.rowH) { d.acc -= d.rowH; this.scrollListBy(-1); }
  }
  onPointerUp(vx: number, vy: number) {
    if (this.mode === "bag") { this.finishBagDrag(vx, vy); return; }
    const d = this.listDrag; if (!d) return;
    this.listDrag = null;
    if (!d.moved && d.mode === this.mode && vx >= 0 && vy >= 0) this.performListTap(d.mode, d.startX, d.startY);
  }
  /** 兼容旧调试脚本：点击画布等于鼠标左键点击同一位置。 */
  onTap(vx: number, vy: number) { this.onPointerDown(vx, vy, 0); }
  onWheel(dir: number): boolean {
    if (this.fade.phase !== "none" || this.dialog) return true;
    const step = dir >= 0 ? 1 : -1;
    if (this.mode === "play") { this.cycleTool(step); return true; }
    if (this.mode === "chest") { this.pageChest(step); return true; }
    if (this.mode === "bin") { this.pageBin(step); return true; }
    if (this.mode === "saves" && this.saves.length) {
      this.saveIdx = (this.saveIdx + step + this.saves.length) % this.saves.length;
      this.clampSaveView(); this.audio.sfx("cursor"); return true;
    }
    // v0.10.0：滚轮滚动列表视图（不改变当前选中项；滚到可见范围时高亮仍跟随选中项）
    if (this.scrollListBy(step)) return true;
    // 列表不足一屏 / 没有列表：滚轮改为移动选中项
    if (this.mode === "menu") { const n = this.menuItems().length; this.menuIdx = (this.menuIdx + step + n) % n; this.audio.sfx("cursor"); return true; }
    if (this.mode === "settings") { this.setIdx = (this.setIdx + step + 4) % 4; this.audio.sfx("cursor"); return true; }
    if (this.mode === "title") { const n = this.titleOptions().length; this.titleIdx = (this.titleIdx + step + n) % n; this.audio.sfx("cursor"); return true; }
    return !!this.listScrollSpec();
  }
  tapA() {
    this.inp.press("a");
    window.setTimeout(() => this.inp.release("a"), 50);
  }
  enterPlay(isNew: boolean) {
    if (this.saveTimer !== null) { window.clearTimeout(this.saveTimer); this.saveTimer = null; }
    this.mode = "play"; this.warpLock = 0.35; this.clockAcc = 0; this.lastHour = Math.floor(this.save.minutes / 60);
    Forage.ensureForage(this.save, seasonOf(this.save), this.today(), () => rngNext(this.save));
    this.bagDrag = null; this.swing = null;
    this.mineHazards = []; this.fx = []; this.fishGame = null; this.fishWait = null; this.heldToast = 0; this.qty = null;
    this.save.riding = false;
    this.unstickFromNpcs();
    this.updateCamera(true);
    this.audio.resume();
    this.audio.playBgm(this.bgmForMap());
    this.audio.sfx("ok");
    if (isNew) {
      this.say(undefined, [
        "来到青穗小镇的第一天。",
        "屋里有床、电视，还有一只大储物箱。",
        "屋外右手边是出货箱，屋旁还有狗窝和呼叫铃，去木匠铺可以领养小狗。",
        "去田里用锄头翻地，再撒下萝卜种子，记得每天浇水。",
        "种苗铺还卖鱼饵：用鱼竿面朝水面，连续 3 次命中绿区就能钓到鱼。",
        "加油吧，新生活开始了！",
      ]);
      this.saveNow(false);
    }
  }

  // =====================================================================
  // 世界（play）
  // =====================================================================
  /** 所在地图对应的基础曲风区域（再按节日 / 天气 / 入夜由 bgmTrackFor 选具体曲目） */
  bgmArea(): BgmArea {
    const id = this.save?.map;
    if (Mines.isMineMapId(id)) return "mine";
    if (id === "beach") return "beach";
    if (id === "valley") return "valley";
    if (id.startsWith("house") || id.startsWith("home_")) return "house";
    if (id === "farm") return "farm";
    return "town";
  }
  bgmForMap(): string {
    const s = this.save;
    if (!s) return "farm";
    const indoor = !!isIndoorMap(s.map) || Mines.isMineMapId(s.map);
    return bgmTrackFor(this.bgmArea(), s.minutes, s.weather, !!Festivals.activeFestival(s), indoor);
  }
  /** 曲目随地图 / 时间 / 天气 / 节日自动切换（相同曲目不会重启） */
  syncBgm() {
    if (!this.save) return;
    const want = this.bgmForMap();
    if (want !== this.audio.bgmName) this.audio.playBgm(want);
  }
  /** 今天（绝对日），用于「每天一次」类判定 */
  today(): number { return absDay(this.save); }
  /** 当前洒水壶容量（随铁匠铺升级档位变化） */
  canCap(): number { return Workshops.canCapacity(this.save); }
  /** 某工具在当前档位下的体力消耗（秘银为 0） */
  toolCost(id: string): number { return toolCostAt(tierOf(this.save, id), id); }
  /** 手持物的显示名：工具带档位前缀（铜/银/金/秘银） */
  itemName(d: ItemDef): string {
    return d.kind === "tool" ? tieredName(d.name, tierOf(this.save, d.id)) : d.name;
  }
  /** 某张地图上此刻按日程出现的村民 */
  mapNpcs(mapId: string): WorldNpc[] {
    const s = this.save;
    if (!s) return [];
    const af = Festivals.activeFestival(s);
    let out: WorldNpc[];
    if (af) out = af.map === mapId ? Festivals.crowdFor(af) : [];
    else {
      out = Villagers.npcsOnMap(mapId, s.minutes, weekdayOf(s.day), isBadOutdoor(s.weather), isIndoorMap);
      // 婚后配偶不再按原日程跑去上班，而是留在农舍（见下方 spouseSpot 注入）
      if (s.married && s.spouse) out = out.filter((n) => n.id !== s.spouse);
    }
    // 婚后配偶住在农舍里
    if (s.married && s.spouse) {
      const spot = this.spouseSpot(mapId);
      const def = VILLAGER_BY_ID[s.spouse];
      if (spot && def && !out.some((n) => n.id === def.id)) out.push({ id: def.id, def, spr: def.spr, x: spot.x, y: spot.y, dir: "down", moving: false });
    }
    return out;
  }
  /** 配偶在农舍里的固定站位（一楼 / 二楼各有一个；不住这张图则 null） */
  spouseSpot(mapId: string): { x: number; y: number } | null {
    const s = this.save;
    if (!s || !s.married || !s.spouse) return null;
    const first = Workshops.houseMapId(s), up = Workshops.houseUpperMapId(s);
    if (mapId !== first && mapId !== up) return null;
    if (mapId === "house") return { x: 140, y: 132 };
    if (mapId === "house_big_k") return { x: 196, y: 150 };
    if (mapId === "house_lv3" || mapId === "house_lv3_k") return { x: 104, y: 152 };
    if (mapId === "house_villa" || mapId === "house_villa_k") return { x: 140, y: 152 };
    if (mapId === "house_lv3_up") return { x: 200, y: 132 };
    if (mapId === "house_villa_up") return { x: 236, y: 144 };
    return { x: 150, y: 150 };
  }
  updateCamera(snap = false, dt = 0) {
    if (!this.save) return;
    const s = this.save;
    const map = getMap(s.map);
    const bias = CAM_UP_BIAS + (s.dir === "up" ? CAM_DIR_BIAS : s.dir === "down" ? -CAM_DIR_BIAS : 0);
    const tx = clamp(Math.round(s.x - VIEW_W / 2), 0, Math.max(0, map.pxW - VIEW_W));
    const ty = clamp(Math.round(s.y - WORLD_H / 2 - bias), 0, Math.max(0, map.pxH - WORLD_H));
    if (snap || dt <= 0) { this.camX = tx; this.camY = ty; return; }
    const k = 1 - Math.exp(-CAM_LERP * dt);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
  }
  heldDef(): ItemDef | null {
    const s = this.save;
    if (s.held < 0 || s.held >= s.bag.length) return null;
    const slot = s.bag[s.held];
    return slot ? ITEMS[slot.id] || null : null;
  }
  /** 推进游戏时钟（1 现实秒 = 1 游戏分钟）；到 26:00 自动昏倒进入次日，返回 true */
  tickClock(dt: number): boolean {
    const s = this.save;
    this.clockAcc += dt * 1.0;
    while (this.clockAcc >= 1) {
      this.clockAcc -= 1;
      s.minutes++;
      if (s.minutes % 60 === 0) this.autosave(50);
      if (s.minutes >= DAY_MINUTES) { this.doSleep(true); return true; }
    }
    return false;
  }
  updatePlay(dt: number) {
    this.syncBgm();
    if (this.dialog) { this.updateDialog(dt); return; }
    const s = this.save;
    const map = getMap(s.map);
    if (this.warpLock > 0) this.warpLock -= dt;

    // 移动
    let dx = (this.inp.isDown("right") ? 1 : 0) - (this.inp.isDown("left") ? 1 : 0);
    let dy = (this.inp.isDown("down") ? 1 : 0) - (this.inp.isDown("up") ? 1 : 0);
    this.moving = false;
    if (dx !== 0 || dy !== 0) {
      this.swing = null; // 移动打断挥动动作（保持操作跟手）
      if (dx !== 0) { dy = 0; s.dir = dx > 0 ? "right" : "left"; }
      else s.dir = dy > 0 ? "down" : "up";
      const speed = s.riding ? RIDING_SPEED : this.inp.isDown("b") ? 102 : 58;
      const nx = s.x + dx * speed * dt, ny = s.y + dy * speed * dt;
      if (!this.blocked(map, nx, s.y)) s.x = nx;
      if (!this.blocked(map, s.x, ny)) s.y = ny;
      this.moving = true;
      this.animT += dt;
    } else { this.animT = 0; }
    this.updateCamera(false, dt);

    // 传送点（v0.9.0）：走到门口不再自动进门——只显示「进入」提示，按 A / 点击后再在确认框里选确定
    if (this.fade.phase !== "none") return;

    // 时间：挥动工具动作期间暂停走时（动作结束恢复；移动可提前打断）
    if (!this.swing) {
      if (this.tickClock(dt)) return;
    }
    // 小狗的昼夜行为独立于玩家所在场景：即使玩家在屋里/镇上，18:00 它也会按时回窝。
    this.updateDogWorld(dt);
    this.tryGroundForagePickup();

    // 按键
    if (this.inp.hit("bag")) { this.openBag(); return; } // F：电脑端直接打开背包（手机端没有键盘事件）
    if (this.inp.hit("a")) this.doAction();
    if (this.inp.hit("c")) this.cycleTool(1);
    if (this.inp.hit("menu")) this.openMenu();
    // 矿洞：头顶落石（有影子预警）
    if (this.mode === "play" && Mines.isMineMapId(s.map)) this.updateMineHazards(dt);
    // 18:00 天黑：牧场里的动物自己回棚（放牧不计过夜）
    if (s.minutes >= 720 && Animals.anyGrazing(s)) {
      const n = Animals.recallAll(s);
      if (n > 0) this.showToast(`天黑啦，${n} 只动物自己回棚里去了。`, 2.2);
    }
    // 节日：走进会场就触发（每年一次）
    if (this.mode === "play" && !this.dialog) this.checkFestival();
  }

  /** 小狗在农场的院子里随机走动、进出狗窝；18:00 后必定回窝。 */
  updateDogWorld(dt: number) {
    const s = this.save;
    if (!s || !Dog.dogOwned(s)) return;
    const farm = getMap("farm");
    Dog.updateDog(s, dt, s.minutes, Math.random, (x, y) => !this.terrainBlocked(farm, x, y));
  }

  /** 走到草地/沙滩的采集物上就顺手捡起。 */
  tryGroundForagePickup() {
    const s = this.save;
    if (!s) return;
    const node = Forage.groundNear(s, s.map, s.x, s.y, 9);
    if (!node) return;
    if (!this.canAddItem(node.itemId)) {
      if (this.t - this.forageFullNoticeT > 3) {
        this.forageFullNoticeT = this.t;
        this.audio.sfx("fail");
        this.showToast("背包满了，捡不起采集物。");
      }
      return;
    }
    const taken = Forage.takeNode(s, node.key);
    if (!taken) return;
    this.addItem(taken.itemId, 1);
    this.audio.sfx("harvest");
    this.spawnFx(node.x, node.y, 4);
    this.showToast(`捡到了 ${ITEMS[taken.itemId].name}（出货 ${ITEMS[taken.itemId].price}G）。`, 1.8);
    this.autosave(100);
  }

  /** 地形 / 物件碰撞（不含村民）：越界、实心格、物件 hit 框 */
  terrainBlocked(map: MapRT, x: number, y: number): boolean {
    const pts: [number, number][] = [[x - 5, y - 5], [x + 5, y - 5], [x - 5, y + 3], [x + 5, y + 3], [x, y - 5], [x, y + 3]];
    for (const [px, py] of pts) {
      if (px < 0 || py < 0 || px >= map.pxW || py >= map.pxH) return true;
      const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
      if (map.solid[ty][tx]) return true;
    }
    const inR = (r: number[], pad: number) => x + 5 >= r[0] - pad && x - 5 <= r[0] + r[2] + pad && y + 3 >= r[1] - pad && y - 5 <= r[1] + r[3] + pad;
    // 已敲碎的矿洞石头不再占位挡路（v0.9.0 修复：以前只看 hit 框，石头消失后仍会挡人）
    for (const o of map.objs) if (o.hit && !this.rockBroken(o) && inR(o.hit, 0)) return true;
    return false;
  }
  blocked(map: MapRT, x: number, y: number): boolean {
    if (this.terrainBlocked(map, x, y)) return true;
    // 此刻在场的村民也会挡路；已经重叠的村民不挡（允许从村民身上走出来，避免卡死）
    const s = this.save;
    for (const n of this.mapNpcs(map.def.id)) {
      if (Villagers.npcBlocksMove(s.x, s.y, x, y, n)) return true;
    }
    return false;
  }
  /**
   * 与村民重叠时挪到最近的可站立空位（传送出门 / 读档 / 起床后调用）。
   * 典型场景：村民正站在店门口，玩家一出门落在其身上——挪开几像素即可正常行走。
   */
  unstickFromNpcs(): boolean {
    const s = this.save; if (!s) return false;
    const map = getMap(s.map);
    const npcs = this.mapNpcs(map.def.id);
    if (!npcs.some((n) => Villagers.npcOverlap(s.x, s.y, n))) return false;
    const spot = Villagers.freeSpotNear(s.x, s.y, npcs, (px, py) => !this.terrainBlocked(map, px, py), 48);
    if (!spot) return false;
    s.x = spot.x; s.y = spot.y;
    return true;
  }

  /** 脚下站着的传送点（门口 / 路口等）；warpLock 期间（刚进门）不算 */
  warpUnderfoot(): Warp | null {
    const s = this.save; if (!s || this.warpLock > 0) return null;
    const map = getMap(s.map);
    for (const w of map.def.warps) {
      if (s.x >= w.x && s.x <= w.x + w.w && s.y + 2 >= w.y && s.y + 2 <= w.y + w.h) return w;
    }
    return null;
  }
  /** 传送目标的中文名（矿洞入口按矿名显示） */
  warpName(w: Warp): string {
    const mp = Mines.parseMineMapId(w.to);
    if (mp) return Mines.MINES[mp.mine].name;
    return getMap(w.to).def.name;
  }
  /**
   * 在门口按 A / 点击（v0.9.0）：先做营业时间 / 天气检查，再弹确认框「要进入××吗？」，
   * 选「确定」才真正进门，避免走到门口就误进、或手滑进错地方。
   */
  requestWarp(w: Warp) {
    const s = this.save;
    const wd = weekdayOf(s.day);
    // v0.11.0 居民住宅：与房主的好感达到「友善」（35）才让进屋做客
    if (w.owner) {
      const owner = VILLAGER_BY_ID[w.owner];
      const aff = s.npc[w.owner]?.a || 0;
      if (aff < HOME_ACCESS_AFF) {
        this.audio.sfx("door");
        this.pushBack();
        const who = owner ? owner.name : "主人";
        const lvName = Villagers.AFF_LEVELS[2].name;
        this.say(undefined, [`${who}家的门关着，屋里好像没人应声。`, `（和${who}的好感达到「${lvName}」（${HOME_ACCESS_AFF}）之后，就能进屋做客了。）`]);
        return;
      }
    }
    // 店铺门：按 SHOPS 营业表判断（周三全镇店铺休息、诊所周一休）
    if (w.guard && w.guard !== "outdoor" && !isShopOpen(w.guard, s.minutes, wd)) {
      this.audio.sfx("door");
      this.pushBack();
      this.say(undefined, shopClosedText(w.guard, s.minutes, wd));
      return;
    }
    if (w.guard === "outdoor" && isBadOutdoor(s.weather)) {
      this.audio.sfx("door");
      this.pushBack();
      this.say(undefined, s.weather === "storm" ? "外面正刮台风，还是别出门了。" : "外面正下暴风雪，还是别出门了。");
      return;
    }
    this.audio.sfx("cursor");
    const name = this.warpName(w);
    this.say(undefined, `要进入${name}吗？`, {
      choices: ["确定", "取消"],
      onClose: (c) => { if (c === 0) this.doWarp(w); else this.audio.sfx("cancel"); },
    });
  }
  /** 确认后真正执行传送（淡出 → 换图 / 落点 → 淡入） */
  doWarp(w: Warp) {
    const s = this.save;
    const wasMine = Mines.isMineMapId(s.map);
    s.riding = false; // 进出门自动下马
    this.audio.sfx("door");
    this.fade = { phase: "out", t: 0, dur: 0.22, after: () => {
      if (w.to === "house") {
        // 农舍入口：按是否扩建 / 加建厨房落到对应室内地图，落点对着自家大门（出口传送区中心）
        const hid = Workshops.houseMapId(s);
        s.map = hid;
        const exitWarp = hid === "house" ? null : getMap(hid).def.warps.find((x) => x.to === "farm");
        if (exitWarp) { s.x = exitWarp.x + Math.round(exitWarp.w / 2); s.y = exitWarp.y - 12; s.dir = "up"; }
        else { s.x = w.tx; s.y = w.ty; s.dir = w.dir; }
      } else {
        s.map = w.to; s.x = w.tx; s.y = w.ty; s.dir = w.dir;
      }
      if (Mines.isMineMapId(s.map)) {
        if (!wasMine) { s.mineBroken = []; this.mineTimer = 3.5; }
        this.mineHazards = [];
      } else this.mineHazards = [];
      this.warpLock = 0.4;
      this.unstickFromNpcs();
      this.updateCamera(true);
      this.audio.playBgm(this.bgmForMap());
      this.autosave(60);
    } };
  }
  pushBack() {
    const s = this.save;
    const d = s.dir;
    const bx = d === "left" ? 10 : d === "right" ? -10 : 0;
    const by = d === "up" ? 10 : d === "down" ? -10 : 0;
    s.x += bx; s.y += by; this.warpLock = 0.5;
    this.updateCamera();
  }

  /** 面朝方向的交互点（相对脚底中心） */
  frontPoint(): { fx: number; fy: number } {
    const s = this.save;
    switch (s.dir) {
      case "down": return { fx: s.x, fy: s.y + 11 };
      case "up": return { fx: s.x, fy: s.y - 13 };
      case "left": return { fx: s.x - 12, fy: s.y };
      default: return { fx: s.x + 12, fy: s.y };
    }
  }
  inRect(x: number, y: number, r: number[], pad: number): boolean {
    return x >= r[0] - pad && x <= r[0] + r[2] + pad && y >= r[1] - pad && y <= r[1] + r[3] + pad;
  }

  doAction() {
    const s = this.save;
    const map = getMap(s.map);
    // 0) 站在门口 / 传送点上：按 A / 点击 → 确认是否进入
    const warp = this.warpUnderfoot();
    if (warp) { this.requestWarp(warp); return; }
    // v0.11.0：骑在马上时按 A 先下马（站在门口按 A 仍是进出门确认）
    if (s.riding) {
      s.riding = false;
      this.audio.sfx("cursor");
      this.showToast("从马背上下来啦。", 1.4);
      return;
    }
    const { fx, fy } = this.frontPoint();
    // 1) 可交互物件
    for (const o of map.objs) {
      if (o.inter && o.hit && !this.rockBroken(o) && this.inRect(fx, fy, o.hit, 3)) { this.handleInter(o.inter); return; }
    }
    // 2) 在场的村民（按日程出现）：从身边所有人里挑「面前 / 最近」的那一位，而不是列表里排前面的
    const npc = Villagers.pickNpcNear(s.x, s.y, s.dir, this.mapNpcs(map.def.id));
    if (npc) { this.interactNpc(npc); return; }
    // 2.5) 身边的动物（牧场 / 棚内 / 农舍旁的小狗）
    const nearDwarf = this.nearestDwarf();
    if (nearDwarf) { this.interactDwarf(nearDwarf); return; }
    if (this.childNear()) { this.interactChild(); return; }
    const nearAnimal = this.nearestAnimal();
    if (nearAnimal) { this.interactAnimal(nearAnimal); return; }
    // 3) 池塘补水
    const ptx = Math.floor(fx / 16), pty = Math.floor(fy / 16);
    const pch = map.def.tiles[pty]?.[ptx];
    const held = this.heldDef();
    if (pch === "w") {
      if (held && held.id === "tool_rod") { this.startFishing(); return; }
      if (held && held.id === "tool_can") {
        const cap = this.canCap();
        if (s.water >= cap) { this.showToast("洒水壶已经是满的。"); return; }
        this.beginSwing("tool_can");
        s.water = cap; this.audio.sfx("water"); this.spawnFx(fx, fy, 4);
        this.showToast(`洒水壶装满了（${cap}格）。`);
      } else this.showToast("水面波光粼粼，拿出鱼竿就能在这里钓鱼。");
      return;
    }
    // 3.5) 树上的水果 / 蜂蜜：面朝挂着果实的树按确认
    const treeNode = Forage.treeNodeAtFront(s, map.def.id, fx, fy, 4);
    if (treeNode) { this.collectForageNode(treeNode); return; }
    // 4) 农田操作
    if (map.def.id === "farm" && map.def.field) this.fieldAction(fx, fy);
  }

  collectForageNode(node: { key: string; itemId: string; x: number; y: number }) {
    const s = this.save;
    if (!this.canAddItem(node.itemId)) {
      this.audio.sfx("fail");
      this.showToast("背包满了，腾出空格再来采摘。");
      return;
    }
    const taken = Forage.takeNode(s, node.key);
    if (!taken) return;
    this.addItem(taken.itemId, 1);
    this.audio.sfx("harvest");
    this.spawnFx(node.x, node.y, 5);
    this.showToast(`采到了 ${ITEMS[taken.itemId].name}（出货 ${ITEMS[taken.itemId].price}G）。`, 1.8);
    this.autosave(100);
  }

  /** 与村民互动：手里拿着作物 = 送礼；否则聊天（每天第一次 +好感） */
  interactNpc(n: WorldNpc) {
    const s = this.save;
    const def = n.def;
    const today = this.today();
    const portrait = { portrait: "portrait_" + def.id };
    const held = this.heldDef();

    // ---- M5：手持蓝色羽毛向知己求婚 ----
    if (held && held.id === Romance.PROPOSE_ITEM && Romance.isCandidate(def.id) && !s.married) {
      const c = Romance.canPropose(s, def.id);
      if (c.ok) {
        this.say(undefined, [
          `你握着那只蓝色羽毛，心跳得厉害。`,
          `「${def.name}，愿意和我一起，在青穗小镇过一辈子吗？」`,
        ], {
          choices: ["求婚", "再想一想"],
          onClose: (ans) => {
            if (ans !== 0) return;
            this.consumeHeld();
            const r = Romance.propose(s, def.id, this.today());
            if (!r.ok) return;
            this.audio.sfx("heart"); this.spawnFx(s.x, s.y - 14, 8);
            this.autosave(50);
            this.saveNow(false);
            this.say(def.name, [
              "……嗯！我愿意。",
              `从今天起，${def.name} 住进了你的农舍。以后请多关照。`,
              "（婚礼会在下一个好天气简单办一场——先回家看看吧。）",
            ]);
          },
        });
        return;
      }
      if (c.reason === "house") { this.say(def.name, ["（这里好像有点挤……）", "（先把农舍扩建一下，才有地方住两个人吧。）"]); return; }
      if (c.reason === "aff") { this.say(def.name, ["（现在还不是开口的时候……）", "（等你们成为知己，再拿出这只蓝色羽毛吧。）"]); return; }
      if (c.reason === "gender") { this.say(def.name, ["（我们是很要好的朋友……）", "（蓝色羽毛，要送给能相伴一生的人。）"]); return; }
    } else if (held && held.id === Romance.PROPOSE_ITEM) {
      // 拿着蓝色羽毛对着不能结缘的人（长辈 / 孩子 / 已成家的人）：给一句温和的提示
      if (!isMarriageable(def)) {
        this.say(def.name, def.stage === "child" ? ["（小朋友歪着头看了看羽毛，笑得很开心。）"] : ["（对方笑了笑，把羽毛轻轻推回你手里。）"]);
        return;
      }
    }

    if (held && isGiftItem(held.id)) {
      const res = Villagers.giveGift(s, def, held.id, today, s.season, s.day);
      this.consumeHeld();
      this.audio.sfx(res.kind === "hate" ? "fail" : res.kind === "love" ? "heart" : "ok");
      if (res.kind === "love" || res.kind === "like") this.spawnFx(s.x, s.y - 14, 5);
      this.say(def.name, res.pages, portrait);
      this.autosave(80);
      return;
    }
    const res = Villagers.talkTo(s, def, today, s.season, s.day);
    const pages = res.pages.slice();
    // M5：心事件（好感跨过 35 / 60 / 90 的那一档，第一次说话时触发）
    const ev = Romance.dueHeartEvent(s, def);
    if (ev) {
      Romance.markHeartEvent(s, def.id, ev.idx);
      pages.push(...ev.pages);
      this.audio.sfx("heart");
      this.spawnFx(s.x, s.y - 14, 5);
    }
    if (s.married && s.spouse === def.id) {
      pages.push(`「${def.name}」今天也辛苦了。晚饭我来做，你歇着吧。`);
    }
    // M5：节日当天，镇民会多聊一句节日
    const fest = Festivals.activeFestival(s);
    if (fest) pages.push(fest.line);
    // 安安：每天第一次和她说话，相当于在祭坛前祈祷，恢复 10 点体力
    if (def.id === "an" && s.prayDay !== today && s.stamina < s.maxStamina) {
      s.prayDay = today;
      s.stamina = Math.min(s.maxStamina, s.stamina + PRAY_STAMINA);
      this.audio.sfx("save");
      pages.push(`（你在祭坛前静静祈祷，体力恢复了 ${PRAY_STAMINA} 点。）`);
    } else {
      this.audio.sfx(res.first ? "ok" : "cursor");
    }
    this.say(def.name, pages, portrait);
    this.autosave(80);
  }

  handleInter(it: Inter) {
    const s = this.save;
    switch (it.t) {
      case "sleep":
        this.say(undefined, "要睡觉了吗？\n（会结算今天出货并自动存档）", { choices: ["睡觉", "再等等"], onClose: (c) => { if (c === 0) this.doSleep(false); } });
        break;
      case "tv": {
        this.watchTv();
        break;
      }
      case "bin": this.openBin(); break;
      case "shop":
        this.say("阿禾", ["欢迎光临种苗铺～", "今天想买点什么种子呢？"], { portrait: "portrait_ahe", onClose: () => this.openShop() });
        break;
      case "forge":
        this.say("铁川", ["要升级哪件工具？", "铜、银、金、秘银，一级比一级省力。"], { onClose: () => this.openForge() });
        break;
      case "carpenter":
        this.say("阿桐", ["要扩建农舍、加建厨房、盖带楼梯的二楼、改别墅，还是盖棚舍、扩大鸡舍畜棚？", "选好了我就带家伙上门动工，牲口也能托我帮你捎来。"], { onClose: () => this.openCarpenter() });
        break;
      case "clinicDesk": {
        this.say("苏医生", [`看诊一次 ${CLINIC_FEE}G，能把体力完全恢复。`, "要挂个号吗？"], {
          choices: [`看诊（${CLINIC_FEE}G）`, "不用了"],
          onClose: (c) => {
            if (c !== 0) return;
            if (s.stamina >= s.maxStamina) { this.showToast("你精神得很，不用看诊。"); return; }
            if (s.money < CLINIC_FEE) { this.audio.sfx("fail"); this.showToast("钱不够挂号了……"); return; }
            s.money -= CLINIC_FEE; s.stamina = s.maxStamina;
            this.audio.sfx("ok"); this.spawnFx(s.x, s.y - 14, 6);
            this.showToast("看诊结束，体力完全恢复了！", 2.0);
            this.autosave(80);
          },
        });
        break;
      }
      case "innDesk": {
        this.say("芸姐", ["欢迎光临青穗旅馆～", `暖茶 ${TEA_FEE}G 一杯（恢复 ${TEA_STAMINA} 体力），或者住一晚 ${INN_FEE}G？`], {
          choices: [`喝茶 ${TEA_FEE}G`, `住一晚 ${INN_FEE}G`, "不用了"],
          onClose: (c) => {
            if (c === 0) {
              if (s.stamina >= s.maxStamina) { this.showToast("现在不渴，留着肚子干活吧。"); return; }
              if (s.money < TEA_FEE) { this.audio.sfx("fail"); this.showToast("连茶钱都不够了……"); return; }
              s.money -= TEA_FEE; s.stamina = Math.min(s.maxStamina, s.stamina + TEA_STAMINA);
              this.audio.sfx("ok"); this.showToast(`喝下一杯暖茶，体力恢复了 ${TEA_STAMINA}。`);
              this.autosave(80);
            } else if (c === 1) {
              if (s.money < INN_FEE) { this.audio.sfx("fail"); this.showToast("住宿要 50G，钱不够……"); return; }
              s.money -= INN_FEE;
              this.doSleep(false);
            }
          },
        });
        break;
      }
      case "kitchen": {
        this.openCook();
        break;
      }
      case "fridge": this.say(undefined, "冰箱低低地响着。\n牛奶、鸡蛋和刚钓的鱼都可以放在这里，做菜时随手就能拿到。"); break;
      case "planks": this.say(undefined, "这里是预留的厨房位置，木料已经备好。\n去镇上的木匠铺找阿桐加建吧（2000G）。"); break;
      // ---- M3：牧场 ----
      case "silo": this.openSilo(); break;
      case "nest": this.collectNestEggs(); break;
      case "incubator": this.useIncubator(); break;
      case "trough": this.useTrough(it.b); break;
      case "bell": this.ringBell(it.b); break;
      case "ledger": this.openBreed(); break;
      case "read": {
        const tip = LIBRARY_TIPS[s.bookIdx % LIBRARY_TIPS.length];
        s.bookIdx = (s.bookIdx + 1) % 100000;
        this.audio.sfx("cursor");
        this.say("农事笔记", [tip]);
        this.autosave(120);
        break;
      }
      case "text": this.say(undefined, it.text); break;
      case "altar": this.useAltar(); break;
      case "mineRock": this.breakMineRock(it.k); break;
      case "mineUp": this.moveMine(-1); break;
      case "mineDown": this.moveMine(1); break;
      case "goddess": this.offerGoddess(); break;
      case "kappa": this.offerKappa(); break;
      case "dwarfHelp": this.openDwarfHelp(); break;
      case "dogBell": this.ringDogBell(); break;
      case "dogHouse": this.inspectDogHouse(); break;
      case "chest": this.openChest(); break;
      case "stairs": this.useStairs(it.dir); break;
    }
  }

  /** v0.12.0 农舍木楼梯：上二楼 / 下一楼（直接淡出淡入，落到楼梯口正前方） */
  useStairs(dir: "up" | "down") {
    const s = this.save;
    const to = dir === "up" ? Workshops.houseUpperMapId(s) : Workshops.houseMapId(s);
    const spot = to ? stairLanding(to) : null;
    if (!to || !spot) { this.audio.sfx("fail"); this.showToast("现在上下楼只有这一层。"); return; }
    this.audio.sfx("door");
    this.fade = { phase: "out", t: 0, dur: 0.18, after: () => {
      s.map = to; s.x = spot.x; s.y = spot.y; s.dir = "down";
      s.riding = false;
      this.warpLock = 0.3;
      this.unstickFromNpcs();
      this.updateCamera(true);
      this.audio.playBgm(this.bgmForMap());
      this.autosave(60);
    } };
  }

  ringDogBell() {
    const s = this.save;
    if (!Dog.dogOwned(s)) {
      this.audio.sfx("cursor");
      this.say(undefined, "狗窝旁挂着一只黄铜呼叫铃。\n还没有小伙伴入住——去木匠铺领养一只小狗吧。");
      return;
    }
    const farm = getMap("farm");
    const r = Dog.callDog(s, s.x, s.y, s.minutes, (x, y) => !this.terrainBlocked(farm, x, y));
    if (r.ok) {
      this.audio.sfx("bell");
      this.showToast(`叮铃——${r.name}摆着尾巴跑了过来！`, 2.0);
      this.autosave(100);
    } else if (r.reason === "night") {
      this.audio.sfx("cursor");
      this.say(undefined, `天黑了，「${r.name}」已经回狗窝睡熟了。\n明早再叫它一起玩吧。`);
    }
  }
  inspectDogHouse() {
    const s = this.save;
    const dog = Dog.ownedDog(s);
    if (!dog) { this.say(undefined, "是刚搭好的狗窝，门牌上还空着名字。\n去木匠铺领养一只小狗，它就会住在这里。"); return; }
    const night = s.minutes >= Dog.DOG_NIGHT_MIN;
    if (night || s.dog.inside) {
      this.say(undefined, night ? `天黑了，「${dog.name}」已经在狗窝里睡熟了。` : `「${dog.name}」正在狗窝里打盹，歇够了会自己出来。`);
    } else {
      this.say(undefined, `这是「${dog.name}」的狗窝。\n它正在院子里自由玩耍——按响旁边的呼叫铃就能叫它过来。`);
    }
  }

  spend(cost: number): boolean {
    const s = this.save;
    if (cost <= 0) return true;
    if (s.stamina < cost) { this.audio.sfx("fail"); this.showToast("太累了……先休息一下吧。"); return false; }
    s.stamina -= cost;
    return true;
  }

  /** 开始一次挥动工具动作（锄头/斧头/锤子/镰刀 0.36s，水壶 0.42s，鱼竿 0.46s） */
  beginSwing(toolId: string) {
    const dur = toolId === "tool_rod" ? 0.46 : toolId === "tool_can" ? 0.42 : 0.36;
    this.swing = { tool: toolId, t: 0, dur };
    this.audio.sfx("swing");
  }

  fieldAction(fx: number, fy: number) {
    const s = this.save;
    const tx = Math.floor(fx / 16), ty = Math.floor(fy / 16);
    if (!Farm.inField(FIELD, tx, ty)) return;
    const farm = s.farm; const k = Farm.tkey(tx, ty);
    const deb = farm.debris[k]; const tile = farm.tiles[k];
    const held = this.heldDef();
    const cxp = tx * 16 + 8, cyp = ty * 16 + 8;

    // 杂物
    if (deb) {
      const need = deb === "weed" ? "tool_sickle" : deb === "branch" ? "tool_axe" : "tool_hammer";
      if (held && held.id === need) {
        if (!this.spend(this.toolCost(held.id))) return;
        this.beginSwing(held.id);
        Farm.clearDebris(farm, tx, ty, held.id as any);
        this.audio.sfx(deb === "branch" ? "chop" : deb === "weed" ? "sickle" : "hammer");
        this.spawnFx(cxp, cyp, 5);
        this.showToast(deb === "weed" ? "割掉了杂草。" : deb === "branch" ? "砍掉了枯枝。" : "敲碎了石块。");
      } else if (held && held.kind === "seed") {
        this.showToast(Farm.debrisToolHint(deb) + "。");
      } else {
        this.showToast(Farm.debrisToolHint(deb) + "。");
      }
      return;
    }

    // 有作物
    if (tile && tile.crop) {
      if (Farm.cropMature(tile.crop)) {
        const res = Farm.harvestTile(farm, tx, ty);
        if (res.ok && res.cropId) {
          const id = "crop_" + res.cropId;
          if (!this.addItem(id, 1)) { // 背包满：撤销收获
            tile.crop = null; // 此处 crop 已被 harvest 修改，恢复逻辑：直接回滚为成熟状态
            tile.crop = { id: res.cropId, growth: CROPS[res.cropId].days };
            this.audio.sfx("fail"); this.showToast("背包满了，腾出空格再来收。"); return;
          }
          this.audio.sfx("harvest");
          this.spawnFx(cxp, cyp - 4, 6);
          this.showToast(res.regrow ? `收获了 ${CROPS[res.cropId].name}，还会再长。` : `收获了 ${CROPS[res.cropId].name}！`);
        }
        return;
      }
      // 未成熟
      if (held && held.id === "tool_can") { this.waterTileAt(tx, ty); return; }
      if (held && held.kind === "seed") { this.showToast("还没成熟呢，继续浇水吧。"); return; }
      if (held && held.id === "tool_hoe") { this.showToast("这里已经翻过了。"); return; }
      return;
    }

    // 空地 / 已开垦无作物
    if (held && held.kind === "seed") {
      const cd = cropOfSeed(held.id);
      if (!cd) return;
      const r = Farm.plantSeed(farm, tx, ty, cd.id, seasonOf(s));
      if (r.ok) {
        this.consumeHeld();
        this.audio.sfx("plant"); this.spawnFx(cxp, cyp, 3);
        this.showToast(`种下了${cd.name}。`);
      } else if (r.reason === "untilled") this.showToast("这块地还没翻过，先用锄头翻一翻。");
      else if (r.reason === "season") this.showToast(`现在不是种${cd.name}的季节。`);
      else if (r.reason === "occupied") this.showToast("这里已经种了东西。");
      return;
    }
    if (held && held.id === "tool_hoe") {
      if (tile) { this.showToast("这里已经翻过了。"); return; }
      if (!this.spend(this.toolCost(held.id))) return;
      this.beginSwing(held.id);
      Farm.tillTile(farm, tx, ty);
      this.audio.sfx("till"); this.spawnFx(cxp, cyp + 2, 5);
      return;
    }
    if (held && held.id === "tool_can") { this.waterTileAt(tx, ty); return; }
    if (held && (held.id === "tool_axe" || held.id === "tool_hammer" || held.id === "tool_sickle")) {
      this.showToast("这里没有需要清理的东西。"); return;
    }
    this.showToast("先在背包里选中要用的工具或种子。");
  }

  waterTileAt(tx: number, ty: number) {
    const s = this.save;
    const tile = s.farm.tiles[Farm.tkey(tx, ty)];
    if (!tile) { this.showToast("这里还没翻过，浇不了水。"); return; }
    if (tile.watered) { this.showToast("这块地已经浇过水了。"); return; }
    if (s.water <= 0) { this.audio.sfx("fail"); this.showToast("水壶空了，去池塘边补水吧。"); return; }
    if (!this.spend(this.toolCost("tool_can"))) return;
    this.beginSwing("tool_can");
    s.water -= 1;
    Farm.waterTile(s.farm, tx, ty);
    this.audio.sfx("water"); this.spawnFx(tx * 16 + 8, ty * 16 + 8, 4);
  }

  consumeHeld() {
    const s = this.save;
    const slot = s.bag[s.held];
    if (!slot) return;
    slot.n -= 1;
    if (slot.n <= 0) s.bag[s.held] = null;
  }

  addItem(id: string, n = 1): boolean {
    const s = this.save;
    const def = ITEMS[id]; if (!def) return false;
    if (def.kind !== "tool") {
      for (let i = 0; i < s.bagSize; i++) {
        const sl = s.bag[i];
        if (sl && sl.id === id) { sl.n += n; return true; }
      }
    }
    for (let i = 0; i < s.bagSize; i++) {
      if (!s.bag[i]) { s.bag[i] = { id, n }; return true; }
    }
    return false;
  }
  /** 背包能否再放进 id（已有同类堆叠，或还有空格） */
  canAddItem(id: string): boolean {
    const s = this.save; const def = ITEMS[id]; if (!def) return false;
    if (def.kind !== "tool") {
      for (let i = 0; i < s.bagSize; i++) { const sl = s.bag[i]; if (sl && sl.id === id) return true; }
    }
    for (let i = 0; i < s.bagSize; i++) if (!s.bag[i]) return true;
    return false;
  }

  cycleTool(dir = 1) {
    const s = this.save;
    const tools: number[] = [];
    for (let i = 0; i < s.bagSize; i++) {
      const sl = s.bag[i];
      if (sl && ITEMS[sl.id]?.kind === "tool") tools.push(i);
    }
    if (!tools.length) { this.showToast("背包里没有工具。"); return; }
    const cur = tools.indexOf(s.held);
    const step = dir >= 0 ? 1 : -1;
    s.held = cur < 0 ? (step > 0 ? tools[0] : tools[tools.length - 1]) : tools[(cur + step + tools.length) % tools.length];
    this.audio.sfx("cursor");
    this.heldToast = 2.2;
    this.showToast(`手持：${this.itemName(ITEMS[s.bag[s.held]!.id])}`);
  }

  // =====================================================================
  // 睡觉 / 新的一天
  // =====================================================================
  doSleep(collapsed: boolean) {
    if (this.fade.phase !== "none") return;
    this.swing = null; this.qty = null; this.fishGame = null; this.fishWait = null;
    if (this.save) this.save.riding = false;
    this.audio.sfx(collapsed ? "fail" : "door");
    this.fade = { phase: "out", t: 0, dur: 0.55, after: () => this.processNewDay(collapsed) };
  }
  processNewDay(collapsed: boolean) {
    const s = this.save;
    const oldToday = absDay(s);
    const income = shippingTotal(s.shipped);
    const shippedCount = s.shipped.reduce((a, b) => a + b.n, 0);
    s.money += income; s.stats.totalEarned += income; s.stats.totalShipped += shippedCount;
    s.shipped = [];
    const oldSeason = seasonOf(s);
    s.day += 1;
    let seasonChanged = false;
    if (s.day > 30) { s.day = 1; s.season = (s.season + 1) % 4; if (s.season === 0) s.year += 1; seasonChanged = seasonOf(s) !== oldSeason; }
    const newSeason = seasonOf(s);
    s.weather = s.forecast;
    s.forecast = nextWeather(() => rngNext(s), newSeason);
    // M5 / v0.10.0：昨天请的小矮人清早来帮忙——七兄弟各有各的拿手活（planDwarfHelp 决定效果）
    const helper = Dwarves.consumeHelp(s, oldToday);
    const help = helper ? Dwarves.planDwarfHelp(s, helper.id, newSeason, () => rngNext(s)) : null;
    if (help?.sunny) s.weather = "sunny"; // 阿星观星：明早必是晴天
    const rained = isRainy(s.weather);
    const res = Farm.advanceDay(s.farm, newSeason, seasonChanged, rained || !!help?.watered);
    s.riding = false;
    this.qty = null;
    const debrisN = help?.clearDebris ? 0 : Math.max(1, 4 + Math.floor(rngNext(s) * 3) - (Animals.dogOwned(s) ? 1 : 0));
    Farm.spawnDebris(s.farm, () => rngNext(s), FIELD, debrisN);
    Forage.ensureForage(s, newSeason, absDay(s), () => rngNext(s));
    Dog.resetDogForNewDay(s);
    s.minutes = collapsed ? 360 : 0;
    s.stamina = collapsed ? Math.floor(s.maxStamina * 0.5) : s.maxStamina;
    const ares = Animals.advanceAnimals(s, oldToday, absDay(s));
    // 阿麦照料牧场：明早动物都已喂饱（不耗筒仓饲料，当天不用再喂）
    if (help?.feedAnimals) {
      const fedToday = absDay(s);
      for (const a of s.animals) if (a.kind !== "dog" && ANIMALS[a.kind]?.building) a.fedDay = fedToday;
    }
    // M5：电视购物配送 + 婚后添丁
    const delivered = TV.deliverTvOrders(s);
    const fam = Romance.advanceFamily(s);
    this.mineHazards = [];
    // v0.12.0：加建二楼 / 别墅后卧室在二楼，睡醒落点也在二楼床边
    const upper = Workshops.houseUpperMapId(s);
    if (upper) {
      s.map = upper;
      if (upper === "house_villa_up") { s.x = 84; s.y = 112; }
      else { s.x = 78; s.y = 112; }
      s.dir = "down";
    } else {
      s.map = Workshops.houseMapId(s);
      if (s.map === "house") { s.x = 62; s.y = 112; s.dir = "down"; }
      else { s.x = 62; s.y = 122; s.dir = "down"; }
    }
    s.stats.daysPlayed += 1;
    this.clockAcc = 0; this.lastHour = 0;
    this.mode = "play";
    this.unstickFromNpcs();
    this.swing = null;
    this.updateCamera(true);
    this.syncBgm();
    this.saveNow(false);
    // 起床小结
    const lines: string[] = [];
    if (collapsed) lines.push("你眼前一黑，昏了过去……", "醒来时已经中午了，体力也只恢复了一半。");
    else lines.push(`早上好！今天是 ${dateText(s)}，天气：${WEATHER_NAMES[s.weather]}。`);
    if (income > 0) lines.push(`昨天出货 ${shippedCount} 件，收入 ${income}G 已入账。`);
    if (seasonChanged) lines.push(`${SEASON_NAMES[newSeason]}天到了。${res.removed > 0 ? `有 ${res.removed} 株不当季的作物枯萎了。` : "新的一年，继续加油。"}`);
    if (res.restored > 0) lines.push(`有 ${res.restored} 块田太久没种东西，已经长回草地了（重新翻地才能再种）。`);
    if (rained) lines.push("外面在下雨，田里的地已经自动浇湿了。");
    // 小矮人帮忙带回的东西：能进背包就进背包，背包满了按出货价折算成钱
    if (help) for (const it of help.items) {
      const d = ITEMS[it.id];
      if (this.canAddItem(it.id)) this.addItem(it.id, it.n);
      else if (d) { s.money += d.price * it.n; lines.push(`背包满了，${d.name}×${it.n} 折算成了 ${d.price * it.n}G。`); }
    }
    if (helper && help) lines.push(`小矮人「${helper.name}」昨晚来帮忙${help.title}：${help.text}。`);
    else if (helper) lines.push(`小矮人「${helper.name}」昨晚来帮你浇了田，作物都喝饱了水。`);
    for (const m of delivered) lines.push(m);
    if (fam.born) lines.push(`家里迎来了小宝宝「${fam.name}」！快回屋看看吧。`);
    const tf = Festivals.todayFestival(s);
    if (tf && s.minutes === 0) lines.push(`今天是${tf.name}！（${clockText(tf.start)}–${clockText(tf.end)}，会场在${tf.map === "beach" ? "青穗湾" : "镇上广场"}）`);
    if (ares.hungry > 0) lines.push(`昨天有 ${ares.hungry} 只动物没吃上饲料，好感下降了。`);
    for (const ev of ares.events) {
      if (ev.type === "born") lines.push(`${ev.name}生下了${ANIMALS[ev.kind].babyLabel}「${ev.babyName}」！`);
      else if (ev.type === "grown") lines.push(`${ANIMALS[ev.kind].babyLabel}「${ev.name}」长大了！`);
      else if (ev.type === "hatched") lines.push(`孵化器里的鸡蛋孵出了小鸡「${ev.babyName}」！`);
    }
    const nextDay = s.minutes === 0 ? (s.day >= 30 ? `明天是换季日，记得收好当季的作物。` : "") : "";
    if (nextDay) lines.push(nextDay);
    this.audio.sfx("morning");
    this.say(undefined, lines);
  }

  // =====================================================================
  // 对话更新
  // =====================================================================
  updateDialog(dt: number) {
    const d = this.dialog!;
    const page = d.pages[d.pageIdx];
    if (d.shown < page.length) {
      d.shown = Math.min(page.length, d.shown + dt * 44);
      if (this.inp.hit("a") || this.inp.hit("b")) d.shown = page.length;
      return;
    }
    const last = d.pageIdx === d.pages.length - 1;
    if (last && d.choices && d.choices.length > 0) {
      if (this.inp.hit("left") || this.inp.hit("right") || this.inp.hit("up") || this.inp.hit("down")) {
        d.choiceIdx = ((d.choiceIdx || 0) + 1) % d.choices.length; this.audio.sfx("cursor");
      }
      if (this.inp.hit("a")) { this.chooseDialog(d.choiceIdx || 0); return; }
      if (this.inp.hit("b")) { this.audio.sfx("cancel"); this.dialog = null; d.onClose?.(d.choices.length - 1); return; }
      return;
    }
    if (this.inp.hit("a") || this.inp.hit("b")) this.advanceDialogPage();
  }
  private dialogChoiceRects(d: DialogState): { x: number; y: number; w: number; h: number }[] {
    if (!d.choices) return [];
    const g = this.g; const x = 8, y = VIEW_H - 50, w = VIEW_W - 16;
    const cw = 22 + d.choices.reduce((a, s) => a + g.textW(s) + 12, 0);
    const cx0 = x + w - cw - 6, cy0 = y - 24;
    let px = cx0 + 8;
    return d.choices.map((c) => {
      const r = { x: px - 3, y: cy0 + 2, w: g.textW(c) + 20, h: 17 };
      px += g.textW(c) + 21;
      return r;
    });
  }
  private dialogAtChoice(d: DialogState): boolean {
    return d.pageIdx === d.pages.length - 1 && d.shown >= d.pages[d.pageIdx].length;
  }
  chooseDialog(i: number) {
    const d = this.dialog; if (!d) return;
    this.audio.sfx("ok"); this.dialog = null; d.onClose?.(i);
  }
  advanceDialogPage() {
    const d = this.dialog; if (!d) return;
    const last = d.pageIdx === d.pages.length - 1;
    if (!last) { d.pageIdx++; d.shown = 0; this.audio.sfx("page"); }
    else { this.audio.sfx("ok"); this.dialog = null; d.onClose?.(); }
  }
  private pointerDialog(vx: number, vy: number) {
    const d = this.dialog; if (!d) return;
    const page = d.pages[d.pageIdx];
    if (d.shown < page.length) { d.shown = page.length; return; }
    if (this.dialogAtChoice(d) && d.choices && d.choices.length) {
      const rects = this.dialogChoiceRects(d);
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h) {
          d.choiceIdx = i; this.chooseDialog(i); return;
        }
      }
      return;
    }
    this.advanceDialogPage();
  }

  // =====================================================================
  // 菜单 / 背包 / 商店 / 出货箱 / 设置
  // =====================================================================
  menuItems(): string[] { return ["道具栏", "镇民名册", "设置", "马上保存", "导出存档", "导入存档", "返回标题", "继续游戏", "收藏图鉴"]; }
  openMenu() { this.mode = "menu"; this.menuIdx = 0; this.audio.sfx("ok"); }
  menuRowAt(vx: number, vy: number): number {
    const rowH = 15, n = this.menuItems().length, ph = n * rowH + 40;
    const px = Math.round((VIEW_W - 124) / 2), py = Math.max(2, Math.round((VIEW_H - ph) / 2 - 2));
    if (vx < px || vx > px + 124) return -1;
    const i = Math.floor((vy - (py + 23) + 2) / rowH);
    return i >= 0 && i < n ? i : -1;
  }
  activateMenuItem(i: number) {
    const pick = this.menuItems()[i];
    if (!pick) return;
    this.menuIdx = i;
    if (pick === "道具栏") { this.openBag(); }
    else if (pick === "镇民名册") { this.mode = "npcs"; this.npcIdx = 0; this.npcScroll = 0; this.audio.sfx("ok"); }
    else if (pick === "设置") { this.mode = "settings"; this.setIdx = 0; this.audio.sfx("ok"); }
    else if (pick === "马上保存") { void this.saveNow(true); }
    else if (pick === "导出存档") { this.mode = "play"; void this.exportSave(); }
    else if (pick === "导入存档") { this.mode = "play"; this.importSaveFromFile(true); }
    else if (pick === "返回标题") { void this.returnToTitle(); }
    else if (pick === "继续游戏") { this.mode = "play"; this.audio.sfx("ok"); }
    else if (pick === "收藏图鉴") { this.openBook(); }
  }
  updateMenu() {
    if (this.dialog) { this.updateDialog(1 / 60); return; }
    const items = this.menuItems(); const n = items.length;
    if (this.inp.hit("up")) { this.menuIdx = (this.menuIdx + n - 1) % n; this.audio.sfx("cursor"); }
    if (this.inp.hit("down")) { this.menuIdx = (this.menuIdx + 1) % n; this.audio.sfx("cursor"); }
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.mode = "play"; this.audio.sfx("cancel"); return; }
    if (this.inp.hit("a")) this.activateMenuItem(this.menuIdx);
  }

  // ---- 存档管理 ----
  updateSaves() {
    if (this.dialog) { this.updateDialog(1 / 60); return; }
    const n = this.saves.length;
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.mode = "title"; this.saveIdx = 0; this.audio.sfx("cancel"); return; }
    if (!n) { if (this.inp.hit("a")) void this.promptNewSave(); return; }
    if (this.inp.hit("up")) { this.saveIdx = (this.saveIdx + n - 1) % n; this.clampSaveView(); this.audio.sfx("cursor"); }
    if (this.inp.hit("down")) { this.saveIdx = (this.saveIdx + 1) % n; this.clampSaveView(); this.audio.sfx("cursor"); }
    if (this.inp.hit("a")) this.loadSlot(this.saves[this.saveIdx].name);
  }
  saveRowRect(i: number): { x: number; y: number; w: number; h: number } {
    return { x: 10, y: 40 + i * 27, w: 300, h: 25 };
  }
  pointerSaves(vx: number, vy: number) {
    const n = this.saves.length;
    const VIS = this.saveVis();
    // 底部按钮
    if (vy >= 152 && vy <= 174) {
      if (vx >= 12 && vx <= 72) { void this.promptNewSave(); return; }
      if (vx >= 78 && vx <= 142) { this.importSaveFromFile(false); return; }
      if (vx >= 148 && vx <= 178 && n > VIS) {
        this.saveScroll = Math.max(0, this.saveScroll - VIS); this.saveIdx = this.saveScroll; this.audio.sfx("cursor"); return;
      }
      if (vx >= 184 && vx <= 214 && n > VIS) {
        this.saveScroll = Math.min(Math.max(0, n - VIS), this.saveScroll + VIS); this.saveIdx = this.saveScroll; this.audio.sfx("cursor"); return;
      }
      if (vx >= 244 && vx <= 308) { this.mode = "title"; this.saveIdx = 0; this.audio.sfx("cancel"); return; }
    }
    for (let k = 0; k < VIS; k++) {
      const i = this.saveScroll + k;
      if (i >= n) break;
      const r = this.saveRowRect(k);
      if (vy < r.y || vy > r.y + r.h) continue;
      if (vx >= 233 && vx <= 265) { this.saveIdx = i; void this.promptRenameSave(); return; }
      if (vx >= 269 && vx <= 301) { this.saveIdx = i; this.confirmDeleteSave(); return; }
      if (vx >= r.x && vx <= 229) { this.saveIdx = i; this.loadSlot(this.saves[i].name); return; }
    }
    if (vy >= 40 && vy <= 146 && vx >= 10 && vx <= 310) {
      for (let k = 0; k < VIS; k++) {
        const i = this.saveScroll + k;
        if (i < n && vy >= this.saveRowRect(k).y && vy <= this.saveRowRect(k).y + this.saveRowRect(k).h) { this.saveIdx = i; this.audio.sfx("cursor"); return; }
      }
    }
  }

  // ---- 背包 ----
  openBag() {
    if (!this.save) return;
    this.mode = "bag"; this.bagSel = this.save.held >= 0 ? this.save.held : 0; this.bagDrag = null; this.audio.sfx("ok");
  }
  bagSlotAt(vx: number, vy: number): number {
    const x0 = 16, y0 = 36, cell = 21, cols = 5;
    if (vx < x0 || vy < y0) return -1;
    const c = Math.floor((vx - x0) / cell), r = Math.floor((vy - y0) / cell);
    if (c < 0 || c >= cols || r < 0) return -1;
    const i = r * cols + c;
    return i >= 0 && i < this.save.bagSize ? i : -1;
  }
  equipBagSlot(i: number) {
    const s = this.save; const sl = s.bag[i];
    if (sl) {
      s.held = i; this.heldToast = 2.2; this.audio.sfx("ok");
      this.showToast(`手持：${this.itemName(ITEMS[sl.id])}`, 1.2);
    } else this.audio.sfx("fail");
  }
  /** 选中的是料理时，背包详情下方出现的「吃掉」按钮位置（手机没有 C 键，可直接点它回体力） */
  eatBtnRect(): { x: number; y: number; w: number; h: number } | null {
    const s = this.save; if (!s) return null;
    const sl = s.bag[this.bagSel];
    if (!sl || ITEMS[sl.id]?.kind !== "dish") return null;
    return { x: 16, y: 124, w: 78, h: 18 };
  }
  eatSelectedDish(): boolean {
    const s = this.save; const sl = s.bag[this.bagSel];
    if (!sl || ITEMS[sl.id]?.kind !== "dish") { this.audio.sfx("fail"); this.showToast("这里没有可以吃的东西。"); return false; }
    const r = Cooking.eatDish(s, this.bagSel);
    if (r.ok) { this.audio.sfx("ok"); this.showToast(`吃了「${r.name}」，体力 +${r.stamina}！`, 1.8); this.autosave(80); }
    else if (r.reason === "full") this.showToast("现在不饿，留着待会儿再吃吧。", 1.4);
    return r.ok;
  }
  pointerBagDown(vx: number, vy: number) {
    const eat = this.eatBtnRect();
    if (eat && vx >= eat.x && vx <= eat.x + eat.w && vy >= eat.y && vy <= eat.y + eat.h) {
      this.eatSelectedDish(); return;
    }
    const i = this.bagSlotAt(vx, vy);
    if (i < 0) { this.bagDrag = null; return; }
    const wasSelected = this.bagSel === i;
    this.bagSel = i;
    this.bagDrag = { from: i, startX: vx, startY: vy, x: vx, y: vy, moved: false, wasSelected };
    this.audio.sfx("cursor");
  }
  finishBagDrag(vx: number, vy: number) {
    const drag = this.bagDrag; if (!drag) return;
    this.bagDrag = null;
    const s = this.save;
    if (drag.moved) {
      const to = this.bagSlotAt(vx, vy);
      if (to >= 0 && to !== drag.from) {
        const tmp = s.bag[to]; s.bag[to] = s.bag[drag.from]; s.bag[drag.from] = tmp;
        if (s.held === drag.from) s.held = to;
        else if (s.held === to) s.held = drag.from;
        this.bagSel = to;
        this.audio.sfx("ok"); this.showToast("背包已整理。", 1.2); this.autosave(120);
      }
    } else if (drag.wasSelected) {
      this.equipBagSlot(drag.from);
    }
  }
  updateBag() {
    const s = this.save;
    const cols = 5; const n = s.bagSize;
    const move = (d: number) => {
      let i = this.bagSel + d;
      if (i < 0) i = n - 1; if (i >= n) i = 0;
      this.bagSel = i; this.audio.sfx("cursor");
    };
    if (this.inp.hit("left")) move(-1);
    if (this.inp.hit("right")) move(1);
    if (this.inp.hit("up")) move(-cols);
    if (this.inp.hit("down")) move(cols);
    if (this.inp.hit("a")) this.equipBagSlot(this.bagSel);
    // C：吃掉选中的料理，恢复体力（手机端在详情里点「吃掉」按钮）
    if (this.inp.hit("c")) this.eatSelectedDish();
    // B / 右键 / Esc / 右上角返回；电脑端 F 也可关闭背包
    if (this.inp.hit("b") || this.inp.hit("menu") || this.inp.hit("bag")) { this.mode = "play"; this.audio.sfx("cancel"); this.bagDrag = null; }
  }

  // ---- 镇民名册 ----
  updateNpcs() {
    const n = VILLAGERS.length;
    const VIS = NPCS_VIS;
    let moved = false;
    if (this.inp.hit("up")) { this.npcIdx = (this.npcIdx + n - 1) % n; this.audio.sfx("cursor"); moved = true; }
    if (this.inp.hit("down")) { this.npcIdx = (this.npcIdx + 1) % n; this.audio.sfx("cursor"); moved = true; }
    if (this.inp.hit("left")) { this.npcIdx = (this.npcIdx + n - VIS) % n; this.audio.sfx("cursor"); moved = true; }
    if (this.inp.hit("right")) { this.npcIdx = (this.npcIdx + VIS) % n; this.audio.sfx("cursor"); moved = true; }
    if (moved) {
      if (this.npcIdx < this.npcScroll) this.npcScroll = this.npcIdx;
      if (this.npcIdx >= this.npcScroll + VIS) this.npcScroll = this.npcIdx - VIS + 1;
    }
    this.npcScroll = clamp(this.npcScroll, 0, Math.max(0, n - VIS));
    if (this.inp.hit("b") || this.inp.hit("menu") || this.inp.hit("a")) { this.mode = "play"; this.audio.sfx("cancel"); }
  }
  pointerNpcs(vx: number, vy: number) {
    if (vx < 12 || vx > 130) return;
    const k = Math.floor((vy - 33) / 17);
    if (k < 0 || k >= NPCS_VIS) return;
    const i = this.npcScroll + k;
    if (i < VILLAGERS.length) { this.npcIdx = i; this.audio.sfx("cursor"); }
  }

  // ---- 商店（种苗铺 / 铁匠铺 / 木匠铺 共用列表界面） ----
  openShop() {
    const s = this.save;
    const list: { id: string; name: string; price: number; desc: string; icon?: string }[] = [];
    for (const { id, crop } of shopSeedList(seasonOf(s))) {
      list.push({ id, name: ITEMS[id].name, price: crop.seedPrice, desc: ITEMS[id].desc, icon: ITEMS[id].icon });
    }
    list.push({ id: "bait5", name: "青穗鱼饵 ×5", price: 30, desc: "用谷物和蚯蚓调制的鱼饵，每钓一次消耗 1 个。也可以拿作物来现场加工。", icon: "bait" });
    list.push({ id: "craft_bait", name: "作物换鱼饵 ×5", price: 0, desc: "用背包里的任意 2 份作物，现场加工成 5 个青穗鱼饵。", icon: "bait" });
    if (!s.backpack20) list.push({ id: "upgrade", name: "大背包", price: BACKPACK_PRICE, desc: "把背包从 9 格扩容到 20 格，能装更多作物和种子。" });
    this.shopKind = "seed"; this.shopList = list; this.shopIdx = 0; this.shopScroll = 0; this.mode = "shop";
    this.audio.sfx("ok");
  }
  /** 铁匠铺：可升级的工具列表 */
  openForge(silent = false) {
    const s = this.save;
    const list: { id: string; name: string; price: number; desc: string; icon?: string }[] = [];
    for (const o of Workshops.forgeOffers(s)) {
      const d = ITEMS[o.id];
      list.push({
        id: o.id, icon: d.icon,
        name: `${tierName(o.fromTier)}${d.name} → ${tierName(o.toTier)}${d.name}`,
        price: o.cost,
        desc: Workshops.forgeDesc(s, o.id, d.name),
      });
    }
    this.shopKind = "forge"; this.shopList = list;
    if (!list.length) {
      this.mode = "play";
      if (silent) this.showToast("所有工具都升到秘银了，铁匠铺没活可干了！", 2.2);
      else this.say("铁川", ["你的工具全是秘银了，再没什么可升级的。", "拿上它们去大干一场吧！"]);
      return;
    }
    this.shopIdx = Math.min(this.shopIdx, list.length - 1); this.shopScroll = Math.max(0, this.shopIdx - 2);
    this.mode = "shop";
    this.audio.sfx("ok");
  }
  /** 木匠铺：房屋扩建 / 加建厨房 / 牧场棚舍建造 / 订购家畜 */
  openCarpenter(silent = false, keep = false) {
    const s = this.save;
    const list: { id: string; name: string; price: number; desc: string; icon?: string }[] = [];
    const hlv = Workshops.houseLvOf(s);
    if (Workshops.buildOffer(s, "expand").reason !== "owned") {
      list.push({ id: "expand", name: "农舍扩建", price: Workshops.EXPAND_COST, desc: "把农舍扩建成两间大屋，并在东侧预留厨房的位置。（扩完后可加建厨房）" });
    }
    if (hlv >= 2 && Workshops.buildOffer(s, "kitchen").reason !== "owned") {
      list.push({ id: "kitchen", name: "厨房加建", price: Workshops.KITCHEN_COST, desc: "在农舍里加建厨房：每天可用 1 个作物煮一碗汤，恢复 25 点体力，还能用厨具做料理。" });
    }
    if (hlv === 2) {
      list.push({ id: "expand2", name: "加建二楼", price: Workshops.EXPAND2_COST, desc: "在扩建后的农舍上加盖一层：一楼多出一部通往二楼卧室的木楼梯，外观也换成两层小屋。" });
    }
    if (hlv === 3) {
      list.push({ id: "expand3", name: "改造别墅", price: Workshops.EXPAND3_COST, desc: "把两层农舍整体改造成蓝顶白柱的大别墅：一楼更宽敞、二楼多了书房角，外观也一并换新。" });
    }
    // ---- 牧场设施（M3）----
    if (!s.siloBuilt) list.push({ id: "build_silo", name: "筒仓", price: Animals.BUILD_COSTS.silo, desc: "存放饲料的圆筒仓（上限 99 份）。盖好后可在筒仓订购饲料，并在食槽喂动物。" });
    if (!s.coopBuilt) list.push({ id: "build_coop", name: "鸡舍", price: Animals.BUILD_COSTS.coop, desc: "木结构鸡舍，可养 6 只鸡。盖好后能在鸡窝捡蛋、撒饲料喂鸡。" });
    if (!s.barnBuilt) list.push({ id: "build_barn", name: "畜棚", price: Animals.BUILD_COSTS.barn, desc: "宽敞的畜棚，可养 6 只奶牛、绵羊或马，棚里还有繁育簿。" });
    // ---- v0.11.0：扩大鸡舍 / 畜棚（外观翻修，每级容量 +3）----
    if (s.coopBuilt && Animals.buildingLv(s, "coop") < 3) {
      const lv = Animals.buildingLv(s, "coop");
      list.push({ id: "coop_up", name: `扩大鸡舍（第${lv + 1}期）`, price: Animals.upgradeCost(s, "coop"),
        desc: `翻修扩大鸡舍并换新外观：容量从 ${COOP_CAPS[lv - 1]} 只提升到 ${COOP_CAPS[lv]} 只。` });
    }
    if (s.barnBuilt && Animals.buildingLv(s, "barn") < 3) {
      const lv = Animals.buildingLv(s, "barn");
      list.push({ id: "barn_up", name: `扩大畜棚（第${lv + 1}期）`, price: Animals.upgradeCost(s, "barn"),
        desc: `翻修扩大畜棚并换新外观：容量从 ${BARN_CAPS[lv - 1]} 只提升到 ${BARN_CAPS[lv]} 只（牛、羊、马合计）。` });
    }
    // ---- 家畜订购 ----
    for (const kind of ["chicken", "cow", "sheep", "horse"] as AnimalKind[]) {
      const def = ANIMALS[kind];
      const c = Animals.buyCheck(s, kind);
      if (c.reason === "noBuilding" || c.reason === "full" || c.reason === "owned") continue;
      const note = c.reason === "noSilo" ? "（得先盖好筒仓存饲料）" : c.reason === "poor" ? "（钱还不够）" : "";
      list.push({ id: "buy_" + kind, name: "订购" + def.label, price: def.price, desc: def.desc + note, icon: "icon_" + kind });
    }
    if (Animals.buyCheck(s, "dog").ok) {
      list.push({ id: "buy_dog", name: "领养小狗", price: 0, desc: ANIMALS.dog.desc, icon: "icon_dog" });
    }
    this.shopKind = "carpenter"; this.shopList = list;
    if (!list.length) {
      this.mode = "play";
      if (silent) this.showToast("农舍、厨房和牧场都齐活了，木匠铺的活干完啦！", 2.2);
      else this.say("阿桐", ["你的房子、厨房和牧场棚舍都齐活了。", "牲口也都在棚里安家了，好好照顾它们吧！"]);
      return;
    }
    if (!keep) { this.shopIdx = 0; this.shopScroll = 0; }
    else {
      this.shopIdx = Math.min(this.shopIdx, list.length - 1);
      this.shopScroll = Math.max(0, Math.min(this.shopIdx - 2, Math.max(0, list.length - 6)));
    }
    this.mode = "shop";
    this.audio.sfx("ok");
  }
  /** 筒仓：订购饲料包 */
  openSilo() {
    const s = this.save;
    if (!s.siloBuilt) { this.showToast("农场里还没有筒仓。"); return; }
    const list = FEED_PACKS.map((p) => ({
      id: p.id as string, name: `饲料 ×${p.n}`, price: p.price as number, icon: "icon_feed",
      desc: `添 ${p.n} 份饲料（现有 ${s.siloFeed}/99，每只每天 1 份）。`,
    }));
    this.shopKind = "silo"; this.shopList = list; this.shopIdx = 0; this.shopScroll = 0; this.mode = "shop";
    this.audio.sfx("ok");
  }
  /** 畜棚繁育簿：给成年牛/羊配种 */
  openBreed(silent = false) {
    const s = this.save;
    const list: { id: string; name: string; price: number; desc: string; icon?: string }[] = [];
    for (const a of s.animals) {
      if (a.kind !== "cow" && a.kind !== "sheep") continue;
      const def = ANIMALS[a.kind];
      const st = a.babyDays > 0 ? `幼崽，还要 ${a.babyDays} 天长大。`
        : a.pregnant ? `怀孕中，${PREG_DAYS - a.pregDays} 天后生产。` : "";
      if (st) { list.push({ id: a.id, name: `${a.name}（${def.label}）`, price: 0, desc: st, icon: "icon_" + a.kind }); continue; }
      const c = Animals.breedCheck(s, a);
      const why = c.reason === "aff" ? `好感不足（${a.aff}/${BREED_AFF}），多梳毛喂食吧。`
        : c.reason === "full" ? "畜棚满了，没地方养幼崽。"
        : c.reason === "poor" ? `钱不够（${BREED_COST}G）。` : "";
      list.push({
        id: a.id, name: `${a.name}（${def.label}）`, price: BREED_COST, icon: "icon_" + a.kind,
        desc: why || `配种费 ${BREED_COST}G，怀孕 ${PREG_DAYS} 天后生下${def.babyLabel}。`,
      });
    }
    if (!list.length) {
      this.mode = "play";
      if (!silent) this.say("繁育簿", ["畜棚里还没有奶牛或绵羊。", "先去木匠铺订购一只，养大了再来这里配种吧。"]);
      return;
    }
    this.shopKind = "breed"; this.shopList = list;
    this.shopIdx = silent ? Math.min(this.shopIdx, list.length - 1) : 0; this.shopScroll = 0;
    this.mode = "shop";
    this.audio.sfx("ok");
  }
  shopRowAt(vx: number, vy: number): number {
    if (vx < 8 || vx > VIEW_W - 8) return -1;
    const k = Math.floor((vy - 29) / 17);
    if (k < 0 || k >= 6) return -1;
    const i = this.shopScroll + k;
    return i >= 0 && i < this.shopList.length ? i : -1;
  }
  updateShop() {
    if (this.dialog) { this.updateDialog(1 / 60); return; }
    const list = this.shopList;
    if (!list.length) { this.mode = "play"; return; }
    const VIS = 6;
    let moved = false;
    if (this.inp.hit("up")) { this.shopIdx = (this.shopIdx + list.length - 1) % list.length; this.audio.sfx("cursor"); moved = true; }
    if (this.inp.hit("down")) { this.shopIdx = (this.shopIdx + 1) % list.length; this.audio.sfx("cursor"); moved = true; }
    if (moved) {
      if (this.shopIdx < this.shopScroll) this.shopScroll = this.shopIdx;
      if (this.shopIdx >= this.shopScroll + VIS) this.shopScroll = this.shopIdx - VIS + 1;
    }
    this.shopScroll = clamp(this.shopScroll, 0, Math.max(0, list.length - VIS));
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.mode = "play"; this.audio.sfx("cancel"); return; }
    if (this.inp.hit("a")) this.activateShopItem();
  }
  /** 商店里按 A / 点击条目：先弹确认框，选「确定」才真正执行（防止手滑买错 / 点错） */
  /** v0.11.0：可成批购买的商品（当季种子、青穗鱼饵×5、筒仓饲料包）——先选 1~99 份再买 */
  shopEntryStackable(it: { id: string; price: number }): boolean {
    if (this.shopKind === "seed") return it.id.startsWith("seed_") || it.id === "bait5";
    if (this.shopKind === "silo") return true;
    return false;
  }
  openShopQty(it: { id: string; name: string; price: number; desc: string }) {
    const s = this.save;
    const kind = this.shopKind;
    this.qty = {
      title: `购买 · ${it.name}`,
      sub: kind === "silo" ? "每份 1 包饲料（一次买多包）" : "选择要买几份（1～99）",
      cur: 1, min: 1, max: 99, focus: 2,
      note: (n) => `共 ${n} 份 · 合计 ${n * it.price}G · 现有 ${s.money}G`,
      onOk: (n) => this.applyBuyN(it, n),
    };
    this.audio.sfx("ok");
  }
  /** 背包是否还能再放进 id（有同类可堆叠，或有空格） */
  canStackAdd(id: string): boolean {
    const s = this.save;
    for (let i = 0; i < s.bagSize; i++) { const sl = s.bag[i]; if (sl && sl.id === id) return true; }
    for (let i = 0; i < s.bagSize; i++) if (!s.bag[i]) return true;
    return false;
  }
  /** 按份数购买（种苗铺种子 / 鱼饵×5 / 筒仓饲料包） */
  applyBuyN(it: { id: string; name: string; price: number }, n: number) {
    const s = this.save; const cnt = Math.max(1, Math.min(99, Math.floor(n)));
    if (this.shopKind === "silo") {
      const p = FEED_PACKS.find((x) => x.id === it.id);
      if (!p) return;
      const total = p.n * cnt, cost = p.price * cnt;
      if (s.siloFeed + total > SILO_FEED_MAX) { this.audio.sfx("fail"); this.showToast(`筒仓装不下 ${cnt} 份（每份 ${p.n} 份饲料，上限 ${SILO_FEED_MAX}，现有 ${s.siloFeed}）。`, 2.4); return; }
      if (s.money < cost) { this.audio.sfx("fail"); this.showToast(`钱不够（${cnt} 份需要 ${cost}G）。`, 2.0); return; }
      s.money -= cost; s.siloFeed += total;
      this.audio.sfx("coin");
      this.showToast(`买了 ${cnt} 份饲料（共 ${total} 份），筒仓现有 ${s.siloFeed} 份。`, 2.2);
      this.autosave(100);
      return;
    }
    if (this.shopKind === "seed" && it.id === "bait5") {
      const cost = it.price * cnt;
      if (s.money < cost) { this.audio.sfx("fail"); this.showToast(`钱不够（${cnt} 份需要 ${cost}G）。`, 2.0); return; }
      if (!this.canStackAdd("bait")) { this.audio.sfx("fail"); this.showToast("背包满了，装不下鱼饵。", 2.0); return; }
      Fishing.addBait(s, 5 * cnt);
      s.money -= cost;
      this.audio.sfx("coin");
      this.showToast(`买下了 ${5 * cnt} 个青穗鱼饵（现有 ${Fishing.baitCount(s)} 个）。`, 2.2);
      this.autosave(100);
      return;
    }
    if (this.shopKind === "seed") {
      const cost = it.price * cnt;
      if (s.money < cost) { this.audio.sfx("fail"); this.showToast(`钱不够（${cnt} 份需要 ${cost}G）。`, 2.0); return; }
      if (!this.canStackAdd(it.id)) { this.audio.sfx("fail"); this.showToast("背包满了，装不下。", 2.0); return; }
      this.addItem(it.id, cnt);
      s.money -= cost;
      this.audio.sfx("coin");
      this.showToast(`买下了 ${it.name} ×${cnt}（-${cost}G）。`, 2.0);
      this.autosave(100);
      return;
    }
  }
  activateShopItem() {
    const it = this.shopList[this.shopIdx]; const s = this.save;
    if (!it) return;
    // v0.11.0：可成批购买的商品先进「份数选择」浮层（默认 1 份，最多 99 份）
    if (this.shopEntryStackable(it)) { this.openShopQty(it); return; }
    // 钱不够、或只是状态展示（繁育簿里怀孕中的条目）：不弹确认，直接走原逻辑给出提示
    if ((it.price > 0 && s.money < it.price) || (it.price === 0 && this.shopKind === "breed")) { this.applyShopItem(); return; }
    this.audio.sfx("cursor");
    this.say(undefined, this.shopConfirmText(it), {
      choices: ["确定", "取消"],
      onClose: (c) => { if (c === 0) this.applyShopItem(); else this.audio.sfx("cancel"); },
    });
  }
  /** 确认框文案：如「确认要买萝卜种子吗？（30G）」 */
  shopConfirmText(it: { id: string; name: string; price: number }): string {
    const k = this.shopKind;
    if (k === "forge") return `确认要打造「${it.name}」吗？\n（${it.price}G）`;
    if (k === "carpenter") {
      if (it.id.startsWith("buy_")) return `确认要${it.name}吗？${it.price > 0 ? `\n（${it.price}G）` : ""}`;
      return `确认要委托「${it.name}」吗？\n（${it.price}G）`;
    }
    if (k === "silo") return `确认要买${it.name}吗？\n（${it.price}G）`;
    if (k === "breed") return `确认为${it.name}配种吗？\n（${it.price}G）`;
    if (k === "tvshop") return `确认要下单「${it.name}」吗？\n（${it.price}G）`;
    if (k === "dwarf") {
      const dd = DWARF_BY_ID[it.id];
      return `确认请${it.name.split(" ")[0]}明天来帮忙${dd ? dd.helpTitle : "干活"}吗？`;
    }
    if (it.id === "craft_bait") return "确认用背包里任意 2 份作物换 5 个青穗鱼饵吗？";
    return `确认要买${it.name}吗？\n（${it.price}G）`;
  }
  applyShopItem() {
      const it = this.shopList[this.shopIdx]; const s = this.save;
      if (!it) return;
      if (this.shopKind === "forge") {
        const r = Workshops.upgradeTool(s, it.id);
        if (!r.ok) {
          this.audio.sfx("fail");
          this.showToast(r.reason === "poor" ? "钱不够……" : "已经是最高等级了。");
          return;
        }
        this.audio.sfx("hammer");
        this.showToast(`${tierName(r.toTier!)}${ITEMS[it.id].name}打造完成！（${tierEffect(it.id, r.toTier!)}）`, 2.4);
        this.autosave(100);
        this.openForge(true);
        return;
      }
      if (this.shopKind === "carpenter") {
        if (it.id === "expand" || it.id === "kitchen" || it.id === "expand2" || it.id === "expand3") {
          const kind = it.id as "expand" | "kitchen" | "expand2" | "expand3";
          const r = Workshops.build(s, kind);
          if (!r.ok) {
            this.audio.sfx("fail");
            const why = r.reason === "poor" ? "钱不够……" : r.reason === "needExpand" ? "得先扩建农舍才能动工。"
              : r.reason === "needPrev" ? "得先加建二楼，才能改造成别墅。" : "这项工程已经完成了。";
            this.showToast(why);
            return;
          }
          this.audio.sfx("hammer");
          const msg = kind === "expand" ? "农舍扩建完成！屋子大了一倍，回家看看吧。"
            : kind === "kitchen" ? "厨房加建完成！回家就能煮汤、做料理了。"
            : kind === "expand2" ? "二楼加建完成！一楼多了一部上楼的木楼梯，回家看看吧。"
            : "别墅改造完成！一楼多了通往二楼卧室的楼梯，里里外外都换了新模样。";
          this.showToast(msg, 2.6);
          this.autosave(100);
          this.openCarpenter(true, true);
          return;
        }
        if (it.id === "coop_up" || it.id === "barn_up") {
          const b = it.id === "coop_up" ? "coop" : "barn";
          const r = Animals.upgradeBuilding(s, b);
          if (!r.ok) {
            this.audio.sfx("fail");
            this.showToast(r.reason === "poor" ? "钱不够……" : r.reason === "max" ? "已经扩大到最大规格了。" : "得先盖好棚舍才能扩大。");
            return;
          }
          this.audio.sfx("hammer");
          this.showToast(`${b === "coop" ? "鸡舍" : "畜棚"}扩大完成！新外观更气派，现在最多能养 ${r.cap} 只了。`, 2.8);
          this.autosave(100);
          this.openCarpenter(true, true);
          return;
        }
        if (it.id.startsWith("build_")) {
          const k = it.id.slice(6) as BuildingKind;
          const r = Animals.buildBuilding(s, k);
          if (!r.ok) { this.audio.sfx("fail"); this.showToast(r.reason === "poor" ? "钱不够……" : "这里已经盖好了。"); return; }
          this.audio.sfx("hammer");
          this.showToast(`${Animals.BUILD_LABELS[k]}盖好了！去农场看看吧。`, 2.6);
          this.autosave(100);
          this.openCarpenter(true, true);
          return;
        }
        if (it.id.startsWith("buy_")) {
          const kind = it.id.slice(4) as AnimalKind;
          const r = Animals.buyAnimal(s, kind, this.today());
          if (!r.ok) {
            this.audio.sfx("fail");
            const why = r.reason === "poor" ? "钱不够……" : r.reason === "full" ? "棚里已经住满了。"
              : r.reason === "noSilo" ? "得先盖好筒仓存饲料。" : r.reason === "noBuilding" ? "得先盖好对应的棚舍。"
              : r.reason === "owned" ? "已经有小狗了。" : "现在买不了。";
            this.showToast(why);
            return;
          }
          if (kind === "dog") {
            Dog.adoptDog(s);
            this.audio.sfx("heart");
            this.showToast("领养了一只小狗，它住进了农场的新狗窝。", 2.6);
          } else {
            const home = Animals.BUILD_LABELS[ANIMALS[kind].building as "coop" | "barn"];
            this.audio.sfx("ok");
            this.showToast(`带回了${ANIMALS[kind].label}「${r.animal!.name}」，去${home}里看看吧。`, 2.6);
          }
          this.autosave(100);
          this.openCarpenter(true, true);
          return;
        }
        return;
      }
      if (this.shopKind === "silo") {
        this.applyBuyN(it, 1);
        return;
      }
      if (this.shopKind === "breed") {
        const a = s.animals.find((x) => x.id === it.id);
        if (!a) return;
        const r = Animals.breed(s, a);
        if (!r.ok) {
          this.audio.sfx("fail");
          const why = r.reason === "aff" ? `好感还不够（需要 ${BREED_AFF}）。` : r.reason === "full" ? "畜棚满了，没地方养幼崽。"
            : r.reason === "poor" ? `钱不够（${BREED_COST}G）。` : r.reason === "pregnant" ? "它已经怀上了。"
            : r.reason === "notAdult" ? "它还太小。" : "这只不能配种。";
          this.showToast(why);
          return;
        }
        this.audio.sfx("heart");
        this.showToast(`${a.name}怀上了，${PREG_DAYS} 天后会在畜棚里生下${ANIMALS[a.kind].babyLabel}。`, 2.6);
        this.autosave(100);
        this.openBreed(true);
        return;
      }
      if (this.shopKind === "tvshop") {
        const entry = TV.tvShopEntries(s).find((e) => e.id === it.id);
        if (!entry) { this.openTvShop(); return; }
        const r = TV.placeTvOrder(s, entry);
        if (!r.ok) { this.audio.sfx("fail"); this.showToast("钱不够……"); return; }
        this.audio.sfx("coin");
        this.showToast(`下单成功：「${it.name}」，明早送到。`, 2.2);
        this.autosave(100);
        this.openTvShop();
        return;
      }
      if (this.shopKind === "dwarf") {
        const r = Dwarves.requestHelp(s, it.id, this.today());
        if (!r.ok) { this.audio.sfx("fail"); this.showToast(`好感不足（需要 ${DWARF_HELP_MIN}）。`); return; }
        const ddef = DWARF_BY_ID[it.id];
        this.audio.sfx("ok");
        this.showToast(`${ddef ? ddef.name : "小矮人"}答应明天一早就来帮忙${ddef ? ddef.helpTitle : ""}！`, 2.4);
        this.autosave(100);
        this.mode = "play";
        return;
      }
      if (this.shopKind === "seed" && it.id === "bait5") {
        this.applyBuyN(it, 1);
        return;
      }
      if (this.shopKind === "seed" && it.id === "craft_bait") {
        const r = Fishing.craftBaitFromCrops(s);
        if (!r.ok) {
          this.audio.sfx("fail");
          this.showToast(r.reason === "noCrop" ? "背包里没有足够的作物（需要任意 2 份）。" : "背包满了，腾出空格再来加工鱼饵。", 2.2);
          return;
        }
        this.audio.sfx("ok");
        this.showToast(`用 ${(r.used || []).join("、")} 换到了 5 个青穗鱼饵（现有 ${Fishing.baitCount(s)} 个）。`, 2.4);
        this.autosave(100);
        return;
      }
      if (it.id === "upgrade") {
        if (s.money < it.price) { this.audio.sfx("fail"); this.showToast("钱不够……"); return; }
        s.money -= it.price; s.backpack20 = true; s.bagSize = BAG_UPGRADED;
        while (s.bag.length < BAG_UPGRADED) s.bag.push(null);
        this.audio.sfx("ok"); this.showToast("背包扩容到 20 格了！");
        this.openShop(); // 刷新列表（移除升级项）
        this.shopIdx = Math.max(0, this.shopIdx - 1);
        return;
      }
      if (s.money < it.price) { this.audio.sfx("fail"); this.showToast("钱不够……"); return; }
      // 先尝试放进背包
      const bag = s.bag;
      let ok = false;
      for (let i = 0; i < s.bagSize; i++) if (bag[i] && bag[i]!.id === it.id) ok = true;
      if (!ok) for (let i = 0; i < s.bagSize; i++) if (!bag[i]) { bag[i] = { id: it.id, n: 0 }; ok = true; break; }
      if (!ok) { this.audio.sfx("fail"); this.showToast("背包满了，装不下。"); return; }
      this.addItem(it.id, 1);
      s.money -= it.price;
      this.audio.sfx("coin"); this.showToast(`买下了 ${it.name}。`);
  }

  // =====================================================================
  // v0.11.0 份数选择浮层（购买 / 做料理 / 出货）：[-10] [-1] [当前份数] [+1] [+10]
  // =====================================================================
  qtyLayout(): { panel: { x: number; y: number; w: number; h: number }; btns: { x: number; y: number; w: number; h: number }[] } {
    const panel = { x: 24, y: 22, w: VIEW_W - 48, h: 140 };
    const y = 64, h = 28, gap = 5;
    const wStep = 36, wVal = 52;
    const x0 = Math.round(panel.x + (panel.w - (wStep * 4 + wVal + gap * 4)) / 2);
    const btns: { x: number; y: number; w: number; h: number }[] = [];
    let x = x0;
    for (const w of [wStep, wStep, wVal, wStep, wStep]) { btns.push({ x, y, w, h }); x += w + gap; }
    btns.push({ x: 86, y: 114, w: 64, h: 20 });
    btns.push({ x: 170, y: 114, w: 64, h: 20 });
    return { panel, btns };
  }
  closeQty() {
    this.qty = null;
    this.audio.sfx("cancel");
  }
  confirmQty() {
    const q = this.qty; if (!q) return;
    const n = q.cur;
    this.qty = null;
    this.audio.sfx("ok");
    q.onOk(n);
  }
  activateQty(i: number) {
    const q = this.qty; if (!q) return;
    if (i >= 0 && i <= 4) {
      const step = QTY_STEPS[i];
      if (step === 0) { this.confirmQty(); return; }
      const n = Math.max(q.min, Math.min(q.max, q.cur + step));
      if (n === q.cur) { this.audio.sfx("fail"); return; }
      q.cur = n;
      this.audio.sfx("cursor");
      return;
    }
    if (i === 5) this.confirmQty();
    else this.closeQty();
  }
  updateQty() {
    const q = this.qty; if (!q) return;
    if (this.inp.hit("left")) { q.focus = (q.focus + 6) % 7; this.audio.sfx("cursor"); }
    if (this.inp.hit("right")) { q.focus = (q.focus + 1) % 7; this.audio.sfx("cursor"); }
    if (this.inp.hit("up")) { q.focus = q.focus <= 4 ? 5 : 2; this.audio.sfx("cursor"); }
    if (this.inp.hit("down")) { q.focus = q.focus >= 5 ? (q.focus === 5 ? 6 : 2) : 5; this.audio.sfx("cursor"); }
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.closeQty(); return; }
    if (this.inp.hit("a")) this.activateQty(q.focus);
  }
  pointerQty(vx: number, vy: number) {
    const q = this.qty; if (!q) return;
    const btns = this.qtyLayout().btns;
    for (let i = 0; i < btns.length; i++) {
      const r = btns[i];
      if (vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h) {
        q.focus = i;
        this.activateQty(i);
        return;
      }
    }
  }
  drawQty() {
    const q = this.qty; if (!q) return;
    const g = this.g; const L = this.qtyLayout();
    g.rect(0, 0, VIEW_W, VIEW_H, "rgba(15,13,11,0.52)");
    g.panel(L.panel.x, L.panel.y, L.panel.w, L.panel.h);
    g.text(VIEW_W / 2, L.panel.y + 8, q.title, UI.accent, { align: "center" });
    g.text(VIEW_W / 2, L.panel.y + 23, q.sub, UI.dim, { align: "center" });
    const labels = ["-10", "-1", String(q.cur), "+1", "+10", "确定", "取消"];
    for (let i = 0; i < L.btns.length; i++) {
      const r = L.btns[i]; const foc = q.focus === i;
      if (i === 2) {
        g.rect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, UI.border);
        g.rect(r.x, r.y, r.w, r.h, foc ? "#ffe9c2" : "#fff7e4");
        g.rect(r.x, r.y, r.w, 1, UI.hi);
        g.rect(r.x, r.y + r.h - 1, r.w, 1, UI.lo);
        g.text(r.x + r.w / 2, r.y + 8, labels[i], UI.accent, { align: "center" });
        if (foc) { g.rect(r.x, r.y, r.w, 2, UI.accent); g.rect(r.x, r.y + r.h - 2, r.w, 2, UI.accent); }
        continue;
      }
      const dis = (i === 0 || i === 1) ? q.cur <= q.min : (i === 3 || i === 4) ? q.cur >= q.max : false;
      this.drawButton(r.x, r.y, r.w, r.h, labels[i], dis, foc);
    }
    g.text(VIEW_W / 2, L.panel.y + 74, q.note(q.cur), UI.text, { align: "center" });
    g.text(VIEW_W / 2, L.panel.y + 121, this.touchEnabled() ? "点按调整 · 点「确定」· 右上角取消" : "←→ 选择 · 点按/左键 确认 · 右键 取消", UI.dim, { align: "center" });
  }

  // ---- 出货箱（v0.12.0：和农舍储物箱一样的双栏格子界面：左背包 / 右出货箱）----
  openBin() {
    const s = this.save;
    this.binCol = "bag";
    this.binIdx = 0; this.binScroll = 0;
    this.bagSel = Math.max(0, Math.min(s.bagSize - 1, s.held >= 0 ? s.held : 0));
    this.mode = "bin";
    this.audio.sfx("ok");
  }
  /** 出货箱界面左侧背包格（5×4，每格 21px，格子 19px）所在的背包槽位 */
  binBagSlotAt(vx: number, vy: number): number {
    const x0 = 12, y0 = 38, cell = 21, cols = 5;
    if (vx < x0 || vy < y0) return -1;
    const c = Math.floor((vx - x0) / cell), r = Math.floor((vy - y0) / cell);
    if (c < 0 || c >= cols || r < 0 || r >= 4) return -1;
    const i = r * cols + c;
    return i >= 0 && i < this.save.bagSize ? i : -1;
  }
  /** 出货箱界面右侧箱子格所在的格位（s.shipped 下标） */
  binSlotAt(vx: number, vy: number): number {
    const x0 = 133, y0 = 38, cell = 21, cols = 5;
    if (vx < x0 || vy < y0) return -1;
    const c = Math.floor((vx - x0) / cell), r = Math.floor((vy - y0) / cell);
    if (c < 0 || c >= cols || r < 0 || r >= 4) return -1;
    const i = this.binScroll + r * cols + c;
    return i >= 0 && i < BIN_CAPACITY ? i : -1;
  }
  private clampBinScroll() {
    const count = this.save.shipped.length;
    const pages = Math.max(1, Math.ceil(count / 20));
    const page = Math.floor(this.binScroll / 20);
    if (page >= pages) this.binScroll = (pages - 1) * 20;
    if (this.binScroll < 0) this.binScroll = 0;
    this.binIdx = Math.max(0, Math.min(BIN_CAPACITY - 1, this.binIdx));
  }
  private binTransfer(r: Storage.StorageResult, direction: "in" | "out") {
    if (!r.ok) {
      this.audio.sfx("fail");
      const why = r.reason === "full"
        ? (direction === "in" ? "出货箱满了。" : "背包满了，腾出空格再来取回。")
        : r.reason === "bad" ? "这件东西不能出货。" : "这里没有物品。";
      this.showToast(why, 1.8);
      return;
    }
    const d = ITEMS[r.item!];
    this.audio.sfx(direction === "in" ? "ship" : "ok");
    this.showToast(direction === "in"
      ? `把「${d ? d.name : r.item}」×${r.n} 放进了出货箱（明早入账 +${d && d.price ? d.price * r.n! : 0}G）。`
      : `把「${d ? d.name : r.item}」×${r.n} 取回了背包。`, 1.9);
    this.autosave(90);
  }
  pageBin(delta: number) {
    const count = this.save.shipped.length;
    const pages = Math.max(1, Math.ceil(count / 20));
    const curPage = Math.floor(this.binScroll / 20);
    const np = Math.max(0, Math.min(pages - 1, curPage + delta));
    if (np === curPage) return;
    this.binScroll = np * 20;
    const local = ((this.binIdx % 20) + 20) % 20;
    this.binIdx = Math.min(BIN_CAPACITY - 1, this.binScroll + local);
    this.binCol = "bin";
    this.audio.sfx("cursor");
  }
  /** 鼠标 / 触屏：点背包格整组放进右边；点出货箱格整组取回背包；翻页按钮同储物箱 */
  pointerBin(vx: number, vy: number) {
    const s = this.save;
    const up = this.chestPageUpRect(), dn = this.chestPageDownRect();
    const inR = (r: { x: number; y: number; w: number; h: number }) => vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h;
    if (inR(up)) { this.pageBin(-1); return; }
    if (inR(dn)) { this.pageBin(1); return; }
    const bi = this.binBagSlotAt(vx, vy);
    if (bi >= 0) {
      this.binCol = "bag"; this.bagSel = bi;
      const sl = s.bag[bi];
      if (!sl) { this.audio.sfx("cursor"); return; }
      this.binTransfer(Storage.depositToBin(s, bi, BIN_CAPACITY), "in");
      return;
    }
    const si = this.binSlotAt(vx, vy);
    if (si >= 0) {
      this.binCol = "bin"; this.binIdx = si;
      if (!s.shipped[si]) { this.audio.sfx("cursor"); return; }
      this.binTransfer(Storage.withdrawFromBin(s, si), "out");
      this.binIdx = Math.min(this.binIdx, Math.max(0, s.shipped.length - 1));
      this.clampBinScroll();
    }
  }
  updateBin() {
    const s = this.save;
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.mode = "play"; this.audio.sfx("cancel"); this.autosave(100); return; }
    this.clampBinScroll();
    const cols = 5, rows = 4;
    const cur = this.binCol === "bag" ? this.bagSel : this.binIdx - this.binScroll;
    const c = cur % cols, r = Math.floor(cur / cols);
    const move = (dc: number, dr: number) => {
      const nc = c + dc, nr = r + dr;
      if (nc < 0) {
        if (this.binCol === "bin") { this.binCol = "bag"; this.bagSel = Math.min(s.bagSize - 1, r * cols + cols - 1); this.audio.sfx("cursor"); }
        return;
      }
      if (nc >= cols) {
        if (this.binCol === "bag") { this.binCol = "bin"; this.binIdx = Math.min(BIN_CAPACITY - 1, this.binScroll + r * cols); this.audio.sfx("cursor"); }
        return;
      }
      if (this.binCol === "bag") {
        if (nr < 0 || nr >= rows) return;
        const i = nr * cols + nc;
        if (i < s.bagSize) { this.bagSel = i; this.audio.sfx("cursor"); }
      } else {
        if (nr < 0) {
          if (this.binScroll > 0) {
            this.pageBin(-1);
            this.binIdx = this.binScroll + (rows - 1) * cols + nc;
          }
          return;
        }
        if (nr >= rows) {
          if (this.binScroll + 20 < s.shipped.length) {
            this.pageBin(1);
            this.binIdx = this.binScroll + nc;
            this.binCol = "bin";
          }
          return;
        }
        const i = this.binScroll + nr * cols + nc;
        if (i < BIN_CAPACITY) { this.binIdx = i; this.audio.sfx("cursor"); }
      }
    };
    if (this.inp.hit("left")) move(-1, 0);
    if (this.inp.hit("right")) move(1, 0);
    if (this.inp.hit("up")) move(0, -1);
    if (this.inp.hit("down")) move(0, 1);
    if (this.inp.hit("a")) {
      if (this.binCol === "bag") {
        if (!s.bag[this.bagSel]) return;
        this.binTransfer(Storage.depositToBin(s, this.bagSel, BIN_CAPACITY), "in");
      } else {
        if (!s.shipped[this.binIdx]) return;
        this.binTransfer(Storage.withdrawFromBin(s, this.binIdx), "out");
        this.binIdx = Math.min(this.binIdx, Math.max(0, s.shipped.length - 1));
        this.clampBinScroll();
      }
    }
  }

  // ---- 农舍大容量储物箱（60 格）----
  openChest() {
    this.mode = "chest"; this.chestCol = "bag"; this.chestScroll = 0; this.bagDrag = null;
    this.bagSel = Math.max(0, Math.min(this.save.bagSize - 1, this.save.held >= 0 ? this.save.held : 0));
    this.chestIdx = 0;
    this.audio.sfx("ok");
  }
  chestBagSlotAt(vx: number, vy: number): number {
    const x0 = 12, y0 = 38, cell = 21, cols = 5;
    if (vx < x0 || vy < y0) return -1;
    const c = Math.floor((vx - x0) / cell), r = Math.floor((vy - y0) / cell);
    if (c < 0 || c >= cols || r < 0 || r >= 4) return -1;
    const i = r * cols + c;
    return i >= 0 && i < this.save.bagSize ? i : -1;
  }
  chestSlotAt(vx: number, vy: number): number {
    const x0 = 133, y0 = 38, cell = 21, cols = 5;
    if (vx < x0 || vy < y0) return -1;
    const c = Math.floor((vx - x0) / cell), r = Math.floor((vy - y0) / cell);
    if (c < 0 || c >= cols || r < 0 || r >= 4) return -1;
    const i = this.chestScroll + r * cols + c;
    return i >= 0 && i < CHEST_CAPACITY ? i : -1;
  }
  private chestTransfer(okResult: Storage.StorageResult, direction: "in" | "out") {
    if (!okResult.ok) {
      this.audio.sfx("fail");
      this.showToast(okResult.reason === "full" ? (direction === "in" ? "储物箱满了。" : "背包满了，腾出空格再来取。") : "这里没有物品。", 1.8);
      return;
    }
    const d = ITEMS[okResult.item!];
    this.audio.sfx("ok");
    this.showToast(`${direction === "in" ? "存入了" : "取出了"} ${d ? d.name : okResult.item} ×${okResult.n}。`, 1.6);
    this.autosave(100);
  }
  pointerChest(vx: number, vy: number) {
    const s = this.save;
    if (CHEST_CAPACITY > 20) {
      const up = this.chestPageUpRect(), dn = this.chestPageDownRect();
      const inR = (r: { x: number; y: number; w: number; h: number }) => vx >= r.x && vx <= r.x + r.w && vy >= r.y && vy <= r.y + r.h;
      if (inR(up)) { this.pageChest(-1); return; }
      if (inR(dn)) { this.pageChest(1); return; }
    }
    const bi = this.chestBagSlotAt(vx, vy);
    if (bi >= 0) {
      this.chestCol = "bag"; this.bagSel = bi;
      this.chestTransfer(Storage.depositToStorage(s, bi, CHEST_CAPACITY), "in");
      return;
    }
    const ci = this.chestSlotAt(vx, vy);
    if (ci >= 0) {
      this.chestCol = "chest"; this.chestIdx = ci;
      this.chestTransfer(Storage.withdrawFromStorage(s, ci, CHEST_CAPACITY), "out");
    }
  }
  pageChest(delta: number) {
    const pages = Math.ceil(CHEST_CAPACITY / 20);
    const curPage = Math.floor(this.chestScroll / 20);
    const np = Math.max(0, Math.min(pages - 1, curPage + delta));
    if (np === curPage) return;
    this.chestScroll = np * 20;
    const local = ((this.chestIdx % 20) + 20) % 20;
    this.chestIdx = Math.min(CHEST_CAPACITY - 1, this.chestScroll + local);
    this.chestCol = "chest";
    this.audio.sfx("cursor");
  }
  updateChest() {
    const s = this.save;
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.mode = "play"; this.audio.sfx("cancel"); return; }
    const cols = 5, rows = 4;
    const cur = this.chestCol === "bag" ? this.bagSel : this.chestIdx - this.chestScroll;
    const c = cur % cols, r = Math.floor(cur / cols);
    const move = (dc: number, dr: number) => {
      const nc = c + dc, nr = r + dr;
      if (nc < 0) {
        if (this.chestCol === "chest") { this.chestCol = "bag"; this.bagSel = Math.min(s.bagSize - 1, r * cols + cols - 1); this.audio.sfx("cursor"); }
        return;
      }
      if (nc >= cols) {
        if (this.chestCol === "bag") { this.chestCol = "chest"; this.chestIdx = this.chestScroll + r * cols; this.audio.sfx("cursor"); }
        return;
      }
      if (this.chestCol === "bag") {
        if (nr < 0 || nr >= rows) return;
        const i = nr * cols + nc;
        if (i < s.bagSize) { this.bagSel = i; this.audio.sfx("cursor"); }
      } else {
        if (nr < 0) {
          if (this.chestScroll > 0) {
            this.pageChest(-1);
            this.chestIdx = this.chestScroll + (rows - 1) * cols + nc;
          }
          return;
        }
        if (nr >= rows) {
          if (this.chestScroll + 20 < CHEST_CAPACITY) {
            this.pageChest(1);
            this.chestIdx = this.chestScroll + nc;
            this.chestCol = "chest";
          }
          return;
        }
        const i = this.chestScroll + nr * cols + nc;
        if (i < CHEST_CAPACITY) { this.chestIdx = i; this.audio.sfx("cursor"); }
      }
    };
    if (this.inp.hit("left")) move(-1, 0);
    if (this.inp.hit("right")) move(1, 0);
    if (this.inp.hit("up")) move(0, -1);
    if (this.inp.hit("down")) move(0, 1);
    if (this.inp.hit("a")) {
      if (this.chestCol === "bag") this.chestTransfer(Storage.depositToStorage(s, this.bagSel, CHEST_CAPACITY), "in");
      else this.chestTransfer(Storage.withdrawFromStorage(s, this.chestIdx, CHEST_CAPACITY), "out");
    }
  }

  // ---- M3：牧场互动（鸡窝 / 食槽 / 放牧铃） ----
  collectNestEggs() {
    const s = this.save;
    const n = Animals.readyEggs(s);
    if (n <= 0) { this.audio.sfx("cursor"); this.showToast("鸡窝里空空的，明早再来看看吧。"); return; }
    if (!this.canAddItem("egg")) { this.audio.sfx("fail"); this.showToast("背包满了，腾出空格再来捡蛋。"); return; }
    Animals.collectEggs(s);
    this.addItem("egg", n);
    this.audio.sfx("harvest");
    this.spawnFx(s.x, s.y - 12, 5);
    this.showToast(`从鸡窝里捡了 ${n} 个鸡蛋。`, 2.0);
    this.autosave(80);
  }
  useIncubator() {
    const s = this.save;
    const r = Animals.useIncubator(s, this.today());
    if (r.ok) {
      this.audio.sfx("ok");
      this.spawnFx(s.x, s.y - 12, 3);
      this.showToast(`把 1 个鸡蛋放进了孵化器，${INCUBATE_DAYS} 天后孵出小鸡。`, 2.4);
      this.autosave(80);
    } else if (r.reason === "busy") this.showToast(`孵化中，还要 ${r.left} 天。`);
    else if (r.reason === "full") {
      this.audio.sfx("fail");
      this.showToast(s.incubatorEgg ? "蛋已经孵好了，可鸡舍住满了（最多 6 只）。" : "鸡舍住满了（最多 6 只）。", 2.2);
    } else if (r.reason === "noEgg") {
      this.audio.sfx("fail");
      this.showToast("背包里没有鸡蛋，先去鸡窝收一颗吧。", 2.2);
    }
  }
  useTrough(b: "coop" | "barn") {
    const s = this.save;
    const r = Animals.feedBuilding(s, b, this.today());
    const label = b === "coop" ? "鸡舍" : "畜棚";
    if (r.ok) {
      this.audio.sfx("ok");
      this.spawnFx(s.x, s.y - 14, 4);
      this.showToast(`给${label}添了 ${r.n} 份饲料，动物们都吃饱了。（库存 ${r.left} 份）`, 2.4);
      this.autosave(80);
    } else if (r.reason === "empty") this.showToast(`${label}里还没有动物，去木匠铺订购吧。`, 2.0);
    else if (r.reason === "grazing") this.showToast("动物们正在牧场吃草，今天不用添料。", 2.0);
    else if (r.reason === "done") this.showToast("今天已经喂过了。");
    else if (r.reason === "noFeed") {
      this.audio.sfx("fail");
      this.showToast(`筒仓里的饲料不够（需要 ${r.need} 份，只剩 ${r.have} 份）。`, 2.4);
    } else this.showToast("食槽空空的。");
  }
  ringBell(b: "coop" | "barn") {
    const s = this.save;
    const list = Animals.animalsInBuilding(s, b);
    const label = b === "coop" ? "鸡舍" : "畜棚";
    if (!list.length) { this.showToast(`${label}里还没有动物。`, 2.0); return; }
    if (list.some((x) => x.grazing)) {
      const n = Animals.setGrazing(s, b, false);
      this.audio.sfx("cursor");
      this.showToast(`拉了拉铃铛，把 ${n} 只动物唤回了棚里。`, 2.2);
      this.autosave(80);
      return;
    }
    if (s.weather !== "sunny") { this.audio.sfx("fail"); this.showToast("今天天气不好，还是让它们待在棚里吧。", 2.2); return; }
    if (s.minutes >= 720) { this.showToast("天不早了，明天再放它们出去吧。", 2.0); return; }
    const n = Animals.setGrazing(s, b, true);
    this.audio.sfx("door");
    this.showToast(`铃铛一响，${n} 只动物跑去了牧场，天黑会自己回棚。`, 2.4);
    this.autosave(80);
  }

  // ---- 设置 ----
  drawMineHazards(cx: number, cy: number) {
    const g = this.g; const c = g.ctx;
    for (const h of this.mineHazards) {
      const px = h.x - cx, py = h.y - cy;
      if (!h.hit) {
        const k = Math.min(1, h.t / h.warn);
        c.fillStyle = `rgba(18,12,8,${0.15 + 0.35 * k})`;
        c.beginPath(); c.ellipse(px, py + 4, 6 + 3 * k, 3 + 2 * k, 0, 0, Math.PI * 2); c.fill();
        if (h.t >= h.warn - 0.28) {
          const f = (h.t - (h.warn - 0.28)) / 0.28;
          g.spr("mine_fall", px - 6, py - 40 + Math.round(f * 32));
        }
      } else {
        const a = 1 - Math.max(0, (h.t - h.warn) / 0.35);
        c.globalAlpha = Math.max(0, Math.min(1, a));
        g.spr("mine_fall", px - 6, py - 8);
        c.globalAlpha = 1;
      }
    }
  }

  drawFishing() {
    const g = this.g;
    if (this.fishWait) { this.drawFishingWait(); return; }
    const fg = this.fishGame; if (!fg) return;
    const f = Fishing.fishById(fg.fishId);
    g.rect(0, 0, VIEW_W, WORLD_H, "rgba(16,24,28,0.35)");
    g.panel(48, 30, VIEW_W - 96, 118);
    g.text(VIEW_W / 2, 38, "有鱼咬钩了！", UI.accent, { align: "center" });
    if (f) {
      g.sprS(f.id, 64, 56, 2);
      g.text(108, 58, f.name, UI.text);
      g.text(108, 76, `出货价 ${f.price}G`, UI.dim);
      g.text(108, 90, `连击 ${fg.streak}/${fg.needed} · 失误机会 ${fg.chances}`, UI.dim);
    }
    const bx = 66, by = 110, bw = VIEW_W - 132, bh = 12;
    g.rect(bx - 1, by - 1, bw + 2, bh + 2, UI.border);
    g.rect(bx, by, bw, bh, "#d9c9a6");
    const zs = bx + Math.round(fg.zoneStart * bw), ze = bx + Math.round(fg.zoneEnd * bw);
    g.rect(zs, by, Math.max(2, ze - zs), bh, "#67a94a");
    g.rect(zs, by, Math.max(2, ze - zs), 1, "#aed96a");
    const mx = bx + Math.round(fg.marker * bw);
    g.rect(mx - 1, by - 3, 3, bh + 6, UI.accent);
    g.text(VIEW_W / 2, 128, this.uiHint("进绿区时命中", "放弃", `鱼饵 ${Fishing.baitCount(this.save)}`), UI.dim, { align: "center" });
  }

  /** 抛竿后等待咬钩的界面：浮标轻轻起伏 + 耐心提示（不显示还要等多久） */
  drawFishingWait() {
    const g = this.g; const t = this.t;
    g.rect(0, 0, VIEW_W, WORLD_H, "rgba(16,24,28,0.28)");
    g.panel(52, 40, VIEW_W - 104, 84);
    g.text(VIEW_W / 2, 48, "等待鱼儿上钩…", UI.accent, { align: "center" });
    const bx = VIEW_W / 2, by = 82 + Math.round(Math.sin(t * 2.6) * 1.5);
    const c = g.ctx;
    c.fillStyle = "rgba(190,225,240,0.55)";
    c.beginPath(); c.ellipse(bx, by + 5, 12 + ((t * 10) % 6), 3, 0, 0, Math.PI * 2); c.fill();
    g.rect(bx - 1, by - 7, 2, 9, UI.border);
    g.rect(bx - 2, by - 7, 4, 4, UI.accent);
    g.rect(bx - 2, by - 3, 4, 4, UI.white);
    g.text(VIEW_W / 2, 102, `鱼饵还剩 ${Fishing.baitCount(this.save)} 个 · 咬钩前别急`, UI.dim, { align: "center" });
    g.text(VIEW_W / 2, 126, this.touchEnabled() ? "A 提早提竿 · B 收竿" : "点击 / A 提早提竿 · 右键 收竿", UI.dim, { align: "center" });
  }

  drawCook() {
    const g = this.g; const s = this.save;
    g.panel(6, 6, VIEW_W - 12, VIEW_H - 12);
    g.text(16, 12, "厨房 · 料理", UI.accent);
    g.text(VIEW_W - 16, 12, fmtMoney(s.money), UI.text, { align: "right" });
    g.rect(12, 26, VIEW_W - 24, 1, UI.lo);
    const VIS = 6, y0 = 30, rh = 15;
    for (let k = 0; k < VIS; k++) {
      const i = this.cookScroll + k; if (i >= RECIPES.length) break;
      const r = RECIPES[i]; const y = y0 + k * rh;
      const known = Cooking.isRecipeKnown(s, r.id);
      if (i === this.cookIdx) {
        g.rect(12, y - 1, VIEW_W - 24, rh - 1, "rgba(217,105,74,0.16)");
        g.spr("cursor", 8, y + 1);
      }
      g.text(24, y, known ? r.name : "？？？", known ? UI.text : UI.dim);
      if (known) {
        g.text(150, y, Cooking.utensilName(r.utensil), UI.dim);
        const ok = Cooking.canCook(s, r.id).ok;
        g.text(VIEW_W - 20, y, ok ? "可做" : "缺料", ok ? UI.good : UI.dim, { align: "right" });
      } else g.text(VIEW_W - 20, y, "未学会", UI.dim, { align: "right" });
    }
    g.rect(12, 122, VIEW_W - 24, 1, UI.lo);
    const r = RECIPES[this.cookIdx];
    if (r) {
      if (Cooking.isRecipeKnown(s, r.id)) {
        const mats = r.ingredients.map((ing) => `${ing.any === "fish" ? "任意鱼" : ITEMS[ing.id!]?.name}=${ing.n}`).join(" ");
        g.text(16, 126, `需要：${Cooking.utensilName(r.utensil)}｜${mats}`, UI.dim);
        const lines = g.wrap(r.desc, VIEW_W - 32);
        g.text(16, 138, lines[0] || "", UI.dim);
        g.text(16, 151, `恢复 ${r.stamina} 体力 · 出货 ${r.sell}G`, UI.dim);
      } else {
        g.text(16, 128, "还没学会这道菜。", UI.dim);
        g.text(16, 144, "周二看电视「料理教室」，或和小矮人交朋友。", UI.dim);
      }
    }
    g.text(VIEW_W - 16, VIEW_H - 20, this.uiHint("做菜", "离开") + (this.touchEnabled() ? " · 滑动翻看" : " · 滑轮翻看"), UI.dim, { align: "right" });
  }

  drawBook() {
    const g = this.g; const s = this.save;
    const cats = Collection.COLLECTION_CATS;
    const cat = cats[this.bookCat];
    const list = Collection.itemsInCollection(cat.key);
    if (this.bookIdx >= list.length) this.bookIdx = 0;
    g.panel(6, 6, VIEW_W - 12, VIEW_H - 12);
    const tot = Collection.collectionTotal(s);
    g.text(16, 12, "收藏图鉴", UI.accent);
    g.text(VIEW_W - 16, 12, `已收藏 ${tot.have}/${tot.total}`, UI.text, { align: "right" });
    let tx = 16;
    for (let i = 0; i < cats.length; i++) {
      const c = cats[i]; const cw = g.textW(c.name);
      g.text(tx, 28, c.name, i === this.bookCat ? UI.accent : UI.dim);
      if (i === this.bookCat) g.rect(tx, 42, cw, 1, UI.accent);
      tx += cw + 14;
    }
    g.rect(12, 44, VIEW_W - 24, 1, UI.lo);
    const VIS = 7, y0 = 48, rh = 16;
    const scroll = Math.max(0, Math.min(this.bookScroll, Math.max(0, list.length - VIS)));
    for (let k = 0; k < VIS; k++) {
      const i = scroll + k; if (i >= list.length) break;
      const d = list[i]; const y = y0 + k * rh;
      const seen = (s.collection[d.id] || 0) > 0;
      if (i === this.bookIdx) {
        g.rect(12, y - 1, 130, rh - 1, "rgba(217,105,74,0.16)");
        g.spr("cursor", 14, y + 1);
      }
      g.spr(d.icon, 26, y - 1);
      g.text(46, y, seen ? d.name : "？？？", seen ? UI.text : UI.dim);
      if (seen) g.text(136, y, `×${s.collection[d.id]}`, UI.dim, { align: "right" });
    }
    const sel = list[this.bookIdx];
    if (sel) {
      const seen = (s.collection[sel.id] || 0) > 0;
      g.rect(152, 48, 1, 110, UI.lo);
      g.spr(sel.icon, 160, 50);
      g.text(180, 52, seen ? sel.name : "？？？", UI.text);
      if (seen) {
        const lines = g.wrap(sel.desc || "", VIEW_W - 168);
        lines.slice(0, 4).forEach((ln, i) => g.text(160, 76 + i * 13, ln, UI.dim));
        g.text(160, 132, `已收集 ${s.collection[sel.id]} 次`, UI.dim);
        if (typeof sel.price === "number" && sel.price > 0) g.text(160, 146, `参考价值 ${sel.price}G`, UI.dim);
      } else {
        g.text(160, 80, "还没有收集到。", UI.dim);
        const hl = g.wrap(cat.hint, VIEW_W - 168);
        hl.slice(0, 3).forEach((ln, i) => g.text(160, 96 + i * 13, ln, UI.dim));
      }
    }
    const prog = Collection.collectionProgress(s, cat.key);
    g.text(16, VIEW_H - 20, `${cat.name} ${prog.have}/${prog.total} 种`, UI.dim);
    g.text(VIEW_W - 16, VIEW_H - 20, `${this.touchEnabled() ? "点选" : "点击"}分类/条目 · ${this.backLabel()} 返回`, UI.dim, { align: "right" });
  }

  // ---- 设置 ----
  updateSettings() {
    const rows = 3;
    if (this.inp.hit("up")) { this.setIdx = (this.setIdx + rows) % (rows + 1); this.audio.sfx("cursor"); }
    if (this.inp.hit("down")) { this.setIdx = (this.setIdx + 1) % (rows + 1); this.audio.sfx("cursor"); }
    if (this.inp.hit("left")) this.adjustSetting(-1);
    if (this.inp.hit("right")) this.adjustSetting(1);
    if (this.inp.hit("a") && this.setIdx < 3) this.adjustSetting(1);
    if (this.setIdx === 3 && this.inp.hit("a")) { this.mode = "play"; this.audio.sfx("ok"); return; }
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.mode = "play"; this.audio.sfx("cancel"); }
  }
  /** 音量档位：0 / 0.2 / 0.4 / 0.6 / 0.8 / 1.0，其中 0 就是静音（v0.9.0 起音量与音效都可调到 0） */
  adjustSetting(dir: number) {
    const st = this.settings;
    const step = (v: number) => clamp(Math.round(v * 5) / 5, 0, 1);
    if (this.setIdx === 0) st.bgm = step(st.bgm + dir * 0.2);
    else if (this.setIdx === 1) st.sfx = step(st.sfx + dir * 0.2);
    else if (this.setIdx === 2) { const order = ["auto", "on", "off"] as const; st.touch = order[(order.indexOf(st.touch) + dir + 3) % 3]; }
    this.saveSettings();
    this.audio.sfx("cursor");
  }
  pointerSettings(vx: number, vy: number) {
    const px = 50, py = 17, pw = 220;
    const i = Math.floor((vy - (py + 31)) / 21);
    if (vx < px || vx > px + pw || i < 0 || i > 3) return;
    this.setIdx = i;
    if (i < 2) {
      const bx = px + pw - 68;
      if (vx >= bx && vx < bx + 54) {
        const j = clamp(Math.floor((vx - bx) / 9), 0, 5);
        const v = j / 5;
        if (i === 0) this.settings.bgm = v; else this.settings.sfx = v;
        this.saveSettings(); this.audio.sfx("cursor");
      } else this.adjustSetting(1);
    } else if (i === 2) this.adjustSetting(1);
    else { this.mode = "play"; this.audio.sfx("ok"); }
  }

  // =====================================================================
  // 渲染
  // =====================================================================
  draw() {
    const g = this.g;
    if (this.mode === "title") { this.drawTitle(); this.drawDialogIfAny(); this.drawFade(); return; }
    if (this.mode === "saves") { this.drawSaves(); this.drawDialogIfAny(); this.drawToast(); this.drawFade(); return; }
    this.drawWorld();
    if (this.mode === "menu") this.drawMenu();
    else if (this.mode === "bag") this.drawBag();
    else if (this.mode === "chest") this.drawChest();
    else if (this.mode === "shop") this.drawShop();
    else if (this.mode === "bin") this.drawBin();
    else if (this.mode === "settings") this.drawSettings();
    else if (this.mode === "npcs") this.drawNpcs();
    else if (this.mode === "fishing") this.drawFishing();
    else if (this.mode === "cook") this.drawCook();
    else if (this.mode === "book") this.drawBook();
    if (this.mode === "play") {
      if (this.dialog) {
        // 对话时底部细条让位给对话框（只留同样的底板，避免 HUD 从对话框下方露出半截）
        g.rect(0, WORLD_H, VIEW_W, HUD_H, UI.fill);
        g.rect(0, WORLD_H, VIEW_W, 2, UI.border);
        g.rect(0, WORLD_H + 2, VIEW_W, 1, UI.hi);
      } else { this.drawWarpPrompt(); this.drawHud(); }
    }
    this.drawDialogIfAny();
    this.drawToast();
    if (this.qty) this.drawQty();
    this.drawFade();
  }
  drawFade() {
    if (this.fade.phase === "none") return;
    const a = this.fade.phase === "out" ? Math.min(1, this.fade.t / this.fade.dur) : Math.max(0, 1 - this.fade.t / this.fade.dur);
    g_fade(this.g, a);
  }

  // ---- 标题 ----
  /** 标题菜单面板几何（绘制与点击命中共用） */
  titlePanel(): { px: number; py: number; pw: number; ph: number; n: number } {
    const n = this.titleOptions().length;
    const pw = 118, ph = n * 17 + 14;
    return { px: Math.round((VIEW_W - pw) / 2), py: VIEW_H - 24 - ph, pw, ph, n };
  }
  drawTitle() {
    const g = this.g;
    g.ctx.drawImage(g.titleImg, 0, 0, VIEW_W, VIEW_H);
    const opts = this.titleOptions();
    const p = this.titlePanel();
    g.panel(p.px, p.py, p.pw, p.ph);
    for (let i = 0; i < p.n; i++) {
      const label = opts[i] === "continue" ? "继续游戏" : (p.n > 1 ? "新的开始" : "开始游戏");
      const ty = p.py + 10 + i * 17;
      g.text(p.px + 30, ty, label, UI.text);
      if (i === this.titleIdx) g.spr("cursor", p.px + 15, ty + 1);
    }
    g.text(VIEW_W - 4, 6, "v0.12.0 · 青穗小镇", UI.white, { align: "right", shadow: UI.border });
  }

  // ---- 多存档管理 ----
  drawButton(x: number, y: number, w: number, h: number, label: string, disabled = false, active = false) {
    const g = this.g;
    g.rect(x, y, w, h, UI.border);
    g.rect(x + 1, y + 1, w - 2, h - 2, disabled ? "#d8c294" : active ? "#d98069" : "#e8d4a8");
    g.text(x + Math.round(w / 2), y + Math.round((h - 12) / 2), label, disabled ? UI.dim : active ? UI.white : UI.text, { align: "center" });
  }
  drawSaves() {
    const g = this.g; const s = this.save; // 可能尚未读取过任何存档，不能使用 this.save
    void s;
    g.ctx.drawImage(g.titleImg, 0, 0, VIEW_W, VIEW_H);
    g.rect(0, 0, VIEW_W, VIEW_H, "rgba(15,13,11,0.34)");
    g.panel(6, 6, VIEW_W - 12, VIEW_H - 12);
    g.text(16, 12, this.saveMode === "load" ? "继续游戏 · 选择存档" : "新的开始 · 存档管理", UI.accent);
    g.text(VIEW_W - 16, 12, `${this.saves.length} 个存档`, UI.dim, { align: "right" });
    g.text(16, 26, this.saveMode === "new"
      ? "点「新建」命名开始；已有存档可读取 / 管理"
      : (this.touchEnabled() ? "点选存档读取；右侧可改名或删除" : "左键读取；右侧按钮可改名或删除"), UI.dim);
    const n = this.saves.length, VIS = this.saveVis();
    if (!n) {
      g.text(VIEW_W / 2, 72, "还没有存档。", UI.dim, { align: "center" });
      g.text(VIEW_W / 2, 92, "点下方的「新建」，给新存档起个名字吧。", UI.dim, { align: "center" });
    }
    for (let k = 0; k < VIS; k++) {
      const i = this.saveScroll + k;
      if (i >= n) break;
      const slot = this.saves[i]; const r = this.saveRowRect(k);
      if (i === this.saveIdx) g.rect(r.x, r.y, r.w, r.h, "rgba(217,105,74,0.16)");
      if (i === this.saveIdx) g.spr("cursor", r.x + 2, r.y + 8);
      g.text(r.x + 14, r.y + 2, slot.name, i === this.saveIdx ? UI.accent : UI.text);
      const sum = `${dateText(slot.data)} · ${fmtMoney(slot.data.money)} · 已玩${slot.data.stats.daysPlayed}天`;
      g.text(r.x + 14, r.y + 14, sum, UI.dim);
      this.drawButton(233, r.y + 3, 32, 19, "改名");
      this.drawButton(269, r.y + 3, 32, 19, "删除");
    }
    const canPage = n > VIS;
    this.drawButton(12, 154, 60, 20, "新建", false, this.saveMode === "new");
    this.drawButton(79, 154, 63, 20, "导入");
    this.drawButton(148, 154, 30, 20, "▲", !canPage || this.saveScroll <= 0);
    this.drawButton(184, 154, 30, 20, "▼", !canPage || this.saveScroll + VIS >= n);
    this.drawButton(246, 154, 62, 20, "返回");
    if (canPage) g.text(229, 159, `${Math.floor(this.saveScroll / VIS) + 1}/${Math.ceil(n / VIS)}`, UI.dim, { align: "center" });
  }

  // ---- 世界 ----
  drawWorld() {
    const g = this.g; const s = this.save; const map = getMap(s.map);
    const cx = Math.round(this.camX), cy = Math.round(this.camY);
    const tx0 = Math.floor(cx / 16), ty0 = Math.floor(cy / 16);
    const tx1 = Math.min(map.def.w - 1, Math.floor((cx + VIEW_W) / 16));
    const ty1 = Math.min(map.def.h - 1, Math.floor((cy + WORLD_H) / 16));

    // 地面（v0.10.0：室外地图按季节换地砖 / 水面结冰 / 树木灌木换季相）
    const outdoor = !map.def.indoor && !Mines.isMineMapId(map.def.id);
    const season = outdoor ? seasonOf(s) : null;
    const waterF = Math.floor(this.t * 1.8) % 2;
    const iceF = Math.floor(this.t * 0.55) % 2;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = map.def.tiles[ty][tx];
        const sx = tx * 16 - cx, sy = ty * 16 - cy;
        const h = hash2(tx, ty, 7);
        const seasonTile = tileSpriteFor(ch, h, season, waterF, iceF);
        if (seasonTile) { g.spr(seasonTile, sx, sy); }
        else if (ch === "f") g.spr("wood" + (h % 2), sx, sy);
        else if (ch === "k") g.spr("ftile" + (h % 2), sx, sy);
        else if (ch === "m") g.spr("mine_floor" + (h % 3), sx, sy);
        else if (ch === "#") g.spr("wall" + (h % 2), sx, sy);
        if (ch === "w") {
          const f = season === "winter" ? iceF : waterF;
          // 岸线：深蓝水沿 + 两帧明暗交替的浅色浪花虚线（冬季换成冰沿积雪边）
          const W = season === "winter" ? "#7aa5bc" : "#2c5f8c";
          const foam = season === "winter" ? (f === 0 ? "#f6fcff" : "#dceff8") : (f === 0 ? "#d8f3f8" : "#b6e4f0");
          const nb = (dx: number, dy: number) => { const x = tx + dx, y = ty + dy; if (x < 0 || y < 0 || x >= map.def.w || y >= map.def.h) return "w"; return map.def.tiles[y][x]; };
          const h1 = (tx * 3 + ty * 5) % 5;
          if (nb(0, -1) !== "w") { g.rect(sx, sy, 16, 1, W); g.rect(sx + 1 + h1, sy + 1, 6, 1, foam); if (nb(-1, 0) !== "w") g.rect(sx + 2, sy + 2, 3, 1, foam); }
          if (nb(0, 1) !== "w") { g.rect(sx, sy + 15, 16, 1, W); g.rect(sx + h1, sy + 14, 6, 1, foam); if (nb(1, 0) !== "w") g.rect(sx + 11, sy + 13, 3, 1, foam); }
          if (nb(-1, 0) !== "w") { g.rect(sx, sy, 1, 16, W); g.rect(sx + 1, sy + 1 + h1, 1, 6, foam); }
          if (nb(1, 0) !== "w") { g.rect(sx + 15, sy, 1, 16, W); g.rect(sx + 14, sy + h1, 1, 6, foam); }
          // 四角点缀：内外拐角补 1px 高光，让折角更像圆滑水岸
          if (nb(0, -1) !== "w" && nb(-1, 0) !== "w") g.rect(sx + 1, sy + 1, 1, 1, foam);
          if (nb(0, 1) !== "w" && nb(1, 0) !== "w") g.rect(sx + 14, sy + 14, 1, 1, foam);
        }
      }
    }
    // 农田覆盖层
    if (map.def.id === "farm") {
      const farm = s.farm;
      for (let ty = Math.max(ty0, FIELD.y0); ty <= Math.min(ty1, FIELD.y1); ty++) {
        for (let tx = Math.max(tx0, FIELD.x0); tx <= Math.min(tx1, FIELD.x1); tx++) {
          const k = Farm.tkey(tx, ty);
          const tile = farm.tiles[k];
          const deb = farm.debris[k];
          const sx = tx * 16 - cx, sy = ty * 16 - cy;
          if (tile) {
            g.spr(tile.watered ? "soil_wet" : "soil_dry", sx, sy);
            if (tile.crop) {
              const st = Farm.cropStage(tile.crop);
              const nm = st === "seed" ? "crop_seed" : st === "s1" ? "crop_s1" : st === "s2" ? "crop_s2" : "crop_" + tile.crop.id;
              g.spr(nm, sx, sy);
            }
          } else if (deb) {
            g.spr(deb === "weed" ? "deb_weed" : deb === "branch" ? "deb_branch" : "deb_stone", sx, sy);
          }
        }
      }
    }
    // 贴花（冬季小野花被雪盖住；室外树木灌木换季相）
    for (const o of map.objs) {
      if (!o.deco) continue;
      if (seasonDecoHidden(o.s, season)) continue;
      if (o.dx + o.w < cx || o.dx > cx + VIEW_W || o.dy + o.h < cy || o.dy > cy + WORLD_H) continue;
      g.spr(seasonObjSprite(o.s, season), o.dx - cx, o.dy - cy, o.flip);
    }
    // Y 排序实体
    type Ent = { y: number; fn: () => void };
    const ents: Ent[] = [];
    for (const o of map.objs) {
      if (o.deco) continue;
      if (this.rockBroken(o)) continue;
      if (o.dx + o.w < cx - 8 || o.dx > cx + VIEW_W + 8 || o.dy + o.h < cy - 8 || o.dy > cy + WORLD_H + 24) continue;
      if (!o.s) continue;
      const dyn = this.farmObjSprite(o);
      const spName = dyn ? dyn.spr : seasonObjSprite(o.s, season);
      const ox = dyn ? dyn.dx : o.dx, oy = dyn ? dyn.dy : o.dy;
      ents.push({ y: o.sortY, fn: () => g.spr(spName, ox - cx, oy - cy, o.flip) });
    }
    // 按日程在场的村民（脚底 y 作为排序基准）
    for (const n of this.mapNpcs(map.def.id)) {
      ents.push({ y: n.y, fn: () => this.drawNpc(n, cx, cy) });
    }
    // 动物：牧场放牧的鸡/牛/羊/马、农舍旁的小狗、鸡舍畜棚棚内
    for (const it of this.mapAnimals(map.def.id)) {
      ents.push({ y: it.y, fn: () => this.drawAnimal(it, cx, cy) });
    }
    // 草地 / 沙滩上的采集物（脚踩到会自动捡起）
    for (const n of Forage.nodesOnMap(s, map.def.id)) {
      if (n.kind !== "ground") continue;
      ents.push({ y: n.y, fn: () => {
        const c = g.ctx;
        c.fillStyle = "rgba(20,14,10,0.20)";
        c.beginPath(); c.ellipse(Math.round(n.x - cx), Math.round(n.y - cy) + 3, 6, 2.2, 0, 0, Math.PI * 2); c.fill();
        g.spr(ITEMS[n.itemId].icon, n.x - 8 - cx, n.y - 8 - cy);
      } });
    }
    // 小矮人
    if (map.def.id === "dwarf_hut") {
      for (const d of DWARVES) {
        const p = DWARF_POS[d.id]; if (!p) continue;
        ents.push({ y: p[1], fn: () => {
          const px = Math.round(p[0] - cx), py = Math.round(p[1] - cy);
          g.ctx.fillStyle = "rgba(20,14,10,0.22)";
          g.ctx.beginPath(); g.ctx.ellipse(px, py + 1, 7, 2.6, 0, 0, Math.PI * 2); g.ctx.fill();
          g.spr(d.spr, px - 8, py - 21);
        } });
      }
    }
    // 孩子（婚后满 10 天出生）：一楼和二楼都能见到
    if (s.childBorn && (s.map === Workshops.houseMapId(s) || s.map === Workshops.houseUpperMapId(s))) {
      const p = this.childSpot();
      ents.push({ y: p.y, fn: () => {
        const px = Math.round(p.x - cx), py = Math.round(p.y - cy);
        g.ctx.fillStyle = "rgba(20,14,10,0.22)";
        g.ctx.beginPath(); g.ctx.ellipse(px, py + 1, 6, 2.2, 0, 0, Math.PI * 2); g.ctx.fill();
        g.spr("npc_kid", px - 8, py - 21);
      } });
    }
    // 节日彩旗
    const af = Festivals.festivalOnMap(s, map.def.id);
    if (af && af.banner) {
      const bx = af.banner[0], by = af.banner[1];
      ents.push({ y: by + 22, fn: () => g.spr("fest_banner", bx - cx, by - cy) });
    }
    // 玩家
    ents.push({ y: s.y + 2, fn: () => this.drawPlayer(cx, cy) });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.fn();
    // 树上的水果 / 蜂蜜：叠在树冠上，面朝树按确认（或触屏点确认键）采摘
    for (const n of Forage.nodesOnMap(s, map.def.id)) {
      if (n.kind === "ground") continue;
      const a = FORAGE_ANCHOR_BY_KEY[n.key.replace(/^anchor:/, "")];
      if (!a) continue;
      for (const [sx, sy] of a.spots) g.spr(ITEMS[n.itemId].icon, sx - cx, sy - cy);
    }

    // 鸡舍里鸡窝上的蛋（有几只鸡下了蛋就摆几枚，最多 3 枚）+ 孵化器里的蛋
    if (map.def.id === "coop") {
      const n = Math.min(3, Animals.readyEggs(s));
      const ex = [30, 38, 34], ey = [60, 62, 57];
      for (let i = 0; i < n; i++) g.spr("egg_small", ex[i] - cx, ey[i] - cy);
      if (s.incubatorEgg) g.spr("egg_small", 165 - cx, 60 - cy);
    }
    if (Mines.isMineMapId(map.def.id)) this.drawMineHazards(cx, cy);
    // 粒子
    for (const p of this.fx) {
      const a = 1 - p.t / p.life;
      if (a <= 0) continue;
      g.ctx.globalAlpha = a;
      g.spr(p.spr, p.x - cx, p.y - cy);
      g.ctx.globalAlpha = 1;
    }
    this.drawWeather(cx, cy);
    // 时间光照（v0.9.0）：只在室外叠加——清晨偏暗 → 白天明亮 → 傍晚转暗 → 入夜很暗但还能看清
    if (!map.def.indoor) {
      const lt = timeLighting(s.minutes);
      if (lt.a > 0.002) {
        g.ctx.fillStyle = `rgba(${lt.r},${lt.g},${lt.b},${lt.a})`;
        g.ctx.fillRect(0, 0, VIEW_W, WORLD_H);
      }
    }
    // 四季氛围粒子（v0.10.0）：春花瓣 / 夏夜萤火与光点 / 秋落叶 / 冬飘雪（仅室外、矿洞之外）
    if (outdoor && season) this.drawSeasonFx(season, cx, cy);
  }

  /** 季节氛围粒子：随镜头轻微视差、随时间飘动（纯绘制，不影响碰撞与时间） */
  drawSeasonFx(season: string, cx: number, cy: number) {
    const g = this.g; const c = g.ctx; const s = this.save; const t = this.t;
    const W = VIEW_W, H = WORLD_H;
    const wrap = (v: number, m: number) => ((v % m) + m) % m;
    // 视差：粒子按 0.25 倍镜头偏移，产生远近层次
    const px0 = (cx * 0.25) % 64, py0 = (cy * 0.25) % 64;
    if (season === "spring") {
      if (s.weather !== "sunny") return;
      c.fillStyle = "rgba(255, 203, 217, 0.9)";
      for (let i = 0; i < 16; i++) {
        const sp = 0.5 + (i % 4) * 0.16;
        const x = wrap(i * 53 + t * 30 * sp - px0, W + 24) - 12 + Math.sin(t * 2.1 + i) * 8;
        const y = wrap(i * 67 + t * 22 * sp - py0, H + 16) - 8;
        const k = i % 3 === 0 ? 3 : 2;
        c.fillRect(Math.round(x), Math.round(y), k, 1);
        c.fillRect(Math.round(x + 1), Math.round(y + 1), k - 1, 1);
      }
    } else if (season === "summer") {
      const night = s.minutes >= 720;
      if (night) {
        // 夏夜萤火：在草间明灭飘动
        for (let i = 0; i < 12; i++) {
          const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + i * 1.3));
          const x = wrap(i * 61 + Math.sin(t * 0.5 + i * 2.1) * 18 - px0, W + 12) - 6;
          const y = wrap(i * 43 + Math.cos(t * 0.4 + i) * 10 - py0, H + 12) - 6;
          c.fillStyle = `rgba(246, 238, 120, ${a})`;
          c.fillRect(Math.round(x), Math.round(y), 2, 2);
          c.fillStyle = `rgba(255, 250, 190, ${a * 0.5})`;
          c.fillRect(Math.round(x) - 1, Math.round(y) + 1, 1, 1);
          c.fillRect(Math.round(x) + 2, Math.round(y) + 1, 1, 1);
        }
      } else if (s.weather === "sunny") {
        // 夏日晴空：缓缓飘过的白色蒲公英绒絮
        c.fillStyle = "rgba(255, 255, 246, 0.72)";
        for (let i = 0; i < 9; i++) {
          const x = wrap(i * 71 + t * 22 + Math.sin(t * 0.9 + i) * 10 - px0, W + 16) - 8;
          const y = wrap(i * 37 + t * 12 + Math.cos(t * 1.1 + i) * 6 - py0, H + 12) - 6;
          c.fillRect(Math.round(x), Math.round(y), 2, 1);
          c.fillRect(Math.round(x) + 2, Math.round(y) - 1, 1, 1);
        }
      }
    } else if (season === "autumn") {
      const cols = ["#e8a23c", "#d4822a", "#c9532e", "#f2c65a"];
      for (let i = 0; i < 14; i++) {
        const sp = 0.55 + (i % 4) * 0.14;
        const x = wrap(i * 59 + t * 34 * sp + Math.sin(t * 2.4 + i) * 12 - px0, W + 24) - 12;
        const y = wrap(i * 71 + t * 30 * sp - py0, H + 16) - 8;
        c.fillStyle = cols[i % cols.length];
        const f = Math.floor(t * 3 + i) % 2 === 0;
        c.fillRect(Math.round(x), Math.round(y), 3, 1);
        c.fillRect(Math.round(f ? x : x + 2), Math.round(y + 1), 1, 1);
      }
    } else if (season === "winter") {
      if (s.weather === "snow" || s.weather === "blizzard") return; // 天气系统已有大雪
      c.fillStyle = "rgba(255, 255, 255, 0.82)";
      for (let i = 0; i < 20; i++) {
        const sp = 0.5 + (i % 4) * 0.18;
        const x = wrap(i * 47 + t * 16 * sp + Math.sin(t * 1.2 + i) * 9 - px0, W + 12) - 6;
        const y = wrap(i * 73 + t * 26 * sp - py0, H + 10) - 5;
        const k = i % 4 === 0 ? 2 : 1;
        c.fillRect(Math.round(x), Math.round(y), k, k);
      }
    }
  }

  /**
   * 农场建筑随存档等级换外墙（v0.11.0）：
   * 农舍 Lv3 二楼小屋 / Lv4 别墅、鸡舍 Lv2/3、畜棚 Lv2/3；底部与碰撞框位置保持不变。
   * 返回 null 表示用地图里的默认（Lv1/Lv2）外观。
   */
  farmObjSprite(o: ObjRT): { spr: string; dx: number; dy: number } | null {
    const s = this.save;
    if (!s || s.map !== "farm") return null;
    if (o.s === "house") {
      const lv = Workshops.houseLvOf(s);
      if (lv <= 2) return null;
      const name = lv === 3 ? "house_lv3" : "house_lv4";
      const h = this.g.sprH(name);
      if (!h) return null;
      return { spr: name, dx: o.dx, dy: 120 - h };
    }
    if (o.s === "coop") {
      const lv = Animals.buildingLv(s, "coop");
      if (lv <= 1) return null;
      const name = lv === 2 ? "coop_lv2" : "coop_lv3";
      const w = this.g.sprW(name), h = this.g.sprH(name);
      if (!w || !h) return null;
      return { spr: name, dx: 224 - Math.round(w / 2), dy: 124 - h };
    }
    if (o.s === "barn") {
      const lv = Animals.buildingLv(s, "barn");
      if (lv <= 1) return null;
      const name = lv === 2 ? "barn_lv2" : "barn_lv3";
      const w = this.g.sprW(name), h = this.g.sprH(name);
      if (!w || !h) return null;
      return { spr: name, dx: 336 - Math.round(w / 2), dy: 124 - h };
    }
    return null;
  }
  drawNpc(n: WorldNpc, cx: number, cy: number) {
    const g = this.g; const c = g.ctx;
    const px = Math.round(n.x - cx), py = Math.round(n.y - cy);
    if (px < -24 || px > VIEW_W + 24 || py < -8 || py > WORLD_H + 32) return;
    c.fillStyle = "rgba(20,14,10,0.22)";
    c.beginPath(); c.ellipse(px, py + 1, 7, 2.6, 0, 0, Math.PI * 2); c.fill();
    let off = 0; for (const ch of n.id) off += ch.charCodeAt(0);
    let fr = Villagers.npcFrameName(n.spr, n.dir, n.moving, this.t + off * 0.037);
    if (!g.has(fr.name)) {
      // 小满没有背面 / 侧面帧：行走时回退到正面行走帧，站立回退基础正面
      const fb = Villagers.npcFrameName(n.spr, "down", n.moving, this.t + off * 0.037);
      fr = g.has(fb.name) ? fb : { name: n.spr, step: 0, flip: false };
    }
    g.spr(fr.name, px - 8, py - 21, fr.flip);
  }

  // ---- 动物渲染 / 互动（M3） ----
  mapAnimals(mapId: string): PlacedAnimal[] {
    const s = this.save; if (!s) return [];
    if (mapId === "farm") return Animals.animalsOnFarm(s);
    if (mapId === "coop") return Animals.animalsIndoors(s, "coop");
    if (mapId === "barn") return Animals.animalsIndoors(s, "barn");
    return [];
  }
  animalSprite(a: AnimalState, it?: PlacedAnimal): string {
    if (a.kind === "chicken") {
      const peck = Math.floor(this.t * 2.2 + ((it ? it.x : 0) * 0.11)) % 4 === 0;
      return peck ? "chicken_1" : "chicken_0";
    }
    return a.kind;
  }
  animalFlip(a: AnimalState): boolean {
    if (a.kind === "dog") return this.save.dog.dir === "left";
    let h = 0;
    for (const ch of a.id + a.name) h = (h + ch.charCodeAt(0)) % 97;
    return h % 2 === 1;
  }
  drawAnimal(it: PlacedAnimal, cx: number, cy: number) {
    const g = this.g; const c = g.ctx; const a = it.a;
    const sprName = this.animalSprite(a, it);
    const w = g.sprW(sprName), h = g.sprH(sprName);
    if (!w || !h) return;
    const px = Math.round(it.x - cx), py = Math.round(it.y - cy);
    if (px < -44 || px > VIEW_W + 44 || py < -12 || py > WORLD_H + 40) return;
    const baby = a.babyDays > 0 && a.kind !== "dog";
    const k = baby ? 0.62 : 1;
    const rx = Math.max(4, (w * k) * 0.32);
    c.fillStyle = "rgba(20,14,10,0.22)";
    c.beginPath(); c.ellipse(px, py + 1, rx, Math.max(2, rx * 0.36), 0, 0, Math.PI * 2); c.fill();
    const flip = this.animalFlip(a);
    if (baby) {
      c.save();
      c.translate(px, py);
      c.scale(k, k);
      g.spr(sprName, -Math.round(w / 2), -h, flip);
      c.restore();
    } else {
      g.spr(sprName, px - Math.round(w / 2), py - h, flip);
    }
  }
  nearestAnimal(): PlacedAnimal | null {
    const s = this.save; if (!s) return null;
    const list = this.mapAnimals(s.map);
    let best: PlacedAnimal | null = null; let bd = 1e9;
    for (const it of list) {
      const dx = Math.abs(s.x - it.x), dy = Math.abs(s.y - it.y);
      if (dx > 20 || dy > 30) continue;
      const d = dx + dy;
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  interactAnimal(it: PlacedAnimal) {
    const s = this.save; const a = it.a;
    // v0.11.0：马——梳毛之前好感就已达 40 才能骑乘（室内不能骑）；先记下再结算梳毛的好感
    const rideReady = a.kind === "horse" && Animals.canRide(s, a) && !isIndoorMap(s.map);
    const res = Animals.interactAnimal(s, a, this.today());
    if (rideReady) {
      if (res.act === "pet") this.audio.sfx("heart");
      this.spawnFx(it.x, it.y - 12, 3);
      this.autosave(80);
      this.say(a.name, [res.msg, `「${a.name}」温顺地打了个响鼻，蹭了蹭你的手。\n要骑上去吗？`], {
        choices: ["骑上", "算了"],
        onClose: (c) => {
          if (c !== 0) return;
          s.riding = true;
          this.audio.sfx("door"); this.spawnFx(s.x, s.y - 10, 4);
          this.showToast(`骑上了「${a.name}」！移动更快了，按 A 下来。`, 2.2);
          this.autosave(80);
        },
      });
      return;
    }
    if (res.act === "collect" && res.item) {
      if (!this.canAddItem(res.item)) { this.audio.sfx("fail"); this.showToast("背包满了，腾出空格再来。"); return; }
      this.addItem(res.item, res.n || 1);
      this.audio.sfx("harvest");
      this.spawnFx(it.x, it.y - 14, 5);
      this.showToast(res.msg, 2.0);
      this.autosave(80);
    } else if (res.act === "pet") {
      this.audio.sfx(a.kind === "chicken" || a.kind === "dog" ? "cursor" : "heart");
      this.spawnFx(it.x, it.y - 12, a.kind === "dog" ? 4 : 3);
      const rideTip = a.kind === "horse" && a.babyDays === 0 ? `（好感 ${a.aff}/${RIDE_AFF}，达到后就能骑乘）` : "";
      this.showToast(rideTip ? `${res.msg}${rideTip}` : res.msg, 2.2);
      this.autosave(80);
    } else {
      this.showToast(res.msg, 1.6);
    }
  }

  // =====================================================================
  // M4：矿洞 / 钓鱼 / 料理
  // =====================================================================
  rockBroken(o: ObjRT): boolean {
    if (!o.inter || o.inter.t !== "mineRock") return false;
    const mp = Mines.parseMineMapId(this.save.map);
    if (!mp) return false;
    const [tx, ty] = o.inter.k.split(",").map(Number);
    return this.save.mineBroken.includes(Mines.brokenKey(mp.mine, mp.floor, tx, ty));
  }

  breakMineRock(k: string) {
    const s = this.save;
    const mp = Mines.parseMineMapId(s.map);
    if (!mp) return;
    const [tx, ty] = k.split(",").map(Number);
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
    const key = Mines.brokenKey(mp.mine, mp.floor, tx, ty);
    if (s.mineBroken.includes(key)) return;
    const held = this.heldDef();
    if (!held || held.id !== "tool_hammer") {
      this.audio.sfx("fail");
      this.showToast("矿洞里的石头，要用锤子才敲得开。");
      return;
    }
    // 矿石大小（1..4）与锤子档位（铜/银/金/秘银）一一对应：锤子不够高级敲不开大矿石
    const rockSize = Mines.rockSizeAt(mp.mine, mp.floor, tx, ty);
    const hammerTier = tierOf(s, "tool_hammer");
    if (!Mines.canMineSize(hammerTier, rockSize)) {
      this.audio.sfx("fail");
      this.showToast(`这块${Mines.ROCK_NAMES[rockSize - 1]}太大了，要用${tierName(Mines.hammerTierForSize(rockSize))}锤才敲得开。`, 2.2);
      return;
    }
    // 先算掉落，背包放不下就不砸
    let kind: "berry" | "cursed" | "ore" | "none" = "none";
    let item: string | null = null;
    let flag: string | null = null;
    const berry = Mines.berryRock(mp.mine, mp.floor);
    const bflag = Mines.berryFlag(mp.mine, mp.floor);
    if (berry && bflag && berry.tx === tx && berry.ty === ty && !s.flags[bflag] && s.powerBerries < 5) {
      kind = "berry"; flag = bflag;
    } else {
      const cc = Mines.cursedCandidate(mp.mine, mp.floor, tx, ty);
      if (cc) {
        const start = CURSED_IDS.indexOf(cc);
        for (let i = 0; i < CURSED_IDS.length; i++) {
          const id = CURSED_IDS[(start + i) % CURSED_IDS.length];
          const inBag = s.bag.some((sl) => sl && sl.id === id);
          if (!s.collection[id] && !inBag) { item = id; break; }
        }
        if (item) kind = "cursed";
      }
      if (kind === "none") {
        item = Mines.rollOre(mp.mine, mp.floor, tx, ty, rockSize);
        if (item) kind = "ore";
      }
    }
    if (item && !this.canAddItem(item)) {
      this.audio.sfx("fail");
      this.showToast("背包满了，腾出空格再来挖吧。");
      return;
    }
    if (!this.spend(this.toolCost("tool_hammer"))) return;
    this.beginSwing("tool_hammer");
    s.mineBroken.push(key);
    this.audio.sfx("hammer");
    this.spawnFx(tx * 16 + 8, ty * 16 + 8, 6);
    if (kind === "berry" && flag) {
      s.powerBerries += 1;
      s.maxStamina += 10;
      s.stamina = Math.min(s.maxStamina, s.stamina + 10);
      s.flags[flag] = true;
      this.audio.sfx("save");
      this.showToast(`石缝里藏着「力之实」！体力上限 +10（现在 ${s.maxStamina}）。`, 2.6);
    } else if (kind === "cursed" && item) {
      this.addItem(item, 1);
      s.collection[item] = (s.collection[item] || 0) + 1;
      this.audio.sfx("heart");
      this.say(undefined, [`敲开这块石头，里面掉出一件「${ITEMS[item].name}」！`, "黑气缠着它……带回教堂的祭坛净化吧。"]);
    } else if (kind === "ore" && item) {
      this.addItem(item, 1);
      s.collection[item] = (s.collection[item] || 0) + 1;
      this.audio.sfx("coin");
      this.showToast(`敲到了 ${ITEMS[item].name}！`, 1.4);
    } else {
      this.showToast("只敲下一堆碎石。", 1.2);
    }
    this.autosave(80);
  }

  /** 矿洞里上下梯子：dir=-1 上一层/出矿，dir=1 下一层 */
  moveMine(dir: -1 | 1) {
    const s = this.save;
    const mp = Mines.parseMineMapId(s.map);
    if (!mp) return;
    const info = Mines.MINES[mp.mine];
    if (dir === 1 && mp.floor >= info.floors) {
      this.showToast("再往下已经没有路了……", 1.6);
      return;
    }
    this.audio.sfx("door");
    this.fade = { phase: "out", t: 0, dur: 0.2, after: () => {
      if (dir === 1) {
        s.map = Mines.mineMapId(mp.mine, mp.floor + 1);
        s.x = Mines.MINE_SPAWN.x; s.y = Mines.MINE_SPAWN.y; s.dir = "down";
        this.showToast(`${info.name} · 第 ${mp.floor + 1} 层`, 1.6);
      } else if (mp.floor > 1) {
        s.map = Mines.mineMapId(mp.mine, mp.floor - 1);
        s.x = 280; s.y = 124; s.dir = "down";
        this.showToast(`${info.name} · 第 ${mp.floor - 1} 层`, 1.4);
      } else {
        s.map = "valley";
        s.x = mp.mine === "spring" ? 56 : 460; s.y = 88; s.dir = "down";
      }
      this.mineHazards = []; this.mineTimer = 4;
      this.warpLock = 0.4;
      this.unstickFromNpcs();
      this.updateCamera(true);
      this.audio.playBgm(this.bgmForMap());
      this.autosave(80);
    } };
  }

  /** 矿洞落石：计时刷出预警，1 秒后砸下；站在影子里会掉 10 点体力 */
  updateMineHazards(dt: number) {
    const s = this.save;
    if (!Mines.isMineMapId(s.map)) { this.mineHazards = []; return; }
    this.mineTimer -= dt;
    if (this.mineTimer <= 0) {
      this.mineTimer = 4.2 + Math.random() * 3.8;
      if (this.mineHazards.length < 3) {
        const x = clamp(Math.round(s.x + (Math.random() * 90 - 45)), 32, Mines.MINE_W * 16 - 32);
        const y = clamp(Math.round(s.y + (Math.random() * 76 - 38)), 32, Mines.MINE_H * 16 - 24);
        this.mineHazards.push({ x, y, t: 0, warn: 0.95, hit: false });
      }
    }
    for (const h of this.mineHazards) {
      h.t += dt;
      if (!h.hit && h.t >= h.warn) {
        h.hit = true;
        if (Math.abs(s.x - h.x) <= 14 && Math.abs(s.y - h.y) <= 14) {
          const dmg = Math.min(10, s.stamina);
          s.stamina -= dmg;
          this.audio.sfx("fail");
          this.spawnFx(h.x, h.y, 5);
          this.showToast(`被落石砸到了！体力 -${dmg}`, 1.8);
        }
      }
    }
    this.mineHazards = this.mineHazards.filter((h) => h.t < h.warn + 0.35);
  }

  // ---- 钓鱼 ----
  startFishing() {
    const s = this.save;
    const spot = Fishing.spotForMap(s.map);
    if (!spot) { this.showToast("这里好像没有鱼……"); return; }
    if (Fishing.baitCount(s) <= 0) {
      this.audio.sfx("fail");
      this.showToast("鱼饵用完了：去种苗铺买，或用 2 份作物换 5 个。", 2.6);
      return;
    }
    const cost = this.toolCost("tool_rod");
    if (s.stamina < cost) { this.audio.sfx("fail"); this.showToast("太累了……先休息一下吧。"); return; }
    const fish = Fishing.rollFish(spot, seasonOf(s), Math.random);
    if (!fish) { this.showToast("今天这里好像没有鱼咬钩。"); return; }
    if (!this.spend(cost)) return;
    Fishing.consumeBait(s);
    this.beginSwing("tool_rod");
    // v0.9.0：抛竿后不再立刻上鱼——等 2~20 秒随机时间，鱼咬钩后才进入时机小游戏
    this.fishGame = null;
    this.fishWait = { t: 0, delay: Fishing.rollBiteDelay(Math.random), fishId: fish.id };
    this.mode = "fishing";
    this.audio.sfx("water");
    this.showToast(`抛竿成功，等鱼上钩吧…（鱼饵还剩 ${Fishing.baitCount(s)} 个）`, 1.6);
  }
  updateFishing(dt: number) {
    // v0.11.0：钓鱼时时间照常流逝（不再暂停时钟；到 26:00 会昏倒进入次日）
    if (this.fade.phase !== "none") return;
    if (this.tickClock(dt)) return;
    // 等待咬钩：浮标静置，随机 2~20 秒后鱼才咬钩；B / 右键提前收竿
    if (this.fishWait) {
      const w = this.fishWait;
      w.t += dt;
      if (this.inp.hit("b")) {
        this.mode = "play"; this.fishWait = null; this.audio.sfx("cancel");
        this.showToast("收起了鱼竿。", 1.2);
        return;
      }
      if (w.t < w.delay) {
        if (this.inp.hit("a")) { this.audio.sfx("cursor"); this.showToast("浮标还没动静，再耐心等一等…", 1.2); }
        return;
      }
      const fish = Fishing.fishById(w.fishId);
      this.fishWait = null;
      if (!fish) { this.mode = "play"; return; }
      this.fishGame = Fishing.newFishGame(fish, Math.random);
      this.audio.sfx("bell");
      this.showToast("鱼咬钩了！", 1.0);
      return;
    }
    const g = this.fishGame;
    if (!g) { this.mode = "play"; return; }
    if (this.inp.hit("b")) { this.mode = "play"; this.fishGame = null; this.audio.sfx("cancel"); return; }
    Fishing.updateFishGame(g, dt);
    if (this.inp.hit("a")) {
      const r = Fishing.tryFish(g);
      if (r === "caught") this.catchFish(g.fishId);
      else if (r === "hit") {
        this.audio.sfx("ok");
        this.showToast(`命中！连续 ${g.streak}/${g.needed}，绿区已换位置。`, 1.3);
      }
      else if (r === "miss") {
        this.audio.sfx("fail");
        this.showToast(`脱钩了！连击清零，还剩 ${g.chances} 次失误机会。`, 1.4);
      } else if (r === "escaped") {
        this.mode = "play"; this.fishGame = null;
        this.audio.sfx("fail");
        this.showToast("鱼挣脱了鱼线，跑掉了……", 1.8);
      }
    }
  }
  catchFish(id: string) {
    const f = Fishing.fishById(id); if (!f) return;
    const s = this.save;
    this.mode = "play"; this.fishGame = null;
    if (!this.addItem(id, 1)) {
      this.audio.sfx("fail");
      this.say(undefined, [`是${f.name}！可惜背包满了，只能眼睁睁看着它滑回水里……`]);
      return;
    }
    const first = !s.collection[id];
    s.collection[id] = (s.collection[id] || 0) + 1;
    this.audio.sfx("harvest");
    this.spawnFx(s.x, s.y - 16, 6);
    this.autosave(80);
    this.say(undefined, [`钓到了「${f.name}」！可以卖 ${f.price}G。`, ...(first ? ["图鉴里又多了一种鱼。"] : [])]);
  }

  // ---- 料理 ----
  openCook() {
    const s = this.save;
    if (!s.kitchen) { this.showToast("这里还没有厨房。"); return; }
    this.cookIdx = 0; this.cookScroll = 0;
    this.mode = "cook";
    this.audio.sfx("ok");
  }
  updateCook() {
    const list = RECIPES; const VIS = 6; const n = list.length;
    let moved = false;
    if (this.inp.hit("up")) { this.cookIdx = (this.cookIdx + n - 1) % n; this.audio.sfx("cursor"); moved = true; }
    if (this.inp.hit("down")) { this.cookIdx = (this.cookIdx + 1) % n; this.audio.sfx("cursor"); moved = true; }
    if (moved) {
      if (this.cookIdx < this.cookScroll) this.cookScroll = this.cookIdx;
      if (this.cookIdx >= this.cookScroll + VIS) this.cookScroll = this.cookIdx - VIS + 1;
    }
    this.cookScroll = clamp(this.cookScroll, 0, Math.max(0, n - VIS));
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.mode = "play"; this.audio.sfx("cancel"); return; }
    if (this.inp.hit("a")) this.cookSelected();
  }
  pointerCook(vx: number, vy: number) {
    if (vx < 12 || vx > VIEW_W - 12 || vy < 29) return;
    const k = Math.floor((vy - 30) / 15);
    if (k < 0 || k >= 6) return;
    const i = this.cookScroll + k;
    if (i >= RECIPES.length) return;
    this.cookIdx = i; this.audio.sfx("cursor"); this.cookSelected();
  }
  private cookSelected() {
      const r = RECIPES[this.cookIdx]; if (!r) return;
      const s = this.save;
      const c = Cooking.canCook(s, r.id);
      if (!c.ok) {
        this.audio.sfx("fail");
        if (c.reason === "unknown") this.showToast("还没学会这道菜——周二看看电视里的料理教室吧。", 2.4);
        else if (c.reason === "utensil") this.showToast(`需要厨具「${Cooking.utensilName(r.utensil)}」，可以在电视购物买到。`, 2.4);
        else if (c.reason === "missing") this.showToast(`缺少食材：${(c.missing || []).join("、")}。`, 2.2);
        else this.showToast("现在做不了这道菜。");
        return;
      }
      // v0.11.0：做料理先选份数（1~99，默认 1；最多不超过现有食材够做的份数）
      const max = Math.min(99, Math.max(1, Cooking.maxCookBatch(s, r.id)));
      this.qty = {
        title: `制作 · ${r.name}`,
        sub: `每份恢复 ${r.stamina} 体力 · 出货 ${r.sell}G`,
        cur: 1, min: 1, max, focus: 2,
        note: (n) => `食材最多可做 ${max} 份 · 本次做 ${n} 份`,
        onOk: (n) => {
          const res = Cooking.cook(s, r.id, n);
          if (res.ok) {
            this.audio.sfx("ok"); this.spawnFx(s.x, s.y - 14, 5);
            this.showToast(`做好了「${r.name}」×${res.n || n}！吃下可恢复 ${r.stamina} 体力。`, 2.4);
            this.autosave(80);
          } else {
            this.audio.sfx("fail");
            if (res.reason === "bagFull") this.showToast("背包满了，装不下做好的料理。", 2.0);
            else if (res.reason === "count") this.showToast("食材不够做这么多份。", 2.0);
            else this.showToast("现在做不了这道菜。");
          }
        },
      };
      this.audio.sfx("cursor");
  }

  // ---- 收藏图鉴 ----
  openBook() { this.mode = "book"; this.bookCat = 0; this.bookIdx = 0; this.bookScroll = 0; this.audio.sfx("ok"); }
  updateBook() {
    const cats = Collection.COLLECTION_CATS;
    if (this.inp.hit("left")) { this.bookCat = (this.bookCat + cats.length - 1) % cats.length; this.bookIdx = 0; this.bookScroll = 0; this.audio.sfx("cursor"); }
    if (this.inp.hit("right")) { this.bookCat = (this.bookCat + 1) % cats.length; this.bookIdx = 0; this.bookScroll = 0; this.audio.sfx("cursor"); }
    const list = Collection.itemsInCollection(cats[this.bookCat].key);
    let moved = false;
    if (this.inp.hit("up")) { this.bookIdx = (this.bookIdx + list.length - 1) % list.length; this.audio.sfx("cursor"); moved = true; }
    if (this.inp.hit("down")) { this.bookIdx = (this.bookIdx + 1) % list.length; this.audio.sfx("cursor"); moved = true; }
    if (moved) {
      if (this.bookIdx < this.bookScroll) this.bookScroll = this.bookIdx;
      if (this.bookIdx >= this.bookScroll + 7) this.bookScroll = this.bookIdx - 6;
    }
    this.bookScroll = clamp(this.bookScroll, 0, Math.max(0, list.length - 7));
    if (this.inp.hit("a")) this.audio.sfx("cursor");
    if (this.inp.hit("b") || this.inp.hit("menu")) { this.mode = "play"; this.audio.sfx("cancel"); }
  }
  pointerBook(vx: number, vy: number) {
    const g = this.g; const cats = Collection.COLLECTION_CATS;
    let tx = 16;
    for (let i = 0; i < cats.length; i++) {
      const w = g.textW(cats[i].name);
      if (vx >= tx - 2 && vx <= tx + w + 2 && vy >= 23 && vy <= 44) {
        if (this.bookCat !== i) { this.bookCat = i; this.bookIdx = 0; this.bookScroll = 0; this.audio.sfx("cursor"); }
        return;
      }
      tx += w + 14;
    }
    if (vy >= 48 && vx >= 12 && vx <= 144) {
      const list = Collection.itemsInCollection(cats[this.bookCat].key);
      const scroll = Math.max(0, Math.min(this.bookScroll, Math.max(0, list.length - 7)));
      const k = Math.floor((vy - 48) / 16);
      if (k >= 0 && k < 7 && scroll + k < list.length) { this.bookIdx = scroll + k; this.audio.sfx("cursor"); }
    }
  }

  // ---- 电视节目 / 电视购物 / 祭坛 / 女神 / 河童 ----
  watchTv() {
    const s = this.save;
    this.say("电视", [
      `今天是 ${dateText(s)}，天气：${WEATHER_NAMES[s.weather]}。`,
      `天气预报：明天 ${WEATHER_NAMES[s.forecast]}。`,
    ], {
      choices: ["看看今天的节目", "电视购物", "关掉"],
      onClose: (c) => {
        if (c === 0) this.watchTvProgram();
        else if (c === 1) this.openTvShop();
      },
    });
  }
  watchTvProgram() {
    const p = TV.tvProgramFor(this.save);
    let learned: string | null = null;
    if (p.recipe && Cooking.learnRecipe(this.save, p.recipe)) {
      const r = RECIPE_BY_ID[p.recipe];
      learned = r ? r.name : p.recipe;
    }
    const pages = p.pages.slice();
    if (learned) pages.push(`（你学会了新料理：${learned}！）`);
    this.say("电视 · " + p.title, pages, {
      onClose: () => {
        if (learned) { this.audio.sfx("save"); this.showToast(`学会了「${learned}」的做法。`, 2.0); this.autosave(80); }
      },
    });
  }
  openTvShop() {
    const s = this.save;
    const list = TV.tvShopEntries(s).map((e) => ({ id: e.id, name: e.name, price: e.price, desc: e.desc, icon: e.icon }));
    if (!list.length) {
      this.say("电视购物", ["货架上的东西都订过了，明早就能送到。"]);
      return;
    }
    this.shopKind = "tvshop"; this.shopList = list;
    this.shopIdx = 0; this.shopScroll = 0; this.mode = "shop";
    this.audio.sfx("ok");
  }
  useAltar() {
    const s = this.save;
    const idx = s.bag.findIndex((sl) => !!sl && ITEMS[sl.id]?.kind === "cursed");
    if (idx < 0) {
      this.say(undefined, "祭坛上的烛火一闪一闪，空气里有淡淡的木香。\n手里没有需要净化的东西。");
      return;
    }
    const sl = s.bag[idx]!; const d = ITEMS[sl.id];
    const toolId = CURSED_TO_TOOL[sl.id];
    this.say("祭坛", [`${d.name}在烛火里轻轻抖了一下……`, `净化它需要 ${Mines.BLESS_COST}G。要试试吗？`], {
      choices: [`净化（${Mines.BLESS_COST}G）`, "再想想"],
      onClose: (c) => {
        if (c !== 0) return;
        if (s.money < Mines.BLESS_COST) { this.audio.sfx("fail"); this.showToast("钱不够了……"); return; }
        const cur = s.bag[idx];
        if (!cur) return;
        s.money -= Mines.BLESS_COST;
        cur.n -= 1; if (cur.n <= 0) s.bag[idx] = null;
        if (toolId) s.toolTier[toolId] = 3;
        this.audio.sfx("save"); this.spawnFx(s.x, s.y - 14, 6);
        this.showToast(`黑气散尽，「${d.name}」化作了祝福工具（效果同秘银）！`, 2.8);
        this.autosave(80);
      },
    });
  }
  offerGoddess() {
    const s = this.save; const held = this.heldDef();
    if (!held || !isGiftItem(held.id)) {
      this.say(undefined, ["泉眼咕嘟咕嘟冒着泡，水面映着你的影子。", "（带着作物、鱼或料理来，也许会有回应……）"]);
      return;
    }
    const next = s.goddessOffers + 1;
    const firstGift = next >= 5 && !s.flags["goddess_treasure"];
    const berryGift = !firstGift && next >= 12 && !s.flags["goddess_berry"] && s.powerBerries < 5;
    if (firstGift && !this.canAddItem("treasure_goddess")) { this.showToast("背包满了，腾出空格再来献礼吧。"); return; }
    this.consumeHeld();
    s.goddessOffers = next;
    this.audio.sfx("water"); this.spawnFx(s.x, s.y - 14, 5);
    if (firstGift) {
      s.flags["goddess_treasure"] = true;
      this.addItem("treasure_goddess", 1);
      s.collection["treasure_goddess"] = (s.collection["treasure_goddess"] || 0) + 1;
      this.audio.sfx("heart");
      this.say("泉之女神", ["……谢谢你的心意，善良的农场主。", "这枚「女神之泪」送给你。愿青穗小镇风调雨顺，永远伴着你。"]);
    } else if (berryGift) {
      s.flags["goddess_berry"] = true;
      s.powerBerries += 1; s.maxStamina += 10;
      s.stamina = Math.min(s.maxStamina, s.stamina + 10);
      this.audio.sfx("save");
      this.say("泉之女神", ["你的心意我收到了。", `（女神赐下一枚「力之实」，体力上限 +10，现在 ${s.maxStamina}。）`]);
    } else {
      this.say("泉之女神", ["水面泛起一圈圈涟漪。", `（女神似乎听到了你的话……献礼次数：${s.goddessOffers}）`]);
    }
    this.autosave(80);
  }
  offerKappa() {
    const s = this.save; const held = this.heldDef();
    if (!held || held.id !== "crop_cucumber") {
      this.say(undefined, ["水面咕噜噜冒了几个泡……", "水边好像有个绿色的小家伙在偷偷看你。听说它最爱吃黄瓜。"]);
      return;
    }
    const next = s.kappaOffers + 1;
    const firstGift = next >= 5 && !s.flags["kappa_treasure"];
    if (firstGift && !this.canAddItem("treasure_kappa")) { this.showToast("背包满了，腾出空格再来。"); return; }
    this.consumeHeld();
    s.kappaOffers = next;
    this.audio.sfx("water");
    if (firstGift) {
      s.flags["kappa_treasure"] = true;
      this.addItem("treasure_kappa", 1);
      s.collection["treasure_kappa"] = (s.collection["treasure_kappa"] || 0) + 1;
      this.audio.sfx("heart");
      this.say("河童", ["（咕噜咕噜）……黄瓜，好吃！", "这个贝壳，送你！以后常来玩呀——"]);
    } else {
      this.say("河童", ["（河童咔嚓咔嚓地啃着黄瓜，开心地拍了拍手。）", `（河童的好感：${next}/5）`]);
    }
    this.autosave(80);
  }

  // =====================================================================
  // M5：小矮人 / 家庭 / 节日
  // =====================================================================
  nearestDwarf(): DwarfDef | null {
    const s = this.save;
    if (!s || s.map !== "dwarf_hut") return null;
    let best: DwarfDef | null = null; let bd = 1e9;
    for (const d of DWARVES) {
      const p = DWARF_POS[d.id]; if (!p) continue;
      const dx = Math.abs(s.x - p[0]), dy = Math.abs(s.y - p[1]);
      if (dx > 22 || dy > 34) continue;
      const dist = dx + dy;
      if (dist < bd) { bd = dist; best = d; }
    }
    return best;
  }
  interactDwarf(d: DwarfDef) {
    const s = this.save; const today = this.today(); const held = this.heldDef();
    if (held && isGiftItem(held.id)) {
      const res = Dwarves.giftDwarf(s, d.id, held.id, today);
      this.consumeHeld();
      this.audio.sfx(res.kind === "love" ? "heart" : res.kind === "like" ? "ok" : "cursor");
      if (res.kind !== "meh") this.spawnFx(s.x, s.y - 14, 4);
      this.say(d.name, res.pages);
      this.autosave(80);
      return;
    }
    const res = Dwarves.talkDwarf(s, d.id, today);
    this.audio.sfx(res.first ? "ok" : "cursor");
    this.say(d.name, res.pages);
    if (res.learned) this.showToast(`学会了新料理：${RECIPE_BY_ID[res.learned]?.name || ""}。`, 2.0);
    if (res.delta > 0) this.autosave(80);
  }
  openDwarfHelp() {
    const s = this.save;
    const list = DWARVES.map((d) => {
      const a = s.dwarves[d.id]?.a || 0;
      const ok = a >= DWARF_HELP_MIN;
      const booked = s.dwarfHelp === d.id && s.dwarfHelpDay === this.today();
      return {
        id: d.id, name: `${d.name} · ${d.helpTitle}`, price: 0,
        desc: (booked ? "已约好明早来帮忙 · " : "") + (ok ? d.helpDesc : `好感不足（${a}/${DWARF_HELP_MIN}）：多聊聊天、送些吃的吧。`),
      };
    });
    this.shopKind = "dwarf"; this.shopList = list; this.shopIdx = 0; this.shopScroll = 0;
    this.mode = "shop"; this.audio.sfx("ok");
  }
  childNear(): boolean {
    const s = this.save;
    if (!s || !s.childBorn) return false;
    if (s.map !== Workshops.houseMapId(s) && s.map !== Workshops.houseUpperMapId(s)) return false;
    const p = this.childSpot();
    return Math.abs(s.x - p.x) <= 20 && Math.abs(s.y - p.y) <= 30;
  }
  childSpot(): { x: number; y: number } {
    const s = this.save;
    if (s.map === "house") return { x: 196, y: 126 };
    if (s.map === "house_big_k") return { x: 150, y: 150 };
    if (s.map === "house_lv3" || s.map === "house_lv3_k") return { x: 142, y: 148 };
    if (s.map === "house_villa" || s.map === "house_villa_k") return { x: 172, y: 160 };
    if (s.map === "house_lv3_up") return { x: 232, y: 140 };
    if (s.map === "house_villa_up") return { x: 252, y: 156 };
    return { x: 196, y: 136 };
  }
  interactChild() {
    const s = this.save;
    this.audio.sfx("cursor");
    if (Romance.childStage(s) === "baby") this.say(s.childName || "小穗", ["（小宝宝正挥着小手，咯咯地笑。）"]);
    else this.say(s.childName || "小穗", ["「今天也一起加油吧！」"]);
  }
  checkFestival() {
    const s = this.save;
    const f = Festivals.activeFestival(s);
    if (!f || s.map !== f.map || Festivals.attended(s, f)) return;
    Festivals.markAttended(s, f);
    // v0.11.0：夏日赛马节要带自己成年的马才能参赛赢纪念品；没有马只能当观众
    let racingHorse: AnimalState | undefined;
    if (f.id === "racing") {
      racingHorse = s.animals.find((a) => a.kind === "horse" && a.babyDays === 0);
      if (!racingHorse) {
        const young = s.animals.find((a) => a.kind === "horse");
        this.audio.sfx("cursor");
        this.say(f.name, [
          "广场上彩旗招展，赛马节正红火！",
          young ? "（你的小马还太小，等它长大了再来参赛吧——先在场边当观众。）" : "（这项比赛要带自己的马来才能参加。去木匠铺订购一匹马再来吧。）",
        ]);
        this.autosave(80);
        return;
      }
    }
    const lines = f.intro.slice();
    if (f.reward.item) {
      if (this.addItem(f.reward.item, 1)) {
        s.collection[f.reward.item] = (s.collection[f.reward.item] || 0) + 1;
        lines.push(`获得纪念品：${ITEMS[f.reward.item].name}。`);
      } else {
        s.money += 200;
        lines.push("背包满了，纪念品换成了 200G 礼金。");
      }
    }
    if (f.reward.money) { s.money += f.reward.money; lines.push(`获得礼金 ${f.reward.money}G。`); }
    if (f.reward.aff) {
      for (const id of Object.keys(s.npc)) { const st = s.npc[id]; if (st && st.m) st.a = Math.min(Villagers.AFF_MAX, st.a + f.reward.aff); }
      lines.push("镇民们对你的好感提升了。");
    }
    if (racingHorse) {
      racingHorse.aff = Math.min(100, racingHorse.aff + 5);
      lines.push(`「${racingHorse.name}」和你更亲近了（好感 +5）。`);
    }
    this.audio.sfx("save"); this.spawnFx(s.x, s.y - 14, 8);
    this.say(f.name, lines);
    this.autosave(80);
  }

  /**
   * 当前应绘制的玩家精灵帧：
   *  - 挥工具动作（3 帧躯干）> 行走（4 步循环 [0,1,0,2]）> 待机（呼吸起伏 1px + 不定时眨眼）
   * 朝左时镜像朝右画的原图（图集里的 p_left_* 实际脸朝右）。
   */
  playerFrame(): { name: string; flip: boolean; swing: boolean; frame: number; bob: number } {
    const s = this.save;
    const flip = s.dir === "left";
    const side = s.dir === "down" ? "down" : s.dir === "up" ? "up" : "left";
    const pre = s.gender === "m" ? "pm" : "p";
    const nm = (sfx: string) => { const a = `${pre}_${side}_${sfx}`; return this.g.has(a) ? a : `p_${side}_${sfx}`; };
    if (this.swing) {
      const f = Math.max(0, Math.min(2, Math.floor((this.swing.t / this.swing.dur) * 3)));
      return { name: nm("sw" + f), flip, swing: true, frame: f, bob: 0 };
    }
    if (this.moving) {
      const frames = [0, 1, 0, 2];
      const fi = frames[Math.floor(this.animT * 8) % 4];
      return { name: nm(String(fi)), flip, swing: false, frame: fi, bob: 0 };
    }
    // 待机：呼吸起伏（每 ~1.1s 下沉 1px）+ 约 3.4s 一次眨眼（朝上背面只看呼吸）
    const bob = Math.floor(this.t * 0.9 + s.x * 0.013 + s.y * 0.007) % 2 === 1 ? 1 : 0;
    const cyc = (((this.t + s.x * 0.031 + s.y * 0.017) % 3.4) + 3.4) % 3.4;
    if (cyc < 0.15 && s.dir !== "up") return { name: nm("blink"), flip, swing: false, frame: 0, bob };
    return { name: nm("0"), flip, swing: false, frame: 0, bob };
  }
  drawPlayer(cx: number, cy: number) {
    const g = this.g; const s = this.save;
    const px = Math.round(s.x - cx), py = Math.round(s.y - cy);
    // 影子
    const c = g.ctx;
    c.fillStyle = "rgba(20,14,10,0.22)";
    c.beginPath(); c.ellipse(px, py + 1, 7, 2.6, 0, 0, Math.PI * 2); c.fill();
    if (s.riding) {
      // 骑马：画马 + 骑在马背上的主角（上半身抬高一点）
      const hw = g.sprW("horse"), hh = g.sprH("horse");
      c.beginPath(); c.ellipse(px, py + 2, 14, 4, 0, 0, Math.PI * 2); c.fill();
      g.spr("horse", px - Math.round(hw / 2), py + 2 - hh, s.dir === "left");
      const f = this.playerFrame();
      g.spr(f.name, px - 8, py - 30, f.flip);
      return;
    }
    const f = this.playerFrame();
    g.spr(f.name, px - 8, py - 21 + f.bob, f.flip);
    if (this.swing) this.drawSwingTool(px, py, f.frame);
  }
  /** 挥动工具时的旋转工具 / 水壶倒水 / 挥动残影弧（px,py 为角色脚底屏幕坐标） */
  drawSwingTool(px: number, py: number, frame: number) {
    const sw = this.swing; if (!sw) return;
    const g = this.g; const c = g.ctx; const s = this.save;
    const icon = ITEMS[sw.tool]?.icon;
    const p = Math.max(0, Math.min(1, sw.t / sw.dur));
    const dir = s.dir;
    const sideView = dir === "right" || dir === "left";
    const mirror = dir === "left";
    type Pose = { x: number; y: number; a: number };
    const POSES: Record<string, Pose[]> = {
      down: [{ x: 7, y: -15, a: -0.55 }, { x: 6, y: -6, a: 0.75 }, { x: 4, y: -1, a: 1.35 }],
      up: [{ x: 6, y: -14, a: -0.75 }, { x: 2, y: -21, a: -0.15 }, { x: -2, y: -13, a: 0.55 }],
      side: [{ x: 8, y: -15, a: -0.85 }, { x: 11, y: -7, a: 0.55 }, { x: 9, y: -1, a: 1.2 }],
    };
    const pose = (sideView ? POSES.side : dir === "down" ? POSES.down : POSES.up)[frame] || POSES.down[0];
    const sx = px + (mirror ? -pose.x : pose.x);
    const sy = py + pose.y;
    const isCan = sw.tool === "tool_can";
    const ang = mirror ? -pose.a : pose.a;
    if (icon) g.sprRot(icon, sx, sy, isCan ? Math.min(0.5, 0.08 + p * 0.55) * (mirror ? -1 : 1) : ang, mirror);
    // 水壶：壶嘴下洒出几粒水滴后直接返回（不画挥击弧）
    if (isCan && p > 0.2 && p < 0.88) {
      const front = mirror ? -1 : 1;
      const ox = px + front * (sideView ? 9 : 3), oy = py - (sideView ? 4 : 1);
      c.fillStyle = "#8fd0e0";
      const n = Math.round(3 + p * 4);
      for (let i = 0; i < n; i++) {
        c.fillRect(Math.round(ox + front * ((i % 3) - 1)), Math.round(oy + i * 2), 1, 2);
      }
      return;
    }
    // 挥击残影弧
    if (p > 0.22 && p < 0.78) {
      const t = (p - 0.22) / 0.56;
      let a0: number, a1: number, cx0 = px, cy0 = py - 10, r = 13;
      if (dir === "down") { cx0 = px; cy0 = py - 8; a0 = -0.35; a1 = 1.75; }
      else if (dir === "up") { cx0 = px; cy0 = py - 12; a0 = -2.55; a1 = -0.9; }
      else if (dir === "right") { cx0 = px + 2; cy0 = py - 10; a0 = -0.95; a1 = 1.25; }
      else { cx0 = px - 2; cy0 = py - 10; a0 = Math.PI - 1.25; a1 = Math.PI + 0.95; }
      const head = a0 + (a1 - a0) * t;
      const tail = a0 + (a1 - a0) * Math.max(0, t - 0.55);
      c.save();
      c.strokeStyle = "rgba(255,250,224,0.88)"; c.lineWidth = 1.6; c.lineCap = "round";
      c.beginPath(); c.arc(Math.round(cx0), Math.round(cy0), r, Math.min(tail, head), Math.max(tail, head)); c.stroke();
      c.strokeStyle = "rgba(255,250,224,0.35)"; c.lineWidth = 1;
      c.beginPath(); c.arc(Math.round(cx0), Math.round(cy0), r - 2.5, Math.min(tail, head), Math.max(tail, head)); c.stroke();
      c.restore();
    }
  }

  drawWeather(cx: number, cy: number) {
    const w = this.save.weather; const g = this.g; const c = g.ctx;
    if (w === "sunny") return;
    const t = this.t;
    if (w === "rain" || w === "storm") {
      const n = w === "storm" ? 110 : 60;
      c.fillStyle = "rgba(30,50,80,0.14)"; c.fillRect(0, 0, VIEW_W, WORLD_H);
      c.strokeStyle = "rgba(205,228,255,0.55)"; c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const sp = (w === "storm" ? 380 : 240) * (0.8 + (i % 5) * 0.08);
        const x = ((i * 53 + t * sp * 0.42) % (VIEW_W + 40)) - 20;
        const y = ((i * 97 + t * sp) % (WORLD_H + 20)) - 10;
        c.moveTo(x, y); c.lineTo(x - (w === "storm" ? 6 : 3), y + (w === "storm" ? 11 : 7));
      }
      c.stroke();
    } else {
      c.fillStyle = "rgba(240,246,255,0.10)"; c.fillRect(0, 0, VIEW_W, WORLD_H);
      const n = w === "blizzard" ? 90 : 50;
      c.fillStyle = "rgba(255,255,255,0.85)";
      for (let i = 0; i < n; i++) {
        const sp = w === "blizzard" ? 2.2 : 0.7;
        const x = ((i * 71 + Math.sin(t * 0.8 + i) * 12 + t * (w === "blizzard" ? 90 : 18)) % (VIEW_W + 16)) - 8;
        const y = ((i * 47 + t * 46 * (0.6 + (i % 4) * 0.2) * sp) % (WORLD_H + 8)) - 4;
        c.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
    }
    void cx; void cy;
  }

  // ---- HUD（底部独立细条：左侧状态信息，右侧背包前几件物品格） ----
  /** 左侧状态信息区（尺寸固定 188×24，位于底部细条左端） */
  hudLayout(): { x: number; y: number; w: number; h: number } {
    return { x: 0, y: WORLD_H, w: HUD_INFO_W, h: HUD_H };
  }
  /** 整条底部状态栏（横贯 320 宽，占底部 24px，世界视口为上方 320×160） */
  hudBarLayout(): { x: number; y: number; w: number; h: number } {
    return { x: 0, y: WORLD_H, w: VIEW_W, h: HUD_H };
  }
  /** 细条上的物品格：按背包顺序取前 6 件非空物品（含背包下标与点击热区） */
  hudSlots(): { bagIdx: number; id: string; n: number; x: number; y: number; w: number; h: number }[] {
    const s = this.save; const out: { bagIdx: number; id: string; n: number; x: number; y: number; w: number; h: number }[] = [];
    if (!s) return out;
    for (let i = 0; i < s.bagSize && out.length < HUD_SLOT_N; i++) {
      const sl = s.bag[i]; if (!sl) continue;
      const k = out.length;
      out.push({ bagIdx: i, id: sl.id, n: sl.n, x: HUD_SLOT_X + k * HUD_SLOT_STEP, y: HUD_SLOT_Y, w: HUD_SLOT_W, h: HUD_SLOT_H });
    }
    return out;
  }
  /** 站在门口时浮在 HUD 上方的「进入」提示（v0.9.0：不再自动进门） */
  drawWarpPrompt() {
    const w = this.warpUnderfoot(); if (!w) return;
    const g = this.g;
    const name = this.warpName(w);
    const txt = this.touchEnabled() ? `按 A 进入${name}` : `点击 / 按 A 进入${name}`;
    const tw = g.textW(txt) + 18;
    const x = Math.round((VIEW_W - tw) / 2), y = WORLD_H - 26;
    g.panel(x, y, tw, 19, { r: 3 });
    g.text(VIEW_W / 2, y + 4, txt, UI.text, { align: "center" });
  }
  drawHud() {
    const g = this.g; const s = this.save;
    const y0 = WORLD_H;
    // 底板（不透明，世界在它上方 160px 内绘制，地图不被遮挡）
    g.rect(0, y0, VIEW_W, HUD_H, UI.fill);
    g.rect(0, y0, VIEW_W, 2, UI.border);
    g.rect(0, y0 + 2, VIEW_W, 1, UI.hi);
    // 左第一行：天气图标 / 日期 / 周几 / 时间 / 金钱
    g.spr(WEATHER_ICON[s.weather], 6, y0 + 2);
    const dateS = `${["春", "夏", "秋", "冬"][s.season % 4]}${s.day}日`;
    const wdS = weekdayName(s.day);
    let tx = 23;
    g.text(tx, y0 + 2, dateS, UI.text); tx += g.textW(dateS) + 5;
    g.text(tx, y0 + 2, wdS, UI.dim); tx += g.textW(wdS) + 8;
    g.text(tx, y0 + 2, clockText(s.minutes), UI.accent);
    g.text(HUD_INFO_W - 6, y0 + 2, fmtMoney(s.money), UI.text, { align: "right" });
    // 左第二行：体力 / 水量细槽
    const ratio = s.stamina / s.maxStamina;
    const col = ratio > 0.5 ? UI.good : ratio > 0.25 ? UI.goldD : UI.bad;
    g.bar(22, y0 + 15, 76, 5, ratio, col);
    g.bar(108, y0 + 15, 48, 5, s.water / this.canCap(), "#57a0c4");
    // 分隔线
    g.rect(HUD_INFO_W - 1, y0 + 4, 1, HUD_H - 8, UI.lo);
    g.rect(HUD_INFO_W, y0 + 4, 1, HUD_H - 8, UI.hi);
    // 右：6 个物品格
    for (let i = 0; i < HUD_SLOT_N; i++) {
      const x = HUD_SLOT_X + i * HUD_SLOT_STEP, y = HUD_SLOT_Y;
      g.rect(x, y, HUD_SLOT_W, HUD_SLOT_H, "#e8d4a8");
      g.rect(x, y, HUD_SLOT_W, 1, UI.lo); g.rect(x, y, 1, HUD_SLOT_H, UI.lo);
      g.rect(x, y + HUD_SLOT_H - 1, HUD_SLOT_W, 1, UI.hi); g.rect(x + HUD_SLOT_W - 1, y, 1, HUD_SLOT_H, UI.hi);
    }
    for (const sl of this.hudSlots()) {
      const d = ITEMS[sl.id]; if (!d) continue;
      if (s.held === sl.bagIdx) {
        g.rect(sl.x, sl.y, sl.w, sl.h, "#fff3d0");
        g.rect(sl.x, sl.y, sl.w, 1, UI.accent); g.rect(sl.x, sl.y + sl.h - 1, sl.w, 1, UI.accent);
        g.rect(sl.x, sl.y, 1, sl.h, UI.accent); g.rect(sl.x + sl.w - 1, sl.y, 1, sl.h, UI.accent);
      }
      g.spr(d.icon, sl.x + 2, sl.y + 2);
      if (sl.n > 1) g.text(sl.x + sl.w - 2, sl.y + 8, String(sl.n), UI.white, { align: "right", outline: UI.border });
    }
    // 手持（切换后短暂显示，浮在细条上方）
    if (this.heldToast > 0) {
      const held = this.heldDef();
      if (held) {
        const nm = this.itemName(held); const hw = 10 + 16 + 3 + g.textW(nm) + 8;
        const py = WORLD_H - 23;
        g.panel(4, py, hw, 20, { r: 3 });
        g.spr(held.icon, 7, py + 2);
        g.text(26, py + 6, nm, UI.text);
      }
    }
  }

  // ---- 菜单 ----
  drawMenu() {
    const g = this.g; const items = this.menuItems();
    const rowH = 15;
    const pw = 124, ph = items.length * rowH + 40, px = Math.round((VIEW_W - pw) / 2), py = Math.max(2, Math.round((VIEW_H - ph) / 2 - 2));
    g.panel(px, py, pw, ph);
    g.text(px + pw / 2, py + 7, "菜  单", UI.accent, { align: "center" });
    for (let i = 0; i < items.length; i++) {
      const y = py + 23 + i * rowH;
      g.text(px + 30, y, items[i], UI.text);
      if (i === this.menuIdx) g.spr("cursor", px + 15, y);
    }
    g.text(px + pw / 2, py + 23 + items.length * rowH + 3,
      this.touchEnabled() ? "点按选项确认" : "点按选项 · Esc 关闭", UI.dim, { align: "center" });
  }

  // ---- 背包 ----
  drawBag() {
    const g = this.g; const s = this.save;
    g.panel(6, 6, VIEW_W - 12, VIEW_H - 12);
    g.text(16, 13, "背包", UI.accent);
    g.text(VIEW_W - 16, 13, fmtMoney(s.money), UI.text, { align: "right" });
    g.text(68, 13, `手持：${this.heldDef() ? this.itemName(this.heldDef()!) : "（空手）"}`, UI.dim);
    g.text(VIEW_W - 16, 25, `格子 ${s.bagSize} / ${BAG_UPGRADED}`, UI.dim, { align: "right" });
    const x0 = 16, y0 = 36, cell = 21, cols = 5;
    const rows = Math.ceil(s.bagSize / cols);
    for (let i = 0; i < s.bagSize; i++) {
      const r = Math.floor(i / cols), cIdx = i % cols;
      const x = x0 + cIdx * cell, y = y0 + r * cell;
      g.rect(x, y, 19, 19, "#e8d4a8");
      g.rect(x, y, 19, 1, UI.lo); g.rect(x, y, 1, 19, UI.lo);
      g.rect(x, y + 18, 19, 1, UI.hi); g.rect(x + 18, y, 1, 19, UI.hi);
      const sl = s.bag[i];
      if (sl) {
        const d = ITEMS[sl.id];
        g.spr(d.icon, x + 2, y + 2);
        if (sl.n > 1) g.text(x + 17, y + 8, String(sl.n), UI.white, { align: "right", outline: UI.border });
        if (i === s.held) { g.rect(x, y + 17, 4, 2, UI.accent); }
      }
    }
    if (this.bagSel < s.bagSize) {
      const r = Math.floor(this.bagSel / cols), cIdx = this.bagSel % cols;
      g.spr("sel_frame", x0 + cIdx * cell, y0 + r * cell);
    }
    if (this.bagDrag && this.bagDrag.moved) {
      const to = this.bagSlotAt(this.bagDrag.x, this.bagDrag.y);
      if (to >= 0 && to !== this.bagDrag.from) {
        const tr = Math.floor(to / cols), tc = to % cols;
        g.rect(x0 + tc * cell, y0 + tr * cell, 19, 19, "rgba(179,76,56,0.22)");
        g.spr("sel_frame", x0 + tc * cell, y0 + tr * cell);
      }
      const ds = s.bag[this.bagDrag.from];
      if (ds) {
        const d = ITEMS[ds.id];
        g.ctx.globalAlpha = 0.88;
        g.rect(Math.round(this.bagDrag.x) - 10, Math.round(this.bagDrag.y) - 10, 20, 20, "#fff3d0");
        g.spr(d.icon, Math.round(this.bagDrag.x) - 8, Math.round(this.bagDrag.y) - 8);
        g.ctx.globalAlpha = 1;
      }
    }
    // 右侧详情
    const dx = 142, dyy = 36;
    const sl = s.bag[this.bagSel];
    if (sl) {
      const d = ITEMS[sl.id];
      g.spr(d.icon, dx, dyy);
      g.text(dx + 20, dyy + 2, this.itemName(d), UI.text);
      const full = d.kind === "tool" ? `${tierName(tierOf(s, d.id))}级 · ${tierEffect(d.id, tierOf(s, d.id))}\n${d.desc}` : d.desc;
      const lines = g.wrap(full, VIEW_W - 14 - dx);
      lines.slice(0, 4).forEach((ln, i) => g.text(dx, dyy + 24 + i * 14, ln, UI.dim));
      if (d.kind === "dish") {
        const r = this.eatBtnRect()!;
        this.drawButton(r.x, r.y, r.w, r.h, "吃掉");
        const rid = recipeIdOfDish(sl.id);
        const rp = rid ? RECIPE_BY_ID[rid] : null;
        if (rp) g.text(r.x + r.w + 6, r.y + 3, `恢复 ${rp.stamina} 体力`, UI.dim);
      }
    } else {
      g.text(dx, dyy + 2, "空格子", UI.dim);
    }
    g.text(16, VIEW_H - 38, this.touchEnabled() ? "按住格子滑动整理背包" : "按住移动整理背包 · 点选后再点一次装备", UI.dim);
    g.text(16, VIEW_H - 25, this.touchEnabled() ? "点选再点装备 · 料理点「吃掉」· 右上角返回" : "C 吃料理 · 滑轮换工具 · F / 右键 关闭", UI.dim);
  }

  // ---- 农舍大储物箱（60 格）----
  chestPageUpRect(): { x: number; y: number; w: number; h: number } { return { x: 244, y: 38, w: 62, h: 22 }; }
  chestPageDownRect(): { x: number; y: number; w: number; h: number } { return { x: 244, y: 67, w: 62, h: 22 }; }
  drawChest() {
    const g = this.g; const s = this.save;
    g.panel(6, 6, VIEW_W - 12, VIEW_H - 12);
    g.text(16, 12, "农舍 · 大储物箱", UI.accent);
    g.text(VIEW_W - 16, 12, `${Storage.storageCount(s, CHEST_CAPACITY)}/${CHEST_CAPACITY} 格`, UI.dim, { align: "right" });
    g.text(14, 26, "背包", this.chestCol === "bag" ? UI.accent : UI.dim);
    g.text(135, 26, "储物箱", this.chestCol === "chest" ? UI.accent : UI.dim);
    const cell = 21, cols = 5;
    const drawSlot = (x: number, y: number, sl: BagSlot | null, selected: boolean, held: boolean) => {
      g.rect(x, y, 19, 19, "#e8d4a8");
      g.rect(x, y, 19, 1, UI.lo); g.rect(x, y, 1, 19, UI.lo);
      g.rect(x, y + 18, 19, 1, UI.hi); g.rect(x + 18, y, 1, 19, UI.hi);
      if (sl) {
        const d = ITEMS[sl.id];
        g.spr(d.icon, x + 2, y + 2);
        if (sl.n > 1) g.text(x + 17, y + 8, String(sl.n), UI.white, { align: "right", outline: UI.border });
        if (held) g.rect(x, y + 17, 4, 2, UI.accent);
      }
      if (selected) g.spr("sel_frame", x, y);
    };
    for (let i = 0; i < s.bagSize; i++) {
      const x = 12 + (i % cols) * cell, y = 38 + Math.floor(i / cols) * cell;
      drawSlot(x, y, s.bag[i], this.chestCol === "bag" && this.bagSel === i, i === s.held);
    }
    const VIS = cols * 4;
    const selHere = this.chestCol === "chest";
    for (let k = 0; k < VIS; k++) {
      const i = this.chestScroll + k; if (i >= CHEST_CAPACITY) break;
      const x = 133 + (k % cols) * cell, y = 38 + Math.floor(k / cols) * cell;
      drawSlot(x, y, s.homeStorage[i], selHere && this.chestIdx === i, false);
    }
    if (CHEST_CAPACITY > VIS) {
      const up = this.chestPageUpRect(), dn = this.chestPageDownRect();
      this.g.ctx.globalAlpha = 0.96;
      this.drawButton(up.x, up.y, up.w, up.h, "▲ 上页", this.chestScroll <= 0);
      this.drawButton(dn.x, dn.y, dn.w, dn.h, "▼ 下页", this.chestScroll + VIS >= CHEST_CAPACITY);
      this.g.ctx.globalAlpha = 1;
    }
    g.rect(12, 126, VIEW_W - 24, 1, UI.lo);
    const sidx = this.chestCol === "bag" ? this.bagSel : this.chestIdx;
    const sl = this.chestCol === "bag" ? s.bag[sidx] : s.homeStorage[sidx];
    if (sl) {
      const d = ITEMS[sl.id];
      g.spr(d.icon, 16, 128);
      g.text(36, 131, `${this.itemName(d)} ×${sl.n}`, UI.text);
      const lines = g.wrap(d.desc, VIEW_W - 48);
      g.text(16, 145, lines[0] || "", UI.dim);
    } else g.text(16, 131, "空格子", UI.dim);
    g.text(16, 160, this.touchEnabled() ? "点物品转入/取出 · 右上角 返回" : "点物品转入/取出 · 滑轮 翻页 · 右键 离开", UI.dim);
  }

  // ---- 镇民名册 ----
  drawNpcs() {
    const g = this.g; const s = this.save;
    g.panel(6, 6, VIEW_W - 12, VIEW_H - 12);
    const seen = VILLAGERS.filter((v) => s.npc[v.id] && s.npc[v.id].m).length;
    g.text(16, 12, "镇民名册", UI.accent);
    g.text(VIEW_W - 16, 12, `已认识 ${seen}/${VILLAGERS.length}`, UI.dim, { align: "right" });
    g.rect(12, 27, VIEW_W - 24, 1, UI.lo);
    // 左侧：名单（7 行滚动）
    const VIS = NPCS_VIS, y0 = 33, rh = 17;
    g.rect(12, 30, 118, VIS * rh + 2, "rgba(216,194,148,0.30)");
    for (let k = 0; k < VIS; k++) {
      const i = this.npcScroll + k; if (i >= VILLAGERS.length) break;
      const v = VILLAGERS[i]; const y = y0 + k * rh;
      const st = s.npc[v.id]; const met = !!(st && st.m);
      if (i === this.npcIdx) { g.rect(12, y - 2, 118, rh - 1, "rgba(179,76,56,0.16)"); g.spr("cursor", 15, y + 1); }
      g.text(28, y, met ? v.name : "？？？", i === this.npcIdx ? UI.accent : UI.text);
      if (met) g.text(127, y, Villagers.affLevelName(st!.a), UI.dim, { align: "right" });
    }
    // 右侧：选中镇民的详情（好感越高，知道的喜好越多）
    const v = VILLAGERS[this.npcIdx]; const st = s.npc[v.id]; const met = !!(st && st.m);
    const dx = 146;
    g.sprS(v.spr, dx, 31, 2); // 32×48
    const infoX = dx + 40;
    g.text(infoX, 33, met ? v.name : "？？？", UI.text);
    g.text(infoX, 48, met ? `${v.title} · ${genderText(v)}` : "还没见过面", UI.dim);
    g.text(infoX, 63, `生日：${met ? bdayText(v) : "？？？"}`, met ? UI.text : UI.dim);
    if (met) {
      const lv = Villagers.affLevel(st!.a);
      g.text(dx, 80, `好感：${Villagers.AFF_LEVELS[lv].name}`, UI.accent);
      g.bar(dx + 72, 85, 40, 5, Villagers.affRatio(st!.a), lv >= Villagers.FRIEND_LEVEL ? UI.accent : UI.good);
      g.text(VIEW_W - 16, 80, String(st!.a), UI.dim, { align: "right" });
      g.text(dx, 96, `最喜欢：${lv >= 1 ? ITEMS[v.loves[0]].name : "？？？"}`, lv >= 1 ? UI.text : UI.dim);
      g.text(dx, 109, `喜欢：${lv >= 2 ? v.likes.map((id) => ITEMS[id].name).join("、") : "？？？"}`, lv >= 2 ? UI.text : UI.dim);
      g.text(dx, 122, `讨厌：${lv >= 3 ? v.hates.map((id) => ITEMS[id].name).join("、") : "？？？"}`, lv >= 3 ? UI.text : UI.dim);
      // v0.11.0：性别 / 人生阶段 / 能否结缘（成年未婚 + 异性）
      const tip = !isMarriageable(v) ? stageText(v) : s.gender !== v.gender ? "可成家" : "同性好友";
      g.text(dx, 136, `婚配：${tip}`, tip === "可成家" ? UI.accent : UI.dim);
    } else {
      g.text(dx, 98, "在镇上多走走吧，", UI.dim);
      g.text(dx, 114, "总会遇见的。", UI.dim);
    }
    g.text(16, VIEW_H - 17, `${this.touchEnabled() ? "点选" : "点击"}名单 · ${this.touchEnabled() ? "上下滑动翻看" : "滑轮翻看"} · ${this.backLabel()} 返回`, UI.dim);
    g.text(VIEW_W - 16, VIEW_H - 17, "拿作物送礼", UI.dim, { align: "right" });
  }

  // ---- 商店 ----
  drawShop() {
    const g = this.g; const s = this.save; const list = this.shopList;
    const kind = this.shopKind;
    const title = kind === "forge" ? "铁匠铺 · 工具升级"
      : kind === "carpenter" ? "木匠铺 · 建造委托"
      : kind === "silo" ? `筒仓 · 饲料 ${s.siloFeed}/99 份`
      : kind === "breed" ? "繁育簿 · 配种 500G"
      : kind === "tvshop" ? "电视购物 · 明早送到"
      : kind === "dwarf" ? "矮人屋 · 请人帮忙"
      : "种苗铺 · 今日货架";
    const action = kind === "forge" ? "打造"
      : kind === "carpenter" ? "委托"
      : kind === "silo" ? "订购"
      : kind === "breed" ? "配种"
      : kind === "tvshop" ? "下单"
      : kind === "dwarf" ? "请TA帮忙"
      : "购买";
    const hint = this.uiHint(action, "离开") + (list.length > 6 ? (this.touchEnabled() ? " · 上下滑动翻看" : " · 滑轮翻看") : "");
    g.panel(6, 6, VIEW_W - 12, VIEW_H - 12);
    g.text(16, 12, title, UI.accent);
    g.text(VIEW_W - 16, 12, fmtMoney(s.money), UI.text, { align: "right" });
    g.rect(12, 26, VIEW_W - 24, 1, UI.lo);
    const VIS = 6, y0 = 29, rh = 17;
    for (let k = 0; k < VIS; k++) {
      const i = this.shopScroll + k; if (i >= list.length) break;
      const it = list[i]; const y = y0 + k * rh;
      if (i === this.shopIdx) g.rect(12, y - 1, VIEW_W - 24, rh - 1, "rgba(217,105,74,0.16)");
      if (it.icon) g.spr(it.icon, 16, y - 2); else g.text(18, y + 1, "★", UI.goldD);
      g.text(38, y + 1, it.name, UI.text);
      // 已有数量（仅种子）
      if (kind === "seed") {
        let owned = 0;
        for (let b = 0; b < s.bagSize; b++) { const sl = s.bag[b]; if (sl && sl.id === it.id) owned += sl.n; }
        if (owned > 0) g.text(170, y + 1, `持有 ${owned}`, UI.dim);
      }
      const priceTxt = it.id === "craft_bait" ? "2份作物"
        : kind === "dwarf" ? "" : kind === "breed" && it.price === 0 ? "" : it.price === 0 ? "免费" : `${it.price}G`;
      if (priceTxt) g.text(VIEW_W - (list.length > VIS ? 30 : 20), y + 1, priceTxt, kind === "breed" && it.price === 0 ? UI.dim : s.money >= it.price ? UI.text : UI.bad, { align: "right" });
      if (i === this.shopIdx) g.spr("cursor", 8, y + 2);
    }
    if (list.length > VIS) {
      const sc = Math.max(0, Math.min(this.shopScroll, list.length - VIS));
      // 滚动箭头放在价格列右侧的窄槽里，不压住价钱
      g.text(VIEW_W - 14, 32, sc > 0 ? "▲" : " ", UI.accent, { align: "right" });
      g.text(VIEW_W - 14, 108, sc + VIS < list.length ? "▼" : " ", UI.accent, { align: "right" });
    }
    g.rect(12, 133, VIEW_W - 24, 1, UI.lo);
    const it = list[this.shopIdx];
    if (it) {
      const lines = g.wrap(it.desc, VIEW_W - 44);
      lines.slice(0, 2).forEach((ln, i) => g.text(16, 138 + i * 13, ln, UI.dim));
    }
    g.text(VIEW_W - 16, VIEW_H - 26, hint, UI.dim, { align: "right" });
  }

  // ---- 出货箱（v0.12.0：与农舍储物箱同一套双栏格子界面）----
  drawBin() {
    const g = this.g; const s = this.save;
    g.panel(6, 6, VIEW_W - 12, VIEW_H - 12);
    g.text(16, 12, "出货箱", UI.accent);
    const total = shippingTotal(s.shipped);
    g.text(VIEW_W - 16, 12, total > 0 ? `明早入账 +${total}G` : "明早结算", total > 0 ? UI.accent : UI.dim, { align: "right" });
    g.text(14, 26, "背包", this.binCol === "bag" ? UI.accent : UI.dim);
    g.text(135, 26, "出货箱", this.binCol === "bin" ? UI.accent : UI.dim);
    g.text(238, 26, `${s.shipped.length}/${BIN_CAPACITY} 格`, UI.dim, { align: "right" });
    const cell = 21, cols = 5;
    const drawSlot = (x: number, y: number, sl: BagSlot | null, selected: boolean, held: boolean) => {
      g.rect(x, y, 19, 19, "#e8d4a8");
      g.rect(x, y, 19, 1, UI.lo); g.rect(x, y, 1, 19, UI.lo);
      g.rect(x, y + 18, 19, 1, UI.hi); g.rect(x + 18, y, 1, 19, UI.hi);
      if (sl) {
        const d = ITEMS[sl.id];
        g.spr(d.icon, x + 2, y + 2);
        if (sl.n > 1) g.text(x + 17, y + 8, String(sl.n), UI.white, { align: "right", outline: UI.border });
        if (held) g.rect(x, y + 17, 4, 2, UI.accent);
      }
      if (selected) g.spr("sel_frame", x, y);
    };
    // 左：背包（不能出货的格子画淡一点）
    for (let i = 0; i < s.bagSize; i++) {
      const x = 12 + (i % cols) * cell, y = 38 + Math.floor(i / cols) * cell;
      const sl = s.bag[i];
      const dim = !!sl && !isShippable(sl.id);
      if (dim) g.ctx.globalAlpha = 0.42;
      drawSlot(x, y, sl, this.binCol === "bag" && this.bagSel === i, i === s.held);
      if (dim) g.ctx.globalAlpha = 1;
    }
    // 右：出货箱（每页 5×4 = 20 格，最多 60 格三页）
    const VIS = cols * 4;
    const selHere = this.binCol === "bin";
    for (let k = 0; k < VIS; k++) {
      const i = this.binScroll + k; if (i >= BIN_CAPACITY) break;
      const x = 133 + (k % cols) * cell, y = 38 + Math.floor(k / cols) * cell;
      drawSlot(x, y, s.shipped[i] || null, selHere && this.binIdx === i, false);
    }
    const up = this.chestPageUpRect(), dn = this.chestPageDownRect();
    g.ctx.globalAlpha = 0.96;
    this.drawButton(up.x, up.y, up.w, up.h, "▲ 上页", this.binScroll <= 0);
    this.drawButton(dn.x, dn.y, dn.w, dn.h, "▼ 下页", this.binScroll + VIS >= s.shipped.length);
    g.ctx.globalAlpha = 1;
    // 选中物品说明
    g.rect(12, 126, VIEW_W - 24, 1, UI.lo);
    const sidx = this.binCol === "bag" ? this.bagSel : this.binIdx;
    const sl = this.binCol === "bag" ? s.bag[sidx] : s.shipped[sidx];
    if (sl) {
      const d = ITEMS[sl.id];
      g.spr(d.icon, 16, 128);
      g.text(36, 131, `${d.name} ×${sl.n}`, UI.text);
      const info = this.binCol === "bag"
        ? (isShippable(sl.id) ? `单价 ${d.price}G · 点它整组放进出货箱` : "这件东西不能出货")
        : `单价 ${d.price}G · 点它整组取回背包`;
      g.text(16, 145, info, UI.dim);
    } else {
      g.text(16, 131, this.binCol === "bag" ? "点背包里的物品放进右边出货箱" : "点右边的物品取回背包", UI.dim);
    }
    g.text(16, 160, this.touchEnabled() ? "点物品移入/取回 · 上下滑动翻页 · 右上角 返回" : "点物品移入/取回 · 滑轮翻页 · 右键 离开", UI.dim);
  }

  // ---- 设置 ----
  drawSettings() {
    const g = this.g; const st = this.settings;
    const pw = 220, ph = 150, px = Math.round((VIEW_W - pw) / 2), py = Math.round((VIEW_H - ph) / 2);
    g.panel(px, py, pw, ph);
    g.text(VIEW_W / 2, py + 9, "设  置", UI.accent, { align: "center" });
    const rows: [string, string][] = [
      ["音乐音量", ""],
      ["音效音量", ""],
      ["触控按键", st.touch === "auto" ? "自动" : st.touch === "on" ? "显示" : "隐藏"],
      ["返回", ""],
    ];
    for (let i = 0; i < rows.length; i++) {
      const y = py + 31 + i * 21;
      g.text(px + 46, y, rows[i][0], UI.text);
      if (i < 2) {
        // 音量格（v0.9.0）：第 1 格是静音开关（画小叉），后面 5 格是 1~5 档音量；全灭 = 静音
        const lv = Math.round((i === 0 ? st.bgm : st.sfx) * 5);
        const bx0 = px + pw - 68;
        for (let j = 0; j < 6; j++) {
          const bx = bx0 + j * 9;
          const lit = j === 0 ? lv === 0 : lv >= j;
          const col = j === 0 && lv === 0 ? UI.blue : UI.accent;
          g.rect(bx, y + 2, 8, 7, lit ? col : "#e3d2ab");
          g.rect(bx, y + 2, 8, 1, lit ? (j === 0 && lv === 0 ? "#6b9bc4" : "#d98069") : UI.hi);
          if (j === 0) {
            const xc = lv === 0 ? UI.white : UI.dim;
            for (let k = 0; k < 5; k++) { g.rect(bx + 1 + k, y + 3 + k, 1, 1, xc); g.rect(bx + 5 - k, y + 3 + k, 1, 1, xc); }
          }
        }
        if (lv === 0) g.text(bx0 - 8, y, "静音", UI.accent, { align: "right" });
      } else if (rows[i][1]) g.text(px + pw - 18, y, rows[i][1], UI.accent, { align: "right" });
      if (i === this.setIdx) g.spr("cursor", px + 32, y + 1);
    }
    g.text(VIEW_W / 2, py + 115, `${this.touchEnabled() ? "点按" : "点击"}调整 · ${this.backLabel()} 返回`, UI.dim, { align: "center" });
    const hint = g.wrap("存档：" + this.bridge.savePathHint(this.saveName || undefined), pw - 28);
    hint.slice(0, 2).forEach((ln, i) => g.text(VIEW_W / 2, py + 127 + i * 13, ln, UI.dim, { align: "center" }));
  }

  // ---- 对话 ----
  drawDialogIfAny() {
    const d = this.dialog; if (!d) return;
    const g = this.g;
    const x = 8, y = VIEW_H - 50, w = VIEW_W - 16, h = 44;
    if (d.name) {
      const tw = Math.max(40, g.textW(d.name) + 16);
      g.panel(x + 36, y - 16, tw, 17, { r: 3 });
      g.text(x + 44, y - 12, d.name, UI.accent);
    }
    g.panel(x, y, w, h);
    let tx = x + 10;
    if (d.portrait) {
      g.rect(x + 5, y + 5, 34, 34, UI.border);
      g.rect(x + 7, y + 7, 30, 30, "#85c257");
      g.rect(x + 7, y + 7, 30, 6, "rgba(255,255,255,0.22)");
      g.spr(d.portrait, x + 9, y + 9);
      tx = x + 44;
    }
    const page = d.pages[d.pageIdx];
    const vis = page.slice(0, Math.floor(d.shown));
    const lines = vis.split("\n");
    lines.slice(0, 2).forEach((ln, i) => g.text(tx, y + 9 + i * 15, ln, UI.text));
    // 继续标记 ▼
    if (d.shown >= page.length) {
      const last = d.pageIdx === d.pages.length - 1;
      if (!last || !d.choices) {
        const blink = Math.floor(this.t * 3) % 2 === 0;
        if (blink) {
          const ax = x + w - 15, ay = y + h - 11;
          for (let i = 0; i < 4; i++) g.rect(ax + i, ay + i, 7 - i * 2, 1, UI.accent);
        }
      }
    }
    // 选项
    if (d.choices && d.pageIdx === d.pages.length - 1 && d.shown >= page.length) {
      const cw = 22 + d.choices.reduce((a, s) => a + g.textW(s) + 12, 0);
      const cx0 = x + w - cw - 6, cy0 = y - 24;
      g.panel(cx0, cy0, cw, 21, { r: 3 });
      let px = cx0 + 8;
      d.choices.forEach((c, i) => {
        if ((d.choiceIdx || 0) === i) g.spr("cursor", px - 1, cy0 + 7);
        g.text(px + 9, cy0 + 5, c, (d.choiceIdx || 0) === i ? UI.accent : UI.dim);
        px += g.textW(c) + 21;
      });
    }
  }

  drawToast() {
    const t = this.toast; if (!t || this.dialog) return;
    const g = this.g;
    const lines = g.wrap(t.text, VIEW_W - 72);
    const w = Math.max(...lines.map((l) => g.textW(l))) + 18;
    const h = lines.length * 13 + 10;
    const x = Math.round((VIEW_W - w) / 2), y = WORLD_H - h - 3;
    const a = Math.min(1, t.life / 0.25);
    g.ctx.globalAlpha = Math.max(0, Math.min(1, a));
    g.panel(x, y, w, h, { r: 3 });
    lines.forEach((ln, i) => g.text(VIEW_W / 2, y + 5 + i * 13, ln, UI.text, { align: "center" }));
    g.ctx.globalAlpha = 1;
  }
}

function g_fade(g: Gfx, a: number) {
  if (a <= 0) return;
  g.ctx.fillStyle = `rgba(10,8,6,${Math.min(1, a)})`;
  g.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
