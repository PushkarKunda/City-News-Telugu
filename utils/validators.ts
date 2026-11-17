/**
 * Validate phone number (Indian format)
 */
export function isValidPhoneNumber(phone: string): boolean {
  const cleaned = phone.replace(/\D/g, '');
  return cleaned.length === 10 && /^[6-9]\d{9}$/.test(cleaned);
}

/**
 * Validate email
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate OTP (4 or 6 digits)
 */
export function isValidOTP(otp: string, length: number = 4): boolean {
  const otpRegex = new RegExp(`^\\d{${length}}$`);
  return otpRegex.test(otp);
}

/**
 * Check if string is empty or whitespace
 */
export function isEmpty(value: string | null | null): boolean {
  return !value || value.trim().length === 0;
}

/**
 * Validate minimum selections
 */
export function hasMinimumSelections(selections: string[], minimum: number): boolean {
  return selections.length >= minimum;
}

/**
 * Validate whether a string is a real, navigable web page URL.
 * Handles edge cases like undefined, null, whitespace, mock placeholders ("#", "null", "N/A"),
 * javascript pseudo-protocols, and malformed strings.
 */
export function isValidWebUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length < 5) return false;

  const lower = trimmed.toLowerCase();
  if (
    lower === '#' ||
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'none' ||
    lower === 'n/a' ||
    lower === 'about:blank' ||
    lower === 'http://' ||
    lower === 'https://' ||
    lower.startsWith('javascript:') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:')
  ) {
    return false;
  }

  try {
    const full = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(full);
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(host) &&
      host.includes('.') &&
      !host.startsWith('.') &&
      !host.endsWith('.') &&
      host !== 'localhost'
    );
  } catch {
    return false;
  }
}
