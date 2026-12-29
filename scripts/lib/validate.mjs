// 与 Aidle Rust 宿主（manifest.rs / security.rs / packager.rs）对齐的校验与权限对比逻辑
import fs from "node:fs";
import path from "node:path";

export const MAX_FILE_BYTES = 512 * 1024;
export const MAX_PACKAGE_BYTES = 2 * 1024 * 1024;
export const MAX_PACKAGE_FILES = 64;
export const MAX_ICON_BYTES = 64 * 1024;
const MINIFIED_LINE_WARN_CHARS = 4000;

const KNOWN_DATA_TOPICS = new Set(["quote", "time", "calendar", "system"]);
const KNOWN_CATEGORIES = new Set([
  "finance",
  "time",
  "productivity",
  "system",
  "ai",
  "info",
  "dev",
  "fun",
]);
const RESERVED_PLUGIN_DIRS = new Set(["registry", "registry-cache", "bundled"]);
const RESERVED_COMMUNITY_PREFIXES = ["com.aidle.", "aidle.", "local.", "user."];
const WINDOWS_RESERVED = new Set([
  "con", "prn", "aux", "nul",
  "com1", "com2", "com3", "com4", "com5", "com6", "com7", "com8", "com9",
  "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9",
]);

const IGNORED_DIRS = new Set([".git", "node_modules", "_aidle", "dist", "target"]);
const IGNORED_ROOT_FILES = new Set([
  "package.json",
  "package-lock.json",
  "pnpm-lock.yaml",
  "readme.md",
  "license",
  "license.md",
  ".gitignore",
  ".ds_store",
  "thumbs.db",
]);

const TEXT_EXTS = [".html", ".htm", ".js", ".mjs", ".css", ".svg", ".json", ".md", ".txt"];

const BLOCK_RULES = [
  [/__TAURI__|__TAURI_INTERNALS__|__TAURI_IPC__/i, "禁止访问 Tauri 内部对象"],
  [
    /\b(?:window|self|globalThis|frames)\s*(?:\.\s*|\[\s*["'`])(?:parent|top|opener)\b|(?:^|[^.\w$-])(?:parent|top|opener)\s*\.\s*(?:postMessage|location|document|window|eval|frames)\b/,
    "禁止访问父窗口/顶层上下文（window.parent / top / opener）",
  ],
  [/<script\b[^>]*\bsrc\s*=\s*["']\s*https?:\/\//i, "禁止引入远程 <script> 脚本"],
  [/<iframe\b/i, "禁止在组件内嵌套 <iframe>"],
];
const WARN_RULES = [
  [/\beval\s*\(/, "检测到 eval() 动态执行"],
  [/\bnew\s+Function\s*\(/, "检测到 new Function() 动态执行"],
];

export function parseSemver(raw) {
  if (typeof raw !== "string") return null;
  const core = raw.trim().split(/[-+]/)[0];
  const parts = core.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.map((p) => Number(p));
}

export function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export function validatePluginId(id) {
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9._-]{2,63}$/.test(id) || id.includes("..")) {
    return `非法插件 id "${id}"`;
  }
  const first = id.split(".")[0];
  if (WINDOWS_RESERVED.has(first) || RESERVED_PLUGIN_DIRS.has(id)) {
    return `插件 id "${id}" 使用了系统或宿主保留名称`;
  }
  return null;
}

export function validatePackagePath(rel) {
  if (
    !rel ||
    rel.length > 200 ||
    /[\\:\0]/.test(rel) ||
    rel.startsWith("/") ||
    rel.split("/").some((s) => !s || s.startsWith(".") || /[. ]$/.test(s) || /[\x00-\x1f]/.test(s))
  ) {
    return `非法包内文件路径：${rel}`;
  }
  return null;
}

/**
 * 规范化 permissions，输出结构与 Rust `PluginPermissions` + `normalize_permissions` 序列化结果完全一致
 * （用于计算与客户端一致的 `permissionsSha256`）。
 */
export function normalizePermissions(raw = {}) {
  const data = [...new Set((Array.isArray(raw.data) ? raw.data : []).map(String))].sort();
  const network = [
    ...new Set((Array.isArray(raw.network) ? raw.network : []).map(normalizeNetworkOrigin)),
  ].sort();
  const out = {
    data,
    network,
    storage: Boolean(raw.storage),
    notify: Boolean(raw.notify),
  };
  if (raw.hotkey) out.hotkey = true;
  if (raw.clipboardWrite) out.clipboardWrite = true;
  if (Array.isArray(raw.fsRead) && raw.fsRead.length > 0) {
    const merged = new Map();
    for (const s of raw.fsRead) {
      const key = String(s.settingKey || "").trim();
      const set = merged.get(key) || new Set();
      for (const f of Array.isArray(s.files) ? s.files : []) {
        const t = String(f).trim();
        if (t) set.add(t);
      }
      merged.set(key, set);
    }
    out.fsRead = [...merged.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([settingKey, set]) => ({ settingKey, files: [...set].sort() }));
  }
  if (raw.loopbackInsecureTls) out.loopbackInsecureTls = true;
  return out;
}

export function normalizeNetworkOrigin(raw) {
  const s = String(raw || "").trim();
  if (!s) throw new Error("网络白名单条目不能为空");
  const candidate = s.includes("://") ? s : `https://${s}`;
  // 本机回环动态端口通配：https://127.0.0.1:* / http://localhost:* / https://[::1]:*
  const dynMatch = candidate.match(/^(https?):\/\/(127\.0\.0\.1|localhost|\[::1\]):\*$/i);
  if (dynMatch) {
    return `${dynMatch[1].toLowerCase()}://${dynMatch[2].toLowerCase()}:*`;
  }
  if (candidate.includes("*")) {
    throw new Error(`公网或非回环地址禁止通配符：${raw}`);
  }
  let u;
  try {
    u = new URL(candidate);
  } catch {
    throw new Error(`非法网络 origin：${raw}`);
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    throw new Error(`仅允许 http/https origin：${raw}`);
  }
  if (u.username || u.password) {
    throw new Error(`origin 禁止携带账号密码：${raw}`);
  }
  if ((u.pathname && u.pathname !== "/") || u.search || u.hash) {
    throw new Error(`网络白名单必须为精确 origin，禁止路径或查询参数：${raw}`);
  }
  return u.origin.toLowerCase();
}

export function collectPluginSourceFiles(rootDir) {
  const files = new Map();
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(`源码目录包含非法符号链接：${path.relative(rootDir, full)}`);
      }
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name.toLowerCase())) continue;
        walk(full);
      } else if (entry.isFile()) {
        const rel = path.relative(rootDir, full).replace(/\\/g, "/");
        const lower = entry.name.toLowerCase();
        if (lower === ".ds_store" || lower === "thumbs.db" || lower.endsWith(".aidlepkg")) {
          continue;
        }
        if (!rel.includes("/") && IGNORED_ROOT_FILES.has(lower)) continue;
        files.set(rel, fs.readFileSync(full));
      }
    }
  }
  walk(rootDir);
  return files;
}

export function lintSourceDir(rootDir, { communityPublisher, official = false, expectedId, expectedVersion } = {}) {
  const errors = [];
  const warnings = [];
  let files;
  try {
    files = collectPluginSourceFiles(rootDir);
  } catch (err) {
    return { ok: false, errors: [err.message], warnings, files: new Map(), manifest: null, normalizedPermissions: null };
  }

  if (!files.has("manifest.json")) {
    errors.push("缺少 manifest.json");
    return { ok: false, errors, warnings, files, manifest: null, normalizedPermissions: null };
  }

  let manifest;
  try {
    manifest = JSON.parse(files.get("manifest.json").toString("utf8"));
  } catch (err) {
    errors.push(`manifest.json 解析失败：${err.message}`);
    return { ok: false, errors, warnings, files, manifest: null, normalizedPermissions: null };
  }

  const idErr = validatePluginId(manifest.id);
  if (idErr) errors.push(idErr);
  if (expectedId && manifest.id !== expectedId) {
    errors.push(`manifest.id (${manifest.id}) 与 plugin.json (${expectedId}) 不一致`);
  }
  if (expectedVersion && manifest.version !== expectedVersion) {
    errors.push(`manifest.version (${manifest.version}) 与 plugin.json (${expectedVersion}) 不一致`);
  }
  if (!parseSemver(manifest.version)) {
    errors.push(`manifest.version 非法 SemVer：${manifest.version}`);
  }
  if (manifest.apiVersion !== 1) {
    errors.push(`不支持的 apiVersion=${manifest.apiVersion}，必须为 1`);
  }
  const nameLen = [...String(manifest.name || "").trim()].length;
  if (nameLen < 1 || nameLen > 40) errors.push("manifest.name 长度须为 1~40 字符");

  // 社区 vs 官方命名空间校验
  if (official) {
    if (!String(manifest.id || "").startsWith("com.aidle.")) {
      errors.push("官方组件 id 必须以 com.aidle. 为前缀");
    }
  } else if (communityPublisher) {
    if (RESERVED_COMMUNITY_PREFIXES.some((p) => String(manifest.id || "").startsWith(p))) {
      errors.push(`社区组件 id "${manifest.id}" 禁止使用保留前缀`);
    }
    const prefix = `${communityPublisher.toLowerCase()}.`;
    if (!String(manifest.id || "").startsWith(prefix)) {
      errors.push(`社区组件 id "${manifest.id}" 必须以 "${prefix}" 为前缀`);
    }
  }

  // 上架必填字段
  if (!manifest.author || !String(manifest.author.name || "").trim()) {
    errors.push("上架组件必须填写 manifest.author.name");
  }
  if (!String(manifest.license || "").trim()) {
    errors.push("上架组件必须填写 manifest.license（SPDX 标识）");
  }
  if (!String(manifest.description || "").trim()) {
    errors.push("上架组件必须填写 manifest.description");
  }
  if (!Array.isArray(manifest.category) || manifest.category.length === 0) {
    errors.push("上架组件必须至少声明一个 manifest.category");
  } else {
    for (const c of manifest.category) {
      if (!KNOWN_CATEGORIES.has(c)) errors.push(`未知分类：${c}`);
    }
  }
  if (manifest.pricing && manifest.pricing.model && manifest.pricing.model !== "free") {
    errors.push("当前版本暂不支持付费组件，pricing.model 仅允许为 free");
  }
  if (Array.isArray(manifest.funding)) {
    for (const link of manifest.funding) {
      if (!String(link?.url || "").startsWith("https://")) {
        errors.push(`funding.url 仅允许 https 链接：${link?.url}`);
      }
    }
  }

  let normalizedPermissions = null;
  try {
    normalizedPermissions = normalizePermissions(manifest.permissions || {});
    for (const topic of normalizedPermissions.data) {
      if (!KNOWN_DATA_TOPICS.has(topic)) errors.push(`未知数据主题：${topic}`);
    }
  } catch (err) {
    errors.push(err.message);
  }

  // 校验文件数、大小、路径、入口与图标
  let totalBytes = 0;
  for (const [rel, buf] of files.entries()) {
    totalBytes += buf.length;
    if (rel === "manifest.json") continue;
    const pErr = validatePackagePath(rel);
    if (pErr) errors.push(pErr);
    if (rel.toLowerCase() === "meta.json" || rel.toLowerCase().startsWith("_aidle/")) {
      errors.push(`保留路径禁止出现在源码中：${rel}`);
    }
    if (buf.length > MAX_FILE_BYTES) {
      errors.push(`文件 ${rel} 超过单文件 512 KiB 上限`);
    }
  }
  if (files.size > MAX_PACKAGE_FILES) errors.push(`文件数 ${files.size} 超过 64 上限`);
  if (totalBytes > MAX_PACKAGE_BYTES) errors.push(`整包大小 ${totalBytes} 字节超过 2 MiB 上限`);

  const entry = manifest.entry || "index.html";
  if (!files.has(entry)) errors.push(`缺少入口文件：${entry}`);

  if (manifest.icon) {
    if (!files.has(manifest.icon)) {
      errors.push(`manifest.icon 指向的文件不存在：${manifest.icon}`);
    } else if (files.get(manifest.icon).length > MAX_ICON_BYTES) {
      errors.push(`图标 ${manifest.icon} 超过 64 KiB 上限`);
    }
  }

  // 静态安全扫描 + 可读源码检查
  for (const [rel, buf] of files.entries()) {
    if (rel === "manifest.json") continue;
    const lower = rel.toLowerCase();
    if (!TEXT_EXTS.some((ext) => lower.endsWith(ext))) continue;
    const text = buf.toString("utf8");
    for (const [re, msg] of BLOCK_RULES) {
      if (re.test(text)) errors.push(`[${rel}] ${msg}`);
    }
    for (const [re, msg] of WARN_RULES) {
      if (re.test(text)) warnings.push(`[${rel}] ${msg}`);
    }
    if ((lower.endsWith(".js") || lower.endsWith(".mjs")) && text.split(/\r?\n/).some((l) => l.length > MINIFIED_LINE_WARN_CHARS)) {
      warnings.push(`[${rel}] 存在超长单行（>${MINIFIED_LINE_WARN_CHARS} 字符），疑似压缩/混淆代码，人工审核时须重点核查`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    files,
    manifest,
    normalizedPermissions,
    totalBytes,
  };
}

/** 对比新旧权限，判定是否存在新增敏感权限（用于自动打 `permission-change` 标签） */
export function diffPermissions(oldPerms, newPerms) {
  const prev = oldPerms ? normalizePermissions(oldPerms) : normalizePermissions({});
  const next = normalizePermissions(newPerms || {});
  const added = [];
  const removed = [];

  for (const d of next.data) if (!prev.data.includes(d)) added.push(`data:${d}`);
  for (const d of prev.data) if (!next.data.includes(d)) removed.push(`data:${d}`);

  for (const n of next.network) if (!prev.network.includes(n)) added.push(`network:${n}`);
  for (const n of prev.network) if (!next.network.includes(n)) removed.push(`network:${n}`);

  for (const flag of ["storage", "notify", "hotkey", "clipboardWrite", "loopbackInsecureTls"]) {
    if (next[flag] && !prev[flag]) added.push(flag);
    if (prev[flag] && !next[flag]) removed.push(flag);
  }

  const prevFs = new Set((prev.fsRead || []).flatMap((s) => s.files.map((f) => `${s.settingKey}:${f}`)));
  const nextFs = new Set((next.fsRead || []).flatMap((s) => s.files.map((f) => `${s.settingKey}:${f}`)));
  for (const item of nextFs) if (!prevFs.has(item)) added.push(`fsRead:${item}`);
  for (const item of prevFs) if (!nextFs.has(item)) removed.push(`fsRead:${item}`);

  const sensitiveAdded = added.filter((a) => !["storage", "notify", "data:time", "data:calendar"].includes(a));
  return {
    added,
    removed,
    hasEscalation: sensitiveAdded.length > 0,
    sensitiveAdded,
  };
}
