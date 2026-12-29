# Aidle 组件中心（`aidle-hub/registry`）

[Aidle](https://github.com/aidle-hub) 官方与社区桌面组件的唯一可信收录、人工审核、确定性打包、Ed25519 平台签名与静态分发中心。

## 安全模型

1. **全量人工审核**：无论组件是否申请网络权限，每次首次上架或版本升级均需维护者审核锁定 `commit` 的可读源码。新增权限的 PR 自动打上 `permission-change` 标签，需至少 2 名维护者批准。
2. **源码锁定 + 确定性打包**：`plugins/<id>/plugin.json` 必须锁定到完整 40 位 Git Commit SHA。`pr-check` 工作流运行在只读上下文中，不接触任何 Secret；合并到 `main` 后，经受保护的 `release` Environment 审批，由 `release.yml` 重新拉取同一 commit 执行确定性打包并用 Release Key 签名。
3. **三级密钥信任链**：离线根密钥（`root-main` + `root-backup`）签发 `keys/keyring.json` → 在线发布密钥（存于 GitHub Environment Secret）签发 `.aidlepkg`、`index.json` 与 `revoked.json` → 客户端本地校验签名与逐文件 SHA-256。
4. **发现层与收录层分离**：社区仓库打上 GitHub Topic `aidle-widget` 会在官网「社区发现」页自动展示，但**不可在客户端直接安装**，仅引导作者向本仓库提交 PR 通过审核上架。

## 目录结构

```text
aidle-registry/
├── plugins/<id>/plugin.json    # 组件收录描述（源码仓库 + 锁定 commit SHA + 分类/定价预留）
├── publishers/<handle>.json    # 发布者登记（绑定 GitHub 账号与允许使用的 id 前缀）
├── keys/
│   ├── root-keys.json          # 编译进客户端的根公钥（仅参考，客户端以内置副本为准）
│   └── keyring.json            # 根密钥签发的发布密钥环
├── revoked.json                # 恶意或问题组件的吊销源列表（发布时自动签名）
├── schema/                     # plugin.json 与 publisher.json 的 JSON Schema
├── scripts/                    # 零外部依赖的 Node.js 22+ 校验、确定性打包、签名与抓取脚本
├── tools/key-ceremony.mjs      # 离线根密钥与发布密钥仪式工具
├── docs/KEY-CEREMONY.md        # 离线密钥生成、备份、轮换与吊销操作手册
├── site/                       # 静态官网 + 社区发现页（随 GitHub Pages 发布）
└── .github/workflows/          # pr-check / release / discover 三条流水线
```

## 首次上线准备（维护者）

1. 在离线环境中按 [docs/KEY-CEREMONY.md](./docs/KEY-CEREMONY.md) 生成正式的 `root-main`、`root-backup` 与初始 `release` 密钥；
2. 将生成的 `root-keys.json` 与 `keyring.json` 分别放入本仓库 `keys/` 和 Aidle 客户端仓库的 `src-tauri/trust/`；
3. 在 GitHub 仓库设置中：
   - 开启 `main` 分支保护（禁止直接推送，要求 `pr-check` 通过 + 至少 1 人 Approval，新增权限需 2 人）；
   - 新建名为 `release` 的 Environment，配置 Required Reviewers，并添加 Secrets：
     - `AIDLE_RELEASE_SIGNING_KEY_B64`：Release 私钥（32 字节 base64）
     - `AIDLE_RELEASE_KEY_ID`：与 `keyring.json` 中一致的 `keyId`（如 `release-2027a`）
   - 在 Settings → Pages 中将 Source 设为 **GitHub Actions**。

## 本地自检

需要 Node.js 22+（零 `npm install`）：

```bash
# 运行脚本自测（含加密、确定性打包、验签与权限 diff）
node scripts/self-test.mjs

# 本地模拟构建静态产物（需设置测试发布密钥或加 --unsigned 预览官网）
node scripts/build-release.mjs --unsigned --out dist
```
