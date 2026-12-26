export interface PrivacyIssue {
  field: string;
  severity: 'block' | 'warn';
  code: 'aadhaar' | 'pan' | 'credential' | 'long_number';
  messageEn: string;
  messageHi: string;
  sampleMatch?: string;
}

const AADHAAR_REGEX = /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_REGEX = /\b[A-Z]{5}\d{4}[A-Z]\b/i;
const LONG_DIGITS_REGEX = /\b\d{11,18}\b/;
const CREDENTIAL_KEYWORD_REGEX =
  /\b(password|passwd|pwd|netbanking\s*pass|mpin|tpin|atm\s*pin|upi\s*pin|cvv|cvc|otp|passcode|login\s*pin|secret\s*code|पासवर्ड|ओटीपी|एटीएम\s*पिन|यूपीआई\s*पिन|एमपिन)\b\s*[:=\-]?\s*\S{3,}/i;

const ALREADY_MASKED_REGEX = /[xX*]{4,}/;

export function scanTextForSensitiveData(
  field: string,
  value: string | undefined | null
): PrivacyIssue[] {
  if (!value || !value.trim()) return [];
  const issues: PrivacyIssue[] = [];
  const text = value.trim();

  if (AADHAAR_REGEX.test(text) && !ALREADY_MASKED_REGEX.test(text)) {
    const m = text.match(AADHAAR_REGEX);
    issues.push({
      field,
      severity: 'block',
      code: 'aadhaar',
      messageEn:
        'Possible full 12-digit Aadhaar number detected. Never store full Aadhaar — mask it to the last 4 digits (e.g., XXXX-XXXX-1234).',
      messageHi:
        'संभावित पूरा 12-अंकों का आधार नंबर मिला। पूरा आधार नंबर कभी सेव न करें — केवल अंतिम 4 अंक रखें (जैसे XXXX-XXXX-1234)।',
      sampleMatch: m?.[0],
    });
  }

  if (CREDENTIAL_KEYWORD_REGEX.test(text)) {
    const m = text.match(CREDENTIAL_KEYWORD_REGEX);
    issues.push({
      field,
      severity: 'block',
      code: 'credential',
      messageEn:
        'Looks like a password, PIN, OTP, or CVV was entered. Remove it immediately — store only where the official statement or app is located.',
      messageHi:
        'यहाँ पासवर्ड, पिन, ओटीपी या सीवीवी जैसा डेटा मिला। कृपया इसे तुरंत हटाएँ — केवल आधिकारिक स्टेटमेंट या ऐप का नाम लिखें।',
      sampleMatch: m?.[1],
    });
  }

  if (PAN_REGEX.test(text) && !ALREADY_MASKED_REGEX.test(text)) {
    const m = text.match(PAN_REGEX);
    issues.push({
      field,
      severity: 'warn',
      code: 'pan',
      messageEn:
        'Full PAN number detected. For extra privacy, keep only masked reference (e.g., XXXXX1234F).',
      messageHi:
        'पूरा पैन नंबर मिला। अधिक सुरक्षा के लिए इसे मास्क करके रखें (जैसे XXXXX1234F)।',
      sampleMatch: m?.[0],
    });
  }

  if (
    LONG_DIGITS_REGEX.test(text) &&
    !AADHAAR_REGEX.test(text) &&
    !ALREADY_MASKED_REGEX.test(text)
  ) {
    const m = text.match(LONG_DIGITS_REGEX);
    issues.push({
      field,
      severity: 'warn',
      code: 'long_number',
      messageEn:
        'Long account or card number detected. Consider masking to the last 4 digits (e.g., XXXX-4821).',
      messageHi:
        'लंबा खाता या कार्ड नंबर मिला। कृपया केवल अंतिम 4 अंक लिखें (जैसे XXXX-4821)।',
      sampleMatch: m?.[0],
    });
  }

  return issues;
}

export function autoMaskSensitiveText(value: string): string {
  let out = value;
  // Mask 12-digit Aadhaar-like numbers
  out = out.replace(/\b([2-9]\d{3})[\s-]?(\d{4})[\s-]?(\d{4})\b/g, 'XXXX-XXXX-$3');
  // Mask PAN numbers
  out = out.replace(/\b([A-Z]{5})(\d{4}[A-Z])\b/gi, (_, _p1, p2) => `XXXXX${p2.toUpperCase()}`);
  // Mask 11-18 digit numbers keeping last 4
  out = out.replace(/\b(\d{7,14})(\d{4})\b/g, 'XXXX-$2');
  return out;
}

export function maskRefDisplay(ref: string): string {
  const clean = ref.trim();
  if (!clean) return '—';
  // If user enters bare digits > 4, show masked version safely
  if (/^\d{5,}$/.test(clean.replace(/[\s-]/g, ''))) {
    const digits = clean.replace(/[\s-]/g, '');
    return `XXXX-${digits.slice(-4)}`;
  }
  return clean;
}
