import type { DetectedEntity, ConfidenceTier } from "./types.js";

// Hard caps — never show 100% confidence
const ENTITY_MAX = 0.97;
const DOCUMENT_MAX = 0.92;

// Legal / professional context keywords that boost nearby entity confidence
const CONTEXT_KEYWORDS: string[] = [
  "claimant", "defendant", "respondent", "appellant", "witness",
  "our client", "the client", "re:", "subject:", "dob", "date of birth",
  "ni:", "ni number", "national insurance", "ssn", "social security",
  "settlement", "damages", "award", "compensation", "privileged",
  "confidential", "without prejudice", "patient", "employee",
  "source", "informant", "account number", "sort code",
];

const ENTITY_TYPE_WEIGHTS: Record<string, number> = {
  SSN: 3.0,
  NI_NUMBER: 3.0,
  CREDIT_CARD: 3.0,
  API_KEY: 3.0,
  IBAN: 2.5,
  EMAIL: 2.5,
  BANK_ACCOUNT: 2.5,
  PHONE_UK: 2.0,
  PHONE_US: 2.0,
  NHS_NUMBER: 2.0,
  TAX_REF: 2.0,
  CASE_NUMBER: 1.8,
  PERSON_NAME: 1.8,
  PASSPORT: 1.8,
  ORG_NAME: 1.5,
  ADDRESS: 1.5,
  POSTCODE_UK: 1.5,
  DATE_OF_BIRTH: 1.5,
  MONETARY: 1.0,
  DATE: 0.8,
  IP_ADDRESS: 0.7,
  CUSTOM: 1.2,
};

export function applyContextBoost(
  score: number,
  entityStart: number,
  fullText: string
): number {
  const windowStart = Math.max(0, entityStart - 80);
  const windowEnd = Math.min(fullText.length, entityStart + 80);
  const window = fullText.slice(windowStart, windowEnd).toLowerCase();
  const hasContext = CONTEXT_KEYWORDS.some((kw) => window.includes(kw));
  return hasContext ? Math.min(score + 0.08, ENTITY_MAX) : score;
}

export function applyCalibrationAdjustment(
  score: number,
  confirmCount: number,
  rejectCount: number
): number {
  const boost = Math.min(confirmCount * 0.02, 0.08);
  const penalty = rejectCount * 0.20;
  return Math.min(Math.max(score + boost - penalty, 0), ENTITY_MAX);
}

export function capEntityScore(score: number): number {
  return Math.min(score, ENTITY_MAX);
}

export function toConfidenceTier(score: number): ConfidenceTier {
  if (score >= 0.85) return "confident";
  if (score >= 0.60) return "uncertain";
  return "check_this";
}

export function computeDocumentConfidence(
  entities: DetectedEntity[]
): number {
  if (entities.length === 0) return DOCUMENT_MAX;

  let weightedSum = 0;
  let totalWeight = 0;

  for (const entity of entities) {
    const weight = ENTITY_TYPE_WEIGHTS[entity.type] ?? 1.0;
    weightedSum += entity.confidence * weight;
    totalWeight += weight;
  }

  const raw = totalWeight > 0 ? weightedSum / totalWeight : DOCUMENT_MAX;
  return Math.min(raw, DOCUMENT_MAX);
}

export function formatConfidencePercent(score: number): string {
  return `${Math.round(score * 100)}%`;
}
