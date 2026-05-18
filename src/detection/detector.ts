import type { DetectionResult, DetectedEntity } from "./types.js";
import { BUILT_IN_RULES } from "./built-in-rules.js";
import { runRegexPass } from "./regex-engine.js";
import { runNLPPass } from "./nlp-engine.js";
import { mergeOverlappingSpans } from "./span-merger.js";
import {
  computeDocumentConfidence,
  applyCalibrationAdjustment,
  toConfidenceTier,
} from "./confidence.js";
import type { CustomRule, CalibrationEntry } from "./types.js";

export interface DetectorOptions {
  enabledRuleIds: Set<string>;
  customRules: CustomRule[];
  calibration: CalibrationEntry[];
}

export async function detect(
  text: string,
  options: DetectorOptions
): Promise<DetectionResult> {
  const { enabledRuleIds, customRules, calibration } = options;
  const calibrationMap = new Map(calibration.map((c) => [c.ruleId, c]));

  // Build combined rule set
  const allRules = [...BUILT_IN_RULES, ...customRules];

  // Run regex pass
  let entities: DetectedEntity[] = runRegexPass(text, allRules, enabledRuleIds);

  // Run NLP pass if person/org rules are enabled
  const nlpEntities = await runNLPPass(
    text,
    enabledRuleIds.has("person_name"),
    enabledRuleIds.has("org_name")
  );
  entities = [...entities, ...nlpEntities];

  // Apply calibration adjustments
  entities = entities.map((entity) => {
    const cal = calibrationMap.get(entity.type);
    if (!cal) return entity;
    const adjustedConfidence = applyCalibrationAdjustment(
      entity.confidence,
      cal.confirmCount,
      cal.rejectCount
    );
    return {
      ...entity,
      confidence: adjustedConfidence,
      tier: toConfidenceTier(adjustedConfidence),
    };
  });

  // Boost confidence when regex and NLP agree on the same span
  entities = boostCorroboratedEntities(entities);

  // Merge overlapping spans
  entities = mergeOverlappingSpans(entities);

  // Sort by position
  entities.sort((a, b) => a.start - b.start);

  const documentConfidence = computeDocumentConfidence(entities);
  const needsReviewCount = entities.filter((e) => e.tier === "uncertain").length;
  const checkThisCount = entities.filter((e) => e.tier === "check_this").length;

  return { entities, documentConfidence, needsReviewCount, checkThisCount };
}

function boostCorroboratedEntities(
  entities: DetectedEntity[]
): DetectedEntity[] {
  const nlpTypes = new Set(["PERSON_NAME", "ORG_NAME"]);
  const nlpSpans = entities.filter((e) => nlpTypes.has(e.type));

  return entities.map((entity) => {
    if (nlpTypes.has(entity.type)) return entity;
    // Check if a regex entity overlaps with an NLP entity
    const corroborated = nlpSpans.some(
      (nlp) =>
        nlp.start < entity.end && nlp.end > entity.start
    );
    if (!corroborated) return entity;
    const boosted = Math.min(entity.confidence + 0.07, 0.97);
    return { ...entity, confidence: boosted, tier: toConfidenceTier(boosted) };
  });
}
