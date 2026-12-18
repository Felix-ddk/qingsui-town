// 本地静态服务器（开发/截图自检用）：node tools/serve.mjs [port] [dir]
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = parseInt(process.argv[2] || "8765", 10);
const dir = path.resolve(root, process.argv[3] || "web");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".png": "image/png", ".json": "application/json", ".css": "text/css" };

http.createServer(async (req, res) => {
  try {
    const u = decodeURIComponent((req.url || "/").split("?")[0]);
    let fp = path.join(dir, u === "/" ? "index.html" : u);
    if (!fp.startsWith(dir)) { res.writeHead(403); res.end(); return; }
    const st = await stat(fp);
    if (st.isDirectory()) fp = path.join(fp, "index.html");
    const buf = await readFile(fp);
    res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(buf);
  } catch {
    res.writeHead(404); res.end("not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`[serve] http://127.0.0.1:${port}/  ->  ${dir}`));
