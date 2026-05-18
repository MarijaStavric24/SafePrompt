import { describe, test, expect } from "vitest";
import { extractRedactedSpans, diffTexts } from "../../src/learning/diff-engine.js";

describe("extractRedactedSpans", () => {
  test("extracts labelled placeholders", () => {
    const text = "Dear [PERSON_NAME], your NI is [NI_NUMBER].";
    const spans = extractRedactedSpans(text);
    expect(spans).toHaveLength(2);
    expect(spans[0]?.label).toBe("PERSON_NAME");
    expect(spans[1]?.label).toBe("NI_NUMBER");
  });

  test("extracts unlabelled REDACTED placeholder", () => {
    const text = "Client is [REDACTED] and account [REDACTED].";
    const spans = extractRedactedSpans(text);
    expect(spans).toHaveLength(2);
    expect(spans[0]?.label).toBe("REDACTED");
  });

  test("captures context around placeholder", () => {
    const text = "Our client Sarah [CLIENT_NAME] signed the agreement.";
    const spans = extractRedactedSpans(text);
    expect(spans[0]?.contextBefore).toContain("Our client Sarah");
    expect(spans[0]?.contextAfter).toContain("signed the agreement");
  });

  test("returns empty array when no placeholders found", () => {
    const spans = extractRedactedSpans("No placeholders here.");
    expect(spans).toHaveLength(0);
  });
});

describe("diffTexts", () => {
  test("detects simple substitution", () => {
    const original = "Dear John Smith, please confirm.";
    const redacted = "Dear [NAME], please confirm.";
    const diffs = diffTexts(original, redacted);
    expect(diffs.length).toBeGreaterThan(0);
    expect(diffs[0]?.originalText).toContain("John");
  });

  test("returns empty when texts are identical", () => {
    const text = "No changes here.";
    const diffs = diffTexts(text, text);
    expect(diffs).toHaveLength(0);
  });
});
