import { extractRedactedSpans } from "../../learning/diff-engine.js";
import { proposeRulesFromSpans } from "../../learning/pattern-suggester.js";
import type { ProposedRule } from "../../learning/pattern-suggester.js";
import { saveCustomRule } from "../../rule-library/rule-store.js";
import { escapeHtml } from "../../shared/utils.js";

export function renderLearnRedactedTab(el: HTMLElement): void {
  el.innerHTML = `
    <div class="tab-header">
      <h2>Learn from Redacted Document</h2>
      <p class="tab-desc">Upload or paste a document you have <strong>already manually redacted</strong> (e.g. text containing <code>[REDACTED]</code>, <code>[CLIENT_NAME]</code>, or similar placeholders). SafeSubmit will extract guidelines from your redactions.</p>
      <p class="tab-desc">⚠️ Nothing you paste here is stored. The text is cleared from memory immediately after extraction.</p>
    </div>
    <textarea id="lr-input" rows="12" placeholder="Paste your already-redacted document here..." style="width:100%;font-family:monospace;font-size:13px;"></textarea>
    <div style="margin-top:10px;">
      <button class="btn" id="lr-extract">Extract guidelines</button>
    </div>
    <div id="lr-results"></div>
  `;

  el.querySelector("#lr-extract")?.addEventListener("click", async () => {
    const text = (el.querySelector<HTMLTextAreaElement>("#lr-input")?.value ?? "").trim();
    if (!text) {
      alert("Please paste a redacted document first.");
      return;
    }

    const spans = extractRedactedSpans(text);
    if (spans.length === 0) {
      renderResults(el, [], "No placeholder patterns found. Make sure your document contains labels like [REDACTED] or [CLIENT_NAME].");
      return;
    }

    const proposals = proposeRulesFromSpans(spans);

    // Clear the input text from memory
    const textarea = el.querySelector<HTMLTextAreaElement>("#lr-input");
    if (textarea) textarea.value = "";

    renderResults(el, proposals, null);
  });
}

function renderResults(
  el: HTMLElement,
  proposals: ProposedRule[],
  message: string | null
): void {
  const results = el.querySelector<HTMLDivElement>("#lr-results");
  if (!results) return;

  if (message) {
    results.innerHTML = `<p class="empty-state">${escapeHtml(message)}</p>`;
    return;
  }

  const duplicates = proposals.filter((p) => p.duplicateStatus === "exact_duplicate");
  const needsReview = proposals.filter((p) => p.requiresUserReview);
  const novel = proposals.filter(
    (p) => !p.requiresUserReview && p.duplicateStatus !== "exact_duplicate"
  );

  results.innerHTML = `
    <div class="results-summary">
      <strong>Extraction complete.</strong>
      ${duplicates.length > 0 ? `<span class="badge badge-neutral">${duplicates.length} already covered by existing rules</span>` : ""}
      ${novel.length > 0 ? `<span class="badge badge-success">${novel.length} new guideline${novel.length > 1 ? "s" : ""} found</span>` : ""}
      ${needsReview.length > 0 ? `<span class="badge badge-warn">${needsReview.length} item${needsReview.length > 1 ? "s" : ""} need your review</span>` : ""}
    </div>
    ${needsReview
      .map((p, i) => renderProposalCard(p, i, true))
      .join("")}
    ${novel
      .map((p, i) => renderProposalCard(p, needsReview.length + i, false))
      .join("")}
  `;

  results.querySelectorAll<HTMLButtonElement>("[data-action='add-rule']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = parseInt(btn.dataset["idx"] ?? "0", 10);
      const proposal = proposals[idx];
      if (!proposal) return;
      await saveCustomRule({
        entityType: "CUSTOM",
        name: proposal.name,
        description: proposal.description,
        label: proposal.label,
        category: "universal_pii",
        patternType: proposal.patternString ? "regex" : "keyword_proximity",
        patterns: proposal.patternString ? [new RegExp(proposal.patternString, "gi")] : [],
        baseConfidence: proposal.baseConfidence,
        enabled: true,
        builtIn: false,
      });
      btn.textContent = "✓ Added";
      btn.disabled = true;
    });
  });
}

function renderProposalCard(p: ProposedRule, idx: number, isReview: boolean): string {
  const statusBadge = p.duplicateStatus === "possible_overlap"
    ? '<span class="badge badge-warn">Possible overlap</span>'
    : p.duplicateStatus === "novel"
    ? '<span class="badge badge-success">Novel</span>'
    : '<span class="badge badge-neutral">Ambiguous</span>';

  return `
    <div class="proposal-card ${isReview ? "proposal-review" : ""}">
      <div class="proposal-header">
        <strong>${escapeHtml(p.name)}</strong>
        ${statusBadge}
        ${p.requiresUserReview ? '<span class="badge badge-warn">⚠️ Needs review</span>' : ""}
      </div>
      ${p.reviewReason ? `<p class="proposal-reason">⚠️ ${escapeHtml(p.reviewReason)}</p>` : ""}
      <div class="proposal-meta">
        <span>Label: <code>${escapeHtml(p.label)}</code></span>
        ${p.patternString ? `<span>Pattern: <code>${escapeHtml(p.patternString)}</code></span>` : ""}
        <span>Confidence in novelty: ${Math.round(p.confidenceInNovelty * 100)}%</span>
      </div>
      <div class="proposal-context">${escapeHtml(p.sampleContext)}</div>
      <div class="proposal-actions">
        ${p.duplicateStatus !== "exact_duplicate"
          ? `<button class="btn btn-sm" data-action="add-rule" data-idx="${idx}">Add to my library</button>`
          : ""}
        <button class="btn btn-sm btn-secondary" data-action="skip" data-idx="${idx}">Already covered — skip</button>
      </div>
    </div>
  `;
}
