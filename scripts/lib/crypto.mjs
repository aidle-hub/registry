// 零依赖加密与签名原语（与 Rust `src-tauri/src/plugin/signing.rs` 字节级兼容）
import crypto from "node:crypto";

const ED25519_PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/** RFC 8785 (JCS) 规范化 JSON（对象键按 UTF-16 码元排序，紧凑输出） */
export function canonicalJson(value) {
  return Buffer.from(writeCanonical(value), "utf8");
}

function writeCanonical(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => writeCanonical(v === undefined ? null : v)).join(",")}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort((a, b) => compareUtf16(a, b));
  const parts = keys.map((k) => `${JSON.stringify(k)}:${writeCanonical(value[k])}`);
  return `{${parts.join(",")}}`;
}

function compareUtf16(a, b) {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const diff = a.charCodeAt(i) - b.charCodeAt(i);
    if (diff !== 0) return diff;
  }
  return a.length - b.length;
}

export function sha256Hex(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}

export function generateEd25519Keypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const pkcs8 = privateKey.export({ format: "der", type: "pkcs8" });
  const spki = publicKey.export({ format: "der", type: "spki" });
  const seed = pkcs8.subarray(pkcs8.length - 32);
  const pub = spki.subarray(spki.length - 32);
  return {
    privateSeedB64: seed.toString("base64"),
    publicKeyB64: pub.toString("base64"),
  };
}

export function publicKeyFromSeedB64(seedB64) {
  const priv = privateKeyFromSeedB64(seedB64);
  const pubDer = crypto.createPublicKey(priv).export({ format: "der", type: "spki" });
  return pubDer.subarray(pubDer.length - 32).toString("base64");
}

function privateKeyFromSeedB64(seedB64) {
  const seed = Buffer.from(seedB64.trim(), "base64");
  if (seed.length !== 32) {
    throw new Error(`Ed25519 私钥种子必须为 32 字节，实际为 ${seed.length} 字节`);
  }
  return crypto.createPrivateKey({
    key: Buffer.concat([ED25519_PKCS8_PREFIX, seed]),
    format: "der",
    type: "pkcs8",
  });
}

function publicKeyFromRawB64(pubB64) {
  const raw = Buffer.from(pubB64.trim(), "base64");
  if (raw.length !== 32) {
    throw new Error(`Ed25519 公钥必须为 32 字节，实际为 ${raw.length} 字节`);
  }
  return crypto.createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, raw]),
    format: "der",
    type: "spki",
  });
}

export function signEd25519(seedB64, msgBytes) {
  const key = privateKeyFromSeedB64(seedB64);
  return crypto.sign(null, Buffer.from(msgBytes), key).toString("base64");
}

export function verifyEd25519(pubB64, msgBytes, sigB64) {
  try {
    const key = publicKeyFromRawB64(pubB64);
    const sig = Buffer.from(sigB64.trim(), "base64");
    if (sig.length !== 64) return false;
    return crypto.verify(null, Buffer.from(msgBytes), key, sig);
  } catch {
    return false;
  }
}

/** 构造 `_aidle/files.json` 对象（按 UTF-8 字节序排列，排除 `_aidle/`） */
export function buildFilesManifest(fileMap) {
  const entries = [];
  for (const [relPath, buf] of fileMap.entries()) {
    const lower = relPath.toLowerCase();
    if (lower === "_aidle" || lower.startsWith("_aidle/")) continue;
    entries.push({
      path: relPath,
      sha256: sha256Hex(buf),
      size: buf.length,
    });
  }
  entries.sort((a, b) => Buffer.compare(Buffer.from(a.path, "utf8"), Buffer.from(b.path, "utf8")));
  return { version: 1, files: entries };
}

/** 构造并签发 `_aidle/signature.json`（与 Rust `SignatureFile` 完全一致） */
export function signPackagePayload({
  id,
  version,
  filesManifest,
  normalizedPermissions,
  seedB64,
  keyId,
  scope = "registry",
  sourceCommit,
  issuedAt,
}) {
  if (scope === "registry" && (!sourceCommit || !sourceCommit.trim())) {
    throw new Error("registry 签名必须提供 sourceCommit");
  }
  const payload = {
    id,
    version,
    filesSha256: sha256Hex(canonicalJson(filesManifest)),
    permissionsSha256: sha256Hex(canonicalJson(normalizedPermissions)),
    ...(sourceCommit ? { sourceCommit } : {}),
    issuedAt: issuedAt || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
  const sig = signEd25519(seedB64, canonicalJson(payload));
  return {
    version: 1,
    scope,
    alg: "ed25519",
    keyId,
    payload,
    sig,
  };
}

/** 签发独立文档（`index.json` / `revoked.json`）：去掉 `signature` 后规范化并 Ed25519 签名 */
export function signDetachedDocument(doc, seedB64, keyId) {
  const copy = { ...doc };
  delete copy.signature;
  const sig = signEd25519(seedB64, canonicalJson(copy));
  return { ...copy, signature: { keyId, sig } };
}

/** 签发 `keyring.json`（可由多把根密钥叠加签名） */
export function signKeyring(keyring, rootSigners) {
  const copy = { ...keyring };
  delete copy.signatures;
  const bytes = canonicalJson(copy);
  const signatures = rootSigners.map(({ rootKeyId, seedB64 }) => ({
    rootKeyId,
    sig: signEd25519(seedB64, bytes),
  }));
  return { ...copy, signatures };
}

export function verifyKeyring(keyring, rootKeys) {
  const copy = { ...keyring };
  const sigs = Array.isArray(copy.signatures) ? copy.signatures : [];
  delete copy.signatures;
  const bytes = canonicalJson(copy);
  return sigs.some((s) =>
    rootKeys.some((r) => r.keyId === s.rootKeyId && verifyEd25519(r.publicKey, bytes, s.sig)),
  );
}
