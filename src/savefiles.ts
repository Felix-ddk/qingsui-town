// 多存档共用的名字校验与旧字段兼容辅助（纯函数，可单测）。
export const SAVE_NAME_MAX = 16;

/** 返回错误文案；通过时为 null。名字同时用作 PC/手机上的 JSON 文件名。 */
export function validateSaveName(raw: string, existing: string[] = [], ignore?: string): string | null {
  const name = (raw || "").trim();
  if (!name) return "请输入存档名称。";
  if (name.length > SAVE_NAME_MAX) return `名称最多 ${SAVE_NAME_MAX} 个字。`;
  if (/[\\/:*?"<>|\u0000-\u001f]/.test(name)) return "名称里不能有 \\ / : * ? \" < > | 这些符号。";
  if (name === "." || name === ".." || name.startsWith(".")) return "名称不能以点开头。";
  if (existing.some((n) => n === name && n !== ignore)) return "已有同名的存档，请换一个名称。";
  return null;
}

export function cleanSaveName(raw: string, fallback = "存档"): string {
  const s = (raw || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/^\.+/, "").replace(/\s+/g, " ").trim().slice(0, SAVE_NAME_MAX);
  return s || fallback;
}

export function uniqueSaveName(raw: string, existing: string[]): string {
  const base = cleanSaveName(raw);
  if (!existing.includes(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const suffix = "(" + i + ")";
    const stem = base.slice(0, Math.max(1, SAVE_NAME_MAX - suffix.length));
    const name = stem + suffix;
    if (!existing.includes(name)) return name;
  }
  return cleanSaveName(base + Date.now().toString(36));
}

export function fileNameToSaveName(fileName: string): string {
  const n = fileName.replace(/\.json$/i, "").split(/[\\/]/).pop() || "";
  return cleanSaveName(n, "导入存档");
}
