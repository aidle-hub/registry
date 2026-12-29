#!/usr/bin/env node
// Aidle 离线密钥仪式工具（零外部依赖，Node.js 22+ 断网可直接运行）
//
// 子命令：
//   init           生成 root-main / root-backup / 初始 release 密钥、加密 U 盘备份、纸质备份单与签好的 keyring.json
//   rotate-release 使用离线根密钥轮换发布密钥（可选吊销旧发布密钥），生成 serial+1 的新 keyring.json
//   decrypt-check  演练解密加密后的根私钥文件，校验口令与公钥指纹

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import {
  generateEd25519Keypair,
  publicKeyFromSeedB64,
  sha256Hex,
  signKeyring,
  verifyKeyring,
} from "../scripts/lib/crypto.mjs";

const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function flag(argv, name, fallback = "") {
  const idx = argv.indexOf(name);
  if (idx >= 0 && argv[idx + 1] && !argv[idx + 1].startsWith("--")) {
    return argv[idx + 1];
  }
  return fallback;
}

function promptPassphrase(label) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
    rl.question(label, (ans) => {
      rl.close();
      resolve(ans);
    });
  });
}

async function readStrongPassphrase(label, envVar) {
  if (envVar && process.env[envVar]) {
    return process.env[envVar];
  }
  const p1 = await promptPassphrase(`${label}（至少 16 个字符）：`);
  if (p1.length < 16) {
    throw new Error("口令过短：为保障根密钥安全，口令长度至少需要 16 个字符。");
  }
  const p2 = await promptPassphrase(`再次确认 ${label}：`);
  if (p1 !== p2) {
    throw new Error("两次输入的口令不一致，已中止。");
  }
  return p1;
}

function encryptSeed(keyId, seedB64, passphrase) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const aesKey = crypto.scryptSync(Buffer.from(passphrase, "utf8"), salt, 32, SCRYPT_PARAMS);
  const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, iv);
  const plain = Buffer.from(seedB64, "utf8");
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  aesKey.fill(0);
  return {
    format: "aidle-encrypted-ed25519-v1",
    keyId,
    publicKey: publicKeyFromSeedB64(seedB64),
    fingerprint: sha256Hex(Buffer.from(publicKeyFromSeedB64(seedB64), "base64")).slice(0, 16),
    kdf: { alg: "scrypt", ...SCRYPT_PARAMS, salt: salt.toString("base64") },
    cipher: {
      alg: "aes-256-gcm",
      iv: iv.toString("base64"),
      tag: tag.toString("base64"),
      ciphertext: ciphertext.toString("base64"),
    },
    createdAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
}

function decryptSeed(encDoc, passphrase) {
  if (encDoc.format !== "aidle-encrypted-ed25519-v1") {
    throw new Error(`不支持的加密密钥格式：${encDoc.format}`);
  }
  const salt = Buffer.from(encDoc.kdf.salt, "base64");
  const iv = Buffer.from(encDoc.cipher.iv, "base64");
  const tag = Buffer.from(encDoc.cipher.tag, "base64");
  const ciphertext = Buffer.from(encDoc.cipher.ciphertext, "base64");
  const aesKey = crypto.scryptSync(Buffer.from(passphrase, "utf8"), salt, 32, {
    N: encDoc.kdf.N,
    r: encDoc.kdf.r,
    p: encDoc.kdf.p,
    maxmem: 64 * 1024 * 1024,
  });
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    const derivedPub = publicKeyFromSeedB64(plain);
    if (derivedPub !== encDoc.publicKey) {
      throw new Error("解密后的私钥与记录的公钥不匹配！");
    }
    return plain;
  } finally {
    aesKey.fill(0);
  }
}

async function cmdInit(argv) {
  const outDir = path.resolve(flag(argv, "--out", "ceremony-output"));
  const releaseKeyId = flag(argv, "--release-key-id", `release-${new Date().getUTCFullYear()}a`);
  const validDays = Number(flag(argv, "--valid-days", "400"));

  if (fs.existsSync(outDir) && fs.readdirSync(outDir).length > 0) {
    throw new Error(`输出目录非空：${outDir}，请指定空目录以免覆盖旧密钥！`);
  }

  console.error("⚠️  请确认当前机器已完全断网，且输出目录位于受控本地磁盘或临时内存盘。");
  const passMain = await readStrongPassphrase("主根密钥 (root-main) 加密口令", "AIDLE_ROOT_MAIN_PASSPHRASE");
  const passBackup = await readStrongPassphrase("备用根密钥 (root-backup) 加密口令", "AIDLE_ROOT_BACKUP_PASSPHRASE");

  const rootMain = generateEd25519Keypair();
  const rootBackup = generateEd25519Keypair();
  const release = generateEd25519Keypair();

  const now = new Date();
  const notBefore = now.toISOString().replace(/\.\d{3}Z$/, "Z");
  const notAfter = new Date(now.getTime() + validDays * 86400 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");

  const rootKeys = [
    { keyId: "root-main", publicKey: rootMain.publicKeyB64 },
    { keyId: "root-backup", publicKey: rootBackup.publicKeyB64 },
  ];
  const keyring = signKeyring(
    {
      version: 1,
      serial: 1,
      keys: [
        {
          keyId: releaseKeyId,
          alg: "ed25519",
          publicKey: release.publicKeyB64,
          notBefore,
          notAfter,
          status: "active",
        },
      ],
    },
    [{ rootKeyId: "root-main", seedB64: rootMain.privateSeedB64 }],
  );

  if (!verifyKeyring(keyring, rootKeys)) {
    throw new Error("内部校验失败：新生成的 keyring 未通过根签名验证");
  }

  const encMain = encryptSeed("root-main", rootMain.privateSeedB64, passMain);
  const encBackup = encryptSeed("root-backup", rootBackup.privateSeedB64, passBackup);

  fs.mkdirSync(path.join(outDir, "usb-a"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "usb-b"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "public"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "github-secret"), { recursive: true });

  fs.writeFileSync(path.join(outDir, "usb-a", "root-main.enc.json"), `${JSON.stringify(encMain, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, "usb-b", "root-backup.enc.json"), `${JSON.stringify(encBackup, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, "public", "root-keys.json"), `${JSON.stringify(rootKeys, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, "public", "keyring.json"), `${JSON.stringify(keyring, null, 2)}\n`);
  fs.writeFileSync(
    path.join(outDir, "github-secret", "release-secret.txt"),
    [
      "# 将以下两项写入 aidle-hub/registry 仓库的 release Environment Secrets 后，立即彻底删除本文件！",
      `AIDLE_RELEASE_KEY_ID=${releaseKeyId}`,
      `AIDLE_RELEASE_SIGNING_KEY_B64=${release.privateSeedB64}`,
      `# 公钥指纹：${sha256Hex(Buffer.from(release.publicKeyB64, "base64")).slice(0, 16)}`,
      "",
    ].join("\n"),
  );

  const paper = [
    "================================================================",
    "  AIDLE 离线根密钥纸质备份单（打印后请彻底删除本文件并锁入保险柜）",
    "================================================================",
    `生成时间 (UTC): ${notBefore}`,
    "",
    "[1] 主根密钥 (root-main)",
    `  公钥 (base64) : ${rootMain.publicKeyB64}`,
    `  公钥指纹      : ${encMain.fingerprint}`,
    `  私钥种子(b64) : ${rootMain.privateSeedB64}`,
    "",
    "[2] 备用根密钥 (root-backup)",
    `  公钥 (base64) : ${rootBackup.publicKeyB64}`,
    `  公钥指纹      : ${encBackup.fingerprint}`,
    `  私钥种子(b64) : ${rootBackup.privateSeedB64}`,
    "",
    "[3] 初始发布密钥信息（公钥，非机密）",
    `  keyId         : ${releaseKeyId}`,
    `  公钥 (base64) : ${release.publicKeyB64}`,
    `  有效期        : ${notBefore} ~ ${notAfter}`,
    "================================================================",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(outDir, "paper-backup.txt"), paper);

  console.log(`✓ 离线密钥生成完成 → ${outDir}`);
  console.log("  1. usb-a/root-main.enc.json      → 拷贝至 U 盘 A（主根）");
  console.log("  2. usb-b/root-backup.enc.json    → 拷贝至 U 盘 B（备用根，与 U 盘 A 异地存放）");
  console.log("  3. paper-backup.txt              → 离线打印后立即粉碎删除");
  console.log("  4. public/root-keys.json + keyring.json → 复制到 aidle-registry/keys/ 与 Aidle/src-tauri/trust/");
  console.log("  5. github-secret/release-secret.txt → 写入 GitHub release Environment Secrets 后立即删除");
}

async function cmdRotateRelease(argv) {
  const rootEncPath = path.resolve(flag(argv, "--root-enc"));
  const keyringPath = path.resolve(flag(argv, "--keyring"));
  const newKeyId = flag(argv, "--new-key-id");
  const revokeKeyId = flag(argv, "--revoke");
  const validDays = Number(flag(argv, "--valid-days", "400"));
  const outDir = path.resolve(flag(argv, "--out", "ceremony-rotate"));

  if (!rootEncPath || !keyringPath || !newKeyId) {
    throw new Error(
      "用法：node tools/key-ceremony.mjs rotate-release --root-enc <root.enc.json> --keyring <keyring.json> --new-key-id <id> [--revoke <old-id>] [--out <dir>]",
    );
  }
  const encDoc = JSON.parse(fs.readFileSync(rootEncPath, "utf8"));
  const oldKeyring = JSON.parse(fs.readFileSync(keyringPath, "utf8"));
  const pass =
    process.env.AIDLE_ROOT_PASSPHRASE || (await promptPassphrase(`请输入 ${encDoc.keyId} 解密口令：`));
  const rootSeed = decryptSeed(encDoc, pass);

  const nextRelease = generateEd25519Keypair();
  const now = new Date();
  const notBefore = now.toISOString().replace(/\.\d{3}Z$/, "Z");
  const notAfter = new Date(now.getTime() + validDays * 86400 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");

  const nextKeys = oldKeyring.keys.map((k) =>
    revokeKeyId && k.keyId === revokeKeyId ? { ...k, status: "revoked" } : k,
  );
  if (nextKeys.some((k) => k.keyId === newKeyId)) {
    throw new Error(`keyring 中已存在同名 keyId：${newKeyId}`);
  }
  nextKeys.push({
    keyId: newKeyId,
    alg: "ed25519",
    publicKey: nextRelease.publicKeyB64,
    notBefore,
    notAfter,
    status: "active",
  });

  const nextKeyring = signKeyring(
    {
      version: 1,
      serial: Number(oldKeyring.serial || 0) + 1,
      keys: nextKeys,
    },
    [{ rootKeyId: encDoc.keyId, seedB64: rootSeed }],
  );

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "keyring.json"), `${JSON.stringify(nextKeyring, null, 2)}\n`);
  fs.writeFileSync(
    path.join(outDir, "release-secret.txt"),
    [
      `AIDLE_RELEASE_KEY_ID=${newKeyId}`,
      `AIDLE_RELEASE_SIGNING_KEY_B64=${nextRelease.privateSeedB64}`,
      "",
    ].join("\n"),
  );
  console.log(`✓ 已签发新密钥环 serial=${nextKeyring.serial}（新增 ${newKeyId}${revokeKeyId ? `，已吊销 ${revokeKeyId}` : ""}）→ ${outDir}`);
}

async function cmdDecryptCheck(argv) {
  const rootEncPath = path.resolve(flag(argv, "--root-enc"));
  if (!rootEncPath) throw new Error("用法：node tools/key-ceremony.mjs decrypt-check --root-enc <file>");
  const encDoc = JSON.parse(fs.readFileSync(rootEncPath, "utf8"));
  const pass =
    process.env.AIDLE_ROOT_PASSPHRASE || (await promptPassphrase(`请输入 ${encDoc.keyId} 解密口令：`));
  decryptSeed(encDoc, pass);
  console.log(`✓ 口令校验通过：keyId=${encDoc.keyId}，公钥指纹=${encDoc.fingerprint}`);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "init") return cmdInit(rest);
  if (cmd === "rotate-release") return cmdRotateRelease(rest);
  if (cmd === "decrypt-check") return cmdDecryptCheck(rest);
  console.error(
    "用法：node tools/key-ceremony.mjs <init | rotate-release | decrypt-check> [参数...]",
  );
  process.exit(1);
}

main().catch((err) => {
  console.error(`✗ ${err.message}`);
  process.exit(1);
});
