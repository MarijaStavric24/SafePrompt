import type { BuiltInRule } from "./types.js";
import {
  luhnCheck,
  ibanMod97,
  ssnValidate,
  niValidate,
  isCommonPlaceholderEmail,
} from "./validators.js";

export const BUILT_IN_RULES: BuiltInRule[] = [
  // ── Universal PII ──────────────────────────────────────────────────────────

  {
    id: "email",
    entityType: "EMAIL",
    label: "[EMAIL]",
    description: "Email addresses",
    category: "universal_pii",
    patternType: "regex",
    patterns: [/\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b/g],
    baseConfidence: 0.95,
    validate: (m) => !isCommonPlaceholderEmail(m),
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "phone",
    entityType: "PHONE",
    label: "[PHONE]",
    description: "Phone numbers — all international formats",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      // International dialling prefix: +1, +44, +33, +49, +91, +86, etc.
      /\+\d{1,3}[\s\-.]?\(?\d{1,5}\)?(?:[\s\-.]?\d{1,6}){1,5}/g,
      // Bracketed area codes: (0XX) NNNN NNNN  /  (555) 123-4567
      /\(\d{2,5}\)[\s\-.]?\d{3,5}(?:[\s\-.]?\d{3,5})+/g,
      // UK local: 07XXX NNNNNN  /  01XXX NNNNNN  /  02X NNNN NNNN
      /\b0\d{2,4}[\s\-.]?\d{3,4}[\s\-.]?\d{3,4}\b/g,
      // Formatted blocks with separators: NNN-NNN-NNNN  /  NN NN NN NN NN
      /\b\d{2,4}[\s\-.]\d{2,4}[\s\-.]\d{2,4}(?:[\s\-.]\d{2,4})?\b/g,
    ],
    baseConfidence: 0.88,
    validate: (m) => {
      const digits = m.replace(/\D/g, "");
      // Must be 7–15 digits (E.164 range), not all the same digit
      return digits.length >= 7 && digits.length <= 15 && !/^(\d)\1+$/.test(digits);
    },
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "date_of_birth",
    entityType: "DATE_OF_BIRTH",
    label: "[DATE_OF_BIRTH]",
    description: "Dates of birth and ages",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b(?:born|dob|date\s+of\s+birth|d\.o\.b\.?)\s*(?:is\s+)?:?\s*\d{1,2}[\s\/\-\.]\d{1,2}[\s\/\-\.]\d{2,4}\b/gi,
      /\b(?:born|dob|date\s+of\s+birth|d\.o\.b\.?)\s*(?:is\s+)?:?\s*\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{2,4}\b/gi,
      /\bage[d]?\s*:?\s*\d{1,3}\s*(?:years?|yrs?)?\b/gi,
    ],
    baseConfidence: 0.92,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "address",
    entityType: "ADDRESS",
    label: "[ADDRESS]",
    description: "Home / personal addresses",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b\d{1,5}\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Place|Pl|Way|Close|Crescent|Cres|Gardens|Gdn|Grove|Terrace|Ter)\b/gi,
    ],
    baseConfidence: 0.85,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "postcode_uk",
    entityType: "POSTCODE_UK",
    label: "[POSTCODE_UK]",
    description: "UK postcodes",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi,
    ],
    baseConfidence: 0.92,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "ssn",
    entityType: "SSN",
    label: "[SSN]",
    description: "US Social Security Numbers",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b(?!000|666|9\d\d)\d{3}[-\s](?!00)\d{2}[-\s](?!0000)\d{4}\b/g,
    ],
    baseConfidence: 0.95,
    validate: ssnValidate,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "ni_number",
    entityType: "NI_NUMBER",
    label: "[NI_NUMBER]",
    description: "UK National Insurance numbers",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b(?!BG|GB|NK|KN|TN|NT|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/gi,
    ],
    baseConfidence: 0.95,
    validate: niValidate,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "passport",
    entityType: "PASSPORT",
    label: "[PASSPORT]",
    description: "Passport and national ID numbers",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b(?:passport|travel\s+doc(?:ument)?)\s*(?:no\.?|number|#)?\s*:?\s*[A-Z0-9]{6,12}\b/gi,
      /\b[A-Z]{1,2}\d{7,9}\b/g,
    ],
    baseConfidence: 0.85,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "credit_card",
    entityType: "CREDIT_CARD",
    label: "[CREDIT_CARD]",
    description: "Credit and debit card numbers",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b(?:4\d{3}|5[1-5]\d{2}|3[47]\d{2}|6(?:011|5\d{2}))\s?(?:\d{4}\s?){2}\d{4}\b/g,
      /\b(?:\d{4}[\s\-]){3}\d{4}\b/g,
    ],
    baseConfidence: 0.88,
    validate: (m) => {
      const digits = m.replace(/\D/g, "");
      return digits.length >= 13 && digits.length <= 19 && luhnCheck(digits);
    },
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "bank_account",
    entityType: "BANK_ACCOUNT",
    label: "[BANK_ACCOUNT]",
    description: "Bank account numbers, sort codes, IBANs",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b\d{2}[-\s]?\d{2}[-\s]?\d{2}\s+\d{8}\b/g,
      /\bsort\s*code:?\s*\d{2}[-\s]?\d{2}[-\s]?\d{2}\b/gi,
      /\baccount\s*(?:number|no\.?):?\s*\d{8}\b/gi,
    ],
    baseConfidence: 0.85,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "iban",
    entityType: "IBAN",
    label: "[IBAN]",
    description: "International Bank Account Numbers (IBAN)",
    category: "universal_pii",
    patternType: "regex",
    patterns: [/\b[A-Z]{2}\d{2}[A-Z0-9]{4,30}\b/g],
    baseConfidence: 0.88,
    validate: ibanMod97,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "ip_address",
    entityType: "IP_ADDRESS",
    label: "[IP_ADDRESS]",
    description: "IP addresses (public ranges only)",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
    ],
    baseConfidence: 0.72,
    validate: (m) => {
      const parts = m.split(".").map(Number);
      const [a, b] = parts;
      // Exclude private ranges
      if (a === 10) return false;
      if (a === 127) return false;
      if (a === 192 && b === 168) return false;
      if (a === 172 && b !== undefined && b >= 16 && b <= 31) return false;
      return true;
    },
    builtIn: true,
    uncertaintyReason: "IP addresses are only sensitive in some contexts — verify before redacting",
  },

  {
    id: "api_key",
    entityType: "API_KEY",
    label: "[API_KEY]",
    description: "Passwords, API keys, access tokens, bearer tokens",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\bsk-[A-Za-z0-9]{20,}\b/g,
      /\bpk-[A-Za-z0-9]{20,}\b/g,
      /\bghp_[A-Za-z0-9]{36}\b/g,
      /\bgho_[A-Za-z0-9]{36}\b/g,
      /\bBearer\s+[A-Za-z0-9\-._~+/]+=*\b/g,
      /\bpassword\s*[:=]\s*\S+/gi,
      /\bapi[_\-]?key\s*[:=]\s*[A-Za-z0-9\-._]{8,}\b/gi,
    ],
    baseConfidence: 0.90,
    builtIn: true,
  },

  // ── Person names (regex supplement to NLP) ────────────────────────────────

  {
    id: "person_honorific",
    entityType: "PERSON_NAME",
    label: "[PERSON_NAME]",
    description: "Person names with honorific (Mr, Mrs, Ms, Dr, Prof…)",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b(?:Mr|Mrs|Ms|Miss|Dr|Prof|Sir|Lord|Lady|Rev|Cllr|HH\s+Judge|Judge|Justice|Mx)\.?\s+[A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){0,3}\b/g,
    ],
    baseConfidence: 0.93,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "person_legal_context",
    entityType: "PERSON_NAME",
    label: "[PERSON_NAME]",
    description: "Person names in legal/professional context",
    category: "legal",
    patternType: "regex",
    patterns: [
      // "our client John Smith" / "the claimant Sarah Jones" / "client: James Brown"
      /\b(?:our\s+)?(?:client|claimant|defendant|applicant|respondent|appellant|petitioner|witness|complainant|victim|employee|patient|data\s+subject)\s*:?\s+[A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,3}\b/gi,
    ],
    baseConfidence: 0.90,
    alwaysRedact: true,
    builtIn: true,
  },

  {
    id: "person_re_line",
    entityType: "PERSON_NAME",
    label: "[PERSON_NAME]",
    description: "Person names on Re: / matter lines",
    category: "legal",
    patternType: "regex",
    patterns: [
      // "Re: John Smith" / "Re: Smith, John"
      /\bRe\s*:\s*[A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){0,3}\b/g,
      /\bRe\s*:\s*[A-Z][a-z]{1,20},\s*[A-Z][a-z]{1,20}\b/g,
    ],
    baseConfidence: 0.91,
    alwaysRedact: true,
    builtIn: true,
  },

  // ── Legal ──────────────────────────────────────────────────────────────────

  {
    id: "case_number",
    entityType: "CASE_NUMBER",
    label: "[CASE_NUMBER]",
    description: "Case numbers, matter numbers, file references",
    category: "legal",
    patternType: "regex",
    patterns: [
      /\b(?:case|matter|claim|reference|ref|file|matter)\s*(?:no\.?|number|#|ref)?\s*:?\s*[A-Z0-9\-\/]{4,20}\b/gi,
    ],
    baseConfidence: 0.88,
    builtIn: true,
  },

  {
    id: "monetary_legal",
    entityType: "MONETARY",
    label: "[MONETARY_AMOUNT]",
    description: "Settlement amounts, damages, award values",
    category: "legal",
    patternType: "keyword_proximity",
    patterns: [
      /(?:£|\$|€|USD|GBP|EUR)\s?\d{1,3}(?:[,\s]\d{3})*(?:\.\d{2})?\b/g,
      /\b\d{1,3}(?:,\d{3})*(?:\.\d{2})?\s*(?:pounds?|dollars?|euros?)\b/gi,
    ],
    baseConfidence: 0.72,
    builtIn: true,
    uncertaintyReason: "Monetary amounts are only sensitive in certain contexts — verify if this is a confidential figure",
  },

  // ── Healthcare ─────────────────────────────────────────────────────────────

  {
    id: "nhs_number",
    entityType: "NHS_NUMBER",
    label: "[NHS_NUMBER]",
    description: "NHS numbers",
    category: "healthcare",
    patternType: "regex",
    patterns: [
      /\b(?:NHS\s*(?:no\.?|number)?\s*:?\s*)?\d{3}\s?\d{3}\s?\d{4}\b/gi,
      /\bnhs\s*(?:no\.?|number|#)?\s*:?\s*\d[\d\s]{9,11}\b/gi,
    ],
    baseConfidence: 0.82,
    builtIn: true,
    uncertaintyReason: "10-digit numbers may not always be NHS numbers — check context",
  },

  // ── Financial ──────────────────────────────────────────────────────────────

  {
    id: "tax_ref",
    entityType: "TAX_REF",
    label: "[TAX_REF]",
    description: "Tax reference numbers (UTR, VAT registration)",
    category: "financial",
    patternType: "regex",
    patterns: [
      /\b(?:UTR|unique\s+taxpayer\s+ref(?:erence)?)\s*:?\s*\d{10}\b/gi,
      /\b(?:VAT\s*(?:no\.?|number|reg(?:istration)?)?\s*:?\s*)(?:GB\s*)?\d{3}\s?\d{4}\s?\d{2}(?:\s?\d{3})?\b/gi,
    ],
    baseConfidence: 0.90,
    builtIn: true,
  },

  // ── Dates (general, lower confidence standalone) ──────────────────────────

  {
    id: "date",
    entityType: "DATE",
    label: "[DATE]",
    description: "Dates — sensitive when linked to a person or event",
    category: "universal_pii",
    patternType: "regex",
    patterns: [
      /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[\s,]+\d{1,2}(?:st|nd|rd|th)?[,\s]+\d{4}\b/gi,
      /\b\d{1,2}[\s\/\-\.]\d{1,2}[\s\/\-\.]\d{2,4}\b/g,
    ],
    baseConfidence: 0.60,
    builtIn: true,
    uncertaintyReason: "Standalone dates are only sensitive when linked to a person or event — verify context",
  },
];

export const BUILT_IN_RULE_MAP = new Map(
  BUILT_IN_RULES.map((r) => [r.id, r])
);
