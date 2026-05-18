import type { RedactedSpan } from "./diff-engine.js";
import { BUILT_IN_RULES } from "../detection/built-in-rules.js";
import { escapeRegex } from "../shared/utils.js";

export type DuplicateStatus =
  | "exact_duplicate"
  | "possible_overlap"
  | "novel"
  | "ambiguous";

export interface ProposedRule {
  name: string;
  description: string;
  patternString: string;
  label: string;
  baseConfidence: number;
  duplicateStatus: DuplicateStatus;
  duplicateOf?: string;
  confidenceInNovelty: number;
  sampleContext: string;
  requiresUserReview: boolean;
  reviewReason?: string;
}

const LABEL_TO_BUILTIN: Record<string, string> = {
  EMAIL: "email",
  PHONE: "phone_uk",
  PHONE_UK: "phone_uk",
  PHONE_US: "phone_us",
  SSN: "ssn",
  NI_NUMBER: "ni_number",
  NI: "ni_number",
  IBAN: "iban",
  CREDIT_CARD: "credit_card",
  BANK_ACCOUNT: "bank_account",
  IP_ADDRESS: "ip_address",
  API_KEY: "api_key",
  CASE_NUMBER: "case_number",
  NHS_NUMBER: "nhs_number",
  TAX_REF: "tax_ref",
  DATE: "date",
  ADDRESS: "address",
  POSTCODE: "postcode_uk",
  POSTCODE_UK: "postcode_uk",
  PERSON_NAME: "person_name",
  NAME: "person_name",
  ORG_NAME: "org_name",
  MONETARY: "monetary_legal",
  MONETARY_AMOUNT: "monetary_legal",
};

export function proposeRulesFromSpans(spans: RedactedSpan[]): ProposedRule[] {
  const proposals: ProposedRule[] = [];

  for (const span of spans) {
    if (!span.label) {
      // Unlabelled [REDACTED] — ambiguous
      proposals.push({
        name: "Unknown redacted item",
        description: `Unlabelled redaction found near: "${span.contextBefore.slice(-40)}"`,
        patternString: "",
        label: "[REDACTED]",
        baseConfidence: 0.60,
        duplicateStatus: "ambiguous",
        confidenceInNovelty: 0.40,
        sampleContext: `...${span.contextBefore.slice(-40)} ${span.originalText} ${span.contextAfter.slice(0, 40)}...`,
        requiresUserReview: true,
        reviewReason: "This placeholder has no label — the system cannot infer what type of data was redacted. Please define a rule manually if needed.",
      });
      continue;
    }

    const builtinId = LABEL_TO_BUILTIN[span.label.toUpperCase()];
    if (builtinId) {
      // Maps to an existing built-in rule
      proposals.push({
        name: `${span.label} (built-in rule)`,
        description: `Already covered by built-in rule for ${span.label}`,
        patternString: "",
        label: `[${span.label}]`,
        baseConfidence: 0.90,
        duplicateStatus: "exact_duplicate",
        duplicateOf: builtinId,
        confidenceInNovelty: 0.05,
        sampleContext: span.contextBefore.slice(-40) + " [redacted] " + span.contextAfter.slice(0, 40),
        requiresUserReview: false,
      });
      continue;
    }

    // Novel label — propose a keyword-proximity custom rule
    const contextWords = extractKeywords(span.contextBefore + " " + span.contextAfter);
    const patternString =
      contextWords.length > 0
        ? `(?:${contextWords.map(escapeRegex).join("|")})\\s*:?\\s*([A-Za-z0-9\\-\\.\\s]{3,40})`
        : "[A-Za-z0-9\\-]{4,30}";

    // Check for partial overlaps with existing built-in rules
    const overlap = findPartialOverlap(span.label);
    const duplicateStatus: DuplicateStatus = overlap ? "possible_overlap" : "novel";

    proposals.push({
      name: `${span.label} — custom rule`,
      description: `Detected near: ${contextWords.slice(0, 3).join(", ")}`,
      patternString,
      label: `[${span.label}]`,
      baseConfidence: 0.78,
      duplicateStatus,
      duplicateOf: overlap ?? undefined,
      confidenceInNovelty: overlap ? 0.55 : 0.80,
      sampleContext: `...${span.contextBefore.slice(-40)} [${span.label}] ${span.contextAfter.slice(0, 40)}...`,
      requiresUserReview: true,
      reviewReason: overlap
        ? `This may overlap with the built-in "${overlap}" rule. Review whether you need a more specific version.`
        : undefined,
    });
  }

  // Deduplicate by label
  const seen = new Set<string>();
  return proposals.filter((p) => {
    if (seen.has(p.label)) return false;
    seen.add(p.label);
    return true;
  });
}

function extractKeywords(context: string): string[] {
  const stopWords = new Set([
    "the", "a", "an", "and", "or", "of", "to", "in", "is", "was",
    "for", "on", "at", "by", "with", "from", "this", "that", "it",
  ]);
  return context
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 2 && !stopWords.has(w))
    .slice(0, 5);
}

function findPartialOverlap(label: string): string | null {
  const lower = label.toLowerCase();
  for (const rule of BUILT_IN_RULES) {
    if (
      lower.includes(rule.entityType.toLowerCase()) ||
      rule.entityType.toLowerCase().includes(lower)
    ) {
      return rule.id;
    }
  }
  return null;
}
