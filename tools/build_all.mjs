// 一键全流程：web → 逻辑测试 → Windows(exe+安装包) → Android(APK)
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
function run(name, argv) {
  console.log("\n========== " + name + " ==========");
  const r = spawnSync(process.execPath, argv, { cwd: root, stdio: "inherit" });
  if (r.status !== 0) { console.error("[build_all] 失败于: " + name); process.exit(r.status ?? 1); }
}
run("构建 web 资源", [path.join(root, "tools", "build_web.mjs")]);
run("类型检查 + 逻辑测试", [path.join(root, "tools", "run_tests.mjs")]);
run("Windows 版 + 安装包", [path.join(root, "tools", "build_win.mjs"), "--skip-web"]);
run("Android APK", [path.join(root, "tools", "build_android.mjs"), "--skip-web"]);
console.log("\n[build_all] 全部完成");
