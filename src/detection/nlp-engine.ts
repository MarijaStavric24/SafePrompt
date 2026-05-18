import type { DetectedEntity } from "./types.js";
import { capEntityScore, applyContextBoost, toConfidenceTier } from "./confidence.js";
import { nanoid } from "../shared/utils.js";
// Static import — bundled by esbuild, never fetched at runtime
// eslint-disable-next-line @typescript-eslint/no-explicit-any
import nlpLib from "compromise";

export async function runNLPPass(
  text: string,
  personRuleEnabled: boolean,
  orgRuleEnabled: boolean
): Promise<DetectedEntity[]> {
  if (!personRuleEnabled && !orgRuleEnabled) return [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const nlp = nlpLib as any;
  const doc = nlp(text);
  const entities: DetectedEntity[] = [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function resolveSpan(item: any): { start: number; end: number } | null {
    // compromise v14 offset may be missing — fall back to indexOf
    if (item.offset && typeof item.offset.start === "number") {
      return { start: item.offset.start, end: item.offset.start + item.offset.length };
    }
    const matchText: string = item.text ?? "";
    const idx = text.indexOf(matchText);
    if (idx === -1) return null;
    return { start: idx, end: idx + matchText.length };
  }

  if (personRuleEnabled) {
    // Use both .people() and #Person tag for broader coverage
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const peopleResults: any[] = [];
    try {
      peopleResults.push(...(doc.people().json({ offset: true }) as any[]));
    } catch (_) { /* ignore */ }
    try {
      // Also match any sequence tagged as Person that .people() may have missed
      const tagged = doc.match("#Person+").json({ offset: true }) as any[];
      peopleResults.push(...tagged);
    } catch (_) { /* ignore */ }

    const seenSpans = new Set<string>();
    for (const person of peopleResults) {
      if (!person.text || person.text.trim().length < 3) continue;
      const span = resolveSpan(person);
      if (!span) continue;
      const key = `${span.start}-${span.end}`;
      if (seenSpans.has(key)) continue;
      seenSpans.add(key);

      let confidence = 0.85;
      confidence = applyContextBoost(confidence, span.start, text);
      confidence = capEntityScore(confidence);
      entities.push({
        id: nanoid(),
        type: "PERSON_NAME",
        label: "[PERSON_NAME]",
        originalText: person.text,
        start: span.start,
        end: span.end,
        confidence,
        tier: toConfidenceTier(confidence),
        reason: "Personal name — always redacted under GDPR.",
        approved: true,
        alwaysRedact: true,
      });
    }
  }

  if (orgRuleEnabled) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const orgs = doc.organizations().json({ offset: true }) as any[];
    for (const org of orgs) {
      if (!org.text || org.text.trim().length < 3) continue;
      const span = resolveSpan(org);
      if (!span) continue;
      let confidence = 0.78;
      confidence = applyContextBoost(confidence, span.start, text);
      confidence = capEntityScore(confidence);
      entities.push({
        id: nanoid(),
        type: "ORG_NAME",
        label: "[ORG_NAME]",
        originalText: org.text,
        start: span.start,
        end: span.end,
        confidence,
        tier: toConfidenceTier(confidence),
        reason: "Organisation name — redacted by default. Remove redaction only if not a confidential entity.",
        approved: true,
        alwaysRedact: false,
      });
    }
  }

  return entities;
}
