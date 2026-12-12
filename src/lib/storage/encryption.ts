import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const ASSET_ENCRYPTION_VERSION = 1;
export const AES_256_KEY_BYTES = 32;
export const GCM_NONCE_BYTES = 12;
export const GCM_AUTH_TAG_BYTES = 16;

// 8-byte binary envelope header: ASCII "ZENC" + version byte (1) + 3 reserved zero bytes.
// Ensures raw stored objects never start with image magic headers and carry explicit format framing.
export const ENVELOPE_MAGIC = Buffer.from([0x5a, 0x45, 0x4e, 0x43, 0x01, 0x00, 0x00, 0x00]);

export type EncryptedAssetVariant = 'original' | 'preview';

export interface MasterKeyRing {
  activeKeyVersion: string;
  keys: ReadonlyMap<string, Buffer>;
}

export interface EncryptedAssetEnvelope {
  /** Complete encrypted binary payload ready to upload to object storage (includes ZENC header). */
  encryptedPayload: Uint8Array;
  encryptedByteSize: number;
  encryptionVersion: number;
  keyVersion: string;
  /** Versioned AES-256-GCM wrapped per-object DEK: "v1.<wrapIvB64>.<wrapTagB64>.<wrappedDekB64>" */
  wrappedDek: string;
  /** Base64-encoded 12-byte random GCM nonce for the object payload. */
  encryptionNonce: string;
  /** Base64-encoded 16-byte GCM authentication tag for the object payload. */
  encryptionAuthTag: string;
}

export interface AssetEncryptionContext {
  assetId: string;
  ownerId: string;
  variant: EncryptedAssetVariant;
}

export interface StoredEncryptionMetadata {
  encryptionVersion: number;
  keyVersion: string;
  wrappedDek: string;
  encryptionNonce: string;
  encryptionAuthTag: string;
}

const KEY_VERSION_REGEX = /^[a-zA-Z0-9._-]{1,32}$/;
const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Strictly parses a 32-byte master encryption key from Base64 (preferred) or 64-char hex.
 * Rejects empty values, malformed encodings, wrong decoded byte lengths, and all-zero weak keys.
 */
export function parseMasterKeyMaterial(raw: string): Buffer {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('INVALID_ENCRYPTION_KEY');
  }

  let decoded: Buffer;
  if (HEX_64_REGEX.test(trimmed)) {
    decoded = Buffer.from(trimmed, 'hex');
  } else {
    if (!BASE64_REGEX.test(trimmed) || trimmed.length % 4 !== 0) {
      throw new Error('INVALID_ENCRYPTION_KEY');
    }
    decoded = Buffer.from(trimmed, 'base64');
    // Re-encode check guarantees canonical Base64 without silently dropped trailing garbage
    if (decoded.toString('base64') !== trimmed) {
      throw new Error('INVALID_ENCRYPTION_KEY');
    }
  }

  if (decoded.length !== AES_256_KEY_BYTES) {
    throw new Error('INVALID_ENCRYPTION_KEY');
  }

  // Reject degenerate all-zero key material
  let nonZeroByteCount = 0;
  for (let i = 0; i < decoded.length; i += 1) {
    if (decoded[i] !== 0) nonZeroByteCount += 1;
  }
  if (nonZeroByteCount === 0) {
    throw new Error('INVALID_ENCRYPTION_KEY');
  }

  return decoded;
}

/**
 * Builds a validated master key ring from active key + optional JSON map of historical keys
 * to support seamless key rotation without breaking access to existing encrypted assets.
 */
export function buildMasterKeyRing(params: {
  activeKeyRaw: string;
  activeKeyVersion?: string | null;
  legacyKeysJson?: string | null;
}): MasterKeyRing {
  const version = (params.activeKeyVersion ?? 'v1').trim() || 'v1';
  if (!KEY_VERSION_REGEX.test(version)) {
    throw new Error('INVALID_ENCRYPTION_KEY_VERSION');
  }

  const keys = new Map<string, Buffer>();
  keys.set(version, parseMasterKeyMaterial(params.activeKeyRaw));

  if (params.legacyKeysJson && params.legacyKeysJson.trim()) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(params.legacyKeysJson);
    } catch {
      throw new Error('INVALID_LEGACY_ENCRYPTION_KEYS');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('INVALID_LEGACY_ENCRYPTION_KEYS');
    }
    for (const [kVer, kRaw] of Object.entries(parsed as Record<string, unknown>)) {
      if (!KEY_VERSION_REGEX.test(kVer) || typeof kRaw !== 'string') {
        throw new Error('INVALID_LEGACY_ENCRYPTION_KEYS');
      }
      if (!keys.has(kVer)) {
        keys.set(kVer, parseMasterKeyMaterial(kRaw));
      }
    }
  }

  return {
    activeKeyVersion: version,
    keys,
  };
}

/**
 * Generates an opaque, privacy-preserving provider filename with no PII, original name, or image extension.
 */
export function generateOpaqueStorageFilename(): string {
  return `zimg-${randomBytes(16).toString('hex')}.zenc`;
}

function buildObjectAad(ctx: AssetEncryptionContext, encryptionVersion: number, keyVersion: string): Buffer {
  return Buffer.from(
    `zunifyimage:asset:v${encryptionVersion}|${ctx.assetId}|${ctx.ownerId}|${ctx.variant}|${keyVersion}`,
    'utf8'
  );
}

function buildDekWrapAad(ctx: AssetEncryptionContext, encryptionVersion: number, keyVersion: string): Buffer {
  return Buffer.from(
    `zunifyimage:dek:v${encryptionVersion}|${ctx.assetId}|${ctx.ownerId}|${ctx.variant}|${keyVersion}`,
    'utf8'
  );
}

function wrapDek(
  dek: Buffer,
  masterKey: Buffer,
  ctx: AssetEncryptionContext,
  encryptionVersion: number,
  keyVersion: string
): string {
  const wrapIv = randomBytes(GCM_NONCE_BYTES);
  const cipher = createCipheriv('aes-256-gcm', masterKey, wrapIv, {
    authTagLength: GCM_AUTH_TAG_BYTES,
  });
  cipher.setAAD(buildDekWrapAad(ctx, encryptionVersion, keyVersion));
  const encryptedDek = Buffer.concat([cipher.update(dek), cipher.final()]);
  const wrapTag = cipher.getAuthTag();
  return `v${encryptionVersion}.${wrapIv.toString('base64')}.${wrapTag.toString('base64')}.${encryptedDek.toString('base64')}`;
}

function unwrapDek(
  wrappedDek: string,
  masterKey: Buffer,
  ctx: AssetEncryptionContext,
  encryptionVersion: number,
  keyVersion: string
): Buffer {
  const parts = wrappedDek.split('.');
  if (parts.length !== 4 || parts[0] !== `v${encryptionVersion}`) {
    throw new Error('ASSET_DECRYPTION_FAILED');
  }

  const wrapIv = Buffer.from(parts[1], 'base64');
  const wrapTag = Buffer.from(parts[2], 'base64');
  const encryptedDek = Buffer.from(parts[3], 'base64');

  if (
    wrapIv.length !== GCM_NONCE_BYTES ||
    wrapTag.length !== GCM_AUTH_TAG_BYTES ||
    encryptedDek.length !== AES_256_KEY_BYTES
  ) {
    throw new Error('ASSET_DECRYPTION_FAILED');
  }

  try {
    const decipher = createDecipheriv('aes-256-gcm', masterKey, wrapIv, {
      authTagLength: GCM_AUTH_TAG_BYTES,
    });
    decipher.setAAD(buildDekWrapAad(ctx, encryptionVersion, keyVersion));
    decipher.setAuthTag(wrapTag);
    const dek = Buffer.concat([decipher.update(encryptedDek), decipher.final()]);
    if (dek.length !== AES_256_KEY_BYTES) {
      dek.fill(0);
      throw new Error('ASSET_DECRYPTION_FAILED');
    }
    return dek;
  } catch {
    throw new Error('ASSET_DECRYPTION_FAILED');
  }
}

/**
 * Encrypts plaintext bytes with a fresh per-object 256-bit DEK using AES-256-GCM,
 * binds the ciphertext and wrapped DEK to immutable asset + owner + variant AAD,
 * and wraps the DEK with the active server-side master key.
 */
export function encryptAssetBytes(
  plaintext: Uint8Array,
  ctx: AssetEncryptionContext,
  keyRing: MasterKeyRing
): EncryptedAssetEnvelope {
  if (!ctx.assetId || !ctx.ownerId) {
    throw new Error('INVALID_ENCRYPTION_CONTEXT');
  }

  const keyVersion = keyRing.activeKeyVersion;
  const masterKey = keyRing.keys.get(keyVersion);
  if (!masterKey || masterKey.length !== AES_256_KEY_BYTES) {
    throw new Error('ENCRYPTION_NOT_CONFIGURED');
  }

  const dek = randomBytes(AES_256_KEY_BYTES);
  const nonce = randomBytes(GCM_NONCE_BYTES);

  try {
    const cipher = createCipheriv('aes-256-gcm', dek, nonce, {
      authTagLength: GCM_AUTH_TAG_BYTES,
    });
    cipher.setAAD(buildObjectAad(ctx, ASSET_ENCRYPTION_VERSION, keyVersion));

    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const wrappedDek = wrapDek(dek, masterKey, ctx, ASSET_ENCRYPTION_VERSION, keyVersion);

    const envelope = Buffer.concat([ENVELOPE_MAGIC, ciphertext]);

    return {
      encryptedPayload: new Uint8Array(envelope.buffer, envelope.byteOffset, envelope.byteLength),
      encryptedByteSize: envelope.byteLength,
      encryptionVersion: ASSET_ENCRYPTION_VERSION,
      keyVersion,
      wrappedDek,
      encryptionNonce: nonce.toString('base64'),
      encryptionAuthTag: authTag.toString('base64'),
    };
  } finally {
    dek.fill(0);
  }
}

/**
 * Verifies the binary envelope header, unwraps the per-object DEK using the recorded key version,
 * verifies the AES-256-GCM authentication tag and immutable AAD, and returns plaintext bytes ONLY
 * after full cryptographic verification succeeds.
 */
export function decryptAssetBytes(
  encryptedPayload: Uint8Array,
  metadata: StoredEncryptionMetadata,
  ctx: AssetEncryptionContext,
  keyRing: MasterKeyRing
): Buffer {
  if (metadata.encryptionVersion !== ASSET_ENCRYPTION_VERSION) {
    throw new Error('UNSUPPORTED_ENCRYPTION_VERSION');
  }

  const masterKey = keyRing.keys.get(metadata.keyVersion);
  if (!masterKey || masterKey.length !== AES_256_KEY_BYTES) {
    throw new Error('ENCRYPTION_KEY_UNAVAILABLE');
  }

  const buf = Buffer.from(
    encryptedPayload.buffer,
    encryptedPayload.byteOffset,
    encryptedPayload.byteLength
  );

  if (buf.length < ENVELOPE_MAGIC.length) {
    throw new Error('ASSET_DECRYPTION_FAILED');
  }

  // Verify fixed ZENC envelope magic + version prefix
  if (!buf.subarray(0, ENVELOPE_MAGIC.length).equals(ENVELOPE_MAGIC)) {
    throw new Error('ASSET_DECRYPTION_FAILED');
  }

  const nonce = Buffer.from(metadata.encryptionNonce, 'base64');
  const authTag = Buffer.from(metadata.encryptionAuthTag, 'base64');
  if (nonce.length !== GCM_NONCE_BYTES || authTag.length !== GCM_AUTH_TAG_BYTES) {
    throw new Error('ASSET_DECRYPTION_FAILED');
  }

  const ciphertext = buf.subarray(ENVELOPE_MAGIC.length);
  const dek = unwrapDek(
    metadata.wrappedDek,
    masterKey,
    ctx,
    metadata.encryptionVersion,
    metadata.keyVersion
  );

  try {
    const decipher = createDecipheriv('aes-256-gcm', dek, nonce, {
      authTagLength: GCM_AUTH_TAG_BYTES,
    });
    decipher.setAAD(buildObjectAad(ctx, metadata.encryptionVersion, metadata.keyVersion));
    decipher.setAuthTag(authTag);

    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error('ASSET_DECRYPTION_FAILED');
  } finally {
    dek.fill(0);
  }
}
