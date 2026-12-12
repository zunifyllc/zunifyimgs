import 'server-only';

import {
  buildMasterKeyRing,
  decryptAssetBytes,
  encryptAssetBytes,
  generateOpaqueStorageFilename,
  type AssetEncryptionContext,
  type EncryptedAssetEnvelope,
  type MasterKeyRing,
  type StoredEncryptionMetadata,
} from '@/lib/storage/encryption';

let cachedKeyRing: MasterKeyRing | null = null;
let cachedEnvFingerprint: string | null = null;

function readEnvTrimmed(name: string): string | null {
  const raw = process.env[name];
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Loads and strictly validates the server-only master key ring from environment variables.
 * Never generates an ephemeral key on startup and never logs secret values.
 */
export function getServerMasterKeyRing(): MasterKeyRing | null {
  const activeKeyRaw = readEnvTrimmed('ASSET_ENCRYPTION_KEY');
  if (!activeKeyRaw) {
    return null;
  }
  const activeKeyVersion = readEnvTrimmed('ASSET_ENCRYPTION_KEY_VERSION') ?? 'v1';
  const legacyKeysJson = readEnvTrimmed('ASSET_ENCRYPTION_LEGACY_KEYS');

  const fingerprint = `${activeKeyVersion}:${activeKeyRaw.length}:${activeKeyRaw.slice(0, 4)}:${legacyKeysJson?.length ?? 0}`;
  if (cachedKeyRing && cachedEnvFingerprint === fingerprint) {
    return cachedKeyRing;
  }

  try {
    const ring = buildMasterKeyRing({
      activeKeyRaw,
      activeKeyVersion,
      legacyKeysJson,
    });
    cachedKeyRing = ring;
    cachedEnvFingerprint = fingerprint;
    return ring;
  } catch {
    cachedKeyRing = null;
    cachedEnvFingerprint = null;
    return null;
  }
}

export function isServerAssetEncryptionConfigured(): boolean {
  return getServerMasterKeyRing() !== null;
}

export function encryptServerAssetBytes(
  plaintext: Uint8Array,
  ctx: AssetEncryptionContext
): EncryptedAssetEnvelope {
  const ring = getServerMasterKeyRing();
  if (!ring) {
    throw new Error('ENCRYPTION_NOT_CONFIGURED');
  }
  return encryptAssetBytes(plaintext, ctx, ring);
}

export function decryptServerAssetBytes(
  encryptedPayload: Uint8Array,
  metadata: StoredEncryptionMetadata,
  ctx: AssetEncryptionContext
): Buffer {
  const ring = getServerMasterKeyRing();
  if (!ring) {
    throw new Error('ENCRYPTION_NOT_CONFIGURED');
  }
  return decryptAssetBytes(encryptedPayload, metadata, ctx, ring);
}

export { generateOpaqueStorageFilename };
