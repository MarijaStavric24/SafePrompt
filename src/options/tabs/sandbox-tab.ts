import {
  loadFixtures,
  saveFixture,
  deleteFixture,
  clearAllFixtures,
} from "../../sandbox/fixture-store.js";
import { runSandboxComparison } from "../../sandbox/sandbox-runner.js";
import { loadSettings, getEnabledRuleIds } from "../../shared/settings.js";
import { formatConfidencePercent } from "../../detection/confidence.js";
import { escapeHtml } from "../../shared/utils.js";

export async function renderSandboxTab(el: HTMLElement): Promise<void> {
  const [fixtures, settings] = await Promise.all([
    loadFixtures(),
    loadSettings(),
  ]);

  el.innerHTML = `
    <div class="tab-header">
      <h2>Sandbox</h2>
      <p class="tab-desc">Test rule changes before committing them. Save already-redacted documents as fixtures, then compare how different rule configurations affect detection.</p>
    </div>

    <div class="sandbox-layout">
      <section class="sandbox-fixtures">
        <div class="section-header">
          <h3>Saved Test Fixtures</h3>
          <button class="btn btn-sm btn-danger" id="sb-clear-all" ${fixtures.length === 0 ? "disabled" : ""}>Clear all</button>
        </div>
        ${
          fixtures.length === 0
            ? '<p class="empty-state">No fixtures saved yet. Save a redacted document below.</p>'
            : fixtures
                .map(
                  (f) => `
          <div class="fixture-card" data-fixture-id="${f.id}">
            <div class="fixture-name">${escapeHtml(f.name)}</div>
            <div class="fixture-meta">${f.entityCount} entities · Saved ${new Date(f.savedAt).toLocaleDateString()}</div>
            <div class="fixture-types">${f.entityTypes.map((t) => `<code>${escapeHtml(t)}</code>`).join(" ")}</div>
            <div class="fixture-actions">
              <button class="btn btn-xs" data-action="use-fixture" data-fixture-id="${f.id}">Use in test</button>
              <button class="btn btn-xs btn-danger" data-action="delete-fixture" data-fixture-id="${f.id}">Delete</button>
            </div>
          </div>`
                )
                .join("")
        }
        <div class="save-fixture-form">
          <h4>Save new fixture</h4>
          <p class="note">Paste an <strong>already-redacted</strong> document. The text you paste here is the safe version — no original text is ever stored.</p>
          <input type="text" id="sb-fixture-name" placeholder="Fixture name (e.g. 'Standard engagement letter')" />
          <textarea id="sb-fixture-text" rows="6" placeholder="Paste already-redacted document text here..."></textarea>
          <button class="btn btn-sm" id="sb-save-fixture">Save fixture</button>
        </div>
      </section>

      <section class="sandbox-test">
        <div class="section-header">
          <h3>Test</h3>
        </div>
        <div>
          <label class="field-label">Test document</label>
          <textarea id="sb-test-text" rows="8" placeholder="Paste text here or click 'Use in test' on a fixture above..."></textarea>
        </div>
        <div style="margin-top:10px;">
          <button class="btn" id="sb-run-test">Run sandbox test</button>
        </div>
        <div id="sb-results"></div>
      </section>
    </div>
  `;

  el.querySelector("#sb-clear-all")?.addEventListener("click", async () => {
    if (confirm("Delete all saved fixtures?")) {
      await clearAllFixtures();
      renderSandboxTab(el);
    }
  });

  el.querySelectorAll<HTMLButtonElement>("[data-action='delete-fixture']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset["fixtureId"];
      if (id) {
        await deleteFixture(id);
        renderSandboxTab(el);
      }
    });
  });

  el.querySelectorAll<HTMLButtonElement>("[data-action='use-fixture']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset["fixtureId"];
      const fixture = fixtures.find((f) => f.id === id);
      if (fixture) {
        const ta = el.querySelector<HTMLTextAreaElement>("#sb-test-text");
        if (ta) ta.value = fixture.redactedText;
      }
    });
  });

  el.querySelector("#sb-save-fixture")?.addEventListener("click", async () => {
    const name = (el.querySelector<HTMLInputElement>("#sb-fixture-name")?.value ?? "").trim();
    const text = (el.querySelector<HTMLTextAreaElement>("#sb-fixture-text")?.value ?? "").trim();
    if (!name || !text) {
      alert("Please provide a name and document text.");
      return;
    }
    // Count entity placeholders
    const labels = [...text.matchAll(/\[([A-Z_]+)\]/g)].map((m) => m[1] ?? "");
    await saveFixture({
      name,
      redactedText: text,
      entityCount: labels.length,
      entityTypes: [...new Set(labels)],
    });
    // Clear the input
    const nameInput = el.querySelector<HTMLInputElement>("#sb-fixture-name");
    const textArea = el.querySelector<HTMLTextAreaElement>("#sb-fixture-text");
    if (nameInput) nameInput.value = "";
    if (textArea) textArea.value = "";
    renderSandboxTab(el);
  });

  el.querySelector("#sb-run-test")?.addEventListener("click", async () => {
    const text = (el.querySelector<HTMLTextAreaElement>("#sb-test-text")?.value ?? "").trim();
    if (!text) {
      alert("Please provide test document text.");
      return;
    }

    const enabledIds = await getEnabledRuleIds(settings);
    const results = await runSandboxComparison(
      text,
      enabledIds,
      enabledIds, // In MVP: staged = current (user would have edited staged rules separately)
      settings.customRules,
      settings.customRules,
      settings.calibration
    );

    const resultsEl = el.querySelector<HTMLDivElement>("#sb-results");
    if (!resultsEl) return;

    resultsEl.innerHTML = `
      <div class="sandbox-results">
        <div class="sandbox-compare">
          <div class="sandbox-col">
            <div class="sandbox-col-header">Current rules</div>
            <div class="sandbox-col-score">${results.currentEntities.length} items · ${formatConfidencePercent(results.currentConfidence)}</div>
            ${results.currentEntities.map((e) => `<div class="sb-entity">${escapeHtml(e.label)} <span class="sb-text">"${escapeHtml(e.originalText.slice(0, 40))}"</span></div>`).join("")}
          </div>
          <div class="sandbox-col">
            <div class="sandbox-col-header">Staged rules</div>
            <div class="sandbox-col-score">${results.stagedEntities.length} items · ${formatConfidencePercent(results.stagedConfidence)}</div>
            ${results.stagedEntities.map((e) => {
              const isNew = results.newDetections.some((n) => n.id === e.id);
              return `<div class="sb-entity ${isNew ? "sb-new" : ""}">${isNew ? "🟢 " : ""}${escapeHtml(e.label)} <span class="sb-text">"${escapeHtml(e.originalText.slice(0, 40))}"</span></div>`;
            }).join("")}
          </div>
        </div>
        ${results.lostDetections.length > 0
          ? `<div class="sandbox-warning">⚠️ Regression: ${results.lostDetections.length} detection${results.lostDetections.length > 1 ? "s" : ""} from current rules would be lost: ${results.lostDetections.map((e) => escapeHtml(e.label)).join(", ")}</div>`
          : ""}
        ${results.newDetections.length > 0
          ? `<div class="sandbox-gain">🟢 ${results.newDetections.length} new detection${results.newDetections.length > 1 ? "s" : ""} would be added.</div>`
          : ""}
      </div>
    `;
  });
}
