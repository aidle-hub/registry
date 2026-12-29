#!/usr/bin/env node
// PR 自动检查脚本（只读、零 Secret）：
// 1. 校验变更的 publishers/*.json 与 plugins/<id>/plugin.json；
// 2. 验证提交者 GitHub 账号与 publisher 权限前缀匹配；
// 3. 拉取 plugin.json 锁定的 40 位 commit SHA 并执行 lint + 静态扫描；
// 4. 对比上一版本的权限变化，生成人工审核报告（Markdown），并输出 permission_change 供 workflow 打标签。

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { compareSemver, diffPermissions, lintSourceDir, validatePluginId } from "./lib/validate.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function parseArgs(argv) {
  const opts = {
    baseRef: process.env.PR_BASE_SHA || "",
    prAuthor: process.env.PR_AUTHOR || "",
    reportOut: "",
    all: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base" && argv[i + 1]) opts.baseRef = argv[++i];
    else if (a === "--author" && argv[i + 1]) opts.prAuthor = argv[++i];
    else if (a === "--report-out" && argv[i + 1]) opts.reportOut = argv[++i];
    else if (a === "--all") opts.all = true;
  }
  return opts;
}

function loadPublishers() {
  const dir = path.join(REPO_ROOT, "publishers");
  const map = new Map();
  if (!fs.existsSync(dir)) return map;
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const raw = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    const expectedHandle = name.slice(0, -5);
    if (raw.handle !== expectedHandle) {
      throw new Error(`publishers/${name} 中 handle (${raw.handle}) 与文件名不一致`);
    }
    if (!raw.github || !Array.isArray(raw.allowedPrefixes) || raw.allowedPrefixes.length === 0) {
      throw new Error(`publishers/${name} 缺少 github 或 allowedPrefixes`);
    }
    map.set(raw.handle, raw);
  }
  return map;
}

function listChangedPluginIds(opts) {
  const pluginsDir = path.join(REPO_ROOT, "plugins");
  if (!fs.existsSync(pluginsDir)) return [];
  if (opts.all || !opts.baseRef) {
    return fs
      .readdirSync(pluginsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(pluginsDir, d.name, "plugin.json")))
      .map((d) => d.name)
      .sort();
  }
  const out = execFileSync("git", ["diff", "--name-only", `${opts.baseRef}...HEAD`], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  const ids = new Set();
  for (const line of out.split(/\r?\n/)) {
    const m = line.trim().match(/^plugins\/([^/]+)\//);
    if (m && fs.existsSync(path.join(pluginsDir, m[1], "plugin.json"))) {
      ids.add(m[1]);
    }
  }
  return [...ids].sort();
}

function loadBasePluginEntry(baseRef, id) {
  if (!baseRef) return null;
  try {
    const raw = execFileSync("git", ["show", `${baseRef}:plugins/${id}/plugin.json`], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function fetchLockedCommit(repoUrl, commitSha, subPath = "/") {
  if (!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repoUrl)) {
    throw new Error(`非法仓库地址：${repoUrl}`);
  }
  if (!/^[0-9a-f]{40}$/.test(commitSha)) {
    throw new Error(`source.commit 必须为完整 40 位小写十六进制 SHA：${commitSha}`);
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aidle-reg-fetch-"));
  execFileSync("git", ["init", "--quiet"], { cwd: tmpDir });
  execFileSync("git", ["fetch", "--quiet", "--depth", "1", repoUrl, commitSha], {
    cwd: tmpDir,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  execFileSync("git", ["checkout", "--quiet", "FETCH_HEAD"], { cwd: tmpDir });

  const cleanSub = String(subPath || "/").replace(/^\/+|\/+$/g, "");
  const resolved = cleanSub ? path.resolve(tmpDir, cleanSub) : tmpDir;
  if (!resolved.startsWith(path.resolve(tmpDir))) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw new Error(`source.path 存在路径穿越：${subPath}`);
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw new Error(`仓库中找不到组件目录：${subPath}`);
  }
  return { tmpDir, sourceDir: resolved };
}

export function resolveRepoHeadSha() {
  return execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  }).trim();
}

export function resolvePluginSource(entry) {
  if (entry.source?.inRepo === true) {
    if (!entry.official) {
      throw new Error(
        "仅 official=true 的官方示范组件允许使用 source.inRepo=true，社区组件必须锁定外部仓库 40 位 commit SHA",
      );
    }
    const cleanSub = String(entry.source?.path || "").replace(/^\/+|\/+$/g, "");
    if (!cleanSub) {
      throw new Error("source.inRepo=true 时必须指定非空的 source.path");
    }
    const resolved = path.resolve(REPO_ROOT, cleanSub);
    if (!resolved.startsWith(path.resolve(REPO_ROOT))) {
      throw new Error(`source.path 存在路径穿越：${entry.source.path}`);
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      throw new Error(`本仓库中找不到组件源码目录：${cleanSub}`);
    }
    return {
      tmpDir: null,
      sourceDir: resolved,
      commitSha: resolveRepoHeadSha(),
    };
  }
  const fetched = fetchLockedCommit(entry.source?.repo, entry.source?.commit, entry.source?.path);
  return {
    tmpDir: fetched.tmpDir,
    sourceDir: fetched.sourceDir,
    commitSha: entry.source.commit,
  };
}

function setGithubOutput(key, value) {
  const outFile = process.env.GITHUB_OUTPUT;
  if (outFile) {
    fs.appendFileSync(outFile, `${key}=${value}\n`, "utf8");
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const publishers = loadPublishers();
  const pluginIds = listChangedPluginIds(opts);

  const lines = ["## Aidle 组件中心自动预检报告", ""];
  let hasErrors = false;
  let anyPermissionEscalation = false;

  if (pluginIds.length === 0) {
    lines.push("本次变更未涉及 `plugins/<id>/plugin.json`，已跳过组件源码拉取与扫描。");
  }

  for (const id of pluginIds) {
    const entryPath = path.join(REPO_ROOT, "plugins", id, "plugin.json");
    const entry = JSON.parse(fs.readFileSync(entryPath, "utf8"));
    const errs = [];

    const idErr = validatePluginId(entry.id);
    if (idErr) errs.push(idErr);
    if (entry.id !== id) errs.push(`目录名 (${id}) 与 plugin.json.id (${entry.id}) 不一致`);
    if (entry.pricing && entry.pricing.model && entry.pricing.model !== "free") {
      errs.push("当前版本仅支持 pricing.model = free");
    }

    // 校验发布者与前缀归属
    const matchedPub = [...publishers.values()].find((p) =>
      p.allowedPrefixes.some((prefix) => entry.id.startsWith(prefix)),
    );
    if (!matchedPub) {
      errs.push(`未在 publishers/ 找到允许前缀覆盖 "${entry.id}" 的发布者登记`);
    } else if (!entry.official && opts.prAuthor) {
      if (matchedPub.github.toLowerCase() !== opts.prAuthor.toLowerCase()) {
        errs.push(
          `PR 提交者 (@${opts.prAuthor}) 与发布者登记的 GitHub 账号 (@${matchedPub.github}) 不一致`,
        );
      }
    }

    // 检查版本是否严格递增（升级时）
    const prevEntry = loadBasePluginEntry(opts.baseRef, id);
    if (prevEntry && compareSemver(entry.version, prevEntry.version) <= 0) {
      errs.push(`升级版本号 (${entry.version}) 必须严格大于当前版本 (${prevEntry.version})`);
    }

    // 拉取锁定 commit（或解析本仓库官方示范目录）并校验源码
    let fetched = null;
    let prevFetched = null;
    let lintRes = null;
    let permDiff = null;
    let effectiveCommit = entry.source?.commit || "";
    try {
      fetched = resolvePluginSource(entry);
      effectiveCommit = fetched.commitSha;
      lintRes = lintSourceDir(fetched.sourceDir, {
        communityPublisher: entry.official ? undefined : matchedPub?.github,
        official: Boolean(entry.official),
        expectedId: entry.id,
        expectedVersion: entry.version,
      });
      errs.push(...lintRes.errors);

      let oldPerms = null;
      if (prevEntry?.source?.repo && prevEntry?.source?.commit) {
        try {
          prevFetched = fetchLockedCommit(
            prevEntry.source.repo,
            prevEntry.source.commit,
            prevEntry.source.path,
          );
          const prevLint = lintSourceDir(prevFetched.sourceDir, { official: Boolean(prevEntry.official) });
          oldPerms = prevLint.normalizedPermissions;
        } catch {
          oldPerms = null;
        }
      }
      if (lintRes.normalizedPermissions) {
        permDiff = diffPermissions(oldPerms, lintRes.normalizedPermissions);
        if (permDiff.hasEscalation) {
          anyPermissionEscalation = true;
        }
      }
    } catch (err) {
      errs.push(err.message);
    } finally {
      if (fetched?.tmpDir) fs.rmSync(fetched.tmpDir, { recursive: true, force: true });
      if (prevFetched?.tmpDir) fs.rmSync(prevFetched.tmpDir, { recursive: true, force: true });
    }

    if (errs.length > 0) hasErrors = true;

    lines.push(`### \`${id}\` @ \`${entry.version}\` ${errs.length === 0 ? "✅ 通过预检" : "❌ 预检失败"}`);
    lines.push(`- **源码仓库**：${entry.source?.repo} @ \`${effectiveCommit}\`（路径 \`${entry.source?.path || "/"}\`）`);
    lines.push(`- **类型**：${prevEntry ? `版本升级（${prevEntry.version} → ${entry.version}）` : "首次上架"}`);
    if (lintRes) {
      lines.push(`- **包体积**：${lintRes.files.size} 个文件，共 ${lintRes.totalBytes} 字节`);
      lines.push(`- **声明权限**：\`${JSON.stringify(lintRes.normalizedPermissions || {})}\``);
    }
    if (permDiff) {
      if (permDiff.hasEscalation) {
        lines.push(`- **⚠️ 新增敏感权限（需 2 名维护者批准）**：${permDiff.sensitiveAdded.map((p) => `\`${p}\``).join("、")}`);
      } else {
        lines.push("- **权限变化**：无新增敏感权限");
      }
      if (permDiff.removed.length > 0) {
        lines.push(`- **移除权限**：${permDiff.removed.map((p) => `\`${p}\``).join("、")}`);
      }
    }
    if (errs.length > 0) {
      lines.push("- **阻塞错误**：");
      for (const e of errs) lines.push(`  - ❌ ${e}`);
    }
    if (lintRes?.warnings?.length) {
      lines.push("- **人工审核提示（告警）**：");
      for (const w of lintRes.warnings) lines.push(`  - ⚠️ ${w}`);
    }
    lines.push("");
  }

  const report = lines.join("\n");
  if (opts.reportOut) {
    fs.writeFileSync(opts.reportOut, report, "utf8");
  }
  console.log(report);
  setGithubOutput("permission_change", anyPermissionEscalation ? "true" : "false");

  if (hasErrors) {
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` || process.argv[1]?.endsWith("pr-check.mjs")) {
  main();
}
