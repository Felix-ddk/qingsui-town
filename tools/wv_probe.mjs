// 通过 CDP 探测 WebView2（正式 exe 调试端口）中的游戏状态并执行表达式
// 用法: node tools/wv_probe.mjs 9229 "expr1" "expr2" ...   （也支持 --shot=name 截图）
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = process.argv[2] || "9229";
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = list.find((t) => t.type === "page");
if (!page) { console.error("no page"); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pend = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
for (const arg of process.argv.slice(3)) {
  if (arg.startsWith("--shot=")) {
    const r = await send("Page.captureScreenshot", { format: "png" });
    mkdirSync(path.join(root, ".tmp", "shots"), { recursive: true });
    writeFileSync(path.join(root, ".tmp", "shots", arg.slice(7) + ".png"), Buffer.from(r.result.data, "base64"));
    console.log("[shot]", arg.slice(7));
  } else {
    const r = await send("Runtime.evaluate", { expression: arg, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log("[err]", JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    else console.log("[eval]", typeof r.result.result.value === "string" ? r.result.result.value : JSON.stringify(r.result.result.value));
  }
}
ws.close();
process.exit(0);
