import { BUILT_IN_RULES } from "../../detection/built-in-rules.js";
import type { RuleCategory } from "../../detection/types.js";
import {
  loadCustomRules,
  loadRuleStates,
  setRuleEnabled,
  setAllRulesEnabled,
  saveCustomRule,
  deleteCustomRule,
  exportRules,
  importRules,
} from "../../rule-library/rule-store.js";
import { escapeHtml } from "../../shared/utils.js";

const CATEGORY_LABELS: Record<RuleCategory, string> = {
  universal_pii: "Universal PII",
  legal: "Legal",
  hr_employment: "HR / Employment",
  healthcare: "Healthcare",
  financial: "Financial Services",
  journalism: "Journalism / Research",
};

export async function renderRulesTab(el: HTMLElement): Promise<void> {
  const [customRules, ruleStates] = await Promise.all([
    loadCustomRules(),
    loadRuleStates(),
  ]);
  const enabledMap = new Map(ruleStates.map((s) => [s.ruleId, s.enabled]));
  const isEnabled = (id: string) => enabledMap.get(id) ?? true;

  const allBuiltInIds = BUILT_IN_RULES.map((r) => r.id);

  el.innerHTML = `
    <div class="tab-header">
      <h2>Rule Library</h2>
      <div class="bulk-actions">
        <button class="btn btn-sm" id="enable-all">Enable all</button>
        <button class="btn btn-sm btn-secondary" id="disable-all">Disable all</button>
        <button class="btn btn-sm btn-secondary" id="export-rules">Export custom rules</button>
        <label class="btn btn-sm btn-secondary" style="cursor:pointer">
          Import rules <input type="file" id="import-file" accept=".json" style="display:none" />
        </label>
      </div>
    </div>

    <div id="built-in-section">
      ${Object.entries(CATEGORY_LABELS)
        .map(([cat, label]) => {
          const catRules = BUILT_IN_RULES.filter((r) => r.category === cat);
          if (catRules.length === 0) return "";
          const catIds = catRules.map((r) => r.id);
          return `
          <div class="rule-group" data-category="${cat}">
            <div class="rule-group-header">
              <span class="rule-group-title">${escapeHtml(label)}</span>
              <button class="btn btn-xs btn-secondary" data-action="toggle-group" data-category="${cat}" data-ids="${escapeHtml(JSON.stringify(catIds))}">Toggle group</button>
            </div>
            ${catRules
              .map(
                (rule) => `
              <div class="rule-row" data-rule-id="${rule.id}">
                <label class="toggle">
                  <input type="checkbox" ${isEnabled(rule.id) ? "checked" : ""} data-rule-id="${rule.id}" class="rule-toggle" />
                  <span class="toggle-slider"></span>
                </label>
                <span class="rule-label">${escapeHtml(rule.label)}</span>
                <span class="rule-desc">${escapeHtml(rule.description)}</span>
                <span class="rule-confidence">${Math.round(rule.baseConfidence * 100)}% base</span>
              </div>`
              )
              .join("")}
          </div>`;
        })
        .join("")}
    </div>

    <div class="rule-group" id="custom-section">
      <div class="rule-group-header">
        <span class="rule-group-title">Your Custom Rules</span>
        <button class="btn btn-xs" id="add-custom-rule">+ Add rule</button>
      </div>
      ${
        customRules.length === 0
          ? '<p class="empty-state">No custom rules yet. Add one above or learn from a redacted document.</p>'
          : customRules
              .map(
                (rule) => `
        <div class="rule-row" data-rule-id="${rule.id}">
          <label class="toggle">
            <input type="checkbox" ${rule.enabled ? "checked" : ""} data-rule-id="${rule.id}" class="rule-toggle" />
            <span class="toggle-slider"></span>
          </label>
          <span class="rule-label">${escapeHtml(rule.label)}</span>
          <span class="rule-desc">${escapeHtml(rule.name)} — ${escapeHtml(rule.description)}</span>
          <span class="rule-confidence">${Math.round(rule.baseConfidence * 100)}% base · ${rule.validatedCount} confirmed</span>
          <div class="rule-actions">
            <button class="btn btn-xs btn-secondary" data-action="edit-rule" data-rule-id="${rule.id}">Edit</button>
            <button class="btn btn-xs btn-danger" data-action="delete-rule" data-rule-id="${rule.id}">Delete</button>
          </div>
        </div>`
              )
              .join("")
      }
    </div>

    <div id="custom-rule-form" class="hidden"></div>
  `;

  // Enable all
  el.querySelector("#enable-all")?.addEventListener("click", async () => {
    await setAllRulesEnabled(allBuiltInIds, true);
    renderRulesTab(el);
  });

  // Disable all
  el.querySelector("#disable-all")?.addEventListener("click", async () => {
    await setAllRulesEnabled(allBuiltInIds, false);
    renderRulesTab(el);
  });

  // Individual toggles
  el.querySelectorAll<HTMLInputElement>(".rule-toggle").forEach((checkbox) => {
    checkbox.addEventListener("change", async () => {
      const ruleId = checkbox.dataset["ruleId"];
      if (ruleId) await setRuleEnabled(ruleId, checkbox.checked);
    });
  });

  // Toggle group
  el.querySelectorAll<HTMLButtonElement>("[data-action='toggle-group']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ids: string[] = JSON.parse(btn.dataset["ids"] ?? "[]");
      const anyEnabled = ids.some((id) => isEnabled(id));
      await setAllRulesEnabled(ids, !anyEnabled);
      renderRulesTab(el);
    });
  });

  // Delete custom rule
  el.querySelectorAll<HTMLButtonElement>("[data-action='delete-rule']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset["ruleId"];
      if (id && confirm("Delete this custom rule?")) {
        await deleteCustomRule(id);
        renderRulesTab(el);
      }
    });
  });

  // Add custom rule form
  el.querySelector("#add-custom-rule")?.addEventListener("click", () => {
    showAddRuleForm(el);
  });

  // Export
  el.querySelector("#export-rules")?.addEventListener("click", async () => {
    const rules = await loadCustomRules();
    const blob = new Blob([exportRules(rules)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "safesubmit-rules.json";
    a.click();
  });

  // Import
  el.querySelector<HTMLInputElement>("#import-file")?.addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const rules = importRules(text);
      for (const rule of rules) {
        await saveCustomRule(rule);
      }
      renderRulesTab(el);
    } catch {
      alert("Could not import rules — invalid format.");
    }
  });
}

function showAddRuleForm(el: HTMLElement): void {
  const form = el.querySelector<HTMLDivElement>("#custom-rule-form");
  if (!form) return;
  form.classList.remove("hidden");
  form.innerHTML = `
    <div class="rule-form">
      <h3>Add Custom Rule</h3>
      <label>Name <input type="text" id="rf-name" placeholder="e.g. Matter number format" /></label>
      <label>Description <input type="text" id="rf-desc" placeholder="What does this rule detect?" /></label>
      <label>Replacement label <input type="text" id="rf-label" placeholder="e.g. [MATTER_NUMBER]" /></label>
      <label>Regex pattern <input type="text" id="rf-pattern" placeholder="e.g. MATT-\\d{4}-\\d{4}" /></label>
      <div id="rf-pattern-test" class="pattern-test"></div>
      <label>Test your pattern <textarea id="rf-test-text" rows="3" placeholder="Paste sample text to test the pattern..."></textarea></label>
      <label>Base confidence: <span id="rf-conf-display">78%</span>
        <input type="range" id="rf-confidence" min="50" max="95" value="78" />
      </label>
      <div class="form-actions">
        <button class="btn" id="rf-save">Save rule</button>
        <button class="btn btn-secondary" id="rf-cancel">Cancel</button>
      </div>
    </div>
  `;

  const testInput = form.querySelector<HTMLTextAreaElement>("#rf-test-text");
  const patternInput = form.querySelector<HTMLInputElement>("#rf-pattern");
  const testOutput = form.querySelector<HTMLDivElement>("#rf-pattern-test");
  const confSlider = form.querySelector<HTMLInputElement>("#rf-confidence");
  const confDisplay = form.querySelector<HTMLSpanElement>("#rf-conf-display");

  const runTest = () => {
    const pattern = patternInput?.value;
    const testText = testInput?.value;
    if (!pattern || !testOutput) return;
    try {
      const re = new RegExp(pattern, "g");
      const matches = testText ? [...testText.matchAll(re)] : [];
      testOutput.style.color = "#166534";
      testOutput.textContent =
        matches.length > 0
          ? `✓ ${matches.length} match${matches.length > 1 ? "es" : ""}: ${matches.map((m) => `"${m[0]}"`).join(", ")}`
          : "No matches in sample text";
    } catch {
      testOutput.style.color = "#991b1b";
      testOutput.textContent = "Invalid regex pattern";
    }
  };

  patternInput?.addEventListener("input", runTest);
  testInput?.addEventListener("input", runTest);
  confSlider?.addEventListener("input", () => {
    if (confDisplay && confSlider) confDisplay.textContent = `${confSlider.value}%`;
  });

  form.querySelector("#rf-cancel")?.addEventListener("click", () => {
    form.classList.add("hidden");
    form.innerHTML = "";
  });

  form.querySelector("#rf-save")?.addEventListener("click", async () => {
    const name = (form.querySelector<HTMLInputElement>("#rf-name")?.value ?? "").trim();
    const description = (form.querySelector<HTMLInputElement>("#rf-desc")?.value ?? "").trim();
    const label = (form.querySelector<HTMLInputElement>("#rf-label")?.value ?? "").trim();
    const patternStr = (form.querySelector<HTMLInputElement>("#rf-pattern")?.value ?? "").trim();
    const confidence = parseInt(form.querySelector<HTMLInputElement>("#rf-confidence")?.value ?? "78", 10) / 100;

    if (!name || !label || !patternStr) {
      alert("Name, label, and pattern are required.");
      return;
    }

    try {
      new RegExp(patternStr);
    } catch {
      alert("Invalid regex pattern.");
      return;
    }

    await saveCustomRule({
      entityType: "CUSTOM",
      name,
      description,
      label,
      category: "universal_pii",
      patternType: "regex",
      patterns: [new RegExp(patternStr, "g")],
      baseConfidence: confidence,
      enabled: true,
      builtIn: false,
    });

    form.classList.add("hidden");
    form.innerHTML = "";
    renderRulesTab(el);
  });
}
