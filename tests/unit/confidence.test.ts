import { describe, test, expect } from "vitest";
import {
  capEntityScore,
  toConfidenceTier,
  computeDocumentConfidence,
  applyCalibrationAdjustment,
} from "../../src/detection/confidence.js";
import type { DetectedEntity } from "../../src/detection/types.js";

describe("capEntityScore", () => {
  test("never exceeds 0.97", () => {
    expect(capEntityScore(1.0)).toBe(0.97);
    expect(capEntityScore(0.99)).toBe(0.97);
    expect(capEntityScore(0.98)).toBe(0.97);
  });
  test("passes through scores below cap", () => {
    expect(capEntityScore(0.95)).toBe(0.95);
    expect(capEntityScore(0.50)).toBe(0.50);
  });
});

describe("toConfidenceTier", () => {
  test("0.85+ is confident", () => {
    expect(toConfidenceTier(0.85)).toBe("confident");
    expect(toConfidenceTier(0.97)).toBe("confident");
  });
  test("0.60–0.84 is uncertain", () => {
    expect(toConfidenceTier(0.60)).toBe("uncertain");
    expect(toConfidenceTier(0.84)).toBe("uncertain");
  });
  test("below 0.60 is check_this", () => {
    expect(toConfidenceTier(0.59)).toBe("check_this");
    expect(toConfidenceTier(0.0)).toBe("check_this");
  });
});

describe("computeDocumentConfidence", () => {
  test("returns DOCUMENT_MAX for empty entity list", () => {
    expect(computeDocumentConfidence([])).toBe(0.92);
  });
  test("never exceeds 0.92", () => {
    const entities: DetectedEntity[] = [
      { id: "1", type: "SSN", label: "[SSN]", originalText: "123-45-6789", start: 0, end: 11, confidence: 0.97, tier: "confident", reason: "", approved: true },
    ];
    expect(computeDocumentConfidence(entities)).toBeLessThanOrEqual(0.92);
  });
  test("low confidence entities reduce document score", () => {
    const highConf: DetectedEntity[] = [
      { id: "1", type: "EMAIL", label: "[EMAIL]", originalText: "a@b.com", start: 0, end: 7, confidence: 0.95, tier: "confident", reason: "", approved: true },
    ];
    const lowConf: DetectedEntity[] = [
      { id: "2", type: "PERSON_NAME", label: "[PERSON_NAME]", originalText: "John", start: 10, end: 14, confidence: 0.62, tier: "uncertain", reason: "", approved: null },
    ];
    const mixed = [...highConf, ...lowConf];
    expect(computeDocumentConfidence(mixed)).toBeLessThan(computeDocumentConfidence(highConf));
  });
});

describe("applyCalibrationAdjustment", () => {
  test("confirmations boost score", () => {
    const base = 0.70;
    const boosted = applyCalibrationAdjustment(base, 4, 0);
    expect(boosted).toBeGreaterThan(base);
  });
  test("rejections reduce score", () => {
    const base = 0.70;
    const reduced = applyCalibrationAdjustment(base, 0, 2);
    expect(reduced).toBeLessThan(base);
  });
  test("boost never exceeds 0.97", () => {
    expect(applyCalibrationAdjustment(0.97, 100, 0)).toBe(0.97);
  });
  test("reduction never goes below 0", () => {
    expect(applyCalibrationAdjustment(0.50, 0, 100)).toBe(0);
  });
});
