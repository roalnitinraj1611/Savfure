export type Language = 'en' | 'hi';

export type AssetCategoryId =
  | 'bank'
  | 'mutual_fund'
  | 'demat'
  | 'metals'
  | string;

export type NomineeStatus = 'registered' | 'pending' | 'not_applicable' | 'verify';

export type BSDAStatus = 'eligible' | 'non_bsda' | 'unknown' | 'not_applicable';

export type AssetSubtype =
  | 'savings'
  | 'fd'
  | 'rd'
  | 'mf_growth'
  | 'mf_midcap'
  | 'mf_smallcap'
  | 'mf_index'
  | 'demat_equity'
  | 'digital_gold'
  | 'digital_silver'
  | 'other';

export interface MetalPurchaseLog {
  id: string;
  date: string; // YYYY-MM-DD
  metal: 'gold' | 'silver';
  grams: number;
  amountInr: number;
  platformNote: string;
}

export interface VaultCategory {
  id: AssetCategoryId;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  colorKey: 'teal' | 'sky' | 'indigo' | 'amber' | 'rose' | 'emerald' | 'slate';
  isSystem: boolean;
  sortOrder: number;
}

export interface VaultAsset {
  id: string;
  categoryId: AssetCategoryId;
  subtype: AssetSubtype;
  institution: string; // e.g., HDFC Bank, slice, PNB, 5paisa, PhonePe
  titleEn: string;
  titleHi: string;
  currentValueInr: number;
  maskedRef: string; // e.g. XXXX-4821 (ONLY masked last 4 digits)
  secondaryRef: string; // IFSC / Branch / Folio / DP label
  nomineeStatus: NomineeStatus;
  nomineeName: string; // Name/relation only, no Aadhaar/PAN
  maturityDate?: string; // YYYY-MM-DD (optional for FD/RD/etc)
  interestRate?: number; // optional %
  sipAmount?: number; // optional monthly SIP
  sipDate?: number; // day of month 1-31
  bsdaStatus: BSDAStatus; // for demat accounts
  metalLogs?: MetalPurchaseLog[]; // for digital gold & silver
  statementLocation: string; // e.g. "PDF in Google Drive > Tax 2026" or "Blue file, top shelf"
  handoverNotes: string; // Clear steps for family (no passwords/PINs/OTPs)
  redemptionInstructions?: string; // Useful for PhonePe Gold/Silver or FD premature withdrawal
  lastVerifiedDate: string; // YYYY-MM-DD
  archived: boolean;
  isSample?: boolean;
  updatedAt: string; // ISO string
}

export interface VaultOwnerProfile {
  ownerName: string;
  familyContactNote: string;
  handoverLocationNote: string;
}

export interface VaultPayload {
  schemaVersion: number;
  owner: VaultOwnerProfile;
  categories: VaultCategory[];
  assets: VaultAsset[];
  lastUpdatedAt: string; // ISO string
}

export interface VaultMetaRecord {
  key: 'vault_meta';
  version: number;
  pinLength?: number;
  saltBase64: string;
  verifierBase64: string; // encrypted sentinel check
  verifierIvBase64: string;
  biometricEnabled: boolean;
  biometricCredentialId?: string;
  autoLockMinutes: number; // 0 = manual only
  language: Language;
  theme: 'dark' | 'light';
  createdAt: string;
  failedAttempts: number;
}

export interface EncryptedBlobRecord {
  key: 'vault_cipher';
  ivBase64: string;
  ciphertextBase64: string;
  updatedAt: string;
}

export interface EncryptedBackupFile {
  format: 'my-financial-vault-backup';
  schemaVersion: number;
  exportedAt: string;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  cipher: 'AES-256-GCM';
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'vault'
  | 'handover'
  | 'backup';
