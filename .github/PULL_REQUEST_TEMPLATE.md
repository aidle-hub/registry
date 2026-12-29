## 组件信息

- **组件 ID**：`（例如 alice.weather）`
- **提交类型**：[ ] 首次上架 / [ ] 版本升级 / [ ] 发布者登记 / [ ] 吊销或维护
- **源码仓库与锁定 Commit SHA**：`https://github.com/... @ <40位SHA>`
- **本地已运行 `aidle lint . --community <github-user>` 通过**：[ ] 是

## 权限与网络用途说明（必填）

> 如组件未申请网络或敏感权限，请填写“无额外权限”。如申请了网络域名或本地目录只读，**必须逐项说明用途**。

- `permissions.data`：
- `permissions.network`（逐个 origin 说明接口用途）：
- `permissions.fsRead` / `hotkey` / `clipboardWrite` / `loopbackInsecureTls`：

---

## 维护者人工审核清单（由审核人勾选）

- [ ] `plugin.json` 锁定的是完整 40 位 commit SHA，且 `pr-check` 自动预检全部通过
- [ ] 发布者 GitHub 账号与 `publishers/<handle>.json` 及组件 id 前缀一致
- [ ] 已完整阅读锁定 commit 下的源码（可读源码，无混淆、无压缩产物、无不明二进制）
- [ ] 申请的每一项权限与网络 origin 均在代码中真实使用且符合最小权限原则
- [ ] 无隐蔽数据外传、挖矿、诱导授权或诱导付费 UI
- [ ] 版本升级已逐行复核代码 diff；若带 `permission-change` 标签，已满足 **2 名维护者**批准
