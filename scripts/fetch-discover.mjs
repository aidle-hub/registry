#!/usr/bin/env node
// 社区发现抓取脚本（参考 Magpie topic 发现思路）：
// 抓取 GitHub 上带 `aidle-widget` topic 的公开仓库，生成 `discover.json`。
// 该列表仅在官网「社区发现」页展示，客户端不能直接安装，引导作者提 PR 走人工审核上架。

import fs from "node:fs";
import path from "node:path";

const TOPIC = "aidle-widget";
const outIdx = process.argv.indexOf("--out");
const outPath =
  outIdx >= 0 && process.argv[outIdx + 1]
    ? path.resolve(process.argv[outIdx + 1])
    : path.resolve(import.meta.dirname, "..", "dist", "discover.json");

async function main() {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "aidle-registry-discover",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const url = `https://api.github.com/search/repositories?q=topic:${TOPIC}+archived:false&sort=stars&order=desc&per_page=100`;
  const resp = await fetch(url, { headers });
  if (!resp.ok) {
    throw new Error(`GitHub Search API 请求失败：HTTP ${resp.status} ${await resp.text()}`);
  }
  const data = await resp.json();

  // 读取已收录仓库集合，用于在发现页标注“已上架组件中心”
  const pluginsDir = path.resolve(import.meta.dirname, "..", "plugins");
  const registeredRepos = new Map();
  if (fs.existsSync(pluginsDir)) {
    for (const d of fs.readdirSync(pluginsDir, { withFileTypes: true })) {
      const p = path.join(pluginsDir, d.name, "plugin.json");
      if (d.isDirectory() && fs.existsSync(p)) {
        try {
          const entry = JSON.parse(fs.readFileSync(p, "utf8"));
          if (entry.source?.repo) {
            registeredRepos.set(entry.source.repo.toLowerCase(), entry.id);
          }
        } catch {
          // ignore malformed entry
        }
      }
    }
  }

  const items = (data.items || []).map((repo) => ({
    fullName: repo.full_name,
    name: repo.name,
    owner: repo.owner?.login || "",
    ownerAvatar: repo.owner?.avatar_url || "",
    description: repo.description || "",
    htmlUrl: repo.html_url,
    stars: repo.stargazers_count || 0,
    license: repo.license?.spdx_id || "",
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    updatedAt: repo.pushed_at || repo.updated_at || "",
    registeredId: registeredRepos.get(String(repo.html_url || "").toLowerCase()) || null,
  }));

  const doc = {
    version: 1,
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    topic: TOPIC,
    totalCount: items.length,
    items,
  };
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
  console.log(`✓ 已抓取 ${items.length} 个 #${TOPIC} 社区仓库 → ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
