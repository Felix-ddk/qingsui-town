import { spawnSync } from "node:child_process";
import { existsSync, statSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { cwd: root, stdio: "inherit", shell: false, env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
  if (r.error) { console.error("无法执行", cmd, r.error.message); process.exit(1); }
  if (r.status !== 0) process.exit(r.status ?? 1);
}
// 1) 字体子集（扫描 src 里出现的全部字符）
run("python", ["tools/art/gen_font.py"]);
// 2) 精灵图集（--assets 或缺失时重建）
if (args.includes("--assets") || !existsSync(path.join(root, "src/generated/atlas.json")) || !existsSync(path.join(root, "web/assets/atlas.png"))) {
  run("python", ["tools/art/gen_assets.py"]);
}
// 3) 打包 game.js
const esbuild = path.join(root, "node_modules", "esbuild", "bin", "esbuild");
run(process.execPath, [esbuild, "src/main.ts", "--bundle", "--format=iife", "--target=es2020", "--minify", "--legal-comments=none", "--outfile=web/game.js"]);

function dirSize(p) {
  let s = 0;
  for (const f of readdirSync(p)) {
    const fp = path.join(p, f);
    const st = statSync(fp);
    s += st.isDirectory() ? dirSize(fp) : st.size;
  }
  return s;
}
const total = dirSize(path.join(root, "web"));
console.log(`[build_web] web/ 合计 ${(total / 1024).toFixed(1)} KB  (game.js ${(statSync(path.join(root, "web/game.js")).size / 1024).toFixed(1)} KB)`);
