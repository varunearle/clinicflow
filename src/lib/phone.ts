/**
 * Phone number normalisation to E.164.
 * - Indian numbers: 10 digits starting 6-9, optionally prefixed by +91, 91 or 0.
 * - International numbers (when allowed): must start with + and a country code,
 *   8 to 15 digits in total.
 * Returns null when the input is not a valid number.
 */
export function normalizePhone(input: string, allowInternational = true): string | null {
  const trimmed = input.trim();
  if (trimmed.length === 0 || trimmed.length > 25) return null;
  // Only digits, spaces, dashes, dots, parentheses and a leading + are allowed.
  if (!/^\+?[0-9\s\-().]+$/.test(trimmed)) return null;

  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  // Indian mobile numbers
  const indian = digits.match(/^(?:91|0)?([6-9]\d{9})$/);
  if (indian && (!hasPlus || digits.startsWith("91"))) {
    return `+91${indian[1]}`;
  }

  if (allowInternational && hasPlus && /^[1-9]\d{7,14}$/.test(digits) && !digits.startsWith("91")) {
    return `+${digits}`;
  }
  return null;
}
