import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { cwd: root, stdio: "inherit", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
  if (r.error) { console.error("无法执行", cmd, r.error.message); process.exit(1); }
  if (r.status !== 0) process.exit(r.status ?? 1);
}
const esbuild = path.join(root, "node_modules", "esbuild", "bin", "esbuild");
// 类型检查（有错才输出）
const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
const tr = spawnSync(process.execPath, [tsc, "--noEmit", "-p", "tsconfig.json"], { cwd: root, stdio: "inherit" });
if (tr.status !== 0) { console.error("[test] tsc 类型检查未通过"); process.exit(1); }
run(process.execPath, [esbuild, "tests/logic.test.ts", "--bundle", "--format=esm", "--platform=node", "--packages=external", "--outfile=.tmp/logic.test.mjs"]);
run(process.execPath, ["--test", ".tmp/logic.test.mjs"]);
