#!/usr/bin/env node
// 发布构建脚本（在受保护的 `release` Environment 中运行）：
// 1. 遍历 plugins/*/plugin.json，重新拉取锁定 commit SHA → 校验 → 确定性打包 + Ed25519 签名；
// 2. 生成并签名 index.json（serial 单调递增）与 revoked.json；
// 3. 复制 keys/keyring.json、keys/root-keys.json、schema/ 与 site/ 到 dist/ 供 GitHub Pages 发布。

import fs from "node:fs";
import path from "node:path";
import {
  buildFilesManifest,
  sha256Hex,
  signDetachedDocument,
  signPackagePayload,
  verifyKeyring,
} from "./lib/crypto.mjs";
import { lintSourceDir } from "./lib/validate.mjs";
import { createDeterministicZip } from "./lib/zip.mjs";
import { fetchLockedCommit, resolvePluginSource } from "./pr-check.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function parseArgs(argv) {
  const opts = {
    outDir: path.join(REPO_ROOT, "dist"),
    prevIndexPath: "",
    discoverPath: "",
    unsigned: false,
    issuedAt: "",
    localSourcesDir: "",
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if ((a === "--out" || a === "-o") && argv[i + 1]) opts.outDir = path.resolve(argv[++i]);
    else if (a === "--prev-index" && argv[i + 1]) opts.prevIndexPath = path.resolve(argv[++i]);
    else if (a === "--discover" && argv[i + 1]) opts.discoverPath = path.resolve(argv[++i]);
    else if (a === "--issued-at" && argv[i + 1]) opts.issuedAt = argv[++i];
    else if (a === "--local-sources" && argv[i + 1]) opts.localSourcesDir = path.resolve(argv[++i]);
    else if (a === "--unsigned") opts.unsigned = true;
  }
  return opts;
}

function copyDirSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirSync(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

function loadPublishers() {
  const dir = path.join(REPO_ROOT, "publishers");
  const list = [];
  if (!fs.existsSync(dir)) return list;
  for (const name of fs.readdirSync(dir)) {
    if (name.endsWith(".json")) {
      list.push(JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")));
    }
  }
  return list;
}

export function packPluginFromDir({
  sourceDir,
  entry,
  publisher,
  signingKeyB64,
  keyId,
  sourceCommit,
  issuedAt,
}) {
  const lint = lintSourceDir(sourceDir, {
    communityPublisher: entry.official ? undefined : publisher?.github,
    official: Boolean(entry.official),
    expectedId: entry.id,
    expectedVersion: entry.version,
  });
  if (!lint.ok) {
    throw new Error(`组件 ${entry.id}@${entry.version} 打包前校验失败：\n- ${lint.errors.join("\n- ")}`);
  }

  const pkgFiles = new Map(lint.files);
  const filesManifest = buildFilesManifest(pkgFiles);
  pkgFiles.set("_aidle/files.json", Buffer.from(`${JSON.stringify(filesManifest, null, 2)}\n`, "utf8"));

  const commitSha = sourceCommit || entry.source.commit;
  if (signingKeyB64 && keyId) {
    const sigDoc = signPackagePayload({
      id: entry.id,
      version: entry.version,
      filesManifest,
      normalizedPermissions: lint.normalizedPermissions,
      seedB64: signingKeyB64,
      keyId,
      scope: "registry",
      sourceCommit: commitSha,
      issuedAt,
    });
    pkgFiles.set("_aidle/signature.json", Buffer.from(`${JSON.stringify(sigDoc, null, 2)}\n`, "utf8"));
  }

  const zipBytes = createDeterministicZip(pkgFiles);
  return {
    zipBytes,
    sha256: sha256Hex(zipBytes),
    manifest: lint.manifest,
    normalizedPermissions: lint.normalizedPermissions,
    sourceCommit: commitSha,
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const signingKeyB64 = opts.unsigned ? "" : (process.env.AIDLE_RELEASE_SIGNING_KEY_B64 || "").trim();
  const keyId = opts.unsigned ? "" : (process.env.AIDLE_RELEASE_KEY_ID || "").trim();

  if (!opts.unsigned && (!signingKeyB64 || !keyId)) {
    throw new Error(
      "缺少签名环境变量 AIDLE_RELEASE_SIGNING_KEY_B64 或 AIDLE_RELEASE_KEY_ID（本地预览官网可加 --unsigned）。",
    );
  }

  // 启动前先校对 keys/keyring.json 与 keys/root-keys.json 一致
  const rootKeys = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "keys", "root-keys.json"), "utf8"));
  const keyring = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "keys", "keyring.json"), "utf8"));
  if (!verifyKeyring(keyring, rootKeys)) {
    throw new Error("keys/keyring.json 未通过 keys/root-keys.json 根签名校验，中止发布！");
  }

  fs.rmSync(opts.outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(opts.outDir, "packages"), { recursive: true });
  fs.mkdirSync(path.join(opts.outDir, "assets"), { recursive: true });

  // 复制静态官网、密钥环与 schema
  copyDirSync(path.join(REPO_ROOT, "site"), opts.outDir);
  copyDirSync(path.join(REPO_ROOT, "schema"), path.join(opts.outDir, "schema"));
  fs.copyFileSync(path.join(REPO_ROOT, "keys", "keyring.json"), path.join(opts.outDir, "keyring.json"));
  fs.copyFileSync(path.join(REPO_ROOT, "keys", "root-keys.json"), path.join(opts.outDir, "root-keys.json"));

  // 读取历史 index.json（保留单调递增 serial 与历史版本列表）
  let prevIndex = null;
  if (opts.prevIndexPath && fs.existsSync(opts.prevIndexPath)) {
    prevIndex = JSON.parse(fs.readFileSync(opts.prevIndexPath, "utf8"));
  }
  const prevPluginsMap = new Map((prevIndex?.plugins || []).map((p) => [p.id, p]));
  const nextSerial = Number(prevIndex?.serial || 0) + 1;
  const generatedAt = opts.issuedAt || new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

  const publishers = loadPublishers();
  const pluginsDir = path.join(REPO_ROOT, "plugins");
  const pluginIds = fs.existsSync(pluginsDir)
    ? fs
        .readdirSync(pluginsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && fs.existsSync(path.join(pluginsDir, d.name, "plugin.json")))
        .map((d) => d.name)
        .sort()
    : [];

  const indexPlugins = [];
  for (const id of pluginIds) {
    const entry = JSON.parse(fs.readFileSync(path.join(pluginsDir, id, "plugin.json"), "utf8"));
    const publisher = publishers.find((p) => p.allowedPrefixes.some((pf) => id.startsWith(pf)));

    let resolved = null;
    try {
      const sourceDir = opts.localSourcesDir
        ? path.join(opts.localSourcesDir, id)
        : (resolved = resolvePluginSource(entry)).sourceDir;
      const effectiveCommit = resolved ? resolved.commitSha : entry.source.commit;

      const packed = packPluginFromDir({
        sourceDir,
        entry,
        publisher,
        signingKeyB64,
        keyId,
        sourceCommit: effectiveCommit,
        issuedAt: generatedAt,
      });

      const pkgRel = `packages/${id}-${entry.version}.aidlepkg`;
      fs.writeFileSync(path.join(opts.outDir, pkgRel), packed.zipBytes);

      // 复制组件附带截图/图标资产
      const assetsSrc = path.join(pluginsDir, id, "assets");
      if (fs.existsSync(assetsSrc)) {
        copyDirSync(assetsSrc, path.join(opts.outDir, "assets", id));
      }

      const prevPlugin = prevPluginsMap.get(id);
      const prevVersions = (prevPlugin?.versions || []).filter((v) => v.version !== entry.version);
      const newVersionItem = {
        version: entry.version,
        package: pkgRel,
        sha256: packed.sha256,
        size: packed.zipBytes.length,
        minAidleVersion: packed.manifest.minAidleVersion || "0.1.0",
        permissions: packed.normalizedPermissions,
        sourceCommit: packed.sourceCommit,
        publishedAt: generatedAt,
      };

      indexPlugins.push({
        id: entry.id,
        name: packed.manifest.name,
        description: packed.manifest.description || "",
        author: {
          name: packed.manifest.author?.name || publisher?.displayName || "",
          github: publisher?.github || "",
          url: packed.manifest.author?.url || publisher?.url || undefined,
        },
        official: Boolean(entry.official),
        verified: Boolean(publisher?.verified),
        license: packed.manifest.license || "",
        repo: entry.source.repo,
        category: entry.category || packed.manifest.category || [],
        keywords: packed.manifest.keywords || [],
        screenshots: (entry.screenshots || []).map((s) => `assets/${id}/${s}`),
        latest: entry.version,
        versions: [newVersionItem, ...prevVersions].slice(0, 10),
        pricing: entry.pricing || packed.manifest.pricing || { model: "free" },
        funding: entry.funding || packed.manifest.funding || [],
        permissionNotes: entry.permissionNotes || "",
      });
    } finally {
      if (resolved?.tmpDir) fs.rmSync(resolved.tmpDir, { recursive: true, force: true });
    }
  }

  let indexDoc = {
    version: 1,
    serial: nextSerial,
    generatedAt,
    plugins: indexPlugins,
  };
  let revokedDoc = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "revoked.json"), "utf8"));
  if (!opts.unsigned) {
    indexDoc = signDetachedDocument(indexDoc, signingKeyB64, keyId);
    revokedDoc = signDetachedDocument(revokedDoc, signingKeyB64, keyId);
  }

  fs.writeFileSync(path.join(opts.outDir, "index.json"), `${JSON.stringify(indexDoc, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(opts.outDir, "revoked.json"), `${JSON.stringify(revokedDoc, null, 2)}\n`, "utf8");

  // 合并或初始化 discover.json
  const discoverDest = path.join(opts.outDir, "discover.json");
  if (opts.discoverPath && fs.existsSync(opts.discoverPath)) {
    fs.copyFileSync(opts.discoverPath, discoverDest);
  } else if (!fs.existsSync(discoverDest)) {
    fs.writeFileSync(
      discoverDest,
      `${JSON.stringify({ version: 1, generatedAt, topic: "aidle-widget", items: [] }, null, 2)}\n`,
      "utf8",
    );
  }

  console.log(
    `✓ 已构建组件中心产物至 ${opts.outDir}：${indexPlugins.length} 个组件，index serial=${nextSerial}，签名=${opts.unsigned ? "未签名（预览模式）" : keyId}`,
  );
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` || process.argv[1]?.endsWith("build-release.mjs")) {
  main();
}
