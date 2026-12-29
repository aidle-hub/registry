# Aidle 离线密钥生成、备份与应急操作手册（Key Ceremony）

本手册指导维护者在**断网环境**中生成和保管 Aidle 组件生态的根密钥（`root-main` / `root-backup`）与发布密钥（`release-*`）。

---

## 1. 准备条件

- 一台已**物理断开网络**（关闭 Wi-Fi、拔掉网线）的电脑，已安装 Node.js 22+；
- 两个空白 U 盘：**U 盘 A**（存放主根密钥 `root-main`）与 **U 盘 B**（存放备用根密钥 `root-backup`）；
- 一台直连本机的离线打印机（或纸笔抄写校验），用于制作纸质备份单；
- 提前准备**两段互不相同、≥ 16 位的强口令**（分别用于加密 U 盘 A 与 U 盘 B 的根私钥，建议记入密码管理器或分处保管）。

---

## 2. 首次生成（Init）

将本仓库的 `tools/key-ceremony.mjs` 与 `scripts/lib/crypto.mjs` 拷贝至断网机器后运行：

```bash
node tools/key-ceremony.mjs init --out ./ceremony-output --release-key-id release-2027a
```

按提示分别为 `root-main` 和 `root-backup` 输入两次确认口令。脚本会输出：

| 文件 | 性质 | 处理方式 |
|---|---|---|
| `usb-a/root-main.enc.json` | 加密主根私钥 | 拷贝至 **U 盘 A**，单独保管 |
| `usb-b/root-backup.enc.json` | 加密备用根私钥 | 拷贝至 **U 盘 B**，与 U 盘 A **分开放置** |
| `paper-backup.txt` | 明文纸质备份单 | 离线打印（或手抄核对公钥指纹）后锁入保险柜，**随后立即彻底删除电子文件** |
| `public/root-keys.json` | 公开根公钥 | 复制到 `aidle-registry/keys/root-keys.json` **和** `Aidle/src-tauri/trust/root-keys.json` |
| `public/keyring.json` | 公开初始密钥环 | 复制到 `aidle-registry/keys/keyring.json` **和** `Aidle/src-tauri/trust/keyring.json` |
| `github-secret/release-secret.txt` | 在线发布私钥 | 仅带出到联网电脑写入 GitHub Secrets，**写入后立即删除** |

### 备份演练（必做）

在删除 `ceremony-output` 前，分别插上 U 盘 A 和 U 盘 B 演练解密：

```bash
node tools/key-ceremony.mjs decrypt-check --root-enc /path/to/usb-a/root-main.enc.json
node tools/key-ceremony.mjs decrypt-check --root-enc /path/to/usb-b/root-backup.enc.json
```

确认两个 U 盘均能正常解密并核对指纹无误后，彻底删除本机上的 `ceremony-output/` 目录并清空回收站。

---

## 3. 配置到 GitHub 与 Aidle 客户端

1. **配置 `aidle-hub/registry` 仓库**：
   - 提交 `keys/root-keys.json` 与 `keys/keyring.json`；
   - 进入仓库 **Settings → Environments**，创建名为 **`release`** 的环境，勾选 **Required reviewers** 并添加维护者；
   - 在 `release` 环境的 **Environment secrets** 中添加：
     - `AIDLE_RELEASE_KEY_ID` = `release-2027a`（与 `keyring.json` 一致）
     - `AIDLE_RELEASE_SIGNING_KEY_B64` = `release-secret.txt` 中的 32 字节 base64 私钥；
   - 立即彻底删除 `release-secret.txt`。

2. **替换 Aidle 客户端开发测试密钥**：
   - 用 `public/root-keys.json` 与 `public/keyring.json` 替换 `Aidle/src-tauri/trust/` 下的同名开发测试文件；
   - 客户端发版 CI 同样在受保护环境中注入 `AIDLE_RELEASE_KEY_ID` 与 `AIDLE_RELEASE_SIGNING_KEY_B64`，构建时自动为内置组件加签，并断言 `!TrustStore::embedded().has_dev_test_roots()`。

---

## 4. 年度轮换发布密钥（或发布密钥疑似泄露应急）

在断网机器插入 **U 盘 A**，带入当前 `keys/keyring.json`：

```bash
# 例行轮换（不立即吊销旧密钥，待所有包重签后再吊销）
node tools/key-ceremony.mjs rotate-release \
  --root-enc /path/to/usb-a/root-main.enc.json \
  --keyring ./keyring.json \
  --new-key-id release-2028a \
  --out ./ceremony-rotate

# 应急吊销（若旧发布密钥疑似泄露，立即吊销旧 keyId）
node tools/key-ceremony.mjs rotate-release \
  --root-enc /path/to/usb-a/root-main.enc.json \
  --keyring ./keyring.json \
  --new-key-id release-2027b \
  --revoke release-2027a \
  --out ./ceremony-rotate
```

随后：
1. 更新 GitHub `release` Environment Secrets 为新的 `AIDLE_RELEASE_KEY_ID` 与 `AIDLE_RELEASE_SIGNING_KEY_B64`；
2. 将新生成的 `keyring.json` 提交到 `aidle-hub/registry` 的 `keys/keyring.json`；
3. 合并后触发 `release.yml` 重新用新发布密钥打包签名所有在架组件，客户端拉取新 `keyring.json` 后自动生效，**用户无需升级 Aidle 客户端**。

---

## 5. 主根密钥丢失或泄露应急

1. 取出 **U 盘 B**（`root-backup.enc.json`），执行 `rotate-release` 签发新 `keyring.json` 维持插件中心正常运转；
2. 重新执行一次离线 `init` 生成全新的一对根密钥，随 Aidle 客户端新版发布替换 `src-tauri/trust/root-keys.json`。

---

## 6. 紧急吊销单个恶意组件

不需要动离线根密钥！直接在 `aidle-hub/registry` 仓库修改 `revoked.json`：
1. `serial` 加 1；
2. 在 `entries` 中追加 `{ "id": "<plugin-id>", "versions": "*" 或 ["1.0.0"], "reason": "...", "revokedAt": "..." }`；
3. 合并到 `main` 并审批 `release.yml`；工作流会自动用 Release Key 签名发布 `revoked.json`，客户端将在下次启动或 24 小时内自动停用该组件。
