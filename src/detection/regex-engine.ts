import type { DetectedEntity, BuiltInRule, CustomRule } from "./types.js";
import { capEntityScore, applyContextBoost, toConfidenceTier } from "./confidence.js";
import { nanoid, escapeRegex } from "../shared/utils.js";

export function runRegexPass(
  text: string,
  rules: Array<BuiltInRule | CustomRule>,
  enabledRuleIds: Set<string>
): DetectedEntity[] {
  const entities: DetectedEntity[] = [];

  for (const rule of rules) {
    if (!enabledRuleIds.has(rule.id)) continue;

    // Keyword-anchor rules (custom rules added via panel prompt) have no patterns array
    const effectivePatterns: RegExp[] =
      rule.patterns.length === 0 && !rule.builtIn && rule.keywordAnchors?.length
        ? [new RegExp((rule.keywordAnchors as string[]).map(escapeRegex).join("|"), "gi")]
        : rule.patterns;

    for (const pattern of effectivePatterns) {
      // Reset lastIndex to avoid state bleed between calls
      const re = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
      let match: RegExpExecArray | null;

      while ((match = re.exec(text)) !== null) {
        const originalText = match[0];
        if (!originalText || originalText.length < 2) continue;

        // Run structural validator if provided
        if (rule.validate && !rule.validate(originalText)) continue;

        let confidence = rule.baseConfidence;
        confidence = applyContextBoost(confidence, match.index, text);
        confidence = capEntityScore(confidence);

        const alwaysRedact = (rule as BuiltInRule).alwaysRedact === true;
        entities.push({
          id: nanoid(),
          type: rule.entityType,
          label: rule.label,
          originalText,
          start: match.index,
          end: match.index + originalText.length,
          confidence,
          tier: toConfidenceTier(confidence),
          reason: rule.uncertaintyReason ?? `Detected by rule: ${rule.description}`,
          approved: (confidence >= 0.85 || alwaysRedact) ? true : null,
          alwaysRedact,
        });
      }
    }
  }

  return entities;
}
