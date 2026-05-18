export interface RedactedSpan {
  originalText: string;
  label: string | null;
  start: number;
  contextBefore: string;
  contextAfter: string;
}

const PLACEHOLDER_PATTERN = /\[([A-Z_?]+)\]/g;

/**
 * Given an already-redacted document (containing [LABEL] placeholders),
 * extract all redacted spans along with their surrounding context.
 * The original unredacted text is not required — we work purely from the redacted version.
 */
export function extractRedactedSpans(redactedText: string): RedactedSpan[] {
  const spans: RedactedSpan[] = [];
  const re = new RegExp(PLACEHOLDER_PATTERN.source, PLACEHOLDER_PATTERN.flags);
  let match: RegExpExecArray | null;

  while ((match = re.exec(redactedText)) !== null) {
    const start = match.index;
    const label = match[1] ?? null;
    const contextBefore = redactedText.slice(Math.max(0, start - 80), start).trim();
    const contextAfter = redactedText
      .slice(start + match[0].length, start + match[0].length + 80)
      .trim();

    spans.push({
      originalText: match[0],
      label,
      start,
      contextBefore,
      contextAfter,
    });
  }

  return spans;
}

/**
 * Diff two texts to find changed spans (for before/after learning).
 * Returns spans from the original text that were replaced in the redacted version.
 */
export function diffTexts(
  original: string,
  redacted: string
): Array<{ originalText: string; replacedWith: string; contextBefore: string }> {
  const results: Array<{
    originalText: string;
    replacedWith: string;
    contextBefore: string;
  }> = [];

  // Split both texts into tokens (words + punctuation)
  const origTokens = tokenize(original);
  const redactTokens = tokenize(redacted);

  // Simple LCS-based diff — find ranges that differ
  let oi = 0;
  let ri = 0;

  while (oi < origTokens.length && ri < redactTokens.length) {
    if (origTokens[oi] === redactTokens[ri]) {
      oi++;
      ri++;
    } else {
      // Find next matching token to determine span
      const origSpanEnd = findNextMatch(origTokens, redactTokens, oi, ri);
      const redactSpanEnd = origSpanEnd.redactIdx;
      const origEnd = origSpanEnd.origIdx;

      if (origEnd > oi) {
        const originalText = origTokens.slice(oi, origEnd).join("");
        const replacedWith = redactTokens.slice(ri, redactSpanEnd).join("");
        const contextBefore = origTokens.slice(Math.max(0, oi - 10), oi).join("").trim();

        results.push({ originalText, replacedWith, contextBefore });
        oi = origEnd;
        ri = redactSpanEnd;
      } else {
        oi++;
        ri++;
      }
    }
  }

  return results;
}

function tokenize(text: string): string[] {
  return text.match(/\S+|\s+/g) ?? [];
}

function findNextMatch(
  origTokens: string[],
  redactTokens: string[],
  oi: number,
  ri: number
): { origIdx: number; redactIdx: number } {
  const maxLook = 20;
  for (let lookahead = 1; lookahead <= maxLook; lookahead++) {
    for (let oj = oi; oj <= oi + lookahead && oj < origTokens.length; oj++) {
      for (let rj = ri; rj <= ri + lookahead && rj < redactTokens.length; rj++) {
        if (origTokens[oj] === redactTokens[rj]) {
          return { origIdx: oj, redactIdx: rj };
        }
      }
    }
  }
  return { origIdx: oi + 1, redactIdx: ri + 1 };
}
