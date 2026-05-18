import type { DetectedEntity } from "./types.js";

export function mergeOverlappingSpans(
  entities: DetectedEntity[]
): DetectedEntity[] {
  if (entities.length === 0) return [];

  const sorted = [...entities].sort((a, b) => a.start - b.start);
  const merged: DetectedEntity[] = [];

  for (const entity of sorted) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined && entity.start <= prev.end + 1) {
      // Overlapping: keep the one with higher confidence, extend range
      if (entity.confidence > prev.confidence) {
        merged[merged.length - 1] = {
          ...entity,
          start: Math.min(prev.start, entity.start),
          end: Math.max(prev.end, entity.end),
        };
      } else {
        prev.end = Math.max(prev.end, entity.end);
      }
    } else {
      merged.push({ ...entity });
    }
  }

  return merged;
}

export function applyRedactions(
  text: string,
  entities: DetectedEntity[]
): string {
  const approved = entities
    .filter((e) => e.approved === true)
    .sort((a, b) => a.start - b.start);

  let result = "";
  let cursor = 0;

  for (const entity of approved) {
    result += text.slice(cursor, entity.start);
    result += "[REDACTED]";
    cursor = entity.end;
  }
  result += text.slice(cursor);
  return result;
}
