import { diffTexts } from "../../learning/diff-engine.js";
import { proposeRulesFromSpans } from "../../learning/pattern-suggester.js";
import { saveCustomRule } from "../../rule-library/rule-store.js";
import type { RedactedSpan } from "../../learning/diff-engine.js";
import { escapeHtml } from "../../shared/utils.js";

export function renderLearnPairTab(el: HTMLElement): void {
  el.innerHTML = `
    <div class="tab-header">
      <h2>Learn from Before / After Pair</h2>
      <p class="tab-desc">Paste the <strong>original document</strong> and your <strong>manually redacted version</strong>. SafeSubmit will compare the two and derive new detection rules from the differences.</p>
      <p class="tab-desc">⚠️ Both texts are held in memory only and cleared immediately after extraction. Neither is stored.</p>
    </div>
    <div class="two-col">
      <div>
        <label class="field-label">Original document</label>
        <textarea id="lp-original" rows="12" placeholder="Paste the original unredacted text here..."></textarea>
      </div>
      <div>
        <label class="field-label">Manually redacted version</label>
        <textarea id="lp-redacted" rows="12" placeholder="Paste your redacted version here..."></textarea>
      </div>
    </div>
    <div style="margin-top:10px;">
      <button class="btn" id="lp-extract">Extract patterns</button>
    </div>
    <div id="lp-results"></div>
  `;

  el.querySelector("#lp-extract")?.addEventListener("click", async () => {
    const original = (el.querySelector<HTMLTextAreaElement>("#lp-original")?.value ?? "").trim();
    const redacted = (el.querySelector<HTMLTextAreaElement>("#lp-redacted")?.value ?? "").trim();

    if (!original || !redacted) {
      alert("Please provide both the original and redacted versions.");
      return;
    }

    const diffs = diffTexts(original, redacted);

    // Clear both texts immediately
    const originalTA = el.querySelector<HTMLTextAreaElement>("#lp-original");
    const redactedTA = el.querySelector<HTMLTextAreaElement>("#lp-redacted");
    if (originalTA) originalTA.value = "";
    if (redactedTA) redactedTA.value = "";

    if (diffs.length === 0) {
      const results = el.querySelector<HTMLDivElement>("#lp-results");
      if (results) results.innerHTML = '<p class="empty-state">No differences found between the two versions. Make sure you pasted them correctly.</p>';
      return;
    }

    // Convert diffs to RedactedSpan format for the proposal engine
    const spans: RedactedSpan[] = diffs.map((d) => ({
      originalText: d.replacedWith || "[REDACTED]",
      label: extractLabel(d.replacedWith),
      start: 0,
      contextBefore: d.contextBefore,
      contextAfter: "",
    }));

    const proposals = proposeRulesFromSpans(spans);
    renderPairResults(el, proposals, diffs.length);
  });
}

function extractLabel(replacedWith: string): string | null {
  const match = replacedWith.match(/^\[([A-Z_]+)\]$/);
  return match?.[1] ?? null;
}

function renderPairResults(
  el: HTMLElement,
  proposals: ReturnType<typeof proposeRulesFromSpans>,
  diffCount: number
): void {
  const results = el.querySelector<HTMLDivElement>("#lp-results");
  if (!results) return;

  const toAdd = proposals.filter((p) => p.duplicateStatus !== "exact_duplicate");

  results.innerHTML = `
    <div class="results-summary">
      <strong>${diffCount} change${diffCount > 1 ? "s" : ""} detected.</strong>
      <span class="badge badge-success">${toAdd.length} new pattern${toAdd.length > 1 ? "s" : ""} proposed</span>
      <span class="badge badge-neutral">${proposals.length - toAdd.length} already covered</span>
    </div>
    ${toAdd
      .map(
        (p, i) => `
      <div class="proposal-card ${p.requiresUserReview ? "proposal-review" : ""}">
        <div class="proposal-header">
          <strong>${escapeHtml(p.name)}</strong>
          ${p.requiresUserReview ? '<span class="badge badge-warn">⚠️ Review before adding</span>' : '<span class="badge badge-success">Novel</span>'}
        </div>
        ${p.reviewReason ? `<p class="proposal-reason">⚠️ ${escapeHtml(p.reviewReason)}</p>` : ""}
        <div class="proposal-meta">
          <span>Label: <code>${escapeHtml(p.label)}</code></span>
          ${p.patternString ? `<span>Pattern: <code>${escapeHtml(p.patternString)}</code></span>` : ""}
        </div>
        <div class="proposal-context">${escapeHtml(p.sampleContext)}</div>
        <div class="proposal-actions">
          <button class="btn btn-sm" data-action="add-pair-rule" data-idx="${i}">Add to my library</button>
          <button class="btn btn-sm btn-secondary">Discard</button>
        </div>
      </div>`
      )
      .join("")}
  `;

  results.querySelectorAll<HTMLButtonElement>("[data-action='add-pair-rule']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = parseInt(btn.dataset["idx"] ?? "0", 10);
      const p = toAdd[idx];
      if (!p) return;
      await saveCustomRule({
        entityType: "CUSTOM",
        name: p.name,
        description: p.description,
        label: p.label,
        category: "universal_pii",
        patternType: "regex",
        patterns: p.patternString ? [new RegExp(p.patternString, "gi")] : [],
        baseConfidence: p.baseConfidence,
        enabled: true,
        builtIn: false,
      });
      btn.textContent = "✓ Added";
      btn.disabled = true;
    });
  });
}
