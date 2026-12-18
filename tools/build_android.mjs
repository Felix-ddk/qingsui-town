// Android 构建：不依赖 Gradle —— aapt2 编译资源 → link → javac → d8 → zipalign → apksigner
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, cpSync, rmSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const SDK = "D:\\Android\\Sdk";
const BT = path.join(SDK, "build-tools", "36.0.0");
const ANDROID_JAR = path.join(SDK, "platforms", "android-36", "android.jar");
const JAVA = "D:\\java\\bin\\java.exe";
const JAVAC = "D:\\java\\bin\\javac.exe";
const JARTOOL = "D:\\java\\bin\\jar.exe";
const KEYTOOL = "D:\\java\\bin\\keytool.exe";
const VER = "0.12.0";

function run(cmd, argv, opt = {}) {
  const r = spawnSync(cmd, argv, { cwd: root, stdio: "inherit", shell: false, ...opt });
  if (r.error) { console.error("无法执行", cmd, r.error.message); process.exit(1); }
  if (r.status !== 0) { console.error("命令失败", cmd, argv.slice(0, 6).join(" ")); process.exit(r.status ?? 1); }
  return r;
}
function walk(dir, out = []) {
  for (const f of readdirSync(dir)) { const fp = path.join(dir, f); if (statSync(fp).isDirectory()) walk(fp, out); else out.push(fp); }
  return out;
}

if (!args.includes("--skip-web")) run(process.execPath, [path.join(root, "tools", "build_web.mjs")]);

const work = path.join(root, "build", "android");
rmSync(work, { recursive: true, force: true });
for (const d of ["gen", "classes", "dex", "apkassets/assets"]) mkdirSync(path.join(work, d), { recursive: true });
cpSync(path.join(root, "web"), path.join(work, "apkassets", "assets", "web"), { recursive: true });

const AAPT2 = path.join(BT, "aapt2.exe");
// 1) 编译资源
run(AAPT2, ["compile", "--dir", path.join(root, "shells", "android", "res"), "-o", path.join(work, "res.zip")]);
// 2) 链接资源 + 清单，生成 R.java 与 base.apk（assets 稍后用 jar 以正斜杠路径写入，避免 Windows 反斜杠问题）
run(AAPT2, [
  "link", "-o", path.join(work, "base.apk"),
  "-I", ANDROID_JAR,
  "--manifest", path.join(root, "shells", "android", "AndroidManifest.xml"),
  "--java", path.join(work, "gen"),
  path.join(work, "res.zip"),
  "--min-sdk-version", "24", "--target-sdk-version", "35",
  "--version-code", "13", "--version-name", VER,
  "--auto-add-overlay",
]);
// 3) javac
const javaFiles = [
  path.join(work, "gen", "com", "qingsuitown", "game", "R.java"),
  path.join(root, "shells", "android", "MainActivity.java"),
];
run(JAVAC, ["-encoding", "UTF-8", "-source", "11", "-target", "11", "-Xlint:-options", "-classpath", ANDROID_JAR, "-d", path.join(work, "classes"), ...javaFiles]);
// 4) d8 → classes.dex
const classFiles = walk(path.join(work, "classes")).filter((f) => f.endsWith(".class"));
run(JAVA, ["-cp", path.join(BT, "lib", "d8.jar"), "com.android.tools.r8.D8", "--release", "--min-api", "24", "--lib", ANDROID_JAR, "--output", path.join(work, "dex"), ...classFiles]);
// 5) 把 assets/web 与 classes.dex 放进 apk（jar 工具统一用正斜杠路径）
run(JARTOOL, ["--update", "--file", path.join(work, "base.apk"), "-C", path.join(work, "apkassets"), "assets", "-C", path.join(work, "dex"), "classes.dex"]);
// 6) zipalign
run(path.join(BT, "zipalign.exe"), ["-f", "-p", "4", path.join(work, "base.apk"), path.join(work, "aligned.apk")]);
// 7) 签名（用本机 debug.keystore；没有就现生成一个）
const ksDir = path.join(root, ".tools", "android");
const ks = path.join(ksDir, "qingsui.keystore");
if (!existsSync(ks)) {
  mkdirSync(ksDir, { recursive: true });
  run(KEYTOOL, ["-genkeypair", "-keystore", ks, "-storepass", "qingsui123", "-keypass", "qingsui123", "-alias", "qingsui", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-dname", "CN=Qingsui Town"]);
}
const outApk = path.join(root, "build", `QingsuiTown-${VER}.apk`);
run(JAVA, ["-jar", path.join(BT, "lib", "apksigner.jar"), "sign", "--ks", ks, "--ks-pass", "pass:qingsui123", "--ks-key-alias", "qingsui", "--key-pass", "pass:qingsui123", "--out", outApk, path.join(work, "aligned.apk")]);
// 8) 校验
const vr = spawnSync(JAVA, ["-jar", path.join(BT, "lib", "apksigner.jar"), "verify", "--verbose", outApk], { cwd: root, encoding: "utf8" });
console.log("[android] apksigner verify:", (vr.stdout || vr.stderr || "").split(/\r?\n/).filter(Boolean).slice(0, 4).join(" | "));
const bg = spawnSync(AAPT2, ["dump", "badging", outApk], { cwd: root, encoding: "utf8" });
const lines = (bg.stdout || "").split(/\r?\n/).filter((l) => /package:|application-label:|sdkVersion|targetSdkVersion|launchable-activity/.test(l));
console.log(lines.join("\n"));
console.log(`[android] build/QingsuiTown-${VER}.apk  ${(statSync(outApk).size / 1024).toFixed(1)} KB`);
