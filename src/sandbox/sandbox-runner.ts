import { detect } from "../detection/detector.js";
import type { DetectedEntity, CustomRule, CalibrationEntry } from "../detection/types.js";

export interface SandboxResult {
  currentEntities: DetectedEntity[];
  stagedEntities: DetectedEntity[];
  currentConfidence: number;
  stagedConfidence: number;
  newDetections: DetectedEntity[];
  lostDetections: DetectedEntity[];
  confidenceChanged: boolean;
}

export async function runSandboxComparison(
  text: string,
  currentEnabledIds: Set<string>,
  stagedEnabledIds: Set<string>,
  currentCustomRules: CustomRule[],
  stagedCustomRules: CustomRule[],
  calibration: CalibrationEntry[]
): Promise<SandboxResult> {
  const [currentResult, stagedResult] = await Promise.all([
    detect(text, { enabledRuleIds: currentEnabledIds, customRules: currentCustomRules, calibration }),
    detect(text, { enabledRuleIds: stagedEnabledIds, customRules: stagedCustomRules, calibration }),
  ]);

  const currentSpans = new Set(
    currentResult.entities.map((e) => `${e.start}-${e.end}-${e.type}`)
  );
  const stagedSpans = new Set(
    stagedResult.entities.map((e) => `${e.start}-${e.end}-${e.type}`)
  );

  const newDetections = stagedResult.entities.filter(
    (e) => !currentSpans.has(`${e.start}-${e.end}-${e.type}`)
  );
  const lostDetections = currentResult.entities.filter(
    (e) => !stagedSpans.has(`${e.start}-${e.end}-${e.type}`)
  );

  const confidenceChanged =
    Math.abs(currentResult.documentConfidence - stagedResult.documentConfidence) > 0.05;

  return {
    currentEntities: currentResult.entities,
    stagedEntities: stagedResult.entities,
    currentConfidence: currentResult.documentConfidence,
    stagedConfidence: stagedResult.documentConfidence,
    newDetections,
    lostDetections,
    confidenceChanged,
  };
}
