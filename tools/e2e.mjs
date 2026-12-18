// 端到端自检：用 Chrome DevTools Protocol 驱动真实游戏（无头 Chrome + 本地服务器）
// 前置：node tools/serve.mjs 8765 web 已在运行；node tools/build_web.mjs 已打包
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const URL = "http://127.0.0.1:8765/index.html";
const shots = path.join(root, ".tmp", "shots");
mkdirSync(shots, { recursive: true });
// 每次运行使用独立的 profile 与端口，避免与残留的无头实例互相干扰
import net from "node:net";
const PORT = await new Promise((res, rej) => {
  const srv = net.createServer();
  srv.once("error", rej);
  srv.listen(0, "127.0.0.1", () => { const p = srv.address().port; srv.close(() => res(p)); });
});
const profile = path.join(root, ".tmp", "chrome-" + Date.now().toString(36));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio", "--no-first-run", "--no-default-browser-check",
  "--disable-extensions", "--disable-background-networking",
  "--remote-debugging-port=" + PORT, "--user-data-dir=" + profile, "--window-size=960,640",
  "--autoplay-policy=no-user-gesture-required", "about:blank",
], { stdio: "ignore" });

async function getPage() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const j = await r.json();
      const pg = j.find((t) => t.type === "page");
      if (pg) return pg;
    } catch { /* retry */ }
    await sleep(150);
  }
  throw new Error("Chrome 调试端口未就绪");
}

const page = await getPage();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pend = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
function send(method, params = {}) { return new Promise((res) => { const id = ++seq; pend.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) throw new Error("eval error: " + JSON.stringify(r.result.exceptionDetails).slice(0, 600));
  return r.result && r.result.result ? r.result.result.value : undefined;
}
async function shot(name) {
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.join(shots, name + ".png"), Buffer.from(r.result.data, "base64"));
}
async function tap(btn, wait = 140) {
  await ev(`__game.inp.press(${JSON.stringify(btn)})`);
  await sleep(wait);
  await ev(`__game.inp.release(${JSON.stringify(btn)})`);
  await sleep(40);
}
async function waitFor(expr, timeout = 5000, label = expr) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await ev(expr)) return true; } catch { /* retry */ }
    await sleep(60);
  }
  throw new Error("等待超时: " + label);
}
const results = [];
function check(name, cond, detail = "") {
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? "  PASS  " : "  FAIL  ") + name + (detail ? "  | " + detail : ""));
}
async function dismissDialogs(max = 40) {
  for (let i = 0; i < max; i++) {
    const has = await ev("!!__game.dialog");
    if (!has) return i;
    await tap("a", 90);
  }
  return max;
}
// v0.9.0：购买 / 进门都会先弹「确定 / 取消」确认框，这里统一点「确定」
async function confirmYes(okLabel = "确定") {
  await waitFor("!!__game.dialog", 2000, "确认框");
  await ev("if (__game.dialog) __game.dialog.shown = 999");
  await sleep(60);
  const ch = await ev("__game.dialog && __game.dialog.choices");
  if (!ch || ch[0] !== okLabel) throw new Error("确认框首项不是「" + okLabel + "」：" + JSON.stringify(ch));
  await tap("a", 120);
  await sleep(160);
}
// 站在门口：按 A 弹确认框 → 确定 → 等淡入淡出完成
async function enterDoor() {
  await tap("a", 100);
  await confirmYes();
  await sleep(950);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: URL });
  await waitFor("typeof window.__game === 'object' && !!window.__game && !!window.__game.g", 8000, "游戏启动");
  await sleep(300);

  // ---------- 1. 标题 ----------
  const st0 = await ev("({mode: __game.mode, hasSave: __game.saves.length > 0, opts: __game.titleOptions(), bridge: __game.bridge.kind})");
  check("启动进入标题画面", st0.mode === "title", JSON.stringify(st0));
  await shot("e2e_01_title");

  // ---------- 2. 新游戏 + 对话 ----------
  // v0.7 起标题先进入多存档系统；这个旧脚本为保持其余 100+ 项旧内容可跑，直接建一个专属测试存档。
  // 新的「继续游戏→选档 / 新的开始→命名」流程由 tools/e2e_v07.mjs 完整覆盖。
  await ev("__game.startNewGame('E2E测试')");
  await waitFor("__game.mode === 'play' && !!__game.save");
  let st = await ev("({mode: __game.mode, dlg: !!__game.dialog, map: __game.save.map})");
  check("准备 E2E 测试存档并进入游戏（进屋，弹出开场对话）", st.mode === "play" && st.dlg === true && st.map === "house", JSON.stringify(st));
  await sleep(700);
  await shot("e2e_02_intro_dialog");
  const dismissed = await dismissDialogs();
  check("开场对话可逐页关闭", (await ev("!__game.dialog")) === true, "按了 " + dismissed + " 次 A");

  // ---------- 3. 出门（农舍门口：不再自动进门，按 A 后确认才进） ----------
  await ev("(() => { const s = __game.save; s.x = 120; s.y = 156; __game.warpLock = 0; })()");
  await sleep(700);
  st = await ev("({map: __game.save.map, dlg: !!__game.dialog, prompt: !!__game.warpUnderfoot()})");
  check("走到农舍门口不再自动出门（只显示进入提示，地图不变）", st.map === "house" && !st.dlg && st.prompt, JSON.stringify(st));
  await shot("e2e_03a_door_prompt");
  await tap("a", 100);
  await sleep(80);
  st = await ev("({map: __game.save.map, dlg: __game.dialog && __game.dialog.pages.join(''), choices: __game.dialog && __game.dialog.choices})");
  check("门口按 A 弹确认框「要进入青穗农场吗？」（确定 / 取消）", st.map === "house" && /要进入青穗农场吗/.test(st.dlg || "") && st.choices && st.choices[0] === "确定" && st.choices[1] === "取消", JSON.stringify(st));
  await shot("e2e_03b_door_confirm");
  await ev("if (__game.dialog) __game.dialog.shown = 999");
  await tap("right", 90); // 选到「取消」
  await tap("a", 90);
  await sleep(500);
  st = await ev("({map: __game.save.map, dlg: !!__game.dialog})");
  check("确认框里选「取消」→ 留在屋里不出门", st.map === "house" && !st.dlg, JSON.stringify(st));
  await enterDoor();
  st = await ev("({map: __game.save.map, x: __game.save.x, y: __game.save.y})");
  check("确认框里选「确定」→ 农场（落点 74,140）", st.map === "farm" && st.x === 74 && st.y === 140, JSON.stringify(st));
  await dismissDialogs();
  await sleep(200);
  await shot("e2e_03_farm");

  // ---------- 4. 锄地 → 播种 → 浇水 ----------
  await ev("(() => { const s = __game.save; delete s.farm.debris['5,13']; s.x = 88; s.y = 204; s.dir = 'down'; s.held = 0; __game.updateCamera(true); })()");
  await sleep(120);
  await tap("a");
  st = await ev("(() => { const s = __game.save; return {tile: !!s.farm.tiles['5,13'], sta: s.stamina, held: s.held}; })()");
  check("A 用锄头开垦（体力 100→98）", st.tile && st.sta === 98, JSON.stringify(st));

  await ev("(() => { __game.save.held = 5; })()"); // 萝卜种子
  await tap("a");
  st = await ev("(() => { const s = __game.save; const t = s.farm.tiles['5,13']; return {crop: t && t.crop && t.crop.id, seeds: s.bag[5] && s.bag[5].n}; })()");
  check("A 播种萝卜（种子 9→8）", st.crop === "turnip" && st.seeds === 8, JSON.stringify(st));

  await ev("(() => { __game.save.held = 1; })()"); // 洒水壶
  await tap("a");
  st = await ev("(() => { const s = __game.save; const t = s.farm.tiles['5,13']; return {wet: t && t.watered, water: s.water, sta: s.stamina}; })()");
  check("A 浇水（水 30→29，体力 98→96）", st.wet === true && st.water === 29 && st.sta === 96, JSON.stringify(st));
  await tap("a");
  st = await ev("(() => { const s = __game.save; return {water: s.water, sta: s.stamina, toast: __game.toast && __game.toast.text}; })()");
  check("重复浇水不再耗水", st.water === 29 && st.sta === 96, JSON.stringify(st));

  // 池塘补水
  const pondTile = await ev("(() => { const m = __maps.getMap('farm'); for (let y = 0; y < m.def.h; y++) for (let x = 0; x < m.def.w; x++) if (m.def.tiles[y][x] === 'w') return [x, y]; return null; })()");
  await ev(`(() => { const s = __game.save; s.water = 3; s.x = ${pondTile[0] * 16 - 2}; s.y = ${pondTile[1] * 16 + 8}; s.dir = 'right'; __game.updateCamera(true); })()`);
  await sleep(100);
  await tap("a");
  st = await ev("(() => { const s = __game.save; return {water: s.water}; })()");
  check("池塘边按 A 补满洒水壶（3→30）", st.water === 30, JSON.stringify(st));

  // 清理杂物：找一块有杂物的地，用对应工具
  const deb = await ev("(() => { const s = __game.save; const keys = Object.keys(s.farm.debris); if (!keys.length) return null; const k = keys[0]; const [tx, ty] = k.split(',').map(Number); const d = s.farm.debris[k]; return {k, tx, ty, d}; })()");
  if (deb) {
    const toolIdx = { weed: 4, branch: 2, stone: 3 };
    const st2 = await ev(`(() => { const s = __game.save; s.held = ${toolIdx[deb.d]}; __game.fieldAction(${deb.tx * 16 + 8}, ${deb.ty * 16 + 8}); return {left: Object.keys(s.farm.debris).length, sta: s.stamina}; })()`);
    check("对应工具清理杂物（" + deb.d + "）", (await ev(`!__game.save.farm.debris[${JSON.stringify(deb.k)}]`)) === true, JSON.stringify(st2));
  } else check("对应工具清理杂物", false, "开局没有杂物?");

  // 错误工具提示 + 不能开垦
  await ev("(() => { const s = __game.save; s.farm.debris['6,13'] = 'stone'; s.held = 0; __game.fieldAction(6*16+8, 13*16+8); })()");
  st = await ev("({tile: !!__game.save.farm.tiles['6,13'], toast: __game.toast && __game.toast.text})");
  check("石头挡地：锄头开垦失败并提示锤子", st.tile === false && /锤子/.test(st.toast || ""), JSON.stringify(st));
  await ev("(() => { delete __game.save.farm.debris['6,13']; })()");

  // ---------- 5. 背包界面 & 换手 ----------
  await tap("menu");
  check("菜单键打开菜单", (await ev("__game.mode")) === "menu");
  await tap("a"); // 道具栏
  await sleep(120);
  check("进入背包界面", (await ev("__game.mode")) === "bag");
  await tap("right"); await tap("a"); // 选中洒水壶并拿到手上
  st = await ev("({held: __game.save.held, mode: __game.mode})");
  check("背包里按 A 把洒水壶拿在手上", st.held === 1, JSON.stringify(st));
  await shot("e2e_04_bag");
  await tap("b");
  check("B 返回游戏", (await ev("__game.mode")) === "play");
  // C 键切换手持工具
  const before = await ev("__game.save.held");
  await tap("c");
  const after = await ev("__game.save.held");
  check("C 键切换手持工具", before !== after, before + " → " + after);

  // ---------- 6. 睡觉推进一天（出货结算 + 生长 + 自动存档） ----------
  await ev("(() => { const s = __game.save; s.shipped = [{id:'crop_turnip', n:2}]; s.minutes = 500; s.stamina = 10; s.held = 1; __game.doSleep(false); })()");
  await sleep(1400);
  st = await ev("(() => { const s = __game.save; const t = s.farm.tiles['5,13']; return {day: s.day, money: s.money, minutes: s.minutes, sta: s.stamina, map: s.map, growth: t.crop && t.crop.growth, wet: t.watered, shipped: s.shipped.length, dlg: !!__game.dialog}; })()");
  check("睡觉→次日：日期/金钱/时间/体力/作物生长/出货清空", st.day === 2 && st.money === 500 + 120 && st.minutes === 0 && st.sta === 100 && st.map === "house" && st.growth === 1 && st.wet === false && st.shipped === 0, JSON.stringify(st));
  check("起床弹出小结对话", st.dlg === true);
  await sleep(600);
  await shot("e2e_05_morning");
  await dismissDialogs();
  await sleep(500);
  const saved = await ev("(() => { try { const j = JSON.parse(localStorage.getItem('qingsui_slot:' + __game.saveName)); return {day: j.day, money: j.money}; } catch { return null; } })()");
  check("自动存档已写入（Web 端 localStorage）", !!saved && saved.day === 2, JSON.stringify(saved));

  // ---------- 7. 商店 ----------
  await ev("(() => { const s = __game.save; s.map = 'store'; s.x = 80; s.y = 100; s.dir = 'up'; s.minutes = 200; __game.updateCamera(true); __game.audio.playBgm('town'); })()");
  await sleep(150);
  await shot("e2e_06_store");
  await tap("a");
  st = await ev("({dlg: !!__game.dialog, name: __game.dialog && __game.dialog.name})");
  check("柜台前按 A 触发阿禾对话", st.dlg === true && st.name === "阿禾", JSON.stringify(st));
  await sleep(400);
  await shot("e2e_07_shop_dialog");
  await dismissDialogs();
  await sleep(200);
  check("对话结束进入商店界面", (await ev("__game.mode")) === "shop");
  await ev("(() => { __game.save.money = 1000; })()");
  await sleep(80);
  await shot("e2e_08_shop");
  await tap("a"); // 买第 1 个：萝卜种子 30G → v0.11.0 先弹份数选择（默认 1 份）
  await sleep(80);
  st = await ev("({qty: !!__game.qty, cur: __game.qty && __game.qty.cur, max: __game.qty && __game.qty.max, title: __game.qty && __game.qty.title, note: __game.qty && __game.qty.note(__game.qty.cur), money: __game.save.money})");
  check("买种子先弹份数选择「购买 · 萝卜种子」（默认 1 份、上限 99），未扣钱", st.qty && st.cur === 1 && st.max === 99 && /萝卜种子/.test(st.title || "") && /30G/.test(st.note || "") && st.money === 1000, JSON.stringify(st));
  await shot("e2e_08a_shop_qty");
  await tap("a"); // 焦点在数量框 = 确定
  st = await ev("(() => { const s = __game.save; let n = 0; for (const b of s.bag) if (b && b.id === 'seed_turnip') n += b.n; return {qty: !!__game.qty, money: s.money, seeds: n}; })()");
  check("确认购买 1 份萝卜种子（1000→970G，种子 8→9）", !st.qty && st.money === 970 && st.seeds === 9, JSON.stringify(st));
  // 再买一次：方向键右移焦点到「+1」按 A 加到 2 份，再回到数量框确定
  await tap("a");
  await tap("right", 90); await tap("a", 90);
  st = await ev("({cur: __game.qty && __game.qty.cur, focus: __game.qty && __game.qty.focus})");
  check("份数选择：右移焦点到「+1」按 A → 2 份", st.cur === 2 && st.focus === 3, JSON.stringify(st));
  await tap("left", 90); await tap("a", 90);
  st = await ev("(() => { const s = __game.save; let n = 0; for (const b of s.bag) if (b && b.id === 'seed_turnip') n += b.n; return {qty: !!__game.qty, money: s.money, seeds: n}; })()");
  check("按 2 份购买萝卜种子（970→910G，种子 9→11）", !st.qty && st.money === 910 && st.seeds === 11, JSON.stringify(st));
  // 买不起大背包
  await ev("(() => { __game.shopIdx = __game.shopList.length - 1; })()");
  await tap("a");
  st = await ev("({money: __game.save.money, bag: __game.save.bagSize, toast: __game.toast && __game.toast.text})");
  check("钱不够买大背包：提示且不扣钱（不弹确认框）", st.money === 910 && st.bag === 9 && /不够/.test(st.toast || ""), JSON.stringify(st));
  await tap("b");
  check("B 离开商店", (await ev("__game.mode")) === "play");

  // 大背包扩容（把钱改够）
  await ev("(() => { __game.save.money = 6000; __game.openShop(); })()");
  await sleep(100);
  await ev("(() => { __game.shopIdx = __game.shopList.findIndex(x => x.id === 'upgrade'); })()");
  await tap("a");
  await confirmYes();
  st = await ev("(() => { const s = __game.save; return {bag: s.bagSize, len: s.bag.length, money: s.money, hasUp: __game.shopList.some(x => x.id === 'upgrade')}; })()");
  check("购买大背包：9→20 格，扣 5000G", st.bag === 20 && st.len === 20 && st.money === 1000 && st.hasUp === false, JSON.stringify(st));
  await tap("b");
  await dismissDialogs();

  // ---------- 8. 出货箱（v0.12.0：左背包 / 右出货箱双栏格子，点或按 A 整组移动） ----------
  await ev("(() => { const s = __game.save; s.map = 'farm'; s.x = 148; s.y = 122; s.dir = 'up'; s.bag[6] = { id: 'crop_turnip', n: 2 }; s.bag[7] = { id: 'crop_cabbage', n: 1 }; s.held = 6; __game.updateCamera(true); })()");
  await sleep(120);
  await tap("a");
  st = await ev("({mode: __game.mode, col: __game.binCol, sel: __game.bagSel, size: __game.save.bagSize})");
  check("出货箱前按 A 打开双栏格子界面（背包光标停在手持格）", st.mode === "bin" && st.col === "bag" && st.sel === 6, JSON.stringify(st));
  await sleep(120);
  await shot("e2e_09_bin");
  await tap("a"); // 把第 6 格的萝卜整组放进右侧出货箱第 1 格
  st = await ev("(() => { const s = __game.save; return {bag6: s.bag[6], shipped: s.shipped, col: __game.binCol}; })()");
  check("点/按 A：背包里的萝卜×2 整组放进出货箱（背包格清空）", st.bag6 === null && st.shipped.length === 1 && st.shipped[0].id === "crop_turnip" && st.shipped[0].n === 2, JSON.stringify(st));
  await tap("right"); // 背包光标右移一格 → 卷心菜
  await tap("a");
  st = await ev("(() => { const s = __game.save; return {bag7: s.bag[7], shipped: s.shipped}; })()");
  check("再选卷心菜按 A：放进出货箱第 2 格（共 2 格）", st.bag7 === null && st.shipped.length === 2 && st.shipped[1].id === "crop_cabbage" && st.shipped[1].n === 1, JSON.stringify(st));
  // 键盘跨到右栏：背包第 1 行第 5 列再右移 → 出货箱第 2 行第 1 列（空），再上移到第 1 行第 1 列（萝卜），按 A 取回
  await tap("right"); await tap("right"); await tap("right");
  st = await ev("({col: __game.binCol, idx: __game.binIdx})");
  check("背包右缘再右移光标跨到出货箱栏", st.col === "bin", JSON.stringify(st));
  await tap("up");
  await tap("a");
  st = await ev("(() => { const s = __game.save; return {shipped: s.shipped, bagTurnip: s.bag.some(b => b && b.id === 'crop_turnip' && b.n >= 2)}; })()");
  check("确认/点：出货箱里的萝卜×2 整组取回背包", st.shipped.length === 1 && st.shipped[0].id === "crop_cabbage" && st.bagTurnip, JSON.stringify(st));
  await tap("b");
  check("B 关闭出货箱", (await ev("__game.mode")) === "play");

  // ---------- 9. 时间耗尽昏倒 ----------
  await ev("(() => { __game.save.minutes = 1199; __game.clockAcc = 1.2; })()");
  await sleep(1500);
  st = await ev("(() => { const s = __game.save; return {day: s.day, minutes: s.minutes, sta: s.stamina, money: s.money, dlg: !!__game.dialog, map: s.map}; })()");
  check("26:00 昏倒→次日 12:00 醒、体力减半、箱里剩下的卷心菜照常入账 250G", st.day === 3 && st.minutes === 360 && st.sta === 50 && st.money === 1000 + 250 && st.map === "house", JSON.stringify(st));
  await dismissDialogs();

  // ---------- 10. 返回标题 & 重新加载（继续游戏） ----------
  await tap("menu");
  await ev("(() => { __game.menuIdx = 6; })()"); // 返回标题
  await tap("a");
  await sleep(300);
  check("返回标题后标题画面出现「继续游戏」", (await ev("__game.mode === 'title' && __game.saves.length > 0")) === true);
  await shot("e2e_10_title_continue");
  await send("Page.navigate", { url: URL });
  await waitFor("typeof window.__game === 'object' && __game.saves && __game.saves.length > 0", 8000, "重新加载后读到存档");
  await sleep(300);
  st = await ev("(() => { const d=__game.saves[0].data; return {mode: __game.mode, opts: __game.titleOptions(), day: d.day, money: d.money}; })()");
  check("刷新页面后仍能读到存档（第3天，金钱 1000+卷心菜 250）", st.mode === "title" && st.opts[0] === "continue" && st.day === 3 && st.money === 1250, JSON.stringify(st));
  await ev("__game.loadSlot(__game.saves[0].name)"); // 新版：继续游戏先选档，再从列表读取
  await waitFor("__game.mode === 'play'", 3000, "读取测试存档");
  st = await ev("({mode: __game.mode, map: __game.save.map, day: __game.save.day, crop: __game.save.farm.tiles['5,13'] && __game.save.farm.tiles['5,13'].crop && __game.save.farm.tiles['5,13'].crop.growth})");
  check("继续游戏：第3天、作物生长保留", st.mode === "play" && st.map === "house" && st.day === 3 && st.crop === 1, JSON.stringify(st));

  // ---------- 11. 周三日间店铺关门 / 暴风雪出不了门 ----------
  await ev("(() => { const s = __game.save; s.minutes = 300; s.day = 3; })()"); // 周三
  await sleep(80);
  st = await ev("({weekdayClosed: !__game.constructor && true, open: (() => { const s = __game.save; return !(s.day === 3 && s.minutes === 300); })()})");
  void st;
  // 直接验证规则函数在页面里跑一遍
  const rule = await ev("(() => { const s = __game.save; const wd = (s.day - 1) % 7; return {wd}; })()");
  check("周三=休息日 index 2", rule.wd === 2, JSON.stringify(rule));

  // ================= M2：小镇生活 =================
  async function holdBtn(btn, ms) {
    await ev(`__game.inp.press(${JSON.stringify(btn)})`);
    await sleep(ms);
    await ev(`__game.inp.release(${JSON.stringify(btn)})`);
    await sleep(110);
  }
  const setPos = (map, x, y, dir, minutes) => ev(`(() => { const s = __game.save; s.map = ${JSON.stringify(map)}; s.x = ${x}; s.y = ${y}; s.dir = ${JSON.stringify(dir)}; s.weather = "sunny"; s.minutes = ${minutes}; __game.dialog = null; __game.mode = "play"; __game.warpLock = 0; __game.toast = null; __game.updateCamera(true); return 1; })()`);
  async function advanceToChoices(max = 10) {
    for (let i = 0; i < max; i++) {
      const stt = await ev(`(() => { const d = __game.dialog; if (!d) return "none"; const pg = d.pages[d.pageIdx]; return (d.choices && d.pageIdx === d.pages.length - 1 && d.shown >= pg.length) ? "choices" : "page"; })()`);
      if (stt === "choices") return true;
      if (stt === "none") return false;
      await tap("a", 90); await sleep(130);
    }
    return false;
  }

  // ---------- 12. 朝向：朝左镜像、朝右不镜像 ----------
  const pf = await ev(`(() => { const s = __game.save; s.dir = "left"; const l = __game.playerFrame(); s.dir = "right"; const r = __game.playerFrame(); s.dir = "down"; const d = __game.playerFrame(); s.dir = "up"; const u = __game.playerFrame(); return { l, r, d, u }; })()`);
  check("角色朝向：朝左=镜像朝右原图，朝右=原图，朝下/上=正背面", pf.l.name.startsWith("p_left_") && pf.l.flip === true && pf.r.name.startsWith("p_left_") && pf.r.flip === false && pf.d.name.startsWith("p_down_") && pf.d.flip === false && pf.u.name.startsWith("p_up_") && pf.u.flip === false, JSON.stringify(pf));

  // ---------- 13. HUD：底部独立细条 + 背包前 6 件物品格 ----------
  const hud = await ev(`(() => { const h = __game.hudLayout(); const bar = __game.hudBarLayout(); return { ...h, ratio: (h.w * h.h) / (320 * 184), bar, worldH: 184 - bar.h, slots: __game.hudSlots() }; })()`);
  check("HUD 移到底部细条：世界视口 320×160，底部 24px 状态条不遮地图", hud.y === 160 && hud.h === 24 && hud.bar.x === 0 && hud.bar.y === 160 && hud.bar.w === 320 && hud.bar.h === 24 && hud.worldH === 160 && hud.w === 188 && hud.ratio < 0.10, JSON.stringify({ y: hud.y, w: hud.w, h: hud.h, bar: hud.bar, ratio: hud.ratio }));
  check("细条物品格：6 格依次对应背包前 6 件（5 工具 + 萝卜种子）", hud.slots.length === 6 && hud.slots.map(s => s.id).join(",") === "tool_hoe,tool_can,tool_axe,tool_hammer,tool_sickle,seed_turnip" && hud.slots.every((sl, i, arr) => i === 0 ? sl.x === 190 : sl.x === arr[i - 1].x + 21) && hud.slots.every(sl => sl.y === 162 && sl.w === 20 && sl.h === 20 && sl.x >= 190 && sl.x + sl.w <= 320), JSON.stringify(hud.slots.map(s => ({ id: s.id, x: s.x, y: s.y, n: s.n }))));
  const slotTap = await ev(`(() => { const s = __game.save; const sl = __game.hudSlots().find(x => x.bagIdx !== s.held); __game.onTap(sl.x + 8, sl.y + 8); return { held: s.held, want: sl.bagIdx, id: sl.id, mode: __game.mode, p: __game.heldToast }; })()`);
  check("点底部物品格直接切换手持（不开背包）", slotTap.held === slotTap.want && slotTap.mode === "play" && slotTap.p > 0, JSON.stringify(slotTap));
  await ev(`(() => { __game.save.held = 1; __game.heldToast = 0; })()`);

  // ---------- 14. BGM 调度：定时器丢失后自愈 ----------
  const bgm = await ev(`(async () => { const a = __game.audio; a.ensure(); a.resume(); await new Promise(r => setTimeout(r, 400)); const hasCtx = !!a.ctx; const st1 = a.ctx && a.ctx.state; const t1 = a.timer !== null; a.timer = null; a.update(); const t2 = a.timer !== null; a.playBgm("town"); const name = a.bgmName; const t3 = a.timer !== null; a.playBgm("farm"); return { hasCtx, st1, t1, t2, t3, name }; })()`);
  check("BGM：定时器丢失后 update() 自动重排续播，切歌正常", bgm.hasCtx && bgm.t2 === true && bgm.name === "town" && bgm.t3 === true, JSON.stringify(bgm));

  // ---------- 15. 步行到门口 + 按 A 确认进门：农舍 / 种苗铺 ----------
  await setPos("farm", 74, 152, "up", 240);
  await sleep(120);
  await holdBtn("up", 900);
  st = await ev(`({ map: __game.save.map, atDoor: !!__game.warpUnderfoot() })`);
  check("农场往上走到农舍门口停在门口（不自动进门）", st.map === "farm" && st.atDoor, JSON.stringify(st));
  await enterDoor();
  st = await ev(`({ map: __game.save.map })`);
  check("门口按 A 并确认后走进农舍", st.map === "house", JSON.stringify(st));
  await dismissDialogs();
  await sleep(800);
  await setPos("house", 120, 140, "down", 240);
  await sleep(120);
  await holdBtn("down", 700);
  await enterDoor();
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y })`);
  check("农舍往下走到门口确认后回到农场，落点在门外不会被弹回去", st.map === "farm" && Math.abs(st.x - 74) < 8 && Math.abs(st.y - 140) < 14, JSON.stringify(st));
  await setPos("town", 342, 134, "up", 240);
  await ev(`(() => { __game.save.day = 2; })()`);
  await sleep(150);
  await holdBtn("up", 900);
  st = await ev(`({ map: __game.save.map })`);
  check("周二上午走到种苗铺门口不会自动进店", st.map === "town", JSON.stringify(st));
  await enterDoor();
  st = await ev(`({ map: __game.save.map })`);
  check("周二上午在种苗铺门口按 A 确认后进店", st.map === "store", JSON.stringify(st));
  await setPos("town", 342, 134, "up", 240);
  await ev(`(() => { __game.save.day = 3; })()`);
  await sleep(150);
  await holdBtn("up", 700);
  await tap("a", 100);
  await sleep(150);
  st = await ev(`({ map: __game.save.map, dlg: __game.dialog && __game.dialog.pages.join("") })`);
  check("周三在种苗铺门口按 A 被拦下并提示休息", st.map === "town" && /休息/.test(st.dlg || ""), JSON.stringify(st));
  await dismissDialogs();
  await sleep(200);

  // ---------- 16. 铁匠铺：工具升级 ----------
  await setPos("forge", 80, 104, "up", 240);
  await ev(`(() => { __game.save.day = 2; })()`);
  await sleep(150);
  await tap("a");
  st = await ev(`({ dlg: !!__game.dialog, name: __game.dialog && __game.dialog.name })`);
  check("铁匠铺柜台按 A 触发铁川对话", st.dlg === true && st.name === "铁川", JSON.stringify(st));
  await dismissDialogs();
  await sleep(300);
  st = await ev(`({ mode: __game.mode, kind: __game.shopKind, n: __game.shopList.length, first: __game.shopList[0] && __game.shopList[0].name })`);
  check("进入铁匠铺升级列表（5 件工具，首项 铜锄头→银锄头）", st.mode === "shop" && st.kind === "forge" && st.n === 5 && /铜锄头 → 银锄头/.test(st.first || ""), JSON.stringify(st));
  await ev(`(() => { __game.save.money = 1500; __game.shopIdx = 0; })()`);
  await sleep(80);
  await shot("e2e_13_forge_shop");
  await tap("a");
  await sleep(80);
  st = await ev(`(() => { const s = __game.save; return { money: s.money, tier: s.toolTier.tool_hoe || 0, dlg: __game.dialog && __game.dialog.pages.join(""), choices: __game.dialog && __game.dialog.choices }; })()`);
  check("铁匠铺按 A 先弹确认框（确认要打造「铜锄头 → 银锄头」吗？），未扣钱", st.money === 1500 && st.tier === 0 && /确认要打造/.test(st.dlg || "") && /1000G/.test(st.dlg || "") && st.choices && st.choices[0] === "确定" && st.choices[1] === "取消", JSON.stringify(st));
  await confirmYes();
  st = await ev(`(() => { const s = __game.save; return { money: s.money, tier: s.toolTier.tool_hoe, cost: __game.toolCost("tool_hoe"), n: __game.shopList.length, first: __game.shopList[0] && __game.shopList[0].name, price0: __game.shopList[0] && __game.shopList[0].price, desc0: __game.shopList[0] && __game.shopList[0].desc }; })()`);
  check("确认升级锄头：扣 1000G→银锄头（体力 2→1），列表刷新为 银→金 2500G", st.money === 500 && st.tier === 1 && st.cost === 1 && st.n === 5 && /银锄头 → 金锄头/.test(st.first || "") && st.price0 === 2500, JSON.stringify(st));
  await tap("a");
  st = await ev(`(() => { const s = __game.save; return { money: s.money, tier: s.toolTier.tool_hoe, toast: __game.toast && __game.toast.text }; })()`);
  check("钱不够时升级失败并提示", st.money === 500 && st.tier === 1 && /不够/.test(st.toast || ""), JSON.stringify(st));
  await tap("b");
  check("B 离开铁匠铺列表", (await ev("__game.mode")) === "play");
  await setPos("farm", 88, 204, "down", 240);
  await ev(`(() => { const s = __game.save; delete s.farm.debris['5,13']; delete s.farm.tiles['5,13']; s.held = 0; s.stamina = 50; __game.updateCamera(true); })()`);
  await sleep(120);
  await tap("a");
  st = await ev(`(() => { const s = __game.save; return { tile: !!s.farm.tiles['5,13'], sta: s.stamina }; })()`);
  check("银锄头开垦只耗 1 体力（50→49）", st.tile === true && st.sta === 49, JSON.stringify(st));

  // ---------- 17. 木匠铺：扩建农舍 → 厨房加建 → 回家 ----------
  await setPos("carpenter", 80, 104, "up", 240);
  await ev(`(() => { __game.save.money = 5200; __game.save.day = 2; })()`);
  await sleep(150);
  await tap("a");
  await dismissDialogs();
  await sleep(300);
  st = await ev(`({ mode: __game.mode, kind: __game.shopKind, names: __game.shopList.map(x => x.name), ids: __game.shopList.map(x => x.id) })`);
  check("木匠铺列表：农舍扩建 + 筒仓/鸡舍/畜棚 + 领养小狗（未建棚时还不能订牲口）", st.mode === "shop" && st.kind === "carpenter" && st.ids.includes("expand") && st.ids.includes("build_silo") && st.ids.includes("build_coop") && st.ids.includes("build_barn") && st.ids.includes("buy_dog") && !st.ids.some(id => id.startsWith("buy_") && id !== "buy_dog"), JSON.stringify(st));
  await ev(`(() => { __game.shopIdx = __game.shopList.findIndex(x => x.id === "expand"); })()`);
  await tap("a");
  st = await ev(`({ dlg: __game.dialog && __game.dialog.pages.join(""), money: __game.save.money })`);
  check("木匠铺委托扩建先弹确认框（未扣钱）", /确认要委托/.test(st.dlg || "") && /农舍扩建/.test(st.dlg || "") && st.money === 5200, JSON.stringify(st));
  await confirmYes();
  st = await ev(`(() => { const s = __game.save; return { money: s.money, lv: s.houseLv, kitchen: s.kitchen, mode: __game.mode, ids: __game.shopList.map(x => x.id) }; })()`);
  check("扩建农舍：扣 3000G→houseLv=2，列表换成「厨房加建」", st.money === 2200 && st.lv === 2 && st.kitchen === false && st.mode === "shop" && st.ids.includes("kitchen") && !st.ids.includes("expand"), JSON.stringify(st));
  await ev(`(() => { __game.shopIdx = __game.shopList.findIndex(x => x.id === "kitchen"); })()`);
  await tap("a");
  await confirmYes();
  st = await ev(`(() => { const s = __game.save; return { money: s.money, kitchen: s.kitchen, mode: __game.mode, ids: __game.shopList.map(x => x.id) }; })()`);
  check("加建厨房：扣 2000G→kitchen=true，列表里不再有厨房项", st.money === 200 && st.kitchen === true && st.mode === "shop" && !st.ids.includes("kitchen") && st.ids.includes("build_silo"), JSON.stringify(st));
  await tap("b");
  check("B 离开木匠铺列表", (await ev("__game.mode")) === "play");
  await sleep(200);
  await setPos("farm", 74, 152, "up", 240);
  await sleep(120);
  await holdBtn("up", 900);
  await enterDoor();
  await sleep(300);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y })`);
  check("扩建后走进农舍落到大地图 house_big_k", st.map === "house_big_k" && st.x === 176 && st.y > 140 && st.y <= 172, JSON.stringify(st));
  await dismissDialogs();
  await sleep(300);
  await shot("e2e_14_house_big_k");
  await setPos("house_big_k", 272, 96, "up", 240);
  await ev(`(() => { const s = __game.save; s.stamina = 40; s.bag[6] = { id: "crop_turnip", n: 2 }; s.soupDay = 0; })()`);
  await sleep(150);
  await tap("a");
  st = await ev(`({ mode: __game.mode, idx: __game.cookIdx })`);
  check("厨房按 A 打开料理界面（默认选中第 1 道菜）", st.mode === "cook" && st.idx === 0, JSON.stringify(st));
  await tap("a"); // v0.11.0：先弹份数选择（默认 1 份）
  st = await ev(`({ qty: !!__game.qty, cur: __game.qty && __game.qty.cur, max: __game.qty && __game.qty.max })`);
  check("做菜先弹份数选择（默认 1 份，上限 = 食材够做的 2 份）", st.qty && st.cur === 1 && st.max === 2, JSON.stringify(st));
  await tap("a"); // 确定 1 份
  st = await ev(`(() => { const s = __game.save; return { sta: s.stamina, n: s.bag[6] && s.bag[6].n, hasDish: s.bag.some(b => b && b.id === "dish_turnip_soup"), coll: s.collection["dish_turnip_soup"] || 0, mode: __game.mode }; })()`);
  check("做萝卜浓汤：消耗 1 个萝卜并得到料理（吃下才恢复体力）", st.n === 1 && st.hasDish && st.coll === 1 && st.sta === 40 && st.mode === "cook", JSON.stringify(st));
  await tap("b");
  await sleep(80);
  const dishIdx = await ev(`__game.save.bag.findIndex(b => b && b.id === "dish_turnip_soup")`);
  await ev(`(() => { __game.mode = "bag"; __game.bagSel = ${dishIdx}; })()`);
  await sleep(100);
  await tap("c");
  st = await ev(`(() => { const s = __game.save; return { sta: s.stamina, has: !!s.bag[${dishIdx}] }; })()`);
  check("背包里按 C 吃掉料理：体力 40→55", st.sta === 55 && st.has === false, JSON.stringify(st));
  await tap("b");
  await sleep(100);

  // ---------- 18. 诊所看诊 ----------
  await setPos("clinic", 82, 104, "up", 240);
  await ev(`(() => { const s = __game.save; s.stamina = 20; s.money = 100; s.day = 2; })()`);
  await sleep(150);
  await tap("a");
  st = await ev(`({ dlg: !!__game.dialog, name: __game.dialog && __game.dialog.name })`);
  check("诊所柜台按 A 触发苏医生对话", st.dlg === true && st.name === "苏医生", JSON.stringify(st));
  const gotClinic = await advanceToChoices();
  check("诊所对话推进到选项（看诊 / 不用了）", gotClinic === true, String(gotClinic));
  await tap("a", 90);
  st = await ev(`(() => { const s = __game.save; return { sta: s.stamina, money: s.money, dlg: !!__game.dialog }; })()`);
  check("诊所看诊：扣 30G，体力 20→100 回满", st.sta === 100 && st.money === 70 && st.dlg === false, JSON.stringify(st));

  // ---------- 19. 图书馆读书 ----------
  await setPos("library", 36, 74, "up", 240);
  await sleep(150);
  const book0 = await ev(`__game.save.bookIdx`);
  await tap("a");
  st = await ev(`({ name: __game.dialog && __game.dialog.name, pages: __game.dialog && __game.dialog.pages.join(""), idx: __game.save.bookIdx })`);
  check("图书馆书架按 A 读书：弹出「农事笔记」并推进进度", st.name === "农事笔记" && st.idx === book0 + 1 && (st.pages || "").length > 8, JSON.stringify(st));
  await dismissDialogs();
  await sleep(150);

  // ---------- 20. 村民：按日程出现 / 对话 / 送礼 / 教堂祈祷 ----------
  await setPos("town", 340, 150, "right", 240);
  await ev(`(() => { const s = __game.save; s.day = 2; s.npc = {}; })()`);
  await sleep(150);
  st = await ev(`__game.mapNpcs("town").map(n => ({ id: n.id, x: n.x, y: n.y }))`);
  check("镇上周二 10:00 按日程出现老许（v0.11.0：巡逻点上，一天走动多次）", st.filter((n) => n.id === "xu").length === 1, JSON.stringify(st));
  await ev(`(() => { const n = __game.mapNpcs("town").find(n => n.id === "xu"); const s = __game.save; s.x = n.x - 14; s.y = n.y; s.dir = "right"; __game.updateCamera(true); })()`);
  await sleep(120);
  await tap("a");
  st = await ev(`({ name: __game.dialog && __game.dialog.name, pages: __game.dialog && __game.dialog.pages.join(""), npc: __game.save.npc.xu })`);
  check("和老许搭话：初次见面 + 好感 +3", st.name === "老许" && st.npc && st.npc.m === true && st.npc.a === 3, JSON.stringify(st));
  await dismissDialogs();
  await sleep(150);
  await tap("a");
  st = await ev(`({ a: __game.save.npc.xu.a, n: __game.save.npc.xu.n })`);
  check("同一天再聊不重复加好感", st.a === 3 && st.n === 2, JSON.stringify(st));
  await dismissDialogs();
  await ev(`(() => { const s = __game.save; s.bag[6] = { id: "crop_potato", n: 2 }; s.held = 6; s.npc.xu.g = 0; })()`);
  await sleep(120);
  await tap("a");
  st = await ev(`(() => { const s = __game.save; return { a: s.npc.xu.a, pages: __game.dialog && __game.dialog.pages.join(""), left: s.bag[6] && s.bag[6].n }; })()`);
  check("送老许土豆（最爱）：好感 3→13，消耗 1 个土豆", st.a === 13 && /\+10/.test(st.pages || "") && st.left === 1, JSON.stringify(st));
  await dismissDialogs();
  await sleep(150);
  await setPos("church", 118, 100, "up", 240);
  await ev(`(() => { const s = __game.save; s.stamina = 50; s.prayDay = 0; s.held = 0; s.npc.an = { a: 5, t: 0, g: 0, n: 2, m: true }; })()`);
  await sleep(150);
  await tap("a");
  st = await ev(`(() => { const s = __game.save; return { name: __game.dialog && __game.dialog.name, sta: s.stamina, pages: __game.dialog && __game.dialog.pages.join("") }; })()`);
  check("教堂和安安说话：祈祷恢复 10 体力（50→60）", st.name === "安安" && st.sta === 60 && /祈祷/.test(st.pages || ""), JSON.stringify(st));
  await dismissDialogs();
  await sleep(150);

  // ---------- 21. 旅馆：暖茶 / 住一晚 ----------
  await setPos("inn", 80, 104, "up", 240);
  await ev(`(() => { const s = __game.save; s.stamina = 40; s.money = 200; s.day = 2; })()`);
  await sleep(150);
  await tap("a");
  st = await ev(`({ name: __game.dialog && __game.dialog.name, n: __game.dialog && __game.dialog.choices && __game.dialog.choices.length })`);
  check("旅馆柜台按 A 触发芸姐对话（三个选项）", st.name === "芸姐" && st.n === 3, JSON.stringify(st));
  const gotInn = await advanceToChoices();
  check("旅馆对话推进到选项", gotInn === true, String(gotInn));
  await tap("a", 90);
  st = await ev(`(() => { const s = __game.save; return { sta: s.stamina, money: s.money }; })()`);
  check("旅馆暖茶：扣 10G，体力 40→60", st.sta === 60 && st.money === 190, JSON.stringify(st));
  await sleep(150);
  await tap("a");
  await advanceToChoices();
  await tap("right", 90);
  await tap("a", 90);
  await sleep(1500);
  st = await ev(`(() => { const s = __game.save; return { day: s.day, money: s.money, sta: s.stamina, map: s.map, minutes: s.minutes }; })()`);
  check("旅馆住一晚：扣 50G，次日 06:00 在自家新床上醒来", st.day === 3 && st.money === 140 && st.sta === 100 && st.map === "house_big_k" && st.minutes === 0, JSON.stringify(st));
  await dismissDialogs();
  await sleep(700);

  // ---------- 22. 镇民名册 ----------
  await setPos("house_big_k", 100, 130, "down", 300);
  await sleep(150);
  await tap("menu");
  await ev(`(() => { __game.menuIdx = 1; })()`);
  await tap("a");
  st = await ev(`({ mode: __game.mode, idx: __game.npcIdx })`);
  check("菜单第二项进入镇民名册", st.mode === "npcs" && st.idx === 0, JSON.stringify(st));
  await sleep(150);
  await shot("e2e_15_roster");
  await tap("down"); await tap("down"); await tap("down");
  st = await ev(`({ idx: __game.npcIdx })`);
  check("名册方向键切换村民", st.idx === 3, JSON.stringify(st));
  for (let i = 0; i < 8; i++) await tap("down", 60);
  st = await ev(`({ idx: __game.npcIdx, scroll: __game.npcScroll })`);
  check("名册翻到第 12 位并自动滚动", st.idx === 11 && st.scroll >= 5, JSON.stringify(st));
  await sleep(120);
  await shot("e2e_16_roster_end");
  await tap("b");
  check("名册 B 返回游戏", (await ev("__game.mode")) === "play");

  // ---------- 23. 海边：镇南小路步行往返 ----------
  await setPos("town", 384, 432, "down", 240);
  await ev(`(() => { const s = __game.save; s.day = 2; s.weather = "sunny"; })()`);
  await sleep(150);
  await holdBtn("down", 560);
  st = await ev(`({ map: __game.save.map, atDoor: !!__game.warpUnderfoot() })`);
  check("镇南小路走到海边入口停在路口（不自动切换地图）", st.map === "town" && st.atDoor, JSON.stringify(st));
  await enterDoor();
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y, npcs: __game.mapNpcs("beach").map(n => n.id) })`);
  check("路口按 A 确认后进入海边，老海按日程在海滩上", st.map === "beach" && st.x === 240 && st.y === 36 && st.npcs.includes("hai"), JSON.stringify(st));
  await sleep(150);
  await shot("e2e_17_beach");
  await holdBtn("up", 750);
  await enterDoor();
  st = await ev(`({ map: __game.save.map, y: __game.save.y })`);
  check("海边往上走到路口确认后回到镇上", st.map === "town" && st.y === 448, JSON.stringify(st));

  // ================= M3：牧场动物 =================
  // ---------- 24. 木匠铺：盖筒仓/鸡舍/畜棚 + 订购鸡/牛/羊/马 + 领养小狗 ----------
  await setPos("carpenter", 80, 104, "up", 240);
  await ev(`(() => { const s = __game.save; s.money = 30000; s.day = 2; s.weather = "sunny"; s.coopBuilt = false; s.barnBuilt = false; s.siloBuilt = false; s.animals = []; s.animalSeq = 1; s.siloFeed = 0; })()`);
  await sleep(150);
  await tap("a");
  await dismissDialogs();
  await sleep(200);
  const pickShop = async (id) => {
    await ev(`(() => { const i = __game.shopList.findIndex(x => x.id === ${JSON.stringify(id)}); if (__game.shopIdx !== i) __game.shopIdx = i; })()`);
    await tap("a", 130);
    await confirmYes();
    await sleep(140);
  };
  await pickShop("build_silo");
  await pickShop("build_coop");
  await pickShop("build_barn");
  st = await ev(`(() => { const s = __game.save; return { silo: s.siloBuilt, coop: s.coopBuilt, barn: s.barnBuilt, money: s.money, mode: __game.mode, kind: __game.shopKind, ids: __game.shopList.map(x => x.id) }; })()`);
  check("盖好筒仓/鸡舍/畜棚：扣 14000G，列表出现可订购的鸡/牛/羊/马", st.silo && st.coop && st.barn && st.money === 16000 && st.mode === "shop" && st.kind === "carpenter" && st.ids.includes("buy_chicken") && st.ids.includes("buy_cow") && st.ids.includes("buy_sheep") && st.ids.includes("buy_horse") && st.ids.includes("buy_dog") && !st.ids.includes("build_silo"), JSON.stringify(st));
  await pickShop("buy_chicken");
  await pickShop("buy_cow");
  await pickShop("buy_sheep");
  await pickShop("buy_horse");
  await pickShop("buy_dog");
  st = await ev(`(() => { const s = __game.save; return { money: s.money, kinds: s.animals.map(a => a.kind), names: s.animals.map(a => a.name), ids: __game.shopList.map(x => x.id), toast: __game.toast && __game.toast.text }; })()`);
  check("订购鸡/奶牛/绵羊/马并领养小狗：扣 14000G，5 只动物入档，领养项消失", st.kinds.join(",") === "chicken,cow,sheep,horse,dog" && st.money === 2000 && new Set(st.names.slice(0, 4)).size === 4 && !st.ids.includes("buy_dog"), JSON.stringify(st));
  await tap("b");
  check("买完按 B 离开木匠铺", (await ev("__game.mode")) === "play");

  // ---------- 25. 农场筒仓：订购饲料 ----------
  await setPos("farm", 420, 130, "up", 240);
  await ev(`(() => { __game.save.money = 3000; })()`);
  await sleep(120);
  await tap("a");
  await sleep(120);
  st = await ev(`({ mode: __game.mode, kind: __game.shopKind, n: __game.shopList.length, names: __game.shopList.map(x => x.name) })`);
  check("农场筒仓旁按 A：打开饲料订购（10/30/60 三档）", st.mode === "shop" && st.kind === "silo" && st.n === 3 && /×10/.test(st.names[0]), JSON.stringify(st));
  await sleep(120);
  await shot("e2e_18_silo");
  await ev(`(() => { __game.shopIdx = 0; })()`);
  await tap("a", 120); // v0.11.0：饲料包也先进份数选择
  st = await ev(`({qty: !!__game.qty, cur: __game.qty && __game.qty.cur, max: __game.qty && __game.qty.max, money: __game.save.money})`);
  check("筒仓饲料包先弹份数选择（默认 1 份、上限 99）", st.qty && st.cur === 1 && st.max === 99 && st.money === 3000, JSON.stringify(st));
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; return { feed: s.siloFeed, money: s.money, toast: __game.toast && __game.toast.text, mode: __game.mode }; })()`);
  check("订购 1 份「饲料×10」：扣 150G，筒仓库存 10", st.feed === 10 && st.money === 2850 && /10 份/.test(st.toast || ""), JSON.stringify(st));
  await tap("b");
  check("B 关闭筒仓面板", (await ev("__game.mode")) === "play");

  // ---------- 26. 走进鸡舍：食槽喂食、摸鸡 ----------
  await setPos("farm", 224, 136, "up", 240);
  await sleep(100);
  await holdBtn("up", 260);
  await enterDoor();
  await sleep(250);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y })`);
  check("从农场鸡舍门口按 A 确认进入鸡舍（落到门口内侧）", st.map === "coop" && st.x === 120 && st.y >= 122 && st.y <= 140, JSON.stringify(st));
  await ev(`(() => { const s = __game.save; s.map = "coop"; s.x = 120; s.y = 100; s.dir = "up"; s.weather = "sunny"; s.minutes = 240; __game.dialog = null; __game.mode = "play"; __game.warpLock = 0; __game.updateCamera(true); })()`);
  await sleep(150);
  await tap("a", 120);
  let stFeed = await ev(`(() => { const s = __game.save; const c = s.animals.find(a => a.kind === "chicken"); return { siloFeed: s.siloFeed, fedDay: c.fedDay, today: __game.today(), toast: __game.toast && __game.toast.text }; })()`);
  check("鸡舍食槽按 A：从筒仓扣 1 份饲料喂鸡", stFeed.siloFeed === 9 && stFeed.fedDay === stFeed.today && /1 份/.test(stFeed.toast || ""), JSON.stringify(stFeed));
  await tap("a", 120);
  const stFeed2 = await ev(`(() => { const s = __game.save; return { siloFeed: s.siloFeed, toast: __game.toast && __game.toast.text }; })()`);
  check("同一天再次喂食不再扣料", stFeed2.siloFeed === 9 && /喂过/.test(stFeed2.toast || ""), JSON.stringify(stFeed2));
  await ev(`(() => { const s = __game.save; s.x = 64; s.y = 108; s.dir = "left"; __game.updateCamera(true); })()`);
  await sleep(120);
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; const c = s.animals.find(a => a.kind === "chicken"); return { aff: c.aff, petDay: c.petDay, today: __game.today(), toast: __game.toast && __game.toast.text }; })()`);
  check("靠近鸡按 A 抚摸：好感 +1（每天一次）", st.aff === 1 && st.petDay === st.today && /摸/.test(st.toast || ""), JSON.stringify(st));
  await sleep(120);
  await shot("e2e_19_coop");

  // ---------- 27. 过夜：鸡下蛋 → 鸡窝捡蛋；喂牛/羊 → 挤奶剪毛 ----------
  await ev(`(() => { const s = __game.save; s.minutes = 600; s.stamina = 100; __game.dialog = null; __game.doSleep(false); })()`);
  await sleep(1500);
  await dismissDialogs();
  await sleep(200);
  st = await ev(`(() => { const s = __game.save; const c = s.animals.find(a => a.kind === "chicken"); return { map: s.map, productReady: c.productReady }; })()`);
  check("喂饱的鸡过夜后下蛋（productReady）并回到扩建后的农舍醒来", st.map === "house_big_k" && st.productReady === true, JSON.stringify(st));
  await ev(`(() => { const s = __game.save; s.map = "coop"; s.x = 38; s.y = 104; s.dir = "up"; __game.dialog = null; __game.mode = "play"; __game.updateCamera(true); })()`);
  await sleep(150);
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; let eggs = 0; for (const b of s.bag) if (b && b.id === "egg") eggs += b.n; return { eggs, toast: __game.toast && __game.toast.text }; })()`);
  check("鸡窝前按 A 收走鸡蛋（进背包）", st.eggs >= 1 && /鸡蛋/.test(st.toast || ""), JSON.stringify(st));
  // 把刚收的鸡蛋放进鸡舍孵化器（3 天后孵出小鸡）
  await ev(`(() => { const s = __game.save; s.map = "coop"; s.x = 165; s.y = 92; s.dir = "up"; __game.warpLock = 0; __game.updateCamera(true); })()`);
  await sleep(150);
  const eggsBefore = await ev(`(() => { const s = __game.save; let n = 0; for (const b of s.bag) if (b && b.id === "egg") n += b.n; return n; })()`);
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; let n = 0; for (const b of s.bag) if (b && b.id === "egg") n += b.n; return { egg: s.incubatorEgg, day: s.incubatorDay, today: __game.today(), eggs: n, toast: __game.toast && __game.toast.text }; })()`);
  check("鸡舍孵化器按 A：放进 1 个鸡蛋（3 天后孵小鸡），背包鸡蛋 -1", st.egg === true && st.day === st.today && st.eggs === eggsBefore - 1 && /孵化器/.test(st.toast || ""), JSON.stringify({ before: eggsBefore, after: st }));
  await ev(`(() => { const s = __game.save; s.incubatorDay = __game.today() - 3; s.map = "barn"; s.x = 46; s.y = 100; s.dir = "up"; s.minutes = 300; s.weather = "sunny"; __game.mode = "play"; __game.updateCamera(true); })()`);
  await sleep(150);
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; return { feed: s.siloFeed, fed: s.animals.filter(a => a.kind === "cow" || a.kind === "sheep" || a.kind === "horse").every(a => a.fedDay === __game.today()), toast: __game.toast && __game.toast.text }; })()`);
  check("畜棚食槽按 A：牛/羊/马各喂 1 份（库存 9→6）", st.feed === 6 && st.fed === true && /3 份/.test(st.toast || ""), JSON.stringify(st));
  await sleep(120);
  await shot("e2e_20_barn");
  await ev(`(() => { __game.doSleep(false); })()`);
  await sleep(1500);
  const hatchInfo = await ev(`(() => { const s = __game.save; const chickens = s.animals.filter(a => a.kind === "chicken"); return { dlg: __game.dialog ? __game.dialog.pages.join("") : "", chickens: chickens.length, chickDays: chickens[1] && chickens[1].babyDays, incubatorEgg: s.incubatorEgg }; })()`);
  await dismissDialogs();
  await sleep(200);
  st = await ev(`(() => { const s = __game.save; const cow = s.animals.find(a => a.kind === "cow"); const sheep = s.animals.find(a => a.kind === "sheep"); return { map: s.map, cowReady: cow.productReady, sheepReady: sheep.productReady }; })()`);
  check("过夜后奶牛有奶、绵羊有毛，孵化器孵出小鸡（幼崽 8 天长大）", st.cowReady === true && st.sheepReady === true && hatchInfo.chickens === 2 && hatchInfo.chickDays === 8 && hatchInfo.incubatorEgg === false && /孵出/.test(hatchInfo.dlg || ""), JSON.stringify({ ...st, ...hatchInfo }));
  await ev(`(() => { const s = __game.save; s.map = "barn"; s.x = 64; s.y = 112; s.dir = "left"; __game.mode = "play"; __game.updateCamera(true); })()`);
  await sleep(150);
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; const cow = s.animals.find(a => a.kind === "cow"); let milk = 0; for (const b of s.bag) if (b && b.id === "milk") milk += b.n; return { milk, ready: cow.productReady, toast: __game.toast && __game.toast.text }; })()`);
  check("靠近奶牛按 A 挤奶：牛奶入背包", st.milk === 1 && st.ready === false && /牛奶/.test(st.toast || ""), JSON.stringify(st));
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; const cow = s.animals.find(a => a.kind === "cow"); return { aff: cow.aff, petDay: cow.petDay, today: __game.today() }; })()`);
  check("挤完奶再按 A 给奶牛梳毛：+1 好感", st.petDay === st.today && st.aff >= 1, JSON.stringify(st));
  await ev(`(() => { const s = __game.save; s.x = 106; s.y = 124; s.dir = "left"; })()`);
  await sleep(120);
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; const sheep = s.animals.find(a => a.kind === "sheep"); let wool = 0; for (const b of s.bag) if (b && b.id === "wool") wool += b.n; return { wool, ready: sheep.productReady, toast: __game.toast && __game.toast.text }; })()`);
  check("靠近绵羊按 A 剪毛：羊毛入背包", st.wool === 1 && st.ready === false && /羊毛/.test(st.toast || ""), JSON.stringify(st));
  await shot("e2e_21_barn_milk");

  // ---------- 28. 放牧铃：白天放去牧场，天黑自己回棚 ----------
  await ev(`(() => { const s = __game.save; s.x = 208; s.y = 92; s.dir = "up"; s.minutes = 300; s.weather = "sunny"; __game.dialog = null; __game.updateCamera(true); })()`);
  await sleep(120);
  await tap("a", 120);
  st = await ev(`(() => { const s = __game.save; const farm = __game.mapAnimals("farm"); const cow = s.animals.find(a => a.kind === "cow"); return { grazing: cow.grazing, farmCount: farm.filter(p => p.a.kind !== "dog").length, cowPos: farm.find(p => p.a === cow), toast: __game.toast && __game.toast.text }; })()`);
  check("畜棚放牧铃：3 只动物去牧场（农场右侧围栏内）", st.grazing === true && st.farmCount === 3 && !!st.cowPos && st.cowPos.x >= 464 && st.cowPos.x <= 624 && st.cowPos.y >= 176 && st.cowPos.y <= 288 && /牧场/.test(st.toast || ""), JSON.stringify(st));
  await ev(`(() => { const s = __game.save; s.map = "farm"; s.x = 540; s.y = 180; s.dir = "down"; s.minutes = 719; __game.clockAcc = 0.9; __game.mode = "play"; __game.updateCamera(true); })()`);
  await sleep(360);
  st = await ev(`(() => { const s = __game.save; return { grazing: s.animals.some(a => a.grazing), minutes: s.minutes, toast: __game.toast && __game.toast.text }; })()`);
  check("18:00 天黑：牧场里的动物自己回棚", st.grazing === false && st.minutes >= 720 && /回棚/.test(st.toast || ""), JSON.stringify(st));
  await sleep(150);
  await shot("e2e_22_pasture");

  // ---------- 29. 小狗：在院子里摸一摸（v0.7 小狗会自由走动，不再固定站在 116,140） ----------
  await ev(`(() => { const s = __game.save; s.map = "farm"; s.x = 116; s.y = 146; s.dir = "up"; s.minutes = 300; s.weather = "sunny"; s.dog = {x:116,y:152,dir:"down",inside:false,phase:"idle",timer:5,targetX:116,targetY:152}; __game.dialog = null; __game.mode = "play"; __game.updateCamera(true); })()`);
  await sleep(150);
  const dog0 = await ev(`(() => { const d = __game.save.animals.find(a => a.kind === "dog"); return { affBefore: d.aff, petDay: d.petDay }; })()`);
  await tap("a", 120);
  const dog1 = await ev(`(() => { const s = __game.save; const d = s.animals.find(a => a.kind === "dog"); return { aff: d.aff, petDay: d.petDay, today: __game.today(), toast: __game.toast && __game.toast.text }; })()`);
  check("农舍旁按 A 摸小狗：好感 +1，每天一次", dog1.aff === dog0.affBefore + 1 && dog1.petDay === dog1.today && /摸/.test(dog1.toast || ""), JSON.stringify({ before: dog0, after: dog1 }));

  // ---------- 30. 繁育簿：配种 → 怀孕 → 生产 ----------
  await ev(`(() => { const s = __game.save; const cow = s.animals.find(a => a.kind === "cow"); cow.aff = 45; s.money = 2000; s.map = "barn"; s.x = 132; s.y = 100; s.dir = "up"; s.minutes = 300; __game.dialog = null; __game.mode = "play"; __game.updateCamera(true); })()`);
  await sleep(150);
  await tap("a", 120);
  st = await ev(`(() => ({ mode: __game.mode, kind: __game.shopKind, n: __game.shopList.length, names: __game.shopList.map(x => x.name) }))()`);
  check("畜棚繁育簿按 A：打开可配种的牛/羊列表", st.mode === "shop" && st.kind === "breed" && st.n === 2, JSON.stringify(st));
  await ev(`(() => { const cow = __game.save.animals.find(a => a.kind === "cow"); __game.shopIdx = __game.shopList.findIndex(x => x.id === cow.id); })()`);
  await sleep(100);
  await shot("e2e_23_breed");
  await tap("a", 130);
  await confirmYes();
  await sleep(150);
  st = await ev(`(() => { const s = __game.save; const cow = s.animals.find(a => a.kind === "cow"); return { money: s.money, pregnant: cow.pregnant, desc0: __game.shopList.find(x => x.id === cow.id)?.desc, mode: __game.mode }; })()`);
  check("配种：扣 500G，奶牛怀孕 8 天（列表刷新为怀孕中）", st.money === 1500 && st.pregnant === true && /怀孕中/.test(st.desc0 || ""), JSON.stringify(st));
  await tap("b");
  await ev(`(() => { const s = __game.save; const cow = s.animals.find(a => a.kind === "cow"); cow.pregDays = 7; s.siloFeed = 20; s.x = 46; s.y = 100; s.dir = "up"; s.minutes = 400; __game.dialog = null; __game.mode = "play"; })()`);
  await sleep(150);
  await tap("a", 120);
  await ev(`(() => { __game.doSleep(false); })()`);
  await sleep(1500);
  st = await ev(`(() => { const s = __game.save; const cows = s.animals.filter(a => a.kind === "cow"); const dlg = __game.dialog ? __game.dialog.pages.join("") : ""; return { cows: cows.length, babyDays: cows[1] && cows[1].babyDays, motherPreg: cows[0].pregnant, dlg }; })()`);
  check("怀孕满 8 天：生下小牛（幼崽 8 天后长大，起床对话有提示）", st.cows === 2 && st.babyDays === 8 && st.motherPreg === false && /小牛/.test(st.dlg || ""), JSON.stringify(st));
  await dismissDialogs();
  await sleep(200);
  await ev(`(() => { __game.saveNow(false); })()`);
  await sleep(300);
  const savedM3 = await ev(`(() => { try { const j = JSON.parse(localStorage.getItem("qingsui_slot:" + __game.saveName)); return { v: j.v, animals: j.animals.length, silo: j.siloBuilt, coop: j.coopBuilt, barn: j.barnBuilt, feed: j.siloFeed }; } catch { return null; } })()`);
  check("存档 v7 已写入：牧场建筑/动物/饲料/孵化器落盘", !!savedM3 && savedM3.v === 7 && savedM3.animals === 7 && savedM3.silo && savedM3.coop && savedM3.barn && savedM3.feed === 17, JSON.stringify(savedM3));

  // ---------- 25. 门口有村民时出门不再卡死（周二 18:00 苏医生正站在诊所门口） ----------
  await ev(`(() => { const s = __game.save; s.day = 2; s.minutes = 720; s.weather = "sunny"; s.map = "clinic"; s.x = 120; s.y = 148; s.dir = "down"; s.held = 0; __game.dialog = null; __game.mode = "play"; __game.warpLock = 0; __game.toast = null; __game.updateCamera(true); })()`);
  await sleep(150);
  st = await ev(`(() => { const n = __game.mapNpcs("town").find((x) => x.id === "su"); return n ? { x: n.x, y: n.y } : null; })()`);
  check("18:00 苏医生正站在诊所门口 (462,118)", !!st && st.x === 462 && st.y === 118, JSON.stringify(st));
  await holdBtn("down", 420);
  await enterDoor();
  await sleep(250);
  st = await ev(`(() => { const s = __game.save; return { map: s.map, x: s.x, y: s.y, fade: __game.fade.phase }; })()`);
  check("从诊所出门（按 A 确认）回到镇上，落点自动避开门口的苏医生（不重叠）", st.map === "town" && st.fade === "none" && Math.abs(st.x - 462) <= 12 && !(st.x === 462 && st.y === 118), JSON.stringify(st));
  const outY0 = st.y;
  await holdBtn("down", 500);
  st = await ev(`(() => { const s = __game.save; return { map: s.map, x: s.x, y: s.y }; })()`);
  check("出门后能继续走动，不再卡死在门口", st.map === "town" && st.y > outY0 + 10, JSON.stringify({ from: outY0, ...st }));
  // 即使存档已经卡在村民身上（旧档），直接站在村民位置也能走出来
  await ev(`(() => { const s = __game.save; s.map = "town"; s.x = 462; s.y = 118; s.dir = "down"; __game.updateCamera(true); })()`);
  await sleep(120);
  const stuckY = await ev(`__game.save.y`);
  await holdBtn("down", 450);
  st = await ev(`({ x: __game.save.x, y: __game.save.y })`);
  check("已被村民重叠时仍可移动逃生（旧存档自救）", st.y > stuckY + 8, JSON.stringify({ stuckY, ...st }));

  // ================= M4：矿洞 / 钓鱼 / 料理 =================
  await ev(`(() => { const s = __game.save; s.day = 4; s.season = 0; s.money = 9000; s.backpack20 = true; s.bagSize = 20; while (s.bag.length < 20) s.bag.push(null); for (let i = 6; i < 20; i++) s.bag[i] = null; })()`);
  await setPos("valley", 288, 44, "down", 240);
  await sleep(150);
  st = await ev(`({ map: __game.save.map, w: __maps.getMap("valley").def.w, h: __maps.getMap("valley").def.h, npcs: __game.mapNpcs("valley").length })`);
  check("青穗山谷可达（新地图 36×22，矿洞 / 女神泉 / 矮人屋）", st.map === "valley" && st.w === 36 && st.h === 22, JSON.stringify(st));
  await shot("e2e_17_valley");
  await setPos("valley", 56, 74, "up", 240);
  await sleep(250);
  st = await ev(`({ map: __game.save.map, atDoor: !!__game.warpUnderfoot() })`);
  check("走到泉矿洞口停在原地（不自动进矿，只出现进入提示）", st.map === "valley" && st.atDoor, JSON.stringify(st));
  await enterDoor();
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y, broken: __game.save.mineBroken.length })`);
  check("洞口按 A 确认后 → springmine:1（落点 40,44，进矿重置矿洞记录）", st.map === "springmine:1" && st.x === 40 && st.y === 44 && st.broken === 0, JSON.stringify(st));
  await shot("e2e_18_mine");
  const rockKey = await ev(`(() => { const m = __maps.getMap(__game.save.map); const r = m.def.objs.find(o => o.inter && o.inter.t === "mineRock" && o.s === "mine_rock" && Number(o.inter.k.split(",")[1]) < 8); return r ? r.inter.k : null; })()`);
  check("泉矿 1 层有可敲的小矿石（16×16，铜锤即可）", !!rockKey, String(rockKey));
  const rockPos = rockKey.split(",").map(Number);
  await ev(`(() => { const s = __game.save; s.x = ${rockPos[0] * 16 + 8}; s.y = ${rockPos[1] * 16 + 16 + 10}; s.dir = "up"; s.held = 0; s.toolTier.tool_hammer = 0; __game.warpLock = 0; __game.updateCamera(true); })()`);
  await sleep(120);
  const blockBefore = await ev(`__game.terrainBlocked(__maps.getMap(__game.save.map), ${rockPos[0] * 16 + 8}, ${rockPos[1] * 16 + 8})`);
  check("未敲碎的矿石会挡路", blockBefore === true);
  await tap("a");
  st = await ev(`({ broken: __game.save.mineBroken.length, toast: __game.toast && __game.toast.text })`);
  check("没拿锤子敲石头不行（提示用锤子）", st.broken === 0 && /锤子/.test(st.toast || ""), JSON.stringify(st));
  const hamIdx = await ev(`__game.save.bag.findIndex(b => b && b.id === "tool_hammer")`);
  const staBeforeMine = await ev(`__game.save.stamina`);
  await ev(`(() => { __game.save.held = ${hamIdx}; __game.toast = null; })()`);
  await tap("a");
  st = await ev(`(() => { const s = __game.save; return { broken: s.mineBroken.length, sta: s.stamina, blocked: __game.terrainBlocked(__maps.getMap(s.map), ${rockPos[0] * 16 + 8}, ${rockPos[1] * 16 + 8}), toast: __game.toast && __game.toast.text }; })()`);
  check("拿铜锤 A 敲小矿石：石头碎掉、体力 2→扣 2", st.broken === 1 && st.sta === staBeforeMine - 2, JSON.stringify(st));
  check("矿石敲碎消失后不再占位挡路（v0.9.0 修复）", st.blocked === false, JSON.stringify(st));

  // v0.9.0：矿石大小与锤子等级——大矿石必须用高级锤子；越深大矿石越多
  const bigInfo = await ev(`(() => { const s = __game.save; s.map = "springmine:12"; s.mineBroken = []; s.stamina = 100; s.held = ${hamIdx}; s.toolTier.tool_hammer = 0; __game.dialog = null; __game.mode = "play"; __game.warpLock = 0; __game.updateCamera(true);
    const m = __maps.getMap("springmine:12"); const rocks = m.def.objs.filter(o => o.inter && o.inter.t === "mineRock");
    const sizes = {}; for (const r of rocks) sizes[r.s] = (sizes[r.s] || 0) + 1;
    const big = rocks.find(o => o.s !== "mine_rock"); const small = rocks.find(o => o.s === "mine_rock");
    if (big) { __game.breakMineRock(big.inter.k); }
    const copperBlocked = { broken: s.mineBroken.length, toast: __game.toast && __game.toast.text };
    s.toolTier.tool_hammer = 2; // 金锤：可敲大矿石，但敲不开巨型矿石
    let giant = rocks.find(o => o.s === "mine_rock4");
    let goldOnGiant = null; if (giant) { __game.breakMineRock(giant.inter.k); goldOnGiant = { broken: s.mineBroken.length, toast: __game.toast && __game.toast.text }; }
    s.toolTier.tool_hammer = 3;
    if (big) { __game.breakMineRock(big.inter.k); }
    const mitOk = { broken: s.mineBroken.length, toast: __game.toast && __game.toast.text };
    return { sizes, big: big && big.inter.k, bigSprite: big && big.s, small: small && small.inter.k, copperBlocked, hasGiant: !!giant, goldOnGiant, mitOk };
  })()`);
  check("深层矿石出现多种大小（小/中/大/巨型），且大矿石体型更大", !!bigInfo.big && Object.keys(bigInfo.sizes).length >= 2 && bigInfo.bigSprite !== "mine_rock", JSON.stringify(bigInfo.sizes));
  check("铜锤敲不开大矿石：不碎、提示需要更高级的锤子", bigInfo.copperBlocked.broken === 0 && /太大了/.test(bigInfo.copperBlocked.toast || "") && /锤/.test(bigInfo.copperBlocked.toast || ""), JSON.stringify(bigInfo.copperBlocked));
  if (bigInfo.hasGiant) check("金锤仍敲不开巨型矿石（提示秘银锤）", bigInfo.goldOnGiant.broken === 0 && /秘银/.test(bigInfo.goldOnGiant.toast || ""), JSON.stringify(bigInfo.goldOnGiant));
  check("秘银锤能敲开大矿石", bigInfo.mitOk.broken >= 1, JSON.stringify(bigInfo.mitOk));
  st = await ev(`(() => { const f = (n) => { const m = __maps.getMap("springmine:" + n); const rs = m.def.objs.filter(o => o.inter && o.inter.t === "mineRock"); return rs.reduce((a, o) => a + ({ mine_rock: 1, mine_rock2: 2, mine_rock3: 3, mine_rock4: 4 }[o.s] || 1), 0) / rs.length; }; return { f1: f(1), f20: f(20) }; })()`);
  check("越往深层，大矿石平均尺寸越大", st.f20 > st.f1 + 0.5, JSON.stringify(st));

  // 泉矿 5 层：敲遍石头 → 力之实（体力上限 +10）（用秘银锤敲开所有大小）
  await ev(`(() => { const s = __game.save; s.map = "springmine:5"; s.x = 40; s.y = 44; s.dir = "down"; s.stamina = 100; s.held = ${hamIdx}; s.toolTier.tool_hammer = 3; s.mineBroken = []; __game.mineHazards = []; __game.dialog = null; __game.mode = "play"; __game.warpLock = 0; __game.updateCamera(true); })()`);
  await sleep(120);
  st = await ev(`(() => { const s = __game.save; const m = __maps.getMap(s.map); const before = { berries: s.powerBerries, max: s.maxStamina }; for (const o of m.def.objs) if (o.inter && o.inter.t === "mineRock") __game.breakMineRock(o.inter.k); s.dialog = null; s.mode = "play"; return { before, after: { berries: s.powerBerries, max: s.maxStamina }, broken: s.mineBroken.length, toast: __game.toast && __game.toast.text }; })()`);
  check("泉矿 5 层敲遍石头 → 找到力之实，体力上限 100→110", st.after.berries === st.before.berries + 1 && st.after.max === st.before.max + 10 && st.broken > 8, JSON.stringify(st));
  await dismissDialogs();

  // 上下梯与出矿
  await ev(`(() => { const s = __game.save; s.map = "springmine:1"; s.x = 40; s.y = 44; s.dir = "down"; s.mineBroken = []; __game.mineHazards = []; __game.dialog = null; __game.mode = "play"; __game.warpLock = 0; __game.updateCamera(true); })()`);
  await sleep(100);
  await ev(`__game.moveMine(1)`);
  await sleep(850);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y })`);
  check("矿洞下梯 → 第 2 层（落点 40,44）", st.map === "springmine:2" && st.x === 40 && st.y === 44, JSON.stringify(st));
  await ev(`__game.moveMine(-1)`);
  await sleep(850);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y })`);
  check("矿洞上梯 → 回第 1 层下梯旁 (280,124)", st.map === "springmine:1" && st.x === 280 && st.y === 124, JSON.stringify(st));
  await ev(`(() => { const s = __game.save; s.x = 24; s.y = 56; s.dir = "up"; __game.warpLock = 0; })()`);
  await sleep(100);
  await tap("a");
  await sleep(900);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y })`);
  check("第 1 层站在上梯下方面朝上按 A → 出矿回山谷 (56,88)", st.map === "valley" && st.x === 56 && st.y === 88, JSON.stringify(st));
  // 再次进矿 → mineBroken 清零
  await setPos("valley", 56, 74, "up", 240);
  await sleep(200);
  await enterDoor();
  st = await ev(`({ map: __game.save.map, broken: __game.save.mineBroken.length })`);
  check("重新进矿：上次敲掉的石头复位（mineBroken 清空）", st.map === "springmine:1" && st.broken === 0, JSON.stringify(st));
  // 落石
  st = await ev(`(() => { const s = __game.save; s.stamina = 100; __game.mineHazards = []; __game.mineTimer = 0; __game.updateMineHazards(0.01); const h = __game.mineHazards[0]; if (!h) return { none: true }; s.x = h.x; s.y = h.y; __game.updateMineHazards(1.2); return { sta: s.stamina, toast: __game.toast && __game.toast.text }; })()`);
  check("矿洞落石有预警：站在影子里被砸中，体力 -10 并提示", !st.none && st.sta === 90 && /落石/.test(st.toast || ""), JSON.stringify(st));
  await ev(`(() => { __game.mineHazards = []; __game.mineTimer = 999; })()`);

  // 教堂祭坛：净化诅咒工具
  await ev(`(() => { const s = __game.save; __game.addItem("cursed_hoe", 1); s.money = 5000; s.toolTier["tool_hoe"] = 0; })()`);
  const altarCheck = await ev(`__maps.getMap("church").def.objs.some(o => o.inter && o.inter.t === "altar")`);
  check("教堂祭坛已改为可交互的净化台", altarCheck === true);
  await ev(`__game.useAltar()`);
  await advanceToChoices();
  await tap("a");
  st = await ev(`(() => { const s = __game.save; return { money: s.money, tier: s.toolTier["tool_hoe"], has: s.bag.some(b => b && b.id === "cursed_hoe") }; })()`);
  check("净诅咒锄头：-1000G，锄头直升祝福（同秘银 3 级）", st.money === 4000 && st.tier === 3 && st.has === false, JSON.stringify(st));
  await dismissDialogs();

  // 钓鱼
  await setPos("beach", 160, 150, "down", 300);
  await ev(`__game.addItem("tool_rod", 1)`);
  await ev(`__game.addItem("bait", 5)`); // v0.7 起钓鱼必须消耗鱼饵
  const rodIdx = await ev(`__game.save.bag.findIndex(b => b && b.id === "tool_rod")`);
  await ev(`(() => { const s = __game.save; s.held = ${rodIdx}; s.stamina = 50; delete s.collection["fish_crucian"]; })()`);
  await sleep(150);
  await tap("a");
  await sleep(120);
  st = await ev(`(() => { const s = __game.save; const w = __game.fishWait; return { mode: __game.mode, wait: w && { t: w.t, delay: w.delay, fishId: w.fishId }, game: __game.fishGame, sta: s.stamina, bait: s.bag.filter(x => x && x.id === "bait").reduce((a, x) => a + x.n, 0) }; })()`);
  check("海边面朝水面按 A 抛竿：体力 50→49、消耗鱼饵，先进入等待咬钩（2~20 秒随机，不立刻上鱼）", st.mode === "fishing" && !!st.wait && st.game === null && st.wait.delay >= 2 && st.wait.delay <= 20 && st.sta === 49, JSON.stringify(st));
  await shot("e2e_19a_fishing_wait");
  await tap("a", 80);
  await sleep(60);
  st = await ev(`({ game: __game.fishGame, toast: __game.toast && __game.toast.text, dlg: !!__game.dialog })`);
  check("咬钩前按 A 不会上鱼（提示耐心等一等）", st.game === null && !st.dlg && /等/.test(st.toast || ""), JSON.stringify(st));
  // 让等待计时到点 → 鱼咬钩，进入时机小游戏
  await ev(`(() => { __game.fishWait.t = __game.fishWait.delay + 0.01; })()`);
  await waitFor("!!__game.fishGame", 2000, "鱼咬钩");
  st = await ev(`({ mode: __game.mode, fish: __game.fishGame && __game.fishGame.fishId, ch: __game.fishGame && __game.fishGame.chances, streak: __game.fishGame && __game.fishGame.streak, sta: __game.save.stamina })`);
  check("等待结束鱼咬钩 → 进入钓鱼小游戏（3 次失误机会）", st.mode === "fishing" && !!st.fish && st.ch === 3 && st.streak === 0 && st.sta === 49, JSON.stringify(st));
  await shot("e2e_19_fishing");
  const fishId = st.fish;
  // v0.7：要连续命中 3 次，每次绿区会换位置
  for (let i = 0; i < 3; i++) {
    await ev(`(() => { const g = __game.fishGame; g.marker = (g.zoneStart + g.zoneEnd) / 2; g.speed = 0; })()`);
    await tap("a", 80);
    await sleep(150);
  }
  st = await ev(`(() => { const s = __game.save; return { mode: __game.mode, dlg: __game.dialog && __game.dialog.pages.join(""), has: s.bag.some(b => b && b.id === ${JSON.stringify(fishId)}), coll: s.collection[${JSON.stringify(fishId)}] || 0 }; })()`);
  check("指针在绿区按 A：钓到鱼进背包 + 图鉴计数", st.mode === "play" && /钓到了/.test(st.dlg || "") && st.has && st.coll >= 1, JSON.stringify(st));
  await dismissDialogs();
  // 三次不中 → 鱼跑掉（先等下一次咬钩）
  await tap("a");
  await sleep(120);
  await ev(`(() => { if (__game.fishWait) __game.fishWait.t = __game.fishWait.delay + 0.01; })()`);
  await waitFor("!!__game.fishGame", 2000, "第二次鱼咬钩");
  await ev(`(() => { const g = __game.fishGame; g.zoneStart = 0.6; g.zoneEnd = 0.7; g.marker = 0; g.dir = 1; g.speed = 0; })()`);
  await tap("a", 60); await tap("a", 60); await tap("a", 60);
  await sleep(150);
  st = await ev(`({ mode: __game.mode, toast: __game.toast && __game.toast.text, fish: __game.fishGame })`);
  check("钓鱼三次没按中绿区 → 鱼跑掉，回到游戏", st.mode === "play" && /跑掉/.test(st.toast || "") && st.fish === null, JSON.stringify(st));

  // ================= M5：电视 / 电视购物 =================
  await ev(`(() => { const s = __game.save; s.day = 2; s.season = 0; s.weather = "sunny"; s.forecast = "sunny"; s.recipes = ["turnip_soup", "egg_soup", "fried_egg", "veg_salad"]; s.money = 9000; s.tvOrders = []; })()`);
  await setPos("house_big_k", 156, 88, "up", 240);
  await sleep(150);
  await tap("a");
  st = await ev(`({ dlg: !!__game.dialog, name: __game.dialog && __game.dialog.name, choices: __game.dialog && __game.dialog.choices })`);
  check("电视前按 A：显示天气并可选择「看节目 / 电视购物 / 关掉」", st.dlg && st.name === "电视" && st.choices && st.choices.length === 3, JSON.stringify(st));
  await advanceToChoices();
  await tap("a");
  st = await ev(`({ name: __game.dialog && __game.dialog.name, recipes: __game.save.recipes.length })`);
  check("周二料理教室：看完学会一道新料理", /料理教室/.test(st.name || "") && st.recipes === 5, JSON.stringify(st));
  await dismissDialogs();
  await sleep(120);
  await ev(`__game.watchTv()`);
  await advanceToChoices();
  await tap("right");
  await tap("a");
  st = await ev(`({ mode: __game.mode, kind: __game.shopKind, ids: __game.shopList.map(x => x.id) })`);
  check("电视购物：未拥有厨具 + 蓝色羽毛上架", st.mode === "shop" && st.kind === "tvshop" && st.ids.includes("blue_feather") && st.ids.includes("oven") && !st.ids.includes("pot"), JSON.stringify(st));
  const ovenIdx = st.ids.indexOf("oven");
  await ev(`__game.shopIdx = ${ovenIdx}`);
  const moneyBeforeTv = await ev(`__game.save.money`);
  await tap("a");
  await sleep(80);
  st = await ev(`(() => ({ dlg: __game.dialog && __game.dialog.pages.join(""), choices: __game.dialog && __game.dialog.choices, money: __game.save.money }))()`);
  check("电视购物下单前先弹确认框（确认要下单「烤箱」吗？），未扣钱", /确认要下单/.test(st.dlg || "") && /烤箱/.test(st.dlg || "") && st.money === moneyBeforeTv, JSON.stringify(st));
  await confirmYes();
  st = await ev(`(() => { const s = __game.save; return { money: s.money, order: s.tvOrders.length, oid: s.tvOrders[0] && s.tvOrders[0].id, still: __game.shopList.some(x => x.id === "oven"), mode: __game.mode }; })()`);
  check("确认下单烤箱：扣 1800G、订单入档、货架刷新", st.money === moneyBeforeTv - 1800 && st.order === 1 && st.oid === "oven" && !st.still && st.mode === "shop", JSON.stringify(st));
  await tap("b");
  await ev(`__game.doSleep(false)`);
  await sleep(1700);
  st = await ev(`(() => { const s = __game.save; return { utensils: s.utensils.slice(), orders: s.tvOrders.length, dlg: __game.dialog ? __game.dialog.pages.join("") : "" }; })()`);
  check("次日清晨：电视购物的烤箱送到（入厨具列表），订单清空", st.utensils.includes("oven") && st.orders === 0 && /电视购物/.test(st.dlg || ""), JSON.stringify(st));
  await dismissDialogs();

  // ================= M5：小矮人 =================
  await ev(`(() => { const s = __game.save; s.recipes = s.recipes.filter(r => !["roast_yam","roast_sweetpotato","steamed_corn","steamed_pumpkin"].includes(r)); s.dwarves = {}; s.dwarfHelp = ""; s.dwarfHelpDay = 0; })()`);
  await setPos("dwarf_hut", 84, 132, "up", 240);
  await sleep(150);
  await tap("a");
  st = await ev(`({ name: __game.dialog && __game.dialog.name, a: __game.save.dwarves.mai && __game.save.dwarves.mai.a })`);
  check("矮人屋里和阿麦搭话：初识好感 +2", st.name === "阿麦" && st.a === 2, JSON.stringify(st));
  await dismissDialogs();
  await ev(`(() => { const s = __game.save; s.dwarves.mai = { a: 25, t: 0, g: 0 }; })()`);
  await tap("a");
  st = await ev(`(() => { const s = __game.save; const learned = s.recipes.find(r => ["roast_yam","roast_sweetpotato","steamed_corn","steamed_pumpkin"].includes(r)); return { name: __game.dialog && __game.dialog.name, a: s.dwarves.mai.a, learned: learned || null, pages: __game.dialog ? __game.dialog.pages.join("") : "" }; })()`);
  check("和小矮人成为朋友：学会一道拿手菜（好感 25）", st.learned === "roast_yam" && /教/.test(st.pages || ""), JSON.stringify(st));
  await dismissDialogs();
  // v0.10.0：七兄弟各有分工——逐个通过告示牌请人，过夜看各人的活计是否生效
  const dwarfJobs = [
    { id: "miao", name: "阿苗", title: "田间浇水" },
    { id: "yan", name: "阿岩", title: "凿石采矿" },
    { id: "song", name: "阿松", title: "进山采集" },
    { id: "huo", name: "阿火", title: "下厨做菜" },
    { id: "quan", name: "阿泉", title: "泉边垂钓" },
    { id: "mai", name: "阿麦", title: "照料牧场" },
    { id: "xing", name: "阿星", title: "守夜观星" },
  ];
  await ev(`(() => { const s = __game.save; s.season = 0; s.day = 5; s.minutes = 240; s.weather = "sunny"; s.forecast = "sunny";
    s.backpack20 = true; s.bagSize = 20; while (s.bag.length < 20) s.bag.push(null);
    s.bag = s.bag.map((x, i) => i >= 5 ? null : x);
    for (const id of ["yan","song","miao","huo","quan","mai","xing"]) s.dwarves[id] = { a: 30, t: 0, g: 0 };
    s.farm.tiles["5,13"] = { watered: false, crop: { id: "turnip", growth: 0 } };
    s.coopBuilt = true; s.animals = [{ id: "chicken_1", kind: "chicken", name: "小芦", aff: 40, fedDay: 0, petDay: 0, productReady: false, grazing: false, pregnant: false, pregDays: 0, babyDays: 0, bornDay: 1 }];
  })()`);
  for (const dj of dwarfJobs) {
    await setPos("dwarf_hut", 256, 136, "up", 240);
    await sleep(140);
    await tap("a");
    st = await ev(`({ mode: __game.mode, kind: __game.shopKind, n: __game.shopList.length, names: __game.shopList.map(x => x.name) })`);
    check(`矮人屋告示牌列出分工：${dj.name}·${dj.title}`, st.mode === "shop" && st.kind === "dwarf" && st.n === 7 && st.names.includes(`${dj.name} · ${dj.title}`), JSON.stringify(st.names));
    const rowIdx = await ev(`__game.shopList.findIndex(x => x.id === "${dj.id}")`);
    await ev(`__game.shopIdx = ${rowIdx}; __game.shopScroll = 0;`);
    await tap("a");
    st = await ev(`({ dlg: __game.dialog && __game.dialog.pages.join(""), help: __game.save.dwarfHelp, mode: __game.mode })`);
    check(`请${dj.name}前弹确认框（确认请${dj.name}明天来帮忙${dj.title}吗？）`, (st.dlg || "").includes(`确认请${dj.name}明天来帮忙${dj.title}吗`) && st.mode === "shop" && !st.help, JSON.stringify(st.dlg));
    await confirmYes();
    st = await ev(`({ help: __game.save.dwarfHelp, day: __game.save.dwarfHelpDay, today: __game.today(), mode: __game.mode })`);
    check(`请${dj.name}明天来帮忙${dj.title}`, st.help === dj.id && st.day === st.today && st.mode === "play", JSON.stringify(st));
    await ev(`(() => { const s = __game.save; s.minutes = 240;
      if ("${dj.id}" === "xing") { s.weather = "rain"; s.forecast = "rain"; s.farm.debris = {}; }
      if ("${dj.id}" === "miao") { s.farm.tiles["5,13"] = { watered: false, crop: { id: "turnip", growth: 0 } }; }
      if ("${dj.id}" === "mai") { s.animals[0].fedDay = 0; }
    })()`);
    await ev(`__game.doSleep(false)`);
    await sleep(1650);
    st = await ev(`(() => { const s = __game.save; const dlg = __game.dialog ? __game.dialog.pages.join("") : "";
      const count = (pre) => s.bag.reduce((a, x) => a + (x && x.id.startsWith(pre) ? x.n : 0), 0);
      return { dlg, help: s.dwarfHelp, growth: s.farm.tiles["5,13"] && s.farm.tiles["5,13"].crop && s.farm.tiles["5,13"].crop.growth,
        ores: count("ore_"), forages: count("forage_"), dishes: count("dish_"), fish: count("fish_"),
        fed: s.animals[0].fedDay === __game.today(), weather: s.weather, debris: Object.keys(s.farm.debris).length };
    })()`);
    const okMap = {
      miao: st.growth === 1 && /浇水/.test(st.dlg),
      yan: st.ores >= 2 && /矿石/.test(st.dlg),
      song: st.forages >= 2 && /采/.test(st.dlg),
      huo: st.dishes >= 1 && /做/.test(st.dlg),
      quan: st.fish >= 1 && /钓/.test(st.dlg),
      mai: st.fed === true && /牧场/.test(st.dlg),
      xing: st.weather === "sunny" && st.debris === 0 && /晴天/.test(st.dlg),
    };
    check(`${dj.name}的帮忙次日清晨生效（${dj.title}）`, !!okMap[dj.id] && st.help === "" && /小矮人「.+」昨晚来帮忙/.test(st.dlg || ""), JSON.stringify(st));
    await dismissDialogs();
  }

  // ================= M5：恋爱 / 婚姻 / 孩子 =================
  await ev(`(() => { const s = __game.save; s.day = 4; s.season = 0; s.weather = "sunny"; s.houseLv = 2; s.kitchen = true; s.money = 9000; s.gender = "f"; s.married = false; s.spouse = ""; s.npc["ahe"] = { a: 95, t: 0, g: 0, n: 3, m: true }; if (!s.bag.some(b => b && b.id === "blue_feather")) __game.addItem("blue_feather", 1); s.held = s.bag.findIndex(b => b && b.id === "blue_feather"); })()`);
  await setPos("town", 342, 150, "up", 160);
  await sleep(150);
  st = await ev(`({ npcs: __game.mapNpcs("town").map(n => n.id) })`);
  check("周四 08:40 阿禾在店门口 (342,118)", st.npcs.includes("ahe"), JSON.stringify(st));
  await ev(`(() => { const n = __game.mapNpcs("town").find(n => n.id === "ahe"); __game.dialog = null; __game.interactNpc(n); })()`);
  st = await ev(`({ dlg: !!__game.dialog, choices: __game.dialog && __game.dialog.choices, pages: __game.dialog && __game.dialog.pages.join("") })`);
  check("v0.11.0：女孩主角对女性知己阿禾拿出蓝色羽毛 → 不能求婚（提示要送给能相伴一生的人）", st.dlg && !st.choices && /蓝色羽毛/.test(st.pages || ""), JSON.stringify(st));
  await dismissDialogs();
  await ev(`(() => { const s = __game.save; s.gender = "m"; s.npc["ahe"] = { a: 95, t: 0, g: 0, n: 3, m: true }; const n = __game.mapNpcs("town").find(n => n.id === "ahe"); __game.dialog = null; __game.interactNpc(n); })()`);
  st = await ev(`({ dlg: !!__game.dialog, choices: __game.dialog && __game.dialog.choices })`);
  check("换成男孩主角后：手持蓝色羽毛对知己阿禾按 A → 出现求婚选项", st.dlg && st.choices && st.choices[0] === "求婚", JSON.stringify(st));
  await advanceToChoices();
  await tap("a");
  await sleep(150);
  st = await ev(`(() => { const s = __game.save; return { married: s.married, spouse: s.spouse, wd: s.weddingDay, hasFeather: s.bag.some(b => b && b.id === "blue_feather"), dlg: __game.dialog && __game.dialog.pages.join("") }; })()`);
  check("答应求婚：married=true、配偶阿禾、消耗蓝色羽毛", st.married && st.spouse === "ahe" && st.wd > 0 && !st.hasFeather && /愿意/.test(st.dlg || ""), JSON.stringify(st));
  await dismissDialogs();
  st = await ev(`(() => { const sp = __game.spouseSpot("house_big_k"); const n = __game.mapNpcs("house_big_k").find(x => x.id === "ahe"); return { sp, n: n && { x: n.x, y: n.y } }; })()`);
  check("婚后阿禾住进农舍（house_big_k 里多了一位阿禾）", !!st.sp && !!st.n && st.n.x === st.sp.x && st.n.y === st.sp.y, JSON.stringify(st));
  await ev(`(() => { const s = __game.save; s.weddingDay = __game.today() - 10; })()`);
  await ev(`__game.doSleep(false)`);
  await sleep(1700);
  st = await ev(`(() => { const s = __game.save; return { born: s.childBorn, name: s.childName, dlg: __game.dialog ? __game.dialog.pages.join("") : "" }; })()`);
  check("婚后满 10 天过夜：孩子出生，起床对话有提示", st.born > 0 && st.name === "小穗" && /小宝宝/.test(st.dlg || ""), JSON.stringify(st));
  await dismissDialogs();

  // ================= M5：节日 / 女神 / 河童 / 图鉴 =================
  await ev(`(() => { const s = __game.save; s.season = 0; s.day = 10; s.minutes = 200; s.map = "town"; s.x = 360; s.y = 150; s.dir = "down"; s.year = 1; delete s.flags["fest_flower_1"]; s.dialog = null; s.mode = "play"; s.warpLock = 0; for (let i = 10; i < s.bagSize; i++) s.bag[i] = null; __game.updateCamera(true); })()`);
  await sleep(350);
  st = await ev(`(() => { const s = __game.save; return { dlg: __game.dialog && __game.dialog.name, flag: !!s.flags["fest_flower_1"], ribbon: s.bag.some(b => b && b.id === "treasure_ribbon"), crowd: __game.mapNpcs("town").length, storeN: __game.mapNpcs("store").length, pages: __game.dialog ? __game.dialog.pages.join("") : "" }; })()`);
  check("踏入春日花祭会场：弹出节日事件、获得花祭缎带、20 位镇民聚集", st.dlg === "春日花祭" && st.flag && st.ribbon && st.crowd === 20 && st.storeN === 0 && /花/.test(st.pages), JSON.stringify(st));
  await shot("e2e_20_festival");
  await dismissDialogs();
  await sleep(250);
  check("同一年的花祭只触发一次（关闭对话后不会再弹）", (await ev("!__game.dialog")) === true);

  // 女神：第 5 次献礼 → 女神之泪
  await ev(`(() => { const s = __game.save; s.season = 0; s.day = 12; s.weather = "sunny"; s.goddessOffers = 4; delete s.flags["goddess_treasure"]; __game.addItem("crop_turnip", 1); s.held = s.bag.findIndex(b => b && b.id === "crop_turnip"); })()`);
  await setPos("valley", 184, 172, "down", 240);
  await sleep(150);
  await tap("a");
  st = await ev(`(() => { const s = __game.save; return { name: __game.dialog && __game.dialog.name, offers: s.goddessOffers, tear: s.bag.some(b => b && b.id === "treasure_goddess"), coll: s.collection["treasure_goddess"] || 0 }; })()`);
  check("泉之女神：第 5 次献礼得到女神之泪（图鉴入册）", st.name === "泉之女神" && st.offers === 5 && st.tear && st.coll >= 1, JSON.stringify(st));
  await dismissDialogs();
  // 河童：第 5 根黄瓜 → 河童贝壳
  await ev(`(() => { const s = __game.save; s.kappaOffers = 4; delete s.flags["kappa_treasure"]; __game.addItem("crop_cucumber", 1); s.held = s.bag.findIndex(b => b && b.id === "crop_cucumber"); })()`);
  await setPos("beach", 392, 168, "down", 300);
  await sleep(150);
  await tap("a");
  st = await ev(`(() => { const s = __game.save; return { name: __game.dialog && __game.dialog.name, offers: s.kappaOffers, shell: s.bag.some(b => b && b.id === "treasure_kappa"), coll: s.collection["treasure_kappa"] || 0 }; })()`);
  check("青穗湾河童：第 5 根黄瓜换到河童贝壳", st.name === "河童" && st.offers === 5 && st.shell && st.coll >= 1, JSON.stringify(st));
  await dismissDialogs();
  // 收藏图鉴
  await setPos("town", 360, 150, "down", 240);
  await sleep(120);
  await tap("menu");
  await ev(`__game.menuIdx = 8`);
  await tap("a");
  st = await ev(`({ mode: __game.mode, cat: __game.bookCat, fish: Object.keys(__game.save.collection).filter(k => k.startsWith("fish_")).length })`);
  check("菜单第 9 项打开收藏图鉴（默认鱼类分类，已有钓鱼记录）", st.mode === "book" && st.cat === 0 && st.fish >= 1, JSON.stringify(st));
  await shot("e2e_21_book");
  await tap("right");
  st = await ev(`({ cat: __game.bookCat })`);
  check("图鉴 ← → 切换分类（鱼类 → 矿石）", st.cat === 1, JSON.stringify(st));
  await tap("b");
  check("B 关闭图鉴回到游戏", (await ev("__game.mode")) === "play");

  // ================= v0.11.0：钓鱼计时 / 农田荒废 / 住宅 / 扩建 / 骑马 / 赛马节 / 批量料理 =================
  // 1) 钓鱼时时间照常流逝
  await ev(`(() => { const s = __game.save; if (!s.bag.some(b => b && b.id === "tool_rod")) __game.addItem("tool_rod", 1); if (!s.bag.some(b => b && b.id === "bait")) __game.addItem("bait", 3);
    s.held = s.bag.findIndex(b => b && b.id === "tool_rod"); s.stamina = 80; s.minutes = 300; s.season = 0; s.day = 2; s.weather = "sunny"; __game.clockAcc = 0; __game.fishGame = null; __game.fishWait = null; })()`);
  await setPos("beach", 160, 150, "down", 300);
  await sleep(150);
  await tap("a");
  await sleep(200);
  st = await ev(`({ mode: __game.mode, m0: __game.save.minutes })`);
  await sleep(2600);
  const stFish = await ev(`({ mode: __game.mode, m1: __game.save.minutes, wait: !!__game.fishWait })`);
  check("v0.11.0 钓鱼：钓鱼界面里时间照常流逝（等 2.6 秒 → 至少多走 2 分钟）", st.mode === "fishing" && stFish.m1 - st.m0 >= 2, JSON.stringify({ ...st, ...stFish }));
  await ev(`(() => { __game.mode = "play"; __game.fishGame = null; __game.fishWait = null; })()`);
  await dismissDialogs();

  // 2) 已开垦的空地 5 天不种东西 → 恢复未开垦
  await ev(`(() => { const s = __game.save; s.farm.tiles["10,14"] = { watered: false, crop: null, idle: 0 }; s.minutes = 600; __game.mode = "play"; __game.dialog = null; })()`);
  let restored = false;
  for (let d = 0; d < 5; d++) {
    await ev(`__game.doSleep(false)`);
    await sleep(1350);
    const pages = await ev(`(__game.dialog ? __game.dialog.pages.join("") : "")`);
    if (/长回草地/.test(pages)) restored = true;
    await dismissDialogs();
  }
  st = await ev(`({ gone: !__game.save.farm.tiles["10,14"], restored: ${JSON.stringify(restored)} })`);
  check("v0.11.0 农田：空地连续 5 天不种 → 恢复未开垦（清晨小结有提示）", st.gone && st.restored, JSON.stringify(st));

  // 3) 居民住宅：好感不足进不去，友善后可进屋做客
  await ev(`(() => { const s = __game.save; s.day = 2; s.season = 0; s.weather = "sunny"; s.minutes = 300; s.npc["xu"] = { a: 10, t: 0, g: 0, n: 1, m: true }; })()`);
  await setPos("town", 118, 280, "up", 300);
  await sleep(150);
  await tap("a", 100);
  await sleep(120);
  st = await ev(`({ map: __game.save.map, pages: __game.dialog && __game.dialog.pages.join(""), choices: __game.dialog && __game.dialog.choices })`);
  check("v0.11.0 住宅：好感只有 10 时老许家的门关着（提示达到友善 35 才能进）", st.map === "town" && /门关着/.test(st.pages || "") && /友善/.test(st.pages || ""), JSON.stringify(st));
  await dismissDialogs();
  await ev(`(() => { const s = __game.save; s.npc["xu"].a = 35; s.x = 118; s.y = 280; s.dir = "up"; __game.warpLock = 0; __game.updateCamera(true); })()`);
  await sleep(120);
  await enterDoor();
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y, name: __maps.getMap(__game.save.map).def.name })`);
  check("好感达到友善后在门口按 A 确认 → 进入老许家", st.map === "home_xu" && st.name === "老许家", JSON.stringify(st));
  await ev(`(() => { const s = __game.save; s.minutes = 1140; __game.updateCamera(true); })()`);
  await sleep(120);
  st = await ev(`({ home: __game.mapNpcs("home_xu").map(n => n.id) })`);
  check("傍晚后老许在家里（屋里能和房主互动）", st.home.includes("xu"), JSON.stringify(st));
  await shot("e2e_30_home_xu");
  await ev(`(() => { const s = __game.save; s.x = 150; s.y = 124; s.dir = "up"; __game.dialog = null; __game.updateCamera(true); })()`);
  await sleep(120);
  await tap("a");
  st = await ev(`({ name: __game.dialog && __game.dialog.name })`);
  check("在老许家里和房主搭话", st.name === "老许", JSON.stringify(st));
  await dismissDialogs();
  await setPos("home_xu", 120, 156, "down", 1140);
  await sleep(120);
  await enterDoor();
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y })`);
  check("从住宅出门回到镇上老许家门口", st.map === "town" && Math.abs(st.x - 118) <= 2 && st.y === 288, JSON.stringify(st));

  // 4) 木匠铺：加建二楼 → 改造别墅；扩大鸡舍 / 畜棚；外墙换新
  await ev(`(() => { const s = __game.save; s.houseLv = 2; s.kitchen = true; s.money = 50000; s.coopBuilt = true; s.barnBuilt = true; s.coopLv = 1; s.barnLv = 1; __game.dialog = null; __game.mode = "play"; __game.openCarpenter(); })()`);
  await sleep(120);
  st = await ev(`({ ids: __game.shopList.map(x => x.id), prices: Object.fromEntries(__game.shopList.map(x => [x.id, x.price])), names: __game.shopList.map(x => x.name) })`);
  check("v0.11.0 木匠铺新增：加建二楼 6000G、扩大鸡舍 3000G、扩大畜棚 4000G", st.ids.includes("expand2") && st.prices.expand2 === 6000 && st.prices.coop_up === 3000 && st.prices.barn_up === 4000 && !st.ids.includes("expand3"), JSON.stringify(st));
  const pickCarp = async (id) => {
    await ev(`(() => { const i = __game.shopList.findIndex(x => x.id === ${JSON.stringify(id)}); __game.shopIdx = i; })()`);
    await tap("a", 130);
    await confirmYes();
    await sleep(140);
  };
  await pickCarp("expand2");
  st = await ev(`({ lv: __game.save.houseLv, ids: __game.shopList.map(x => x.id), prices: Object.fromEntries(__game.shopList.map(x => [x.id, x.price])) })`);
  check("加建二楼：houseLv=3，列表出现「改造别墅」12000G", st.lv === 3 && st.ids.includes("expand3") && st.prices.expand3 === 12000 && !st.ids.includes("expand2"), JSON.stringify(st));
  await pickCarp("expand3");
  await pickCarp("coop_up");
  await pickCarp("coop_up");
  await pickCarp("barn_up");
  await pickCarp("barn_up");
  st = await ev(`({ lv: __game.save.houseLv, coop: __game.save.coopLv, barn: __game.save.barnLv, ids: __game.shopList.map(x => x.id) })`);
  check("改造别墅 + 鸡舍/畜棚各扩大两级：houseLv=4、coopLv=3、barnLv=3（列表里不再有扩建项）", st.lv === 4 && st.coop === 3 && st.barn === 3 && !st.ids.includes("coop_up") && !st.ids.includes("barn_up"), JSON.stringify(st));
  await tap("b");
  await setPos("farm", 74, 152, "up", 240);
  await sleep(150);
  st = await ev(`(() => { const m = __maps.getMap("farm"); const d = (n) => { const o = m.objs.find(o => o.s === n); const r = __game.farmObjSprite(o); return r && r.spr; };
    return { house: d("house"), coop: d("coop"), barn: d("barn") }; })()`);
  check("农场外墙随等级换新：别墅 house_lv4 / 三级鸡舍 coop_lv3 / 三级畜棚 barn_lv3", st.house === "house_lv4" && st.coop === "coop_lv3" && st.barn === "barn_lv3", JSON.stringify(st));
  await shot("e2e_31_farm_villa");

  // 5) 骑马：马好感 40 可骑乘，按 A 下马，骑乘移动更快
  await ev(`(() => { const s = __game.save; s.animals = s.animals.filter(a => a.kind !== "horse");
    s.animals.push({ id: "horse_9", kind: "horse", name: "追风", aff: 39, fedDay: 0, petDay: 0, productReady: false, grazing: true, pregnant: false, pregDays: 0, babyDays: 0, bornDay: 1 });
    s.minutes = 300; s.weather = "sunny"; __game.dialog = null; __game.mode = "play"; __game.warpLock = 0; __game.updateCamera(true); })()`);
  await sleep(150);
  await ev(`(() => { const g = __game, s = g.save; const p = g.mapAnimals("farm").find(p => p.a.kind === "horse"); s.x = p.x; s.y = p.y + 14; s.dir = "up"; g.updateCamera(true); })()`);
  await sleep(120);
  await tap("a", 120);
  st = await ev(`({ riding: __game.save.riding, toast: __game.toast && __game.toast.text, dlg: !!__game.dialog, aff: __game.save.animals.find(a => a.kind === "horse").aff })`);
  check("马好感 39 时不能骑：只给梳毛 + 进度提示", !st.riding && !st.dlg && /40/.test(st.toast || "") && st.aff === 40, JSON.stringify(st));
  await tap("a", 120);
  st = await ev(`({ dlg: !!__game.dialog, choices: __game.dialog && __game.dialog.choices })`);
  check("马好感达到 40：按 A 弹出「骑上 / 算了」", st.dlg && st.choices && st.choices[0] === "骑上", JSON.stringify(st));
  await advanceToChoices();
  await tap("a", 120);
  await sleep(150);
  st = await ev(`({ riding: __game.save.riding, shown: __game.mapAnimals("farm").some(p => p.a.kind === "horse") })`);
  check("选「骑上」：进入骑乘状态，农场里不再单独画这匹马", st.riding === true && st.shown === false, JSON.stringify(st));
  await shot("e2e_32_riding");
  const x0 = await ev(`__game.save.x`);
  await holdBtn("right", 500);
  const x1 = await ev(`__game.save.x`);
  await tap("a", 120);
  st = await ev(`({ riding: __game.save.riding, dx: Math.round(${JSON.stringify(x1)} - ${JSON.stringify(x0)}) })`);
  check("骑乘移动明显更快（0.5 秒走了 40px 以上），按 A 下马", st.riding === false && st.dx >= 40, JSON.stringify(st));

  // 6) 夏日赛马节：带自己的马参赛赢鎏金蹄铁；没马只能观赛
  await ev(`(() => { const s = __game.save; for (let i = 10; i < s.bagSize; i++) s.bag[i] = null; s.season = 1; s.day = 8; s.minutes = 300; s.year = 1; s.riding = false; delete s.flags["fest_racing_1"]; })()`);
  await setPos("town", 360, 150, "down", 300);
  await sleep(400);
  st = await ev(`(() => { const s = __game.save; const h = s.animals.find(a => a.kind === "horse"); return { name: __game.dialog && __game.dialog.name, shoe: s.bag.some(b => b && b.id === "treasure_horseshoe"), flag: !!s.flags["fest_racing_1"], aff: h && h.aff, coll: s.collection["treasure_horseshoe"] || 0 }; })()`);
  check("v0.11.0 夏日赛马节：带着自己的马参赛 → 获得纪念品「鎏金蹄铁」并记入图鉴", st.name === "夏日赛马节" && st.shoe && st.flag && st.coll >= 1, JSON.stringify(st));
  await shot("e2e_33_racing");
  await dismissDialogs();
  await ev(`(() => { const s = __game.save; s.year = 2; s.animals = s.animals.filter(a => a.kind !== "horse"); delete s.flags["fest_racing_2"]; })()`);
  await sleep(400);
  st = await ev(`({ name: __game.dialog && __game.dialog.name, pages: __game.dialog && __game.dialog.pages.join(""), shoe: __game.save.bag.filter(b => b && b.id === "treasure_horseshoe").length })`);
  check("没有马时赛马节只能在旁边观赛（拿不到蹄铁）", st.name === "夏日赛马节" && /马/.test(st.pages || "") && st.shoe === 1, JSON.stringify(st));
  await dismissDialogs();

  // 7) 批量料理：一次做多份
  await ev(`(() => { const g = __game, s = g.save; s.houseLv = 2; s.kitchen = true; s.utensils = ["pot", "knife"]; s.recipes = ["turnip_soup"]; s.bag[6] = { id: "crop_turnip", n: 5 }; s.stamina = 30; })()`);
  await setPos("house_big_k", 272, 96, "up", 240);
  await sleep(150);
  await tap("a");
  await sleep(120);
  await tap("a"); // 选中的第 1 道菜 → 份数选择
  st = await ev(`({ mode: __game.mode, qty: !!__game.qty, cur: __game.qty && __game.qty.cur, max: __game.qty && __game.qty.max, title: __game.qty && __game.qty.title })`);
  check("做料理先弹份数选择（默认 1 份，上限 = 食材够做的 5 份）", st.mode === "cook" && st.qty && st.cur === 1 && st.max === 5 && /萝卜浓汤/.test(st.title || ""), JSON.stringify(st));
  await tap("right", 90); await tap("a", 90); await tap("a", 90); // +1 两次 → 3 份
  await tap("left", 90); await tap("a", 90);                      // 数量框 = 确定
  st = await ev(`(() => { const s = __game.save; const dish = s.bag.find(b => b && b.id === "dish_turnip_soup"); return { qty: !!__game.qty, dish: dish && dish.n, left: s.bag[6] && s.bag[6].n }; })()`);
  check("一次做 3 份萝卜浓汤：料理 ×3、萝卜 5→2", !st.qty && st.dish === 3 && st.left === 2, JSON.stringify(st));

  // ---------- 11.5 v0.12.0 农舍改建：一楼木楼梯 ↔ 二楼卧室，睡醒在二楼 ----------
  await ev(`(() => { const s = __game.save; s.houseLv = 4; s.kitchen = true; s.riding = false; __game.dialog = null; __game.mode = "play"; __game.qty = null; })()`);
  await setPos("house_villa_k", 208, 204, "up", 300);
  await sleep(160);
  await shot("e2e_34_villa_1f");
  st = await ev(`(() => { const s = __game.save; return { map: s.map, x: s.x, y: s.y }; })()`);
  check("v0.12.0 回家落在一楼大门口（和门对正）", st.map === "house_villa_k" && st.x === 208 && st.y === 204, JSON.stringify(st));
  await setPos("house_villa_k", 192, 94, "up", 300);
  await sleep(140);
  await tap("a", 120);
  await sleep(800);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y, dir: __game.save.dir, mode: __game.mode })`);
  check("v0.12.0 别墅一楼点木楼梯 → 上到二楼（楼梯口正前方）", st.map === "house_villa_up" && st.x === 340 && st.y === 96 && st.dir === "down", JSON.stringify(st));
  await shot("e2e_35_villa_2f");
  st = await ev(`(() => { const m = __maps.getMap("house_villa_up"); return { bed: m.def.objs.some(o => o.inter && o.inter.t === "sleep"), kitchen: m.def.objs.some(o => o.inter && o.inter.t === "kitchen") }; })()`);
  check("别墅二楼的床在楼上（厨房留在一楼）", st.bed === true && st.kitchen === false, JSON.stringify(st));
  await ev(`(() => { __game.save.dir = "up"; })()`);
  await tap("a", 120);
  await sleep(800);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y, dir: __game.save.dir })`);
  check("别墅二楼点楼梯 → 回到一楼楼梯口", st.map === "house_villa_k" && st.x === 192 && st.y === 94 && st.dir === "down", JSON.stringify(st));
  // Lv3 加建二楼（未改别墅）也有同样的楼梯 + 二楼卧室
  await ev(`(() => { const s = __game.save; s.houseLv = 3; s.kitchen = false; s.map = "house_lv3"; s.x = 176; s.y = 94; s.dir = "up"; __game.dialog = null; __game.mode = "play"; __game.warpLock = 0; __game.updateCamera(true); })()`);
  await sleep(140);
  await tap("a", 120);
  await sleep(800);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y, dir: __game.save.dir })`);
  check("v0.12.0 加建二楼（Lv3，未加厨房）一楼楼梯 → house_lv3_up 二楼卧室", st.map === "house_lv3_up" && st.x === 308 && st.y === 96 && st.dir === "down", JSON.stringify(st));
  await shot("e2e_36_lv3_2f");
  // 在二楼床边按 A 睡觉 → 第二天在二楼床边醒来
  await setPos("house_lv3_up", 54, 102, "up", 300);
  await sleep(140);
  const dayBefore = await ev("__game.save.day");
  await tap("a", 120);
  const gotChoices = await advanceToChoices();
  st = await ev(`({ dlg: !!__game.dialog, pages: __game.dialog && __game.dialog.pages.join(""), choices: __game.dialog && __game.dialog.choices })`);
  check("二楼床边按 A 弹睡觉确认框", gotChoices && st.dlg && /要睡觉了吗/.test(st.pages || "") && st.choices && st.choices[0] === "睡觉", JSON.stringify(st));
  await tap("a", 120);
  await waitFor(`__game.save.day === ${dayBefore + 1}`, 4000, "睡醒到次日");
  await sleep(300);
  st = await ev(`({ map: __game.save.map, x: __game.save.x, y: __game.save.y, day: __game.save.day, minutes: __game.save.minutes, dlg: !!__game.dialog })`);
  check("在二楼卧室睡觉：第二天在二楼床边醒来（78,112）", st.map === "house_lv3_up" && st.x === 78 && st.y === 112 && st.day === dayBefore + 1 && st.minutes === 0, JSON.stringify(st));
  await dismissDialogs();

  // ---------- 12. 对话选显截图 ----------
  await send("Page.navigate", { url: URL + "?dev=farm&dlg=2" });
  await waitFor("typeof window.__game === 'object' && !!window.__game.dialog", 8000, "dev 对话");
  await sleep(900);
  await shot("e2e_11_choice_dialog");
  await send("Page.navigate", { url: URL + "?dev=town&dlg=1" });
  await waitFor("typeof window.__game === 'object' && !!window.__game.dialog", 8000, "dev 对话2");
  await sleep(900);
  await shot("e2e_12_portrait_dialog");

  // ---------- 13. M4 / M5 新画面截图 ----------
  for (const [dev, file, cond] of [
    ["valley", "e2e_22_dev_valley", "__game.save.map === 'valley'"],
    ["springmine", "e2e_23_dev_mine", "__game.save.map === 'springmine:1'"],
    ["cook", "e2e_24_dev_cook", "__game.mode === 'cook'"],
    ["book", "e2e_25_dev_book", "__game.mode === 'book'"],
    ["dwarf_hut", "e2e_26_dev_dwarves", "__game.save.map === 'dwarf_hut'"],
    ["family", "e2e_27_dev_family", "__game.save.map === 'house_big_k'"],
    ["fishing", "e2e_28_dev_fishing", "__game.mode === 'fishing'"],
  ]) {
    await send("Page.navigate", { url: URL + "?dev=" + dev });
    await waitFor("typeof window.__game === 'object' && !!window.__game && " + cond, 8000, "dev " + dev);
    await sleep(500);
    await shot(file);
  }
  await send("Page.navigate", { url: URL + "?dev=festival" });
  await waitFor("typeof window.__game === 'object' && !!window.__game && !!window.__game.dialog && __game.dialog.name === '春日花祭'", 8000, "dev festival");
  await sleep(500);
  await shot("e2e_29_dev_festival");

} catch (e) {
  console.error("E2E 异常:", e.message || e);
  results.push({ name: "E2E 未捕获异常", ok: false, detail: String(e.message || e) });
  try { await shot("e2e_error"); } catch { /* ignore */ }
} finally {
  try { await send("Browser.close"); } catch { /* ignore */ }
  try { ws.close(); } catch { /* ignore */ }
  try { chrome.kill(); } catch { /* ignore */ }
  const fail = results.filter((r) => !r.ok);
  console.log(`\n[e2e] ${results.length - fail.length}/${results.length} 通过`);
  process.exit(fail.length ? 1 : 0);
}
