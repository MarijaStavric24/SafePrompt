export type EntityType =
  | "EMAIL"
  | "PHONE_UK"
  | "PHONE_US"
  | "PHONE"
  | "DATE_OF_BIRTH"
  | "ADDRESS"
  | "SSN"
  | "NI_NUMBER"
  | "PASSPORT"
  | "CREDIT_CARD"
  | "BANK_ACCOUNT"
  | "IBAN"
  | "IP_ADDRESS"
  | "API_KEY"
  | "PERSON_NAME"
  | "ORG_NAME"
  | "CASE_NUMBER"
  | "MONETARY"
  | "DATE"
  | "NHS_NUMBER"
  | "TAX_REF"
  | "POSTCODE_UK"
  | "CUSTOM";

export type ConfidenceTier = "confident" | "uncertain" | "check_this";

export interface DetectedEntity {
  id: string;
  type: EntityType;
  label: string;
  originalText: string;
  start: number;
  end: number;
  confidence: number;
  tier: ConfidenceTier;
  reason: string;
  approved: boolean | null; // null = unreviewed
  alwaysRedact?: boolean;   // user cannot choose to keep this
}

export interface DetectionResult {
  entities: DetectedEntity[];
  documentConfidence: number;
  needsReviewCount: number;
  checkThisCount: number;
}

export type PatternType = "regex" | "keyword_proximity" | "nlp";

export interface BuiltInRule {
  id: string;
  entityType: EntityType;
  label: string;
  description: string;
  category: RuleCategory;
  patternType: PatternType;
  patterns: RegExp[];
  baseConfidence: number;
  validate?: (match: string) => boolean;
  uncertaintyReason?: string;
  alwaysRedact?: boolean;
  builtIn: true;
}

export interface CustomRule {
  id: string;
  entityType: "CUSTOM";
  label: string;
  name: string;
  description: string;
  category: RuleCategory;
  patternType: PatternType;
  patterns: RegExp[];
  keywordAnchors?: string[];
  baseConfidence: number;
  enabled: boolean;
  validatedCount: number;
  rejectedCount: number;
  createdAt: number;
  builtIn: false;
}

export type Rule = BuiltInRule | CustomRule;

export type RuleCategory =
  | "universal_pii"
  | "legal"
  | "hr_employment"
  | "healthcare"
  | "financial"
  | "journalism";

export interface RuleState {
  ruleId: string;
  enabled: boolean;
}

export interface CalibrationEntry {
  ruleId: string;
  confirmCount: number;
  rejectCount: number;
}

export interface AuditRecord {
  id: string;
  timestamp: number;
  aiTool: string;
  itemCount: number;
  entitySummary: Record<string, number>;
  redactedText: string;
}
