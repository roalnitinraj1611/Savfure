import type { VaultAsset, VaultCategory, VaultPayload } from '../types/vault';

export const SYSTEM_CATEGORIES: VaultCategory[] = [
  {
    id: 'bank',
    nameEn: 'Bank Accounts (FD / RD)',
    nameHi: 'बैंक खाते (FD / RD)',
    descriptionEn: 'Savings, Fixed Deposits (FD), and Recurring Deposits (RD)',
    descriptionHi: 'बचत खाता, सावधि जमा (FD) और आवर्ती जमा (RD)',
    colorKey: 'teal',
    isSystem: true,
    sortOrder: 1,
  },
  {
    id: 'mutual_fund',
    nameEn: 'Mutual Funds / SIP',
    nameHi: 'म्यूचुअल फ़ंड / SIP',
    descriptionEn: 'SIPs, Growth, Mid-Cap, and Small-Cap holdings',
    descriptionHi: 'SIP, ग्रोथ, मिड-कैप और स्मॉल-कैप निवेश',
    colorKey: 'sky',
    isSystem: true,
    sortOrder: 2,
  },
  {
    id: 'demat',
    nameEn: 'Stocks / Demat',
    nameHi: 'शेयर / डीमैट',
    descriptionEn: 'Equity holdings, broker accounts, and BSDA status',
    descriptionHi: 'इक्विटी शेयर, ब्रोकर खाते और BSDA स्थिति',
    colorKey: 'indigo',
    isSystem: true,
    sortOrder: 3,
  },
  {
    id: 'metals',
    nameEn: 'Gold / Silver',
    nameHi: 'गोल्ड / सिल्वर',
    descriptionEn: 'Purchase weight logs and redemption instructions',
    descriptionHi: 'वज़न/ग्राम खरीद लॉग और रिडेम्पशन निर्देश',
    colorKey: 'amber',
    isSystem: true,
    sortOrder: 4,
  },
];

function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Clean real-use vault with zero forced banks or dummy balances.
 * Users add any custom bank, broker, app, or category name they want.
 */
export function buildCleanEmptyPayload(): VaultPayload {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    owner: {
      ownerName: '',
      familyContactNote: '',
      handoverLocationNote: '',
    },
    categories: SYSTEM_CATEGORIES.map((c) => ({ ...c })),
    assets: [],
    lastUpdatedAt: now,
  };
}

/**
 * Optional editable 6-row starter template (₹0 values, all bank/platform names fully editable/deletable).
 */
export function buildStarterTemplatePayload(): VaultPayload {
  const now = new Date().toISOString();
  const today = todayDateStr();
  const assets: VaultAsset[] = [
    {
      id: 'starter-1',
      categoryId: 'bank',
      subtype: 'savings',
      institution: 'HDFC Bank',
      titleEn: 'Savings Account',
      titleHi: 'बचत खाता',
      currentValueInr: 0,
      maskedRef: 'XXXX-1234',
      secondaryRef: 'IFSC / Branch',
      nomineeStatus: 'verify',
      nomineeName: '',
      bsdaStatus: 'not_applicable',
      statementLocation: 'Passbook',
      handoverNotes: '',
      lastVerifiedDate: today,
      archived: false,
      updatedAt: now,
    },
    {
      id: 'starter-2',
      categoryId: 'bank',
      subtype: 'savings',
      institution: 'slice',
      titleEn: 'Savings / FD',
      titleHi: 'बचत / FD',
      currentValueInr: 0,
      maskedRef: 'XXXX-5678',
      secondaryRef: 'App-based account',
      nomineeStatus: 'verify',
      nomineeName: '',
      bsdaStatus: 'not_applicable',
      statementLocation: 'App PDF',
      handoverNotes: '',
      lastVerifiedDate: today,
      archived: false,
      updatedAt: now,
    },
    {
      id: 'starter-3',
      categoryId: 'bank',
      subtype: 'savings',
      institution: 'PNB',
      titleEn: 'Savings / RD',
      titleHi: 'बचत / RD',
      currentValueInr: 0,
      maskedRef: 'XXXX-9012',
      secondaryRef: 'IFSC / Branch',
      nomineeStatus: 'verify',
      nomineeName: '',
      bsdaStatus: 'not_applicable',
      statementLocation: 'Passbook',
      handoverNotes: '',
      lastVerifiedDate: today,
      archived: false,
      updatedAt: now,
    },
    {
      id: 'starter-4',
      categoryId: 'mutual_fund',
      subtype: 'mf_growth',
      institution: 'Nippon / PhonePe Wealth',
      titleEn: 'Mutual Funds / SIP',
      titleHi: 'म्यूचुअल फ़ंड / SIP',
      currentValueInr: 0,
      maskedRef: 'Folio-Ref',
      secondaryRef: 'Growth / Mid-cap / Small-cap',
      nomineeStatus: 'verify',
      nomineeName: '',
      bsdaStatus: 'not_applicable',
      statementLocation: 'CAS Statement',
      handoverNotes: '',
      lastVerifiedDate: today,
      archived: false,
      updatedAt: now,
    },
    {
      id: 'starter-5',
      categoryId: 'demat',
      subtype: 'demat_equity',
      institution: '5paisa (BSDA)',
      titleEn: 'Demat & Equity Holdings',
      titleHi: 'शेयर / डीमैट',
      currentValueInr: 0,
      maskedRef: 'Demat-Ref',
      secondaryRef: 'CDSL · BSDA status',
      nomineeStatus: 'verify',
      nomineeName: '',
      bsdaStatus: 'eligible',
      statementLocation: 'Broker Note',
      handoverNotes: '',
      lastVerifiedDate: today,
      archived: false,
      updatedAt: now,
    },
    {
      id: 'starter-6',
      categoryId: 'metals',
      subtype: 'digital_gold',
      institution: 'PhonePe Gold/Silver',
      titleEn: 'Digital Gold & Silver',
      titleHi: 'गोल्ड / सिल्वर',
      currentValueInr: 0,
      maskedRef: 'Vault-Ref',
      secondaryRef: 'Weight / unit logs',
      nomineeStatus: 'not_applicable',
      nomineeName: '',
      bsdaStatus: 'not_applicable',
      metalLogs: [],
      statementLocation: 'Txn History',
      handoverNotes: '',
      redemptionInstructions: '',
      lastVerifiedDate: today,
      archived: false,
      updatedAt: now,
    },
  ];

  return {
    schemaVersion: 1,
    owner: {
      ownerName: '',
      familyContactNote: '',
      handoverLocationNote: '',
    },
    categories: SYSTEM_CATEGORIES.map((c) => ({ ...c })),
    assets,
    lastUpdatedAt: now,
  };
}
