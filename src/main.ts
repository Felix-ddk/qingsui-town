import { Gfx, VIEW_W, VIEW_H, HUD_H } from "./render/gfx";
import { Input, Btn } from "./input";
import { AudioSys } from "./audio";
import { Bridge } from "./bridge";
import { Game } from "./game";
import { getMap } from "./data/maps";

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error("图片加载失败: " + src));
    im.src = src;
  });
}

function bindTouch(inp: Input) {
  const els = document.querySelectorAll<HTMLElement>("[data-btn]");
  els.forEach((el) => {
    const btn = el.dataset.btn as Btn;
    const down = (e: PointerEvent) => {
      e.preventDefault();
      (el as any).__pid = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      inp.onFirstInput?.();
      inp.press(btn);
      el.classList.add("on");
    };
    const up = (e: PointerEvent) => {
      e.preventDefault();
      inp.release(btn);
      el.classList.remove("on");
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("lostpointercapture", up);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  });
}

async function boot() {
  const view = document.getElementById("screen") as HTMLCanvasElement;
  const off = document.createElement("canvas");
  off.width = VIEW_W; off.height = VIEW_H;
  const octx = off.getContext("2d")!;
  octx.imageSmoothingEnabled = false;

  let atlas: HTMLImageElement, font: HTMLImageElement, title: HTMLImageElement;
  try {
    [atlas, font, title] = await Promise.all([loadImg("assets/atlas.png"), loadImg("assets/font.png"), loadImg("assets/title.png")]);
  } catch (e) {
    document.body.innerHTML = '<div style="color:#fff;padding:20px;font-family:sans-serif">资源加载失败，请重新安装。</div>';
    return;
  }

  const g = new Gfx(octx, atlas, font, title);
  const inp = new Input();
  const audio = new AudioSys();
  const bridge = new Bridge();
  let saveText: string | null = null;
  try { saveText = await bridge.loadLegacy(); } catch { /* ignore */ }

  const game = new Game(g, inp, audio, bridge, saveText);
  try { await game.initSaves(); } catch { /* 存档读取失败时仍可开始新游戏 */ }
  (window as any).__game = game;
  (window as any).__onAppHide = () => { try { if ((game as any).save) (game as any).saveNow(false); } catch { /* ignore */ } };

  // 开发用直达参数（截图/自检）：?dev=farm|town|plaza|store|forge|carpenter|clinic|library|church|inn|beach|house|house_big|house_big_k|bag|shop|bin|menu|roster
  try {
    const q = new URLSearchParams(location.search);
    const dev = q.get("dev");
    if (dev) {
      game.startNewGame();
      game.dialog = null;
      const s = game.save;
      const pos: Record<string, [string, number, number, "down" | "up" | "left" | "right"]> = {
        farm: ["farm", 74, 150, "down"], house: ["house", 70, 112, "down"],
        house_big: ["house_big", 176, 158, "up"], house_big_k: ["house_big_k", 176, 158, "up"],
        // v0.12.0：二楼 / 别墅新室内
        lv3: ["house_lv3", 192, 188, "up"], lv3_k: ["house_lv3_k", 192, 188, "up"],
        lv3_up: ["house_lv3_up", 308, 100, "down"], villa1: ["house_villa_k", 208, 204, "up"],
        villa_up: ["house_villa_up", 340, 100, "down"],
        town: ["town", 360, 150, "down"], plaza: ["town", 322, 168, "down"],
        store: ["store", 82, 108, "up"], forge: ["forge", 80, 108, "up"], carpenter: ["carpenter", 80, 108, "up"],
        clinic: ["clinic", 82, 108, "up"], library: ["library", 140, 100, "left"], church: ["church", 118, 104, "up"],
        inn: ["inn", 80, 108, "up"], beach: ["beach", 290, 120, "down"],
        coop: ["coop", 120, 114, "down"], barn: ["barn", 120, 116, "down"],
        pasture: ["farm", 540, 176, "down"],
        valley: ["valley", 288, 44, "down"], dwarf_hut: ["dwarf_hut", 120, 122, "down"],
        springmine: ["springmine:1", 40, 44, "down"], lakemine: ["lakemine:1", 40, 44, "down"],
      };
      if (pos[dev]) { s.map = pos[dev][0]; s.x = pos[dev][1]; s.y = pos[dev][2]; s.dir = pos[dev][3]; s.minutes = 240; }
      if (dev === "ranch" || dev === "pasture" || dev === "coop" || dev === "barn" || dev === "animalbag") {
        s.coopBuilt = true; s.barnBuilt = true; s.siloBuilt = true; s.siloFeed = 30; s.money = 2600;
        const mk = (id: string, kind: any, name: string, extra: any = {}) => ({
          id, kind, name, aff: 46, fedDay: 1, petDay: 0, productReady: true, grazing: false,
          pregnant: false, pregDays: 0, babyDays: 0, bornDay: 1, ...extra,
        });
        s.animals = [
          mk("chicken_1", "chicken", "小芦"), mk("chicken_2", "chicken", "团子"), mk("chicken_3", "chicken", "米粒"),
          mk("cow_4", "cow", "阿花"), mk("cow_5", "cow", "黑妞", { productReady: false, aff: 24 }),
          mk("sheep_6", "sheep", "棉花"), mk("horse_7", "horse", "追风", { productReady: false, aff: 60 }),
          mk("dog_8", "dog", "阿福", { aff: 30, productReady: false }),
        ];
        s.animalSeq = 9;
        if (dev === "pasture" || dev === "ranch") { for (const a of s.animals) if (a.kind !== "dog") a.grazing = true; }
        if (dev === "ranch") { s.map = "farm"; s.x = 310; s.y = 138; s.dir = "up"; }
        if (dev === "coop") { s.map = "coop"; s.x = 120; s.y = 124; s.dir = "up"; }
        if (dev === "barn") { s.map = "barn"; s.x = 120; s.y = 126; s.dir = "up"; }
        if (dev === "animalbag") {
          game.addItem("egg", 3); game.addItem("milk", 2); game.addItem("wool", 1);
        }
      }
      if (dev === "house_big_k" || dev === "house_big" || dev === "roster") { s.houseLv = 2; s.kitchen = dev !== "house_big"; }
      if (dev === "lv3" || dev === "lv3_k") { s.houseLv = 3; s.kitchen = dev === "lv3_k"; }
      if (dev === "lv3_up") { s.houseLv = 3; s.kitchen = true; }
      if (dev === "villa1" || dev === "villa_up") { s.houseLv = 4; s.kitchen = true; }
      if (dev === "bag") { game.addItem("crop_turnip", 6); game.addItem("crop_cabbage", 2); game.addItem("seed_potato", 4); game.mode = "bag"; game.bagSel = 6; }
      if (dev === "animalbag") { s.map = "house"; s.x = 120; s.y = 118; game.mode = "bag"; game.bagSel = 6; }
      if (dev === "shop") { s.minutes = 240; s.money = 1280; game.openShop(); }
      if (dev === "forgeshop") { s.money = 3600; game.openForge(); }
      if (dev === "bin") { game.addItem("crop_turnip", 6); game.addItem("crop_cabbage", 2); game.openBin(); }
      if (dev === "menu") { game.openMenu(); }
      if (dev === "roster") {
        s.npc["ahe"] = { a: 42, t: 1, g: 1, n: 3, m: true };
        s.npc["xu"] = { a: 18, t: 1, g: 1, n: 2, m: true };
        s.npc["tie"] = { a: 7, t: 1, g: 0, n: 1, m: true };
        s.npc["yun"] = { a: 96, t: 1, g: 1, n: 5, m: true };
        game.mode = "npcs"; game.npcIdx = 0;
      }
      if (dev === "field" || dev === "farm") {
        // 造一片示例农田，便于看画面
        const F = { x0: 2, y0: 12, x1: 27, y1: 23 };
        const plant = (tx: number, ty: number, id: string, growth: number, watered = false) => {
          s.farm.tiles[tx + "," + ty] = { watered, crop: { id, growth } };
        };
        const till = (tx: number, ty: number, watered = false) => { s.farm.tiles[tx + "," + ty] = { watered, crop: null }; };
        for (let i = 0; i < 6; i++) till(5 + i, 13, i % 2 === 0);
        till(11, 13, true); plant(12, 13, "turnip", 0, true); till(13, 13, true);
        for (let i = 0; i < 3; i++) plant(5 + i, 14, "turnip", 1, true);
        plant(9, 14, "potato", 2, true); plant(10, 14, "potato", 3, true); plant(11, 14, "strawberry", 5, true);
        for (let i = 0; i < 3; i++) plant(5 + i, 15, "turnip", 4);
        plant(9, 15, "cabbage", 14, false); plant(10, 15, "cabbage", 10, true); plant(11, 15, "cabbage", 6, true); plant(12, 15, "strawberry", 8, true);
        s.dir = "down"; s.x = 5 * 16 + 24; s.y = 14 * 16 + 22;
      }
      if (dev === "cook") {
        s.houseLv = 2; s.kitchen = true;
        for (const u of ["pot", "knife", "pan", "steamer", "oven", "mixer"]) if (!s.utensils.includes(u)) s.utensils.push(u);
        for (const r of ["turnip_soup", "egg_soup", "fried_egg", "veg_salad", "fish_soup", "strawberry_cake", "grilled_fish", "steamed_corn"]) if (!s.recipes.includes(r)) s.recipes.push(r);
        s.map = "house_big_k"; s.x = 272; s.y = 96; s.dir = "up"; s.minutes = 240;
        if (!s.bag.some((b: any) => b && b.id === "crop_turnip")) game.addItem("crop_turnip", 3);
        if (!s.bag.some((b: any) => b && b.id === "egg")) game.addItem("egg", 2);
        if (!s.bag.some((b: any) => b && b.id === "milk")) game.addItem("milk", 1);
        if (!s.bag.some((b: any) => b && b.id === "fish_crucian")) game.addItem("fish_crucian", 1);
        game.openCook();
      }
      if (dev === "book") {
        for (const id of ["fish_crucian", "fish_carp", "fish_trout", "fish_legend", "ore_copper", "ore_silver", "gem_diamond", "dish_turnip_soup", "dish_fried_egg", "treasure_medal", "treasure_goddess"]) s.collection[id] = 1;
        s.collection["fish_crucian"] = 3;
        game.openBook();
      }
      if (dev === "family") {
        s.houseLv = 2; s.kitchen = true;
        s.married = true; s.spouse = "ahe"; s.weddingDay = game.today() - 12;
        s.childBorn = game.today() - 3; s.childName = "小穗";
        s.map = "house_big_k"; s.x = 176; s.y = 162; s.dir = "down"; s.minutes = 240;
      }
      // ---- v0.11.0 开发直达 ----
      if (dev === "male") { s.gender = "m"; }
      if (dev === "town_south") { s.map = "town"; s.x = 300; s.y = 300; s.dir = "down"; s.minutes = 420; }
      if (dev === "home_xu") { s.map = "home_xu"; s.x = 150; s.y = 130; s.dir = "up"; s.minutes = 1140; s.npc["xu"] = { a: 60, t: 0, g: 0, n: 2, m: true }; }
      if (dev === "villa") { s.houseLv = 4; s.kitchen = true; s.coopBuilt = true; s.barnBuilt = true; s.coopLv = 3; s.barnLv = 3; s.map = "farm"; s.x = 110; s.y = 150; s.dir = "up"; s.minutes = 300; }
      if (dev === "riding") {
        s.map = "farm"; s.x = 520; s.y = 230; s.dir = "right"; s.minutes = 300;
        s.animals.push({ id: "horse_9", kind: "horse", name: "追风", aff: 60, fedDay: 0, petDay: 0, productReady: false, grazing: true, pregnant: false, pregDays: 0, babyDays: 0, bornDay: 1 });
        s.riding = true;
      }
      if (dev === "racing") {
        s.season = 1; s.day = 8; s.minutes = 300; s.map = "town"; s.x = 360; s.y = 150; s.dir = "down";
        s.animals.push({ id: "horse_9", kind: "horse", name: "追风", aff: 60, fedDay: 0, petDay: 0, productReady: false, grazing: false, pregnant: false, pregDays: 0, babyDays: 0, bornDay: 1 });
      }
      if (dev === "festival") {
        s.season = 0; s.day = 10; s.minutes = 200; s.map = "town"; s.x = 360; s.y = 150; s.dir = "down";
      }
      if (dev === "fishing") {
        s.map = "beach"; s.x = 160; s.y = 150; s.dir = "down"; s.minutes = 300;
        s.held = s.bag.findIndex((b: any) => b && b.id === "tool_rod");
        game.startFishing();
      }
      if (dev === "tvshop") { s.minutes = 400; game.openTvShop(); }
      if (dev === "tv") { s.minutes = 400; game.watchTv(); }
      if (dev === "dwarfhelp") {
        for (const id of ["yan", "song", "miao", "huo", "quan", "mai", "xing"]) s.dwarves[id] = { a: 24, t: 0, g: 0 };
        game.openDwarfHelp();
      }
      game.updateCamera(true);
    }
    (window as any).__maps = { getMap };
    if (q.get("dlg") === "1") game.say("阿禾", ["早上好！萝卜四天就能收，", "记得每天浇水哦。"], { portrait: "portrait_ahe" });
    if (q.get("dlg") === "2") game.say(undefined, "要睡觉了吗？\n（睡觉会结算今天的出货并保存进度）", { choices: ["睡觉", "再等等"] });
  } catch (e) { console.warn("dev hook", e); }

  const vctx = view.getContext("2d")!;
  let fit = { ox: 0, oy: 0, s: 1 };
  let lastControlsBottom = -1;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cw = view.clientWidth || window.innerWidth, ch = view.clientHeight || window.innerHeight;
    view.width = Math.max(1, Math.floor(cw * dpr));
    view.height = Math.max(1, Math.floor(ch * dpr));
    vctx.imageSmoothingEnabled = false;
  }
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => setTimeout(resize, 120));
  resize();

  function present() {
    const cw = view.width, ch = view.height;
    const s = Math.min(cw / VIEW_W, ch / VIEW_H);
    const dw = Math.round(VIEW_W * s), dh = Math.round(VIEW_H * s);
    const ox = Math.floor((cw - dw) / 2), oy = Math.floor((ch - dh) / 2);
    fit = { ox, oy, s };
    // 让手机虚拟按键的底边落在 HUD 细条上方，避免遮挡日期、体力与水量。
    const cssDpr = view.width / Math.max(1, view.clientWidth || 1);
    const controlsBottom = ((ch - oy - dh) + HUD_H * s) / cssDpr + 4;
    const roundedBottom = Math.round(controlsBottom);
    if (roundedBottom !== lastControlsBottom) {
      lastControlsBottom = roundedBottom;
      document.documentElement.style.setProperty("--ctrl-bottom", roundedBottom + "px");
    }
    vctx.imageSmoothingEnabled = false;
    vctx.fillStyle = "#0f0d0b";
    vctx.fillRect(0, 0, cw, ch);
    vctx.drawImage(off, 0, 0, VIEW_W, VIEW_H, ox, oy, dw, dh);
  }

  bindTouch(inp);
  const mobileBack = document.getElementById("mobileBack");
  if (mobileBack) {
    mobileBack.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      inp.onFirstInput?.();
      inp.press("b");
      window.setTimeout(() => inp.release("b"), 70);
    });
  }

  function toView(e: PointerEvent) {
    const rect = view.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (view.width / rect.width);
    const py = (e.clientY - rect.top) * (view.height / rect.height);
    const vx = (px - fit.ox) / fit.s, vy = (py - fit.oy) / fit.s;
    return { vx, vy };
  }
  let canvasPointer: { id: number; button: number } | null = null;
  view.addEventListener("pointerdown", (e) => {
    if (game.fade.phase !== "none") return;
    const { vx, vy } = toView(e);
    if (e.pointerType === "mouse" && e.button === 2) {
      inp.press("b");
      canvasPointer = { id: e.pointerId, button: 2 };
      try { view.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      return;
    }
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    canvasPointer = { id: e.pointerId, button: e.button };
    try { view.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const consumed = game.onPointerDown(vx, vy, e.button);
    if (!consumed) { inp.press("a"); inp.release("a"); }
  });
  view.addEventListener("pointermove", (e) => {
    if (!canvasPointer || canvasPointer.id !== e.pointerId) return;
    const { vx, vy } = toView(e);
    game.onPointerMove(vx, vy);
  });
  function endCanvasPointer(e: PointerEvent) {
    if (!canvasPointer || canvasPointer.id !== e.pointerId) return;
    const p = canvasPointer; canvasPointer = null;
    if (p.button === 2) { inp.release("b"); return; }
    const { vx, vy } = toView(e);
    game.onPointerUp(vx, vy);
  }
  view.addEventListener("pointerup", endCanvasPointer);
  view.addEventListener("pointercancel", (e) => {
    if (!canvasPointer || canvasPointer.id !== e.pointerId) return;
    const p = canvasPointer; canvasPointer = null;
    if (p.button === 2) inp.release("b"); else game.onPointerUp(-1, -1);
  });
  view.addEventListener("lostpointercapture", (e) => {
    if (!canvasPointer || canvasPointer.id !== e.pointerId) return;
    const p = canvasPointer; canvasPointer = null;
    if (p.button === 2) inp.release("b"); else game.onPointerUp(-1, -1);
  });
  view.addEventListener("wheel", (e) => {
    if (game.onWheel(e.deltaY)) e.preventDefault();
  }, { passive: false });
  view.addEventListener("contextmenu", (e) => e.preventDefault());

  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    game.update(dt);
    game.draw();
    present();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
