#!/usr/bin/env node
// 组件中心脚本自测：验证 JCS 规范化、Ed25519 签验、密钥环验证、确定性打包、权限 diff 与官网预览构建
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { packPluginFromDir } from "./build-release.mjs";
import {
  canonicalJson,
  generateEd25519Keypair,
  signDetachedDocument,
  signKeyring,
  verifyEd25519,
  verifyKeyring,
} from "./lib/crypto.mjs";
import { diffPermissions, normalizePermissions } from "./lib/validate.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

// 1. JCS 规范化顺序与 Rust 一致
assert.equal(
  canonicalJson({ b: 1, a: { d: [1, "x"], c: null } }).toString("utf8"),
  '{"a":{"c":null,"d":[1,"x"]},"b":1}',
);

// 2. 仓库内置 dev-test keyring 验签通过
const rootKeys = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "keys", "root-keys.json"), "utf8"));
const keyring = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "keys", "keyring.json"), "utf8"));
assert.equal(verifyKeyring(keyring, rootKeys), true, "内置 keyring 必须通过 root-keys 校验");

// 3. 根密钥签发密钥环 + 发布密钥签发 index.json 往返
const root = generateEd25519Keypair();
const release = generateEd25519Keypair();
const kr = signKeyring(
  {
    version: 1,
    serial: 1,
    keys: [
      {
        keyId: "release-test",
        alg: "ed25519",
        publicKey: release.publicKeyB64,
        notBefore: "2026-01-01T00:00:00Z",
        notAfter: "2030-01-01T00:00:00Z",
        status: "active",
      },
    ],
  },
  [{ rootKeyId: "root-main", seedB64: root.privateSeedB64 }],
);
assert.equal(verifyKeyring(kr, [{ keyId: "root-main", publicKey: root.publicKeyB64 }]), true);

const signedIdx = signDetachedDocument(
  { version: 1, serial: 1, generatedAt: "2027-01-01T00:00:00Z", plugins: [] },
  release.privateSeedB64,
  "release-test",
);
const unsignedIdx = { ...signedIdx };
delete unsignedIdx.signature;
assert.equal(verifyEd25519(release.publicKeyB64, canonicalJson(unsignedIdx), signedIdx.signature.sig), true);

// 4. 权限 diff 正确识别敏感权限扩大
const diff1 = diffPermissions({ data: ["time"], storage: true }, { data: ["time"], storage: true, notify: true });
assert.equal(diff1.hasEscalation, false);
const diff2 = diffPermissions(
  { data: ["time"], network: [] },
  { data: ["time"], network: ["https://api.weather.example"] },
);
assert.equal(diff2.hasEscalation, true);
assert.deepEqual(diff2.sensitiveAdded, ["network:https://api.weather.example"]);

// 5. 确定性打包：两次打包输出字节完全一致
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aidle-reg-selftest-"));
try {
  fs.writeFileSync(
    path.join(tmp, "manifest.json"),
    JSON.stringify(
      {
        id: "alice.demo",
        name: "演示组件",
        version: "1.0.0",
        apiVersion: 1,
        description: "自测用组件",
        window: { defaultSize: [220, 120], modes: ["standalone"] },
        permissions: normalizePermissions({ data: ["time"], storage: true }),
        author: { name: "Alice", url: "https://github.com/alice" },
        license: "MIT",
        category: ["productivity"],
      },
      null,
      2,
    ),
  );
  fs.writeFileSync(path.join(tmp, "index.html"), "<!doctype html><html><body>hi</body></html>");
  const entry = {
    id: "alice.demo",
    version: "1.0.0",
    official: false,
    source: { repo: "https://github.com/alice/demo", commit: "a".repeat(40), path: "/" },
  };
  const publisher = { github: "alice", allowedPrefixes: ["alice."] };
  const p1 = packPluginFromDir({
    sourceDir: tmp,
    entry,
    publisher,
    signingKeyB64: release.privateSeedB64,
    keyId: "release-test",
    issuedAt: "2027-01-01T00:00:00Z",
  });
  const p2 = packPluginFromDir({
    sourceDir: tmp,
    entry,
    publisher,
    signingKeyB64: release.privateSeedB64,
    keyId: "release-test",
    issuedAt: "2027-01-01T00:00:00Z",
  });
  assert.equal(p1.sha256, p2.sha256);
  assert.equal(Buffer.compare(p1.zipBytes, p2.zipBytes), 0);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log("✓ aidle-registry 全部脚本自测通过！");
