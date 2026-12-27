export const SUPPORTED_COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)', country: 'IN' },
  { code: '+1', label: 'United States / Canada (+1)', country: 'US' },
  { code: '+44', label: 'United Kingdom (+44)', country: 'GB' },
  { code: '+971', label: 'UAE (+971)', country: 'AE' },
  { code: '+65', label: 'Singapore (+65)', country: 'SG' },
  { code: '+61', label: 'Australia (+61)', country: 'AU' },
  { code: '+49', label: 'Germany (+49)', country: 'DE' },
  { code: '+33', label: 'France (+33)', country: 'FR' },
];

/**
 * Normalize a country code + national mobile number into strict E.164 format (+[1-9]\d{7,14}).
 */
export function normalizeMobileNumber(countryCode, nationalNumber) {
  const cleanCode = String(countryCode ?? '').trim().replace(/[^\d+]/g, '');
  const normalizedCode = cleanCode.startsWith('+') ? cleanCode : `+${cleanCode}`;

  if (!/^\+[1-9]\d{0,3}$/.test(normalizedCode)) {
    throw new Error('Please select a valid country calling code.');
  }

  let digits = String(nationalNumber ?? '').trim().replace(/\D/g, '');
  // Strip single leading trunk zero when users type e.g. 09876543210
  if (digits.length > 8 && digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }

  // Additional guard for Indian +91 mobile numbers (must be 10 digits)
  if (normalizedCode === '+91' && digits.length !== 10) {
    throw new Error('Indian mobile numbers (+91) must be exactly 10 digits.');
  }

  const combined = `${normalizedCode}${digits}`;
  if (!/^\+[1-9]\d{7,14}$/.test(combined)) {
    throw new Error('Please enter a valid mobile number (8 to 15 digits including country code).');
  }

  return combined;
}

/**
 * Normalize a combined mobile input string (must include +countryCode or fallback defaultCountryCode).
 */
export function parseAndNormalizeMobile(input, defaultCountryCode = '+91') {
  const raw = String(input ?? '').trim();
  if (!raw) {
    throw new Error('Mobile number is required.');
  }

  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+')) {
    if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) {
      throw new Error('Please enter a valid international mobile number.');
    }
    return cleaned;
  }

  return normalizeMobileNumber(defaultCountryCode, cleaned);
}
