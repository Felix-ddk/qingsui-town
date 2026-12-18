// Windows 构建：打包 web → MSVC 编译壳 → 组装 build/win →（可选）Inno Setup 生成安装包
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, cpSync, statSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
function run(cmd, argv, opt = {}) {
  const r = spawnSync(cmd, argv, { cwd: root, stdio: "inherit", shell: false, ...opt });
  if (r.error) { console.error("无法执行", cmd, r.error.message); process.exit(1); }
  if (r.status !== 0) { console.error("命令失败", cmd, argv.join(" ")); process.exit(r.status ?? 1); }
  return r;
}
function dirSize(p) {
  let s = 0;
  for (const f of readdirSync(p)) { const fp = path.join(p, f); const st = statSync(fp); s += st.isDirectory() ? dirSize(fp) : st.size; }
  return s;
}

// 1) web 资源
if (!args.includes("--skip-web")) run(process.execPath, [path.join(root, "tools", "build_web.mjs")]);

// 2) 编译壳
const MSVC = "C:\\Program Files (x86)\\Microsoft Visual Studio\\18\\BuildTools\\VC\\Tools\\MSVC\\14.50.35717";
const SDK = "C:\\Program Files (x86)\\Windows Kits\\10";
const SDKV = "10.0.26100.0";
const WV = path.join(root, ".tools", "sdk", "webview2", "pkg", "build", "native");
const outDir = path.join(root, "build", "win");
mkdirSync(outDir, { recursive: true });
const env = {
  ...process.env,
  INCLUDE: [`${MSVC}\\include`, `${SDK}\\Include\\${SDKV}\\ucrt`, `${SDK}\\Include\\${SDKV}\\um`, `${SDK}\\Include\\${SDKV}\\shared`, `${SDK}\\Include\\${SDKV}\\winrt`, `${WV}\\include`].join(";"),
  LIB: [`${MSVC}\\lib\\x64`, `${SDK}\\Lib\\${SDKV}\\ucrt\\x64`, `${SDK}\\Lib\\${SDKV}\\um\\x64`].join(";"),
  PATH: [`${MSVC}\\bin\\Hostx64\\x64`, `${SDK}\\bin\\${SDKV}\\x64`, process.env.PATH || ""].join(";"),
  MSYS2_ARG_CONV_EXCL: "*",
};
// 图标与版本资源
run(`${SDK}\\bin\\${SDKV}\\x64\\rc.exe`, ["/nologo", "/fo", path.join(outDir, "app.res"), "app.rc"], { cwd: path.join(root, "shells", "windows"), env });
// 编译 + 链接（静态链 WebView2Loader，不依赖额外 DLL）
run("cl.exe", [
  "-nologo", "-utf-8", "-std:c++17", "-EHsc", "-O2", "-MT", "-DUNICODE", "-D_UNICODE",
  path.join(root, "shells", "windows", "main.cpp"),
  path.join(outDir, "app.res"),
  "-link", "-SUBSYSTEM:WINDOWS", "-OUT:" + path.join(outDir, "QingsuiTown.exe"),
  path.join(WV, "x64", "WebView2LoaderStatic.lib"),
  "user32.lib", "gdi32.lib", "shell32.lib", "ole32.lib", "advapi32.lib", "version.lib", "shlwapi.lib",
  "-OPT:REF", "-OPT:ICF",
], { cwd: outDir, env });
// 清理中间文件
for (const f of ["main.obj", "app.res"]) { try { rmSync(path.join(outDir, f), { force: true }); } catch { /* ignore */ } }

// 3) 拷贝 web 资源
const webOut = path.join(outDir, "web");
rmSync(webOut, { recursive: true, force: true });
cpSync(path.join(root, "web"), webOut, { recursive: true });

const exeSize = statSync(path.join(outDir, "QingsuiTown.exe")).size;
console.log(`[build_win] QingsuiTown.exe ${(exeSize / 1024).toFixed(1)} KB，web/ ${(dirSize(webOut) / 1024).toFixed(1)} KB，安装目录合计 ${((exeSize + dirSize(webOut)) / 1024).toFixed(1)} KB`);

// 4) 自研安装程序（C++，无外部依赖）：打包 payload → 编译 setup.exe
if (args.includes("--no-installer")) process.exit(0);
const VER = "0.12.0";
function buildPayload() {
  const files = [];
  files.push([path.join(outDir, "QingsuiTown.exe"), "QingsuiTown.exe"]);
  const walk = (dir, rel) => {
    for (const f of readdirSync(dir)) {
      const fp = path.join(dir, f);
      const st = statSync(fp);
      if (st.isDirectory()) walk(fp, rel + "/" + f);
      else files.push([fp, rel + "/" + f]);
    }
  };
  walk(webOut, "web");
  const parts = [];
  const head = Buffer.alloc(4); head.writeUInt32LE(files.length, 0); parts.push(head);
  for (const [abs, rel] of files) {
    const name = Buffer.from(rel, "utf8");
    const data = readFileSync(abs);
    const nm = Buffer.alloc(2); nm.writeUInt16LE(name.length, 0);
    const sz = Buffer.alloc(4); sz.writeUInt32LE(data.length, 0);
    parts.push(nm, name, sz, data);
  }
  const buf = Buffer.concat(parts);
  writeFileSync(path.join(outDir, "payload.bin"), buf);
  return { bytes: buf.length, count: files.length };
}
const pl = buildPayload();
const iconPath = path.join(root, "shells", "windows", "icon.ico");
const manifestPath = path.join(root, "shells", "windows", "setup.manifest");
const vc = VER.split(".").map((n) => parseInt(n, 10) || 0);
const verCsv = `${vc[0]},${vc[1]},${vc[2] ?? 0},0`;
writeFileSync(path.join(outDir, "setup.rc"), [
  `101 RCDATA "${path.join(outDir, "payload.bin")}"`,
  `2 ICON "${iconPath}"`,
  `1 24 "${manifestPath}"`,
  "1 VERSIONINFO",
  `FILEVERSION ${verCsv}`,
  `PRODUCTVERSION ${verCsv}`,
  "FILEOS 0x4",
  "FILETYPE 0x1",
  "BEGIN",
  "  BLOCK \"StringFileInfo\"",
  "  BEGIN",
  "    BLOCK \"040904B0\"",
  "    BEGIN",
  "      VALUE \"CompanyName\", \"Qingsui Town\"",
  "      VALUE \"FileDescription\", \"Qingsui Town Setup\"",
  `      VALUE \"FileVersion\", \"${VER}\"`,
  "      VALUE \"ProductName\", \"Qingsui Town\"",
  `      VALUE \"ProductVersion\", \"${VER}\"`,
  "    END",
  "  END",
  "  BLOCK \"VarFileInfo\"",
  "  BEGIN",
  "    VALUE \"Translation\", 0x0409, 1200",
  "  END",
  "END",
  "",
].join("\n"), "utf8");
run(`${SDK}\\bin\\${SDKV}\\x64\\rc.exe`, ["/nologo", "/fo", path.join(outDir, "setup.res"), "setup.rc"], { cwd: outDir, env });
const setupOut = path.join(root, "build", `QingsuiTown-Setup-${VER}.exe`);
run("cl.exe", [
  "-nologo", "-utf-8", "-std:c++17", "-EHsc", "-O2", "-MT", "-DUNICODE", "-D_UNICODE",
  path.join(root, "shells", "windows", "setup.cpp"),
  path.join(outDir, "setup.res"),
  "-link", "-SUBSYSTEM:WINDOWS", "-OUT:" + setupOut,
  "user32.lib", "gdi32.lib", "shell32.lib", "ole32.lib", "advapi32.lib", "uuid.lib", "shlwapi.lib",
  "-OPT:REF", "-OPT:ICF",
], { cwd: outDir, env });
for (const f of ["setup.obj", "setup.res", "payload.bin"]) { try { rmSync(path.join(outDir, f), { force: true }); } catch { /* ignore */ } }
if (existsSync(setupOut)) console.log(`[build_win] 安装包 build/QingsuiTown-Setup-${VER}.exe ${(statSync(setupOut).size / 1024 / 1024).toFixed(2)} MB（payload ${(pl.bytes / 1024).toFixed(1)} KB，${pl.count} 个文件）`);

// 5) 免安装便携包（ZIP）：给 360 等安全软件拦截安装器时兜底；解压即玩，右键主程序可「发送到 → 桌面快捷方式」
{
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
  const top = `青穗小镇-便携版`;
  const note = [
    `青穗小镇 v${VER} 便携版（免安装）`,
    "",
    "1. 把整个文件夹解压到任意有写入权限的位置（例如 D:\\Games\\QingsuiTown）。",
    "2. 双击 QingsuiTown.exe 即可游玩；存档保存在 文档\\青穗小镇\\（多命名存档，与安装版互通）。",
    "3. 创建桌面快捷方式：右键 QingsuiTown.exe →（Win11 先点「显示更多选项」）→「发送到」→「桌面快捷方式」。",
    "4. 如果 360 安全卫士 / 杀毒软件拦截了 Setup 安装包（提示安装成功却没有快捷方式、主程序消失），",
    "   请优先使用本便携包：由系统解压出来的文件不会被拦截，解压后直接运行即可。",
    "",
    "安装版与便携版内容相同（同一个 QingsuiTown.exe 与 web 资源），二选一即可。",
    "",
  ].join("\r\n");
  const entries = [];
  const walkWeb = (dir, rel) => {
    for (const f of readdirSync(dir)) {
      const fp = path.join(dir, f);
      if (statSync(fp).isDirectory()) walkWeb(fp, rel + "/" + f);
      else entries.push({ name: `${top}/web/${rel}/${f}`.replace(/\/+/g, "/"), data: readFileSync(fp) });
    }
  };
  entries.push({ name: `${top}/使用说明.txt`, data: Buffer.from(note, "utf8") });
  entries.push({ name: `${top}/QingsuiTown.exe`, data: readFileSync(path.join(outDir, "QingsuiTown.exe")) });
  walkWeb(path.join(outDir, "web"), "");
  const locals = []; const centrals = []; let offset = 0;
  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, "utf8");
    const crc = crc32(e.data); const size = e.data.length;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8);
    lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(size, 18); lh.writeUInt32LE(size, 22); lh.writeUInt16LE(nameBuf.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, nameBuf, e.data);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(0, 10); ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(size, 20); ch.writeUInt32LE(size, 24); ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32); ch.writeUInt16LE(0, 34); ch.writeUInt16LE(0, 36); ch.writeUInt32LE(0, 38); ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);
    offset += lh.length + nameBuf.length + e.data.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(0, 4); eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12); eocd.writeUInt32LE(offset, 16); eocd.writeUInt16LE(0, 20);
  const zipOut = path.join(root, "build", `QingsuiTown-Portable-${VER}.zip`);
  writeFileSync(zipOut, Buffer.concat([...locals, centralBuf, eocd]));
  console.log(`[build_win] 便携包 build/QingsuiTown-Portable-${VER}.zip ${(statSync(zipOut).size / 1024).toFixed(1)} KB（${entries.length} 个文件，解压即玩）`);
}
