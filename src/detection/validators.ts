export function luhnCheck(num: string): boolean {
  const digits = num.replace(/\D/g, "");
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i] as string, 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

export function ibanMod97(iban: string): boolean {
  const cleaned = iban.replace(/\s/g, "").toUpperCase();
  if (cleaned.length < 5) return false;
  const rearranged = cleaned.slice(4) + cleaned.slice(0, 4);
  const numeric = rearranged
    .split("")
    .map((c) => {
      const code = c.charCodeAt(0);
      return code >= 65 && code <= 90 ? (code - 55).toString() : c;
    })
    .join("");
  // Compute mod 97 in chunks to avoid BigInt issues
  let remainder = 0;
  for (let i = 0; i < numeric.length; i += 7) {
    const chunk = remainder.toString() + numeric.slice(i, i + 7);
    remainder = parseInt(chunk, 10) % 97;
  }
  return remainder === 1;
}

export function ssnValidate(ssn: string): boolean {
  const digits = ssn.replace(/\D/g, "");
  if (digits.length !== 9) return false;
  const area = parseInt(digits.slice(0, 3), 10);
  const group = parseInt(digits.slice(3, 5), 10);
  const serial = parseInt(digits.slice(5), 10);
  // Invalid ranges per SSA rules
  if (area === 0 || area === 666 || area >= 900) return false;
  if (group === 0) return false;
  if (serial === 0) return false;
  return true;
}

export function niValidate(ni: string): boolean {
  const cleaned = ni.replace(/\s/g, "").toUpperCase();
  if (cleaned.length !== 9) return false;
  // First two chars must not be certain combinations
  const invalid = ["BG", "GB", "NK", "KN", "TN", "NT", "ZZ"];
  if (invalid.includes(cleaned.slice(0, 2))) return false;
  // Must end in A-D
  const suffix = cleaned[8];
  return ["A", "B", "C", "D"].includes(suffix ?? "");
}

export function isCommonPlaceholder(text: string): boolean {
  const lower = text.toLowerCase().trim();
  const placeholders = [
    "john doe",
    "jane doe",
    "test user",
    "example user",
    "first last",
    "your name",
  ];
  return placeholders.includes(lower);
}

export function isCommonPlaceholderEmail(email: string): boolean {
  const lower = email.toLowerCase();
  return (
    lower.includes("example.com") ||
    lower.includes("test.com") ||
    lower.includes("placeholder") ||
    lower.startsWith("test@") ||
    lower.startsWith("user@")
  );
}
