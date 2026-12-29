# 向 Aidle 组件中心投稿（Contributing Guide）

欢迎提交你开发的 Aidle 桌面组件！所有上架组件必须经过人工源码审核并由平台确定性打包签名后，才可在 Aidle 客户端的组件市场中安装。

---

## 1. 组件准备要求

1. **托管在公开的 GitHub 仓库**，且默认分支包含可读的静态 Web 源码（`manifest.json`、`index.html`、`style.css`、`main.js` 等）。
2. **命名空间规则**：
   - 社区组件 `id` 必须为 `<你的GitHub用户名小写>.<组件名>`（例如 `alice.weather`）；
   - 禁止使用保留前缀：`com.aidle.`、`aidle.`、`local.`、`user.`。
3. **上架必填字段**（`manifest.json`）：
   - `id`、`name`、`version`（SemVer）、`apiVersion: 1`、`window`、`permissions`；
   - `description`（≤ 200 字，清晰说明用途）；
   - `author`（`{ "name": "...", "url": "https://github.com/..." }`）；
   - `license`（SPDX 标识，例如 `"MIT"`）；
   - `category`（至少 1 个，取自 `finance` / `time` / `productivity` / `system` / `ai` / `info` / `dev` / `fun`）；
   - 可选：`keywords`（≤ 8 个）、`icon`（包内 `.svg` / `.png`，≤ 64 KiB）、`funding`（仅允许 `https` 打赏链接）、`pricing`（当前仅允许 `{ "model": "free" }`）。
4. **本地自检**：在提交 PR 前，请先使用 Aidle CLI 在你的组件源码目录执行：
   ```bash
   aidle lint . --community <你的GitHub用户名>
   ```

---

## 2. 提交流程

### 2.1 首次投稿：登记发布者

在 `publishers/<你的GitHub用户名小写>.json` 新增发布者文件：

```json
{
  "handle": "alice",
  "github": "alice",
  "displayName": "Alice",
  "url": "https://github.com/alice",
  "allowedPrefixes": ["alice."]
}
```

### 2.2 新增或升级组件

在 `plugins/<组件id>/plugin.json` 新增或更新收录描述（**必须锁定完整 40 位 commit SHA**，不可写分支名或 tag）：

```json
{
  "id": "alice.weather",
  "version": "1.0.0",
  "source": {
    "repo": "https://github.com/alice/aidle-weather",
    "commit": "0123456789abcdef0123456789abcdef01234567",
    "path": "/"
  },
  "official": false,
  "category": ["info"],
  "screenshots": [],
  "pricing": { "model": "free" }
}
```

- 如果你的仓库是 monorepo，可将 `source.path` 设为子目录（例如 `"widgets/weather"`）。
- 如果仅想先让组件出现在官网「社区发现」页预览展示，可直接在你的 GitHub 仓库 Settings 中添加 Topic **`aidle-widget`**（无需提 PR；但只有提 PR 审核通过后才能在客户端一键安装）。

---

## 3. 人工审核红线（以下情况将直接拒绝）

- **不可读源码**：禁止混淆代码、单行压缩产物或夹带无法审计的二进制文件。
- **权限不最小化**：申请的 `permissions.network`、`permissions.data`、`permissions.fsRead` 等必须在代码中实际使用，且在 PR 描述中逐项说明用途；禁止通配域名 `*`（本机回环动态端口除外）。
- **隐蔽行为**：禁止暗中上报用户隐私、挖矿脚本、诱导授权或诱导付费弹窗。
- **沙箱绕过企图**：禁止访问 `__TAURI__`、`window.parent` / `window.top` / `window.opener`、远程 `<script>`、`eval` / `new Function`。

## 4. 版本升级规则

- 更新 `plugins/<id>/plugin.json` 中的 `version`（必须严格大于当前版本）与新的 `source.commit`。
- 如果新版本**新增了任何权限**，CI 会自动添加 `permission-change` 标签，需要 **2 名维护者** 共同审核通过。
- 用户端升级此类版本时不会静默生效，将在继续运行旧版本的同时弹窗请用户显式确认新增权限。
