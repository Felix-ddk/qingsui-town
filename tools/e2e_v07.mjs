// v0.7 端到端自检：真实无头 Chrome + CDP 鼠标 / 键盘 / 触摸事件，覆盖多存档、菜单点击、
// 背包拖动、储物箱、出货、采集、狗、钓鱼和移动端提示。前置：已运行 tools/build_web.mjs。
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import net from "node:net";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const shots = path.join(root, ".tmp", "shots_v07");
mkdirSync(shots, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => {
  const srv = net.createServer();
  srv.once("error", rej);
  srv.listen(0, "127.0.0.1", () => { const p = srv.address().port; srv.close(() => res(p)); });
});
const WEB_PORT = await freePort();
const DEBUG_PORT = await freePort();
const server = spawn(process.execPath, [path.join(root, "tools", "serve.mjs"), String(WEB_PORT), "web"], { stdio: "ignore" });
async function waitServer() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${WEB_PORT}/index.html`); if (r.ok) return; } catch { /* retry */ }
    await sleep(100);
  }
  throw new Error("本地测试服务器未启动");
}
await waitServer();

if (!existsSync(CHROME)) throw new Error("找不到 Chrome：" + CHROME);
const profile = path.join(root, ".tmp", "chrome-v07-" + Date.now().toString(36));
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio", "--no-first-run", "--no-default-browser-check",
  "--disable-extensions", "--disable-background-networking", "--disable-features=Translate",
  "--remote-debugging-port=" + DEBUG_PORT, "--user-data-dir=" + profile, "--window-size=1024,640",
  "--autoplay-policy=no-user-gesture-required", "about:blank",
], { stdio: "ignore" });

let seq = 0; const pend = new Map(); let ws;
async function connect() {
  let pg;
  for (let i = 0; i < 100 && !pg; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
      const j = await r.json(); pg = j.find((t) => t.type === "page");
    } catch { /* retry */ }
    if (!pg) await sleep(150);
  }
  if (!pg) throw new Error("Chrome 调试端口未就绪");
  ws = new WebSocket(pg.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
}
await connect();
function send(method, params = {}) {
  return new Promise((res) => { const id = ++seq; pend.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
}
async function ev(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) throw new Error("eval error: " + JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result && r.result.result ? r.result.result.value : undefined;
}
async function waitFor(expr, timeout = 6000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await ev(expr)) return true; } catch { /* retry */ }
    await sleep(60);
  }
  throw new Error("等待超时: " + label);
}
async function shot(name) {
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, name + ".png"), Buffer.from(r.result.data, "base64"));
}
const results = [];
function check(name, cond, detail = "") {
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? "  PASS  " : "  FAIL  ") + name + (detail ? "  | " + detail : ""));
}
const URL = `http://127.0.0.1:${WEB_PORT}/index.html`;
async function navigate(url, cond, label = url) {
  await send("Page.navigate", { url });
  await waitFor(cond, 8000, label);
  await sleep(160);
}
async function reload(cond) {
  await send("Page.reload", { ignoreCache: true });
  await waitFor(cond, 8000, "reload");
  await sleep(160);
}
async function viewToClient(vx, vy) {
  return await ev(`(() => {
    const c = document.getElementById('screen'), r = c.getBoundingClientRect();
    const s = Math.min(c.width / 320, c.height / 184);
    const dw = Math.round(320 * s), dh = Math.round(184 * s);
    const ox = Math.floor((c.width - dw) / 2), oy = Math.floor((c.height - dh) / 2);
    return { x: r.left + (ox + ${vx} * s) * (r.width / c.width), y: r.top + (oy + ${vy} * s) * (r.height / c.height) };
  })()`);
}
async function clickView(vx, vy, button = "left", wait = 100) {
  const p = await viewToClient(vx, vy);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: p.x, y: p.y, button, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: p.x, y: p.y, button, clickCount: 1 });
  await sleep(wait);
}
async function wheelView(vx, vy, deltaY) {
  const p = await viewToClient(vx, vy);
  await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: p.x, y: p.y, deltaX: 0, deltaY });
  await sleep(120);
}
async function dragView(vx1, vy1, vx2, vy2) {
  const a = await viewToClient(vx1, vy1), b = await viewToClient(vx2, vy2);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: a.x, y: a.y });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: a.x, y: a.y, button: "left", buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 6; i++) {
    const f = i / 6;
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, button: "left", buttons: 1 });
    await sleep(18);
  }
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: b.x, y: b.y, button: "left", clickCount: 1 });
  await sleep(160);
}
async function key(keyName, code, vk) {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await sleep(100);
}
async function clickSelector(sel, button = "left") {
  const p = await ev(`(() => { const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}; })()`);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: p.x, y: p.y, button, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: p.x, y: p.y, button, clickCount: 1 });
  await sleep(120);
}
async function fillName(value, expectTitle) {
  await waitFor("!document.getElementById('nameModal').classList.contains('hidden')", 2500, "存档命名弹层");
  const title = await ev("document.getElementById('nameTitle').textContent");
  if (expectTitle) check("命名弹层标题：" + expectTitle, title === expectTitle, title);
  await ev("(() => { const i=document.getElementById('saveNameInput'); i.focus(); i.select(); })()");
  await send("Input.insertText", { text: value });
  await clickSelector("#saveNameOk");
}
async function tapView(vx, vy) {
  const p = await viewToClient(vx, vy);
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y, id: 1, radiusX: 2, radiusY: 2 }] });
  await sleep(40);
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(110);
}
async function touchDragView(vx1, vy1, vx2, vy2) {
  const a = await viewToClient(vx1, vy1), b = await viewToClient(vx2, vy2);
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: a.x, y: a.y, id: 2, radiusX: 3, radiusY: 3 }] });
  for (let i = 1; i <= 6; i++) {
    const f = i / 6;
    await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, id: 2, radiusX: 3, radiusY: 3 }] });
    await sleep(22);
  }
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(220);
}
async function dismissDialogs() {
  for (let i = 0; i < 20; i++) {
    if (!(await ev("!!__game.dialog"))) return;
    await ev("if (__game.dialog) __game.dialog.shown = 999");
    await clickView(160, 90);
  }
}
// v0.11.0：新建存档命名后弹出「选择主角的样子（女孩 / 男孩 / 取消）」
async function chooseGender(label = "女孩") {
  await waitFor("!!__game.dialog && !!__game.dialog.choices && __game.dialog.choices[0] === '女孩'", 2500, "性别选择");
  await ev("if (__game.dialog) { __game.dialog.pageIdx = __game.dialog.pages.length - 1; __game.dialog.shown = 999; }");
  const i = await ev(`__game.dialog.choices.indexOf(${JSON.stringify(label)})`);
  const r = await ev(`(() => { const r=__game.dialogChoiceRects(__game.dialog)[${i}]; return {x:r.x+r.w/2,y:r.y+r.h/2}; })()`);
  await clickView(r.x, r.y);
  await sleep(180);
}
// v0.11.0：份数选择浮层——点第 5 个按钮「确定」（当前份数）
async function qtyConfirm() {
  await waitFor("!!__game.qty", 2000, "份数选择");
  const b = await ev("__game.qtyLayout().btns[5]");
  await clickView(b.x + b.w / 2, b.y + b.h / 2);
  await sleep(180);
}
async function qtyBtn(i) {
  const b = await ev(`__game.qtyLayout().btns[${i}]`);
  await clickView(b.x + b.w / 2, b.y + b.h / 2);
  await sleep(110);
}
// v0.9.0：点击购买 / 进门后弹出的「确定 / 取消」确认框，点「确定」
async function confirmView(okLabel = "确定") {
  await waitFor("!!__game.dialog", 2500, "确认框");
  await ev("if (__game.dialog) __game.dialog.shown = 999");
  const st = await ev("({ choices: __game.dialog && __game.dialog.choices, rect: __game.dialog && __game.dialog.choices ? __game.dialogChoiceRects(__game.dialog)[0] : null })");
  if (!st.choices || st.choices[0] !== okLabel) throw new Error("确认框首项不是「" + okLabel + "」: " + JSON.stringify(st.choices));
  await clickView(st.rect.x + st.rect.w / 2, st.rect.y + st.rect.h / 2);
  await sleep(160);
}

try {
  await send("Page.enable"); await send("Runtime.enable");
  await navigate(URL, "window.__game && __game.mode === 'title'", "首屏");
  await ev("localStorage.clear()");
  await reload("window.__game && __game.mode === 'title'");

  // -------- 1. 干净的标题页 + 新建命名存档 --------
  let st = await ev("({mode:__game.mode, saves:__game.saves.length, opts:__game.titleOptions()})");
  check("清空本地存储后标题页只有「开始游戏」", st.mode === "title" && st.saves === 0 && st.opts.length === 1 && st.opts[0] === "new", JSON.stringify(st));
  let p = await ev("(() => { const p=__game.titlePanel(); return {x:p.px+p.pw/2, y:p.py+18}; })()");
  await clickView(p.x, p.y);
  await waitFor("!document.getElementById('nameModal').classList.contains('hidden')", 2500, "新建弹层");
  await fillName("春日农场", "新建存档");
  st = await ev("({dlg:!!__game.dialog, choices:__game.dialog&&__game.dialog.choices, mode:__game.mode})");
  check("命名后先选主角性别（女孩 / 男孩 / 取消），默认高亮女孩", st.dlg && JSON.stringify(st.choices) === JSON.stringify(["女孩", "男孩", "取消"]) && st.mode === "saves", JSON.stringify(st));
  await chooseGender("女孩");
  await waitFor("__game.mode === 'play' && __game.saveName === '春日农场'", 3000, "进入新存档");
  st = await ev("({name:__game.saveName, mode:__game.mode, v:JSON.parse(localStorage.getItem('qingsui_slot:春日农场')).v, gender:__game.save.gender, hasBait:__game.save.bag.some(x=>x&&x.id==='bait'&&x.n===10), forage:__game.save.forageNodes.length})");
  check("新建存档「春日农场」：写出同名 JSON、v7、主角为女孩、自带鱼饵与当日采集物", st.name === "春日农场" && st.mode === "play" && st.v === 7 && st.gender === "f" && st.hasBait && st.forage >= 15, JSON.stringify(st));
  await shot("01_first_day");
  await dismissDialogs();

  // -------- 2. 电脑端鼠标菜单 / 键盘 / 滚轮 --------
  await key("Escape", "Escape", 27);
  check("Esc 打开菜单", (await ev("__game.mode")) === "menu");
  await clickView(160, 62); // 设置（第 3 行）
  check("鼠标点击菜单项进入设置", (await ev("__game.mode")) === "settings");
  await clickView(160, 121); // 返回（第 4 行）
  check("鼠标点击「返回」回到游戏", (await ev("__game.mode")) === "play");
  const held0 = await ev("__game.save.held");
  await wheelView(160, 80, 100);
  const held1 = await ev("__game.save.held");
  await wheelView(160, 80, -100);
  const held2 = await ev("__game.save.held");
  check("鼠标滚轮向下/向上切换手持工具", held1 !== held0 && held2 === held0, `${held0}->${held1}->${held2}`);
  await key("Enter", "Enter", 13);
  check("Enter 已不再打开菜单", (await ev("__game.mode")) === "play");
  await key("Escape", "Escape", 27);
  await clickView(160, 80, "right");
  check("菜单里鼠标右键 = 返回", (await ev("__game.mode")) === "play");
  // v0.9.0：F 直接打开 / 关闭背包（仅电脑键盘）
  await key("f", "KeyF", 70);
  check("电脑端按 F 直接打开背包", (await ev("__game.mode")) === "bag");
  await key("f", "KeyF", 70);
  check("再按一次 F 关闭背包回到场景", (await ev("__game.mode")) === "play");
  // v0.9.0：静音——点设置里第 1 格（静音开关）把音乐 / 音效调到 0
  st = await ev(`(() => { const g = __game; g.mode = 'settings'; g.setIdx = 0; g.pointerSettings(50 + 220 - 68 + 2, 17 + 31 + 5); g.pointerSettings(50 + 220 - 68 + 2, 17 + 31 + 21 + 5); g.audio.ensure(); const r = { bgm: g.settings.bgm, sfx: g.settings.sfx, saved: JSON.parse(localStorage.getItem('qingsui_settings') || '{}'), gain0: g.audio.ctx ? g.audio.bgmGain.gain.value : 'noctx', gain1: g.audio.ctx ? g.audio.sfxGain.gain.value : 'noctx' }; g.mode = 'play'; g.settings.bgm = 0.6; g.settings.sfx = 0.8; g.saveSettings(); return r; })()`);
  check("设置里点「静音」格把音乐/音效音量调到 0（并写入设置）", st.bgm === 0 && st.sfx === 0 && st.saved.bgm === 0 && st.saved.sfx === 0 && (st.gain0 === "noctx" || st.gain0 === 0) && (st.gain1 === "noctx" || st.gain1 === 0), JSON.stringify(st));

  // -------- 3. 背包：真实鼠标拖动整理 --------
  await key("Escape", "Escape", 27);
  await clickView(160, 38); // 菜单第 1 行：道具栏
  check("点击菜单进入背包", (await ev("__game.mode")) === "bag");
  await ev("__game.save.bag[8] = {id:'crop_turnip', n:5}");
  await dragView(88.5, 66.5, 25.5, 45.5);
  st = await ev("({a:__game.save.bag[0]&&__game.save.bag[0].id,b:__game.save.bag[8]&&__game.save.bag[8].id,held:__game.save.held})");
  check("鼠标拖动背包格 8 → 格 0 可交换物品", st.a === "crop_turnip" && st.b === "tool_hoe" && st.held === 8, JSON.stringify(st));
  await shot("02_bag_sorted");
  await clickView(160, 80, "right");
  check("背包里鼠标右键 = 返回", (await ev("__game.mode")) === "play");

  // -------- 4. 农舍储物箱：鼠标点击存入 / 取出 --------
  await ev(`(() => { const g=__game, s=g.save; s.bag[8]={id:'fish_carp',n:2}; s.x=258; s.y=133; s.dir='up'; s.map='house'; g.updateCamera(true); })()`);
  await sleep(160);
  await clickView(160, 84); // 世界内左键 = 确认，面朝储物箱
  await waitFor("__game.mode === 'chest'", 2500, "打开储物箱");
  await clickView(84.5, 68.5); // 储物箱界面的背包格 8
  st = await ev("({bag:__game.save.bag[8], chest:__game.save.homeStorage[0], count:__game.save.homeStorage.filter(Boolean).length})");
  check("点击背包格把整组物品存入储物箱", st.bag === null && st.chest && st.chest.id === "fish_carp" && st.chest.n === 2, JSON.stringify(st));
  await clickView(142.5, 47.5); // 储物箱侧第一格
  st = await ev("({bag:__game.save.bag[8], chest:__game.save.homeStorage[0]})");
  check("点击储物箱格把物品取回背包", st.bag && st.bag.id === "fish_carp" && st.bag.n === 2 && st.chest === null, JSON.stringify(st));
  await shot("03_chest");
  await clickView(160, 80, "right");
  check("储物箱里鼠标右键 = 返回", (await ev("__game.mode")) === "play");

  // -------- 5. 出货箱（v0.12.0：左背包 5×4 / 右出货箱 5×4 双栏格子界面，和储物箱同款） --------
  await ev(`(() => { __game.save.bag[0]={id:'fish_carp',n:1}; __game.save.bag[1]={id:'ore_gold',n:1}; __game.save.bag[2]={id:'forage_berry',n:2}; __game.save.bag[3]={id:'seed_turnip',n:1}; __game.save.bag[4]={id:'bait',n:2}; __game.openBin(); })()`);
  st = await ev("({mode:__game.mode, col:__game.binCol, shipped:__game.save.shipped.length, bagSel:__game.bagSel})");
  check("出货箱打开为双栏格子界面（左背包 / 右出货箱，初始停在背包）", st.mode === "bin" && st.col === "bag" && st.shipped === 0 && st.bagSel === 0, JSON.stringify(st));
  await shot("04_bin_ui");
  // 左栏背包格：x=12+col*21+9, y=38+row*21+9 → 第 0 格 (21,47)
  await clickView(21, 47); // 鱼 → 整组进箱子
  st = await ev("({shipped:__game.save.shipped, bag0:__game.save.bag[0], col:__game.binCol, idx:__game.binIdx})");
  check("点背包里的鱼：整组放进右边出货箱第 1 格（背包清空）", st.shipped.length === 1 && st.shipped[0].id === "fish_carp" && st.shipped[0].n === 1 && st.bag0 === null && st.col === "bag", JSON.stringify(st));
  await clickView(84, 47); // 种子（第 3 格）→ 不能出货
  st = await ev("({shipped:__game.save.shipped.length, bag3:__game.save.bag[3], toast: __game.toast && __game.toast.text})");
  check("点不能出货的种子：留在背包里，只给提示", st.shipped === 1 && st.bag3 && st.bag3.id === "seed_turnip" && /不能出货/.test(st.toast || ""), JSON.stringify(st));
  await clickView(63, 47); // 野莓×2 → 第 2 格
  await clickView(42, 47); // 金矿 → 第 3 格
  st = await ev("({n:__game.save.shipped.length, ids:__game.save.shipped.map(x=>x.id), units:__game.save.shipped.map(x=>x.n), bag2:__game.save.bag[2]})");
  check("再点野莓×2、金矿：各占一格、各自整组移入（共 3 格）", st.n === 3 && st.ids.join(",") === "fish_carp,forage_berry,ore_gold" && st.units.join(",") === "1,2,1" && st.bag2 === null, JSON.stringify(st));
  await shot("04_bin_filled");
  // 右栏出货箱格：x=133+col*21+9, y=38+row*21+9 → 第 2 格（野莓）(163,47)
  await clickView(163, 47);
  st = await ev("({n:__game.save.shipped.length, ids:__game.save.shipped.map(x=>x.id), bag0:__game.save.bag[0], col:__game.binCol})");
  check("点出货箱里的野莓：整组取回背包空格，箱子里少一格", st.n === 2 && st.ids.join(",") === "fish_carp,ore_gold" && st.bag0 && st.bag0.id === "forage_berry" && st.bag0.n === 2 && st.col === "bin", JSON.stringify(st));
  // 键盘：此时选中箱子第 2 格（金矿），按 A 取回背包
  await key("z", "KeyZ", 90); await sleep(140); // Z 键 = 确认（A）
  st = await ev("({n:__game.save.shipped.length, ids:__game.save.shipped.map(x=>x.id), bagGold:__game.save.bag.some(x=>x&&x.id==='ore_gold')})");
  check("键盘 A：把选中的箱内物品（金矿）整组取回背包", st.n === 1 && st.ids.join(",") === "fish_carp" && st.bagGold, JSON.stringify(st));
  // 翻页：塞满 25 格（同 id 重复只用于测格子分页），下页 / 上页按钮
  await ev("(() => { const s=__game.save; s.shipped = Array.from({length:25}, (_,i)=>({id: i%2?'honey':'forage_berry', n:1})); s.shipped[0]={id:'fish_carp',n:1}; __game.binScroll=0; __game.binIdx=0; __game.binCol='bin'; })()");
  await clickView(275, 78); // ▼ 下页 (244..306, 67..89)
  st = await ev("({scroll:__game.binScroll, idx:__game.binIdx})");
  check("点「下页」翻到第二页（5×4 一页，第 21 格起）", st.scroll === 20, JSON.stringify(st));
  await shot("04_bin_page2");
  await clickView(275, 49); // ▲ 上页
  st = await ev("({scroll:__game.binScroll})");
  check("点「上页」翻回第一页", st.scroll === 0, JSON.stringify(st));
  // 右栏第 1 格取回鱼 → 箱子回到 24 格
  await ev("(() => { __game.binCol='bin'; __game.binIdx=0; })()");
  await clickView(142, 47);
  st = await ev("({n:__game.save.shipped.length, hasFish: __game.save.shipped.some(x=>x.id==='fish_carp'), bagFish:__game.save.bag.some(x=>x&&x.id==='fish_carp')})");
  check("点出货箱第 1 格把鱼取回背包（格子数 25→24）", st.n === 24 && !st.hasFish && st.bagFish, JSON.stringify(st));
  await shot("04_bin_all_economy");
  await clickView(160, 80, "right");

  // -------- 6. 地面采集物自动拾取 + 树上水果按确认 --------
  await ev(`(() => { const g=__game, s=g.save; s.map='farm'; s.x=70; s.y=170; s.dir='down'; s.minutes=240; s.bag[2]=null; s.bag[5]=null; s.bag[6]=null; s.bag[7]=null; s.bag[8]=null; s.forageNodes=[{key:'ground:test',mapId:'farm',kind:'ground',itemId:'forage_berry',x:70,y:171}]; g.updateCamera(true); })()`);
  await waitFor("!__game.save.forageNodes.some(n=>n.key==='ground:test')", 2500, "踩到采集物自动拾取");
  st = await ev("({removed:!__game.save.forageNodes.some(n=>n.key==='ground:test'), bag:__game.save.bag.some(x=>x&&x.id==='forage_berry'), coll:__game.save.collection.forage_berry||0})");
  check("走到草地采集物上自动捡起并记图鉴", st.removed && st.bag && st.coll >= 1, JSON.stringify(st));
  await ev(`(() => { const g=__game, s=g.save; s.x=26; s.y=464; s.dir='right'; s.minutes=240; s.forageNodes=[{key:'anchor:farm_fruit',mapId:'farm',kind:'tree',itemId:'fruit_apple',x:44,y:420}]; g.updateCamera(true); })()`);
  await sleep(240);
  await clickView(160, 84);
  st = await ev("({removed:!__game.save.forageNodes.some(n=>n.key==='anchor:farm_fruit'), apple:__game.save.bag.some(x=>x&&x.id==='fruit_apple'), coll:__game.save.collection.fruit_apple||0})");
  check("面朝树按左键采到水果（树上果子可收集）", st.apple && st.removed && st.coll === 1, JSON.stringify(st));

  // -------- 7. 狗窝呼叫铃与 18:00 回窝 --------
  await ev(`(() => { const g=__game, s=g.save; s.animals.push({id:'dog_1',kind:'dog',name:'阿福',aff:30,fedDay:0,petDay:0,productReady:false,grazing:false,pregnant:false,pregDays:0,babyDays:0,bornDay:1}); s.dog={x:95,y:166,dir:'down',inside:false,phase:'idle',timer:4,targetX:110,targetY:165}; s.x=64; s.y=170; s.dir='up'; s.minutes=300; g.updateCamera(true); })()`);
  await sleep(180);
  await clickView(160, 84);
  st = await ev("({phase:__game.save.dog.phase, inside:__game.save.dog.inside, toast:__game.toast&&__game.toast.text})");
  check("白天按响狗窝旁的呼叫铃，小狗跑来", st.phase === "coming" && st.inside === false, JSON.stringify(st));
  await shot("05_doghouse_call");
  await ev("__game.save.minutes = 720");
  await waitFor("__game.save.dog.inside === true", 5000, "18:00 小狗回窝");
  await sleep(300);
  check("18:00 后小狗回到狗窝并待在窝里", await ev("__game.save.dog.inside === true"));

  // -------- 8. 返回标题 / 多存档管理：新建、读取、重命名、删除 --------
  await ev("__game.returnToTitle()");
  await waitFor("__game.mode === 'title' && __game.saves.length >= 1", 4000, "返回标题");
  st = await ev("({names:__game.saves.map(x=>x.name),opts:__game.titleOptions()})");
  check("返回标题后标题有「继续游戏」并显示已存槽位", st.opts[0] === "continue" && st.names.includes("春日农场"), JSON.stringify(st));
  // 新的开始 → 命名第二个存档
  p = await ev("(() => { const p=__game.titlePanel(); return {x:p.px+p.pw/2, y:p.py+10+17+8}; })()");
  await clickView(p.x, p.y);
  await fillName("夏日农场", "新建存档");
  await chooseGender("男孩");
  await waitFor("__game.mode === 'play' && __game.saveName === '夏日农场'", 3000, "第二个存档进入游戏");
  st = await ev("({name:__game.saveName, gender:__game.save.gender, frame:__game.playerFrame().name})");
  check("可以新建第二个存档（选男孩）：主角性别 m、使用男主角帧 pm_*", st.name === "夏日农场" && st.gender === "m" && st.frame.startsWith("pm_"), JSON.stringify(st));
  await ev("__game.returnToTitle()");
  await waitFor("__game.mode === 'title'", 4000, "再次返回标题");
  await ev("__game.refreshSaves()");
  await waitFor("__game.mode === 'title' && __game.saves.length === 2", 3000, "两个存档");
  // 继续游戏 → 存档系统
  p = await ev("(() => { const p=__game.titlePanel(); return {x:p.px+p.pw/2, y:p.py+18}; })()");
  await clickView(p.x, p.y);
  await waitFor("__game.mode === 'saves'", 2500, "存档列表");
  st = await ev("({names:__game.saves.map(x=>x.name), mode:__game.saveMode, scroll:__game.saveScroll})");
  check("「继续游戏」先进入存档系统并列出两个存档", st.mode === "load" && st.names.includes("春日农场") && st.names.includes("夏日农场"), JSON.stringify(st));
  await shot("06_save_manager");
  // 重命名「春日农场」
  let idx = await ev("__game.saves.findIndex(x=>x.name==='春日农场')");
  let row = idx - (await ev("__game.saveScroll"));
  await clickView(249, 40 + row * 27 + 12);
  await fillName("春天物语", "重命名存档");
  await waitFor("__game.saves.some(x=>x.name==='春天物语')", 3000, "重命名完成");
  st = await ev("({names:__game.saves.map(x=>x.name), old:localStorage.getItem('qingsui_slot:春日农场'), neu:!!localStorage.getItem('qingsui_slot:春天物语')})");
  check("重命名存档：列表与本地文件同步改名", st.names.includes("春天物语") && !st.names.includes("春日农场") && st.old === null && st.neu, JSON.stringify(st));
  // 删除「春天物语」
  idx = await ev("__game.saves.findIndex(x=>x.name==='春天物语')");
  row = idx - (await ev("__game.saveScroll"));
  await clickView(285, 40 + row * 27 + 12);
  await waitFor("!!__game.dialog", 2000, "删除确认");
  await ev("if (__game.dialog) __game.dialog.shown = __game.dialog.pages[__game.dialog.pageIdx].length");
  const rect = await ev("(() => { const r=__game.dialogChoiceRects(__game.dialog)[0]; return {x:r.x+r.w/2,y:r.y+r.h/2}; })()");
  await clickView(rect.x, rect.y);
  await waitFor("!__game.saves.some(x=>x.name==='春天物语')", 3000, "删除完成");
  check("点击确认可删除存档并删除本地文件", await ev("localStorage.getItem('qingsui_slot:春天物语') === null"));
  await shot("07_save_after_delete");
  // 点击剩下的一行读取
  idx = await ev("__game.saves.findIndex(x=>x.name==='夏日农场')");
  row = idx - (await ev("__game.saveScroll"));
  await clickView(110, 40 + row * 27 + 12);
  await waitFor("__game.mode === 'play' && __game.saveName === '夏日农场'", 3000, "读取选中存档");
  check("在存档列表点击一行，加载对应存档", true);
  await dismissDialogs();
  // 存档列表右键返回标题
  await ev("__game.returnToTitle()");
  await waitFor("__game.mode === 'title'", 3000, "再回标题");
  p = await ev("(() => { const p=__game.titlePanel(); return {x:p.px+p.pw/2, y:p.py+18}; })()");
  await clickView(p.x, p.y);
  await waitFor("__game.mode === 'saves'", 2500, "再次打开列表");
  await clickView(160, 90, "right");
  check("存档系统里鼠标右键返回标题", (await ev("__game.mode")) === "title");

  // -------- 9. 旧版单存档自动迁移为「旧存档」 --------
  const oldText = await ev("localStorage.getItem('qingsui_slot:夏日农场')");
  await ev(`(() => { localStorage.clear(); localStorage.setItem('qingsui_save', ${JSON.stringify(oldText)}); })()`);
  await reload("window.__game && __game.mode === 'title'");
  st = await ev("({names:__game.saves.map(x=>x.name), slot:!!localStorage.getItem('qingsui_slot:旧存档')})");
  check("旧版单存档升级后自动迁移为命名槽「旧存档」", st.names.includes("旧存档") && st.slot, JSON.stringify(st));
  await shot("08_migrated_old_save");

  // -------- 10. 钓鱼：鱼饵消耗 + 连续 3 次命中换绿区 --------
  await navigate(URL + "?dev=fishing", "__game && __game.mode === 'fishing'", "钓鱼直达");
  st = await ev("({bait:__game.save.bag.filter(x=>x&&x.id==='bait').reduce((a,x)=>a+x.n,0), wait:!!__game.fishWait, delay:__game.fishWait&&__game.fishWait.delay, game:__game.fishGame})");
  check("开始钓鱼先扣 1 个鱼饵；抛竿后先等 2~20 秒随机时间才咬钩（不立刻上鱼）", st.bait === 9 && st.wait && st.game === null && st.delay >= 2 && st.delay <= 20, JSON.stringify(st));
  await shot("09a_fishing_wait");
  await ev("(() => { __game.fishWait.t = __game.fishWait.delay + 0.01; })()");
  await waitFor("!!__game.fishGame", 2500, "鱼咬钩");
  st = await ev("({streak:__game.fishGame.streak, chances:__game.fishGame.chances, needed:__game.fishGame.needed})");
  check("咬钩后进入鱼局：需要连续 3 次命中、3 次失误机会", st.streak === 0 && st.chances === 3 && st.needed === 3, JSON.stringify(st));
  let zs = [];
  for (let i = 0; i < 3; i++) {
    st = await ev("(() => { const f=__game.fishGame; f.marker=(f.zoneStart+f.zoneEnd)/2; return {z:f.zoneStart}; })()");
    zs.push(st.z);
    await clickView(160, 80);
    await sleep(120);
    if (i < 2) {
      const n = await ev("({status:__game.fishGame&&__game.fishGame.status, streak:__game.fishGame&&__game.fishGame.streak, z:__game.fishGame&&__game.fishGame.zoneStart, mode:__game.mode})");
      check(`第 ${i + 1} 次命中：连击 ${i + 1}/3 且绿区换位`, n.mode === "fishing" && n.streak === i + 1 && Math.abs(n.z - zs[i]) >= 0.06, JSON.stringify(n));
    }
  }
  await waitFor("__game.mode === 'play'", 2500, "第三次命中后钓上鱼");
  st = await ev("({caught:__game.save.bag.some(x=>x&&x.id.startsWith('fish_')), coll:Object.keys(__game.save.collection).filter(k=>k.startsWith('fish_')&&__game.save.collection[k]>0).length, mode:__game.mode})");
  check("连续第 3 次命中才收鱼，鱼进入背包与图鉴", st.caught && st.coll >= 1 && st.mode === "play", JSON.stringify(st));
  await dismissDialogs();
  await ev("(() => { const s=__game.save; for(const x of s.bag) if(x&&x.id==='bait') x.n=0; s.bag=s.bag.map(x=>x&&x.n<=0&&x.id==='bait'?null:x); __game.startFishing(); })()");
  st = await ev("({mode:__game.mode, toast:__game.toast&&__game.toast.text})");
  check("没有鱼饵时不能抛竿", st.mode === "play" && /鱼饵用完/.test(st.toast || ""), JSON.stringify(st));

  // -------- 10b. 种苗铺：买鱼饵 / 用 2 份作物加工 5 个鱼饵 --------
  await navigate(URL + "?dev=shop", "__game && __game.mode === 'shop'", "种苗铺直达");
  st = await ev("({buy:__game.shopList.findIndex(x=>x.id==='bait5'), craft:__game.shopList.findIndex(x=>x.id==='craft_bait'), count:__game.shopList.filter(x=>x.id==='bait5'||x.id==='craft_bait').length})");
  check("种苗铺货架上架鱼饵购买项和作物加工项", st.buy >= 0 && st.craft >= 0 && st.count === 2, JSON.stringify(st));
  await ev(`__game.shopIdx=${st.buy}; __game.shopScroll=Math.max(0,Math.min(__game.shopList.length-6,__game.shopIdx-2));`);
  let krow = (await ev("__game.shopIdx - __game.shopScroll"));
  await clickView(160, 29 + krow * 17 + 8);
  st = await ev("({qty:!!__game.qty, cur:__game.qty&&__game.qty.cur, max:__game.qty&&__game.qty.max, title:__game.qty&&__game.qty.title, money:__game.save.money,bait:__game.save.bag.filter(x=>x&&x.id==='bait').reduce((a,x)=>a+x.n,0)})");
  check("点击购买鱼饵先弹份数选择（默认 1 份、上限 99），未扣钱", st.qty && st.cur === 1 && st.max === 99 && /青穗鱼饵/.test(st.title || "") && st.money === 1280 && st.bait === 10, JSON.stringify(st));
  await shot("09_qty_shop");
  // 点「+1」两次选 3 份，再点「-10」不会变成负数；确认后按 3 份扣钱
  await qtyBtn(3); await qtyBtn(3);
  st = await ev("({cur:__game.qty&&__game.qty.cur})");
  check("份数选择：点两次「+1」变成 3 份", st.cur === 3, JSON.stringify(st));
  await qtyBtn(0); // -10 夹回下限 1
  st = await ev("({cur:__game.qty&&__game.qty.cur})");
  check("份数选择：「-10」不会低于 1 份", st.cur === 1, JSON.stringify(st));
  await qtyBtn(4); // +10 → 11
  await qtyBtn(1); await qtyBtn(1); // -1 ×2 → 9
  st = await ev("({cur:__game.qty&&__game.qty.cur})");
  check("份数选择：「+10」「-1」组合可调到 9 份", st.cur === 9, JSON.stringify(st));
  await qtyBtn(0); // -10 → clamp 1? 9-10=-1 → 1
  await qtyBtn(3); await qtyBtn(3); // 3 份
  await qtyConfirm();
  st = await ev("({qty:!!__game.qty, money:__game.save.money,bait:__game.save.bag.filter(x=>x&&x.id==='bait').reduce((a,x)=>a+x.n,0)})");
  check("确认买 3 份「青穗鱼饵×5」：扣 90G（1280→1190），鱼饵 10→25", !st.qty && st.money === 1190 && st.bait === 25, JSON.stringify(st));
  await ev("__game.save.bag[8]={id:'crop_turnip',n:2};");
  await ev("__game.shopIdx = __game.shopList.findIndex(x=>x.id==='craft_bait'); __game.shopScroll=Math.max(0,Math.min(__game.shopList.length-6,__game.shopIdx-2));");
  krow = (await ev("__game.shopIdx - __game.shopScroll"));
  await clickView(160, 29 + krow * 17 + 8);
  await confirmView();
  st = await ev("({crop:__game.save.bag[8],bait:__game.save.bag.filter(x=>x&&x.id==='bait').reduce((a,x)=>a+x.n,0),money:__game.save.money})");
  check("确认加工项：消耗 2 份作物，换到 5 个鱼饵（不扣钱）", st.crop === null && st.bait === 30 && st.money === 1190, JSON.stringify(st));
  await shot("09a_shop_bait");

  // -------- 10c. v0.10.0 菜单滚动：电脑滚轮翻看（商店 / 名册 / 图鉴 / 料理） --------
  await ev("__game.shopIdx = 0; __game.shopScroll = 0;");
  await wheelView(160, 80, 100);
  st = await ev("({scroll:__game.shopScroll, idx:__game.shopIdx, dlg:!!__game.dialog, mode:__game.mode})");
  check("商店货架：鼠标滚轮向下翻看列表（选中项不变、不误弹确认框）", st.scroll === 1 && st.idx === 0 && !st.dlg && st.mode === "shop", JSON.stringify(st));
  await wheelView(160, 80, -100);
  st = await ev("({scroll:__game.shopScroll})");
  check("商店货架：鼠标滚轮向上滚回开头", st.scroll === 0, JSON.stringify(st));
  await navigate(URL + "?dev=roster", "__game && __game.mode === 'npcs'", "名册直达");
  await wheelView(60, 80, 100); await wheelView(60, 80, 100);
  st = await ev("({scroll:__game.npcScroll, idx:__game.npcIdx})");
  check("镇民名册：鼠标滚轮向下翻看（视图滚动、选中不变）", st.scroll === 2 && st.idx === 0, JSON.stringify(st));
  await clickView(60, 33 + 2 * 17 + 4);
  st = await ev("({idx:__game.npcIdx, scroll:__game.npcScroll})");
  check("镇民名册：滚动后点击可见行 → 选中 scroll+行号 的村民", st.idx === 4 && st.scroll === 2, JSON.stringify(st));
  await navigate(URL + "?dev=book", "__game && __game.mode === 'book'", "图鉴直达");
  await wheelView(60, 90, 100);
  st = await ev("({scroll:__game.bookScroll, idx:__game.bookIdx})");
  check("收藏图鉴：鼠标滚轮向下翻看列表", st.scroll === 1 && st.idx === 0, JSON.stringify(st));
  await navigate(URL + "?dev=cook", "__game && __game.mode === 'cook'", "料理直达");
  await wheelView(160, 80, 100);
  st = await ev("({scroll:__game.cookScroll, idx:__game.cookIdx})");
  check("料理菜单：鼠标滚轮向下翻看列表", st.scroll === 1 && st.idx === 0, JSON.stringify(st));

  // -------- 11. 矿洞地面截图（泥土 / 沙土专用图块） --------
  await navigate(URL + "?dev=springmine", "__game && __game.mode === 'play' && __game.save.map === 'springmine:1'", "矿洞直达");
  await dismissDialogs();
  st = await ev("__maps.getMap('springmine:1').def.tiles[1][1]");
  check("矿洞第一层内部地面为专用泥土图块 m", st === "m", String(st));
  await shot("09_mine_floor");

  // -------- 12. 手机端：触控开启、按钮可见、直接触屏点选 --------
  await send("Emulation.setDeviceMetricsOverride", { width: 820, height: 390, deviceScaleFactor: 1, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await navigate(URL + "?dev=farm", "window.__game && __game.mode === 'play'", "手机尺寸载入");
  await dismissDialogs();
  st = await ev("({touch:__game.touchEnabled(), cls:document.body.classList.contains('touch'), disp:getComputedStyle(document.getElementById('touch')).display, a:__game.confirmLabel(), b:__game.backLabel(), sw:__game.switchLabel()})");
  check("手机端显示虚拟按键，并按 A/B/点物品格来给指引（取消「换」键）", st.touch && st.cls && st.disp !== "none" && st.a === "A" && st.b === "B" && st.sw === "点物品格", JSON.stringify(st));
  await ev("__game.openMenu()");
  await sleep(100);
  await tapView(160, 38); // 手机直接点「道具栏」
  check("手机可直接触屏点击菜单项（无需方向键逐项选）", (await ev("__game.mode")) === "bag");
  await ev("__game.save.bag[8] = {id:'crop_turnip', n:4}");
  await touchDragView(88.5, 66.5, 25.5, 45.5);
  st = await ev("({a:__game.save.bag[0]&&__game.save.bag[0].id,b:__game.save.bag[8]&&__game.save.bag[8].id})");
  check("手机手指滑动背包物品可整理位置", st.a === "crop_turnip" && st.b === "tool_hoe", JSON.stringify(st));
  await shot("10_mobile_bag");
  st = await ev("({touchDisp:getComputedStyle(document.getElementById('touch')).display, backDisp:getComputedStyle(document.getElementById('mobileBack')).display})");
  check("手机整屏菜单隐藏虚拟按键、显示不挡内容的「返回」按钮", st.touchDisp === "none" && st.backDisp !== "none", JSON.stringify(st));
  // 点击专用「返回」按钮离开背包
  await clickSelector("#mobileBack");
  await sleep(160);
  check("手机端「返回」按钮可回到场景，虚拟按键重新出现", (await ev("__game.mode")) === "play" && (await ev("getComputedStyle(document.getElementById('touch')).display")) !== "none");
  await shot("11_mobile_world");
  // v0.10.0：虚拟按键重做（十字方向键 + A/B，无「换」键，尺寸放大）
  st = await ev(`(() => { const btns=[...document.querySelectorAll('#touch .tbtn')].map(e=>e.dataset.btn);
    const q=(s)=>document.querySelector(s).getBoundingClientRect();
    return { btns, hasC: !!document.querySelector('#touch [data-btn="c"]'), aW:q('.btn-a').width, bW:q('.btn-b').width, dpadW:q('#dpad').width, dpadDisp:getComputedStyle(document.querySelector('#dpad')).display }; })()`);
  check("v0.10.0 手机虚拟键：十字方向键 + A/B + 菜单键，取消「换」键", JSON.stringify(st.btns) === JSON.stringify(["up","left","right","down","b","a","menu"]) && !st.hasC && st.dpadDisp === "grid", JSON.stringify(st));
  check("v0.10.0 虚拟键放大：A 比 B 大，十字键宽度 ≥ 150（390 高缩放后）", st.aW > st.bW && st.aW >= 72 && st.dpadW >= 150, JSON.stringify(st));
  // 手机端触屏滑动翻看：种苗铺货架（滑动只翻看，不弹确认框；点按才弹）
  await navigate(URL + "?dev=shop", "__game && __game.mode === 'shop'", "手机种苗铺");
  await touchDragView(160, 108, 160, 44);
  st = await ev("({scroll:__game.shopScroll, idx:__game.shopIdx, dlg:!!__game.dialog, mode:__game.mode})");
  check("种苗铺货架：手指上滑翻看列表（不弹购买确认框）", st.scroll >= 2 && st.idx === 0 && !st.dlg && st.mode === "shop", JSON.stringify(st));
  const scNow = st.scroll;
  await tapView(160, 29 + 8);
  st = await ev("({qty: !!__game.qty, title: __game.qty && __game.qty.title, scroll:__game.shopScroll, mode:__game.mode, want: __game.shopList[__game.shopIdx].name})");
  check("种苗铺货架：滑动后点按某行 → 选中 scroll+行号 的种子并弹份数选择", !!st.qty && st.title.includes(st.want) && st.scroll === scNow && st.mode === "shop", JSON.stringify(st));
  // 手机点「取消」关掉份数选择
  await tapView(await ev("(() => { const r=__game.qtyLayout().btns[6]; return r.x+r.w/2; })()"), await ev("(() => { const r=__game.qtyLayout().btns[6]; return r.y+r.h/2; })()"));
  st = await ev("({qty:!!__game.qty, mode:__game.mode})");
  check("份数选择：点「取消」关闭浮层回到货架", !st.qty && st.mode === "shop", JSON.stringify(st));
  // 镇民名册滑动
  await navigate(URL + "?dev=roster", "__game && __game.mode === 'npcs'", "手机名册");
  await touchDragView(70, 112, 70, 44);
  st = await ev("({scroll:__game.npcScroll, idx:__game.npcIdx, mode:__game.mode})");
  check("镇民名册：手指上滑翻看名单", st.scroll >= 2 && st.idx === 0 && st.mode === "npcs", JSON.stringify(st));
  // 收藏图鉴滑动
  await navigate(URL + "?dev=book", "__game && __game.mode === 'book'", "手机图鉴");
  await touchDragView(70, 120, 70, 56);
  st = await ev("({scroll:__game.bookScroll, idx:__game.bookIdx, mode:__game.mode})");
  check("收藏图鉴：手指上滑翻看条目", st.scroll >= 2 && st.idx === 0, JSON.stringify(st));
  // 手机背包：料理「吃掉」按钮
  await navigate(URL + "?dev=farm", "__game && __game.mode === 'play'", "手机背包料理");
  await ev(`(() => { const g=__game, s=g.save; g.dialog=null; s.bag[6]={id:'dish_turnip_soup', n:1}; g.mode='bag'; g.bagSel=6; g.bagDrag=null; s.stamina=10; })()`);
  await sleep(140);
  st = await ev("__game.eatBtnRect()");
  await tapView(16 + 39, 124 + 9);
  st = await ev("({sta:__game.save.stamina, dish:__game.save.bag[6], mode:__game.mode})");
  check("手机背包：选中料理可直接点「吃掉」按钮回体力（不再依赖「换」键）", st.sta > 10 && st.dish === null && st.mode === "bag", JSON.stringify(st));
  await ev("__game.mode='play'");

  // -------- 13. M6：挥动工具 / 待机动作 / 镇民行走帧 / 对话立绘 / BGM 扩曲 --------
  await send("Emulation.clearDeviceMetricsOverride");
  await send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await navigate(URL + "?dev=farm", "window.__game && __game.mode === 'play' && __game.save.map === 'farm'", "农场直达(M6)");
  await dismissDialogs();
  // 13.1 锄地触发工具挥动：工具记录为锄头，挥动期间时钟暂停；playerFrame 三帧序列
  st = await ev(`(() => { const g = __game, s = g.save; g.dialog = null; g.toast = null; g.mode = 'play'; g.fade.phase = 'none'; g.warpLock = 0; g.swing = null;
    s.x = 88; s.y = 204; s.dir = 'down'; s.held = 0; delete s.farm.debris['5,13']; delete s.farm.tiles['5,13']; g.clockAcc = 0;
    g.fieldAction(5 * 16 + 8, 13 * 16 + 8);
    const sw = g.swing; const tile = !!s.farm.tiles['5,13']; const c0 = g.clockAcc;
    g.updatePlay(0.05); const c1 = g.clockAcc; // 挥动中：走时应暂停
    const names = []; if (sw) { sw.dur = 0.36; for (const t of [0.01, 0.13, 0.26]) { sw.t = t; names.push(g.playerFrame().name); } }
    g.swing = null; g.updatePlay(0.05); const c2 = g.clockAcc; // 结束后恢复走时
    return { tool: sw && sw.tool, dur: sw && sw.dur, tile, pause: c1 === c0 && c1 === 0, resume: Math.abs(c2 - 0.05) < 1e-6, names };
  })()`);
  check("M6 挥动工具：锄地开始锄头挥动，期间时钟暂停，结束恢复走时", st.tool === "tool_hoe" && st.dur === 0.36 && st.tile && st.pause && st.resume, JSON.stringify(st));
  check("M6 挥动工具：playerFrame 依次输出 sw0→sw1→sw2 三帧", JSON.stringify(st.names) === JSON.stringify(["p_down_sw0", "p_down_sw1", "p_down_sw2"]), JSON.stringify(st.names));
  // 移动可打断挥动
  st = await ev(`(() => { const g = __game, s = g.save; s.x = 74; s.y = 150; s.dir = 'down'; g.swing = { tool: 'tool_hoe', t: 0, dur: 1 };
    g.inp.press('down'); g.updatePlay(0.02); g.inp.release('down');
    return { swing: g.swing, y: s.y };
  })()`);
  check("M6 挥动工具：移动输入可立即打断挥动（保持跟手）", st.swing === null && st.y > 150, JSON.stringify(st));
  // 13.2 待机：呼吸起伏 + 眨眼帧
  st = await ev(`(() => { const g = __game, s = g.save; g.moving = false; g.swing = null; s.x = 0; s.y = 0; s.dir = 'down';
    g.t = 0.01; const a = g.playerFrame();
    g.t = 1.0; const b = g.playerFrame();
    g.t = 2.0; const c = g.playerFrame();
    s.dir = 'left'; g.t = 0.01; const d = g.playerFrame();
    g.t = 1.0; const e = g.playerFrame();
    return { a, b, c, d, e };
  })()`);
  check("M6 待机动作：朝下/朝左不定时眨眼帧 + 呼吸 1px 起伏", st.a.name === "p_down_blink" && st.b.name === "p_down_0" && st.b.bob === 0 && st.c.bob === 1 && st.d.name === "p_left_blink" && st.d.flip === true && st.e.name === "p_left_0", JSON.stringify(st));
  // 13.3 镇民行走帧：找到此刻镇上有村民正在走路 → 方向/帧名合法，侧向朝左镜像
  st = await ev(`(() => { const g = __game, s = g.save; let hit = null;
    for (let m = 0; m < 1100 && !hit; m += 5) { s.minutes = m; const n = g.mapNpcs('town').find((x) => x.moving); if (n) hit = { m, id: n.id, x: n.x, y: n.y, dir: n.dir, spr: n.spr, moving: n.moving }; }
    if (!hit) return null;
    s.map = 'town'; s.x = hit.x + 18; s.y = hit.y + 6; s.dir = 'up'; g.updateCamera(true);
    // 直接用 atlas.has 抽检三向帧存在
    const probe = (k) => g.g.has(hit.spr + k);
    return { hit, hasU: probe('_u0') && probe('_u1') && probe('_u2'), hasS: probe('_s0') && probe('_s1') && probe('_s2'), hasD: probe('_d1') && probe('_d2') };
  })()`);
  check("M6 镇民行走帧：镇上行走中的镇民带 moving/朝向，三向 3 帧齐全", !!st && st.hit.moving && st.hasU && st.hasS && st.hasD, JSON.stringify(st && st.hit));
  if (st) await shot("12_m6_npc_walk");
  // 13.4 对话立绘：全镇民 26×26 立绘接入对话（抽一位镇民交谈）
  st = await ev(`(() => { const g = __game, s = g.save; g.dialog = null; s.held = -1; s.minutes = 240; s.day = 1; s.season = 0; s.weather = 'sunny';
    const spots = [['store', 'ahe'], ['clinic', 'su'], ['town', 'xu']];
    for (const [map, id] of spots) { s.map = map; const n = g.mapNpcs(map).find((x) => x.id === id); if (!n) continue;
      s.x = n.x; s.y = n.y + 10; s.dir = 'up'; g.updateCamera(true); g.interactNpc(n);
      if (g.dialog) { g.dialog.shown = 999; return { id, dlg: true, portrait: g.dialog.portrait, has: g.g.has(g.dialog.portrait || ''), name: g.dialog.name, w: g.g.sprW(g.dialog.portrait || '') }; }
    }
    return { id: null };
  })()`);
  check("M6 对话立绘：与镇民交谈弹出带 26×26 立绘的对话框", st.dlg === true && st.portrait === "portrait_" + st.id && st.has && st.w === 26, JSON.stringify(st));
  await sleep(120);
  await shot("13_m6_portrait");
  await ev("__game.dialog = null");
  // 13.5 挥动中画面（定格在中间帧便于截图核对）
  await ev(`(() => { const g = __game, s = g.save; g.dialog = null; g.toast = null; s.map = 'farm'; s.minutes = 260; s.x = 74; s.y = 140; s.dir = 'down'; g.updateCamera(true); g.swing = { tool: 'tool_hoe', t: 50, dur: 100 }; })()`);
  await sleep(180);
  await shot("11_m6_swing_mid");
  await ev("__game.swing = null");
  // 13.6 BGM 扩曲：9 首曲目切歌均能排程；按地图/天气/夜晚/节日自动选曲
  st = await ev(`(async () => { const g = __game, a = g.audio; a.resume(); await new Promise((r) => setTimeout(r, 180));
    const names = ['farm', 'town', 'house', 'beach', 'valley', 'mine', 'night', 'rain', 'festival']; const res = {};
    for (const n of names) { try { a.playBgm(n); a.update(); res[n] = a.bgmName === n && a.timer !== null && !!a.bus; } catch (e) { res[n] = 'ERR ' + e.message; } }
    const s = g.save; const picks = {};
    s.map = 'farm'; s.minutes = 240; s.weather = 'sunny'; g.syncBgm(); picks.farm = a.bgmName;
    s.minutes = 760; g.syncBgm(); picks.night = a.bgmName;
    s.minutes = 240; s.weather = 'rain'; g.syncBgm(); picks.rain = a.bgmName;
    s.weather = 'sunny'; s.map = 'house'; g.syncBgm(); picks.house = a.bgmName;
    s.map = 'beach'; g.syncBgm(); picks.beach = a.bgmName;
    s.map = 'valley'; g.syncBgm(); picks.valley = a.bgmName;
    s.map = 'springmine:1'; g.syncBgm(); picks.mine = a.bgmName;
    s.map = 'farm'; g.syncBgm(); picks.backFarm = a.bgmName;
    return { state: a.ctx && a.ctx.state, res, picks };
  })()`);
  const bgmTracksOk = Object.values(st.res).every((v) => v === true);
  const bgmPicksOk = st.picks.farm === "farm" && st.picks.night === "night" && st.picks.rain === "rain" && st.picks.house === "house" && st.picks.beach === "beach" && st.picks.valley === "valley" && st.picks.mine === "mine" && st.picks.backFarm === "farm";
  check("M6 BGM 扩曲：9 首曲目（含山谷/夜/雨雪/节日）切歌排程正常、旧总线已换", bgmTracksOk && st.state === "running", JSON.stringify(st.res) + " state=" + st.state);
  check("M6 BGM 选曲：农场/入夜/雨雪/室内/海边/山谷/矿洞自动切换", bgmPicksOk, JSON.stringify(st.picks));

} catch (e) {
  console.error("E2E v0.7 异常:", e && e.stack || e);
  results.push({ name: "E2E v0.7 未捕获异常", ok: false, detail: String(e && e.message || e) });
  try { await shot("zz_v07_error"); } catch { /* ignore */ }
} finally {
  try { await send("Browser.close"); } catch { /* ignore */ }
  try { ws && ws.close(); } catch { /* ignore */ }
  try { chrome.kill(); server.kill(); } catch { /* ignore */ }
  const fail = results.filter((r) => !r.ok);
  console.log(`\n[e2e_v07] ${results.length - fail.length}/${results.length} 通过`);
  console.log("截图目录：" + shots);
  process.exit(fail.length ? 1 : 0);
}
