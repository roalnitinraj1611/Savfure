import type {
  EncryptedBackupFile,
  EncryptedBlobRecord,
  VaultMetaRecord,
  VaultPayload,
} from '../types/vault';

const DB_NAME = 'my_financial_vault_db';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_CIPHER = 'cipher';

const PBKDF2_ITERATIONS = 120_000;
const VERIFIER_PLAINTEXT = 'MFV_SENTINEL_V1_OK';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_CIPHER)) {
        db.createObjectStore(STORE_CIPHER, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function clearVaultDB(): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_CIPHER], 'readwrite');
    tx.objectStore(STORE_META).clear();
    tx.objectStore(STORE_CIPHER).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function ensureWebCrypto(): SubtleCrypto {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('CRYPTO_UNAVAILABLE');
  }
  return crypto.subtle;
}

export async function deriveAesKey(
  secret: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const subtle = ensureWebCrypto();
  const enc = new TextEncoder();
  const baseKey = await subtle.importKey(
    'raw',
    enc.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptString(
  key: CryptoKey,
  plaintext: string
): Promise<{ ivBase64: string; ciphertextBase64: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    encoded
  );
  return {
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

async function decryptString(
  key: CryptoKey,
  ivBase64: string,
  ciphertextBase64: string
): Promise<string> {
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(ciphertextBase64);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  );
  return new TextDecoder().decode(plainBuffer);
}

export async function loadVaultMeta(): Promise<VaultMetaRecord | null> {
  try {
    return await idbGet<VaultMetaRecord>(STORE_META, 'vault_meta');
  } catch {
    return null;
  }
}

export async function saveVaultMeta(meta: VaultMetaRecord): Promise<void> {
  await idbPut<VaultMetaRecord>(STORE_META, meta);
}

export async function initializeVault(
  pin: string,
  initialPayload: VaultPayload,
  options: { language: 'en' | 'hi'; theme: 'dark' | 'light' }
): Promise<{ meta: VaultMetaRecord; key: CryptoKey }> {
  ensureWebCrypto();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(pin, salt);
  const verifier = await encryptString(key, VERIFIER_PLAINTEXT);

  const meta: VaultMetaRecord = {
    key: 'vault_meta',
    version: 1,
    pinLength: pin.length,
    saltBase64: bytesToBase64(salt),
    verifierBase64: verifier.ciphertextBase64,
    verifierIvBase64: verifier.ivBase64,
    biometricEnabled: false,
    autoLockMinutes: 5,
    language: options.language,
    theme: options.theme,
    createdAt: new Date().toISOString(),
    failedAttempts: 0,
  };

  await saveVaultMeta(meta);
  await saveEncryptedPayload(key, initialPayload);
  return { meta, key };
}

export async function verifyAndUnlockVault(
  pin: string,
  meta: VaultMetaRecord
): Promise<{ key: CryptoKey; payload: VaultPayload } | null> {
  try {
    const salt = base64ToBytes(meta.saltBase64);
    const key = await deriveAesKey(pin, salt);
    const check = await decryptString(key, meta.verifierIvBase64, meta.verifierBase64);
    if (check !== VERIFIER_PLAINTEXT) return null;

    const cipherRecord = await idbGet<EncryptedBlobRecord>(STORE_CIPHER, 'vault_cipher');
    if (!cipherRecord) return null;
    const json = await decryptString(
      key,
      cipherRecord.ivBase64,
      cipherRecord.ciphertextBase64
    );
    const payload = JSON.parse(json) as VaultPayload;
    return { key, payload };
  } catch {
    return null;
  }
}

export async function saveEncryptedPayload(
  key: CryptoKey,
  payload: VaultPayload
): Promise<void> {
  const serialized = JSON.stringify(payload);
  const { ivBase64, ciphertextBase64 } = await encryptString(key, serialized);
  const record: EncryptedBlobRecord = {
    key: 'vault_cipher',
    ivBase64,
    ciphertextBase64,
    updatedAt: new Date().toISOString(),
  };
  await idbPut<EncryptedBlobRecord>(STORE_CIPHER, record);
}

export async function changeVaultPin(
  newPin: string,
  currentMeta: VaultMetaRecord,
  currentPayload: VaultPayload
): Promise<{ meta: VaultMetaRecord; key: CryptoKey }> {
  ensureWebCrypto();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(newPin, salt);
  const verifier = await encryptString(key, VERIFIER_PLAINTEXT);
  const nextMeta: VaultMetaRecord = {
    ...currentMeta,
    pinLength: newPin.length,
    saltBase64: bytesToBase64(salt),
    verifierBase64: verifier.ciphertextBase64,
    verifierIvBase64: verifier.ivBase64,
    failedAttempts: 0,
  };
  await saveVaultMeta(nextMeta);
  await saveEncryptedPayload(key, currentPayload);
  return { meta: nextMeta, key };
}

export async function exportEncryptedBackup(
  payload: VaultPayload,
  passphrase: string
): Promise<EncryptedBackupFile> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const encrypted = await encryptString(key, JSON.stringify(payload));
  return {
    format: 'my-financial-vault-backup',
    schemaVersion: payload.schemaVersion,
    exportedAt: new Date().toISOString(),
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-256-GCM',
    saltBase64: bytesToBase64(salt),
    ivBase64: encrypted.ivBase64,
    ciphertextBase64: encrypted.ciphertextBase64,
  };
}

export async function decryptBackupFile(
  backup: EncryptedBackupFile,
  passphrase: string
): Promise<VaultPayload> {
  if (backup.format !== 'my-financial-vault-backup') {
    throw new Error('INVALID_FORMAT');
  }
  const salt = base64ToBytes(backup.saltBase64);
  const key = await deriveAesKey(
    passphrase,
    salt,
    backup.iterations || PBKDF2_ITERATIONS
  );
  const json = await decryptString(key, backup.ivBase64, backup.ciphertextBase64);
  const parsed = JSON.parse(json) as VaultPayload;
  if (!Array.isArray(parsed.assets) || !Array.isArray(parsed.categories)) {
    throw new Error('INVALID_PAYLOAD');
  }
  return parsed;
}

/**
 * WebAuthn Platform Authenticator check (local biometric prompt on supported Android/iOS/desktop).
 * Note: Because sandboxed iframes sometimes block WebAuthn, failures return a clear status instead of throwing.
 */
export async function isBiometricAvailable(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable
  ) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerLocalBiometric(): Promise<string | null> {
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Savfure' },
        user: {
          id: userId,
          name: 'vault-owner',
          displayName: 'Vault Owner',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!cred) return null;
    return bytesToBase64(new Uint8Array(cred.rawId));
  } catch {
    return null;
  }
}

export async function promptLocalBiometric(credentialIdBase64: string): Promise<boolean> {
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const credId = base64ToBytes(credentialIdBase64);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            type: 'public-key',
            id: toArrayBuffer(credId),
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return !!assertion;
  } catch {
    return false;
  }
}

export function formatInr(amount: number, masked = false, compact = false): string {
  if (masked) return '₹ ••••••';
  if (compact) {
    const abs = Math.abs(amount);
    if (abs >= 1_00_00_000) return `₹${(amount / 1_00_00_000).toFixed(2)} Cr`;
    if (abs >= 1_00_000) return `₹${(amount / 1_00_000).toFixed(2)} L`;
    if (abs >= 1_000) return `₹${(amount / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function daysSince(dateStr: string): number {
  const then = new Date(dateStr + 'T00:00:00').getTime();
  if (Number.isNaN(then)) return 999;
  const now = new Date().setHours(0, 0, 0, 0);
  return Math.floor((now - then) / (1000 * 60 * 60 * 24));
}

export function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const then = new Date(dateStr + 'T00:00:00').getTime();
  if (Number.isNaN(then)) return null;
  const now = new Date().setHours(0, 0, 0, 0);
  return Math.floor((then - now) / (1000 * 60 * 60 * 24));
}
