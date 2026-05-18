import { describe, test, expect } from "vitest";
import { BUILT_IN_RULES } from "../../src/detection/built-in-rules.js";
import { luhnCheck, ibanMod97, ssnValidate } from "../../src/detection/validators.js";

function matchesRule(ruleId: string, text: string): boolean {
  const rule = BUILT_IN_RULES.find((r) => r.id === ruleId);
  if (!rule) throw new Error(`Rule ${ruleId} not found`);
  for (const pattern of rule.patterns) {
    const re = new RegExp(pattern.source, pattern.flags);
    const match = re.exec(text);
    if (match) {
      if (rule.validate && !rule.validate(match[0])) continue;
      return true;
    }
  }
  return false;
}

describe("Email detection", () => {
  test("detects standard email", () => expect(matchesRule("email", "jane.smith@lawfirm.co.uk")).toBe(true));
  test("detects email with subdomain", () => expect(matchesRule("email", "clerk@chambers.co.uk")).toBe(true));
  test("does not match plain text", () => expect(matchesRule("email", "hello world")).toBe(false));
});

describe("SSN detection", () => {
  test("detects formatted SSN", () => expect(matchesRule("ssn", "SSN: 123-45-6789")).toBe(true));
  test("rejects 000 prefix", () => expect(matchesRule("ssn", "000-45-6789")).toBe(false));
  test("rejects 666 prefix", () => expect(matchesRule("ssn", "666-45-6789")).toBe(false));
  test("rejects 900 prefix", () => expect(matchesRule("ssn", "900-45-6789")).toBe(false));
});

describe("NI Number detection", () => {
  test("detects valid NI", () => expect(matchesRule("ni_number", "AB 12 34 56 C")).toBe(true));
  test("detects compact NI", () => expect(matchesRule("ni_number", "AB123456C")).toBe(true));
  test("rejects BG prefix", () => expect(matchesRule("ni_number", "BG123456A")).toBe(false));
});

describe("Credit card detection", () => {
  test("detects Visa number that passes Luhn", () => {
    const num = "4111111111111111";
    expect(luhnCheck(num)).toBe(true);
    expect(matchesRule("credit_card", num)).toBe(true);
  });
  test("rejects number that fails Luhn", () => {
    expect(matchesRule("credit_card", "4111111111111112")).toBe(false);
  });
});

describe("IBAN detection", () => {
  test("detects valid UK IBAN", () => {
    const iban = "GB29NWBK60161331926819";
    expect(ibanMod97(iban)).toBe(true);
    expect(matchesRule("iban", iban)).toBe(true);
  });
  test("rejects invalid IBAN", () => {
    expect(matchesRule("iban", "GB00NWBK60161331926819")).toBe(false);
  });
});

describe("UK Postcode detection", () => {
  test("detects standard postcode", () => expect(matchesRule("postcode_uk", "M14 7EQ")).toBe(true));
  test("detects compact postcode", () => expect(matchesRule("postcode_uk", "EC1A1BB")).toBe(true));
});

describe("API key detection", () => {
  test("detects OpenAI key", () => expect(matchesRule("api_key", "sk-abcdefghijklmnopqrstuv")).toBe(true));
  test("detects GitHub PAT", () => expect(matchesRule("api_key", "ghp_" + "a".repeat(36))).toBe(true));
  test("detects Bearer token", () => expect(matchesRule("api_key", "Bearer eyJhbGciOiJSUzI1NiJ9")).toBe(true));
});

describe("Case number detection", () => {
  test("detects matter number with keyword", () => expect(matchesRule("case_number", "matter no: MATT-2024-0091")).toBe(true));
  test("detects case reference", () => expect(matchesRule("case_number", "Case ref: ABC123/24")).toBe(true));
});

describe("UTR detection", () => {
  test("detects UTR", () => expect(matchesRule("tax_ref", "UTR: 1234567890")).toBe(true));
  test("detects VAT number", () => expect(matchesRule("tax_ref", "VAT number: GB123456789")).toBe(true));
});
