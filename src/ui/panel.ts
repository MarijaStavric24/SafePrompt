import type { DetectedEntity, DetectionResult, CustomRule } from "../detection/types.js";
import { BUILT_IN_RULES } from "../detection/built-in-rules.js";
import { applyRedactions } from "../detection/span-merger.js";
import { escapeHtml, escapeRegex, nanoid } from "../shared/utils.js";
import { loadSettings, saveSettings } from "../shared/settings.js";
import type { Settings } from "../shared/settings.js";
// @ts-expect-error — CSS loaded as text by esbuild
import panelStyles from "./styles.css";

const DISCLAIMER =
  "SafePrompt cannot guarantee complete redaction. Always verify before submitting.";

const CATEGORY_LABELS: Record<string, string> = {
  universal_pii: "Universal PII",
  legal: "Legal",
  hr_employment: "HR & Employment",
  healthcare: "Healthcare",
  financial: "Financial",
  journalism: "Journalism & Research",
};

type PanelView = "main" | "review" | "library";

export class RedactionPanel {
  private host: HTMLDivElement;
  private shadow: ShadowRoot;
  private result: DetectionResult;
  private originalText: string;
  private onApply: (redactedText: string) => void;
  private onClose: () => void;
  private onRescan?: (text: string) => Promise<DetectionResult>;
  private reviewStates: Map<string, boolean | null>;
  private view: PanelView = "main";
  private threshold: number;
  private librarySettings: Settings | null = null;

  constructor(
    result: DetectionResult,
    originalText: string,
    threshold: number,
    onApply: (redactedText: string) => void,
    onClose: () => void,
    onRescan?: (text: string) => Promise<DetectionResult>
  ) {
    this.result = result;
    this.originalText = originalText;
    this.threshold = threshold;
    this.onApply = onApply;
    this.onClose = onClose;
    this.onRescan = onRescan;
    this.reviewStates = this.initReviewStates(result);

    this.host = document.createElement("div");
    this.host.id = "safeprompt-panel-host";
    this.shadow = this.host.attachShadow({ mode: "closed" });
    this.injectStyles();
    this.render();
  }

  mount(): void { document.body.appendChild(this.host); }
  unmount(): void { this.host.remove(); }

  private initReviewStates(result: DetectionResult): Map<string, boolean | null> {
    // GDPR default: redact everything. Only uncertain non-locked items stay null
    // so the user can review them — but they are still redacted unless explicitly kept.
    return new Map(
      result.entities.map((e) => [
        e.id,
        true, // always redact by default; user must explicitly choose to keep
      ])
    );
  }

  private injectStyles(): void {
    const style = document.createElement("style");
    style.textContent = panelStyles as string;
    this.shadow.appendChild(style);
  }

  private render(): void {
    const style = this.shadow.querySelector("style");
    this.shadow.innerHTML = "";
    if (style) this.shadow.appendChild(style);

    const panel = document.createElement("div");
    panel.className = "sp-panel";
    if (this.view === "main") panel.innerHTML = this.buildMainView();
    else if (this.view === "review") panel.innerHTML = this.buildReviewView();
    else panel.innerHTML = this.buildLibraryView();

    this.shadow.appendChild(panel);
    this.attachListeners(panel);
  }

  // ── Header ────────────────────────────────────────────────────

  private buildHeader(subtitle?: string): string {
    const title = subtitle ? `SafePrompt — ${subtitle}` : "SafePrompt";
    return `
      <div class="sp-header">
        <div class="sp-header-left">
          <span class="sp-lock">🔒</span>
          <button class="sp-title-btn" data-action="library" title="Click for Prompt Library">${escapeHtml(title)}</button>
        </div>
        <button class="sp-close" data-action="close">×</button>
      </div>`;
  }

  // ── Main view ─────────────────────────────────────────────────

  private buildMainView(): string {
    const { entities, documentConfidence } = this.result;
    const pct = Math.round(documentConfidence * 100);
    const scoreClass = pct >= 80 ? "high" : pct >= 60 ? "medium" : "low";
    const uncertainItems = entities.filter((e) => e.confidence < this.threshold);
    const redactedCount = entities.filter((e) => this.reviewStates.get(e.id) !== false).length;

    return `
      ${this.buildHeader()}
      <div class="sp-disclaimer">${escapeHtml(DISCLAIMER)}</div>
      <div class="sp-body">
        <div class="sp-confidence">
          <div class="sp-confidence-label">Overall Confidence</div>
          <div class="sp-confidence-row">
            <div class="sp-confidence-bar">
              <div class="sp-confidence-fill ${scoreClass}" style="width:${pct}%"></div>
            </div>
            <div class="sp-confidence-pct ${scoreClass}">${pct}%</div>
          </div>
          <div class="sp-confidence-sub">${redactedCount} item${redactedCount !== 1 ? "s" : ""} redacted</div>
        </div>

        <div class="sp-preview-card">
          <div class="sp-preview-label">Redacted preview — review before submitting</div>
          <div class="sp-preview-text">${this.buildPreview()}</div>
        </div>

        ${uncertainItems.length > 0
          ? `<div class="sp-review-notice">
               ⚠️ <strong>${uncertainItems.length} item${uncertainItems.length > 1 ? "s" : ""}</strong> flagged with lower confidence — <strong>all are redacted by default</strong>. Tap Review only to remove a redaction you are certain is not sensitive.
             </div>`
          : ""}

        <div class="sp-threshold">
          <span>Review threshold:</span>
          <input type="range" min="50" max="99" value="${Math.round(this.threshold * 100)}" data-action="threshold" />
          <span class="sp-threshold-val">${Math.round(this.threshold * 100)}%</span>
        </div>
      </div>

      <div class="sp-actions">
        <button class="sp-btn sp-btn-submit" data-action="submit">✓ Approve redaction &amp; return to Claude</button>
        <p class="sp-submit-note">ℹ️ This replaces your text with the redacted version. You still need to press <strong>Send</strong> in Claude.</p>
        ${uncertainItems.length > 0
          ? `<button class="sp-btn sp-btn-review" data-action="review">Review uncertain items (${uncertainItems.length})</button>`
          : ""}
      </div>`;
  }

  private buildPreview(): string {
    const { entities } = this.result;
    const approved = entities.filter((e) => this.reviewStates.get(e.id) !== false);
    const sorted = [...approved].sort((a, b) => a.start - b.start);

    let html = "";
    let cursor = 0;

    for (const entity of sorted) {
      if (entity.start > cursor) {
        html += escapeHtml(this.originalText.slice(cursor, entity.start));
      }
      const uncertain = entity.confidence < this.threshold;
      const pct = Math.round(entity.confidence * 100);
      const label = entity.type.replace(/_/g, " ").toLowerCase();
      html += `<span class="sp-redacted-token${uncertain ? " uncertain" : ""}" title="${escapeHtml(label)} — ${pct}% confidence">[REDACTED]</span>`;
      cursor = entity.end;
    }
    html += escapeHtml(this.originalText.slice(cursor));
    return html;
  }

  // ── Review view ───────────────────────────────────────────────

  private buildReviewView(): string {
    const uncertainItems = this.result.entities.filter((e) => e.confidence < this.threshold);

    return `
      ${this.buildHeader("Review")}
      <div class="sp-disclaimer">${escapeHtml(DISCLAIMER)}</div>
      <div class="sp-body">
        <div class="sp-review-header">
          These <strong>${uncertainItems.length} item${uncertainItems.length > 1 ? "s" : ""}</strong> were flagged with lower confidence. They are <strong>all redacted by default</strong>. Only tap "Remove redaction" if you are certain the item is not sensitive.
        </div>
        ${uncertainItems.map((e) => this.buildReviewItem(e)).join("")}
      </div>
      <div class="sp-actions">
        <button class="sp-btn sp-btn-submit" data-action="submit">✓ Approve redaction &amp; return to Claude</button>
        <p class="sp-submit-note">ℹ️ This replaces your text with the redacted version. You still need to press <strong>Send</strong> in Claude.</p>
        <button class="sp-btn sp-btn-back" data-action="back">← Back to preview</button>
      </div>`;
  }

  private buildReviewItem(entity: DetectedEntity): string {
    const state = this.reviewStates.get(entity.id);
    const pct = Math.round(entity.confidence * 100);

    return `
      <div class="sp-review-item">
        <div class="sp-review-item-text">"${escapeHtml(entity.originalText)}"</div>
        <div class="sp-review-item-meta">
          <span class="sp-score-badge">${pct}% confidence</span>
          <span>${escapeHtml(entity.type.replace(/_/g, " ").toLowerCase())}</span>
        </div>
        <div class="sp-review-item-reason">${escapeHtml(entity.reason)}</div>
        <div class="sp-review-btns">
          ${entity.alwaysRedact
            ? `<button class="sp-btn-redact chosen" disabled style="opacity:0.7;cursor:not-allowed;">Always redacted</button>`
            : `<button class="sp-btn-redact${state !== false ? " chosen" : ""}" data-action="approve" data-id="${entity.id}">
                 ✓ Keep redacted
               </button>
               <button class="sp-btn-keep${state === false ? " chosen" : ""}" data-action="reject" data-id="${entity.id}">
                 ${state === false ? "✓ Removed" : "Remove redaction"}
               </button>`
          }
        </div>
      </div>`;
  }

  // ── Library view ──────────────────────────────────────────────

  private buildLibraryView(): string {
    const settings = this.librarySettings!;
    const enabledIds = new Set(settings.ruleStates.filter((s) => s.enabled).map((s) => s.ruleId));

    // ── Detected in this scan: show every entity individually ────
    const byType = new Map<string, DetectedEntity[]>();
    for (const e of this.result.entities) {
      const list = byType.get(e.type) ?? [];
      list.push(e);
      byType.set(e.type, list);
    }

    let detectedHtml = "";
    if (byType.size > 0) {
      for (const [type, entities] of byType) {
        const builtInRule = BUILT_IN_RULES.find((r) => r.entityType === type);
        const ruleName = builtInRule?.description ?? type.replace(/_/g, " ").toLowerCase();
        const howItWorks = HOW_IT_WORKS[builtInRule?.id ?? ""] ?? entities[0].reason;

        detectedHtml += `<div class="sp-lib-entity-group">
          <div class="sp-lib-entity-header">
            <span class="sp-lib-entity-type">${escapeHtml(ruleName)}</span>
            <span class="sp-lib-count">${entities.length} found</span>
          </div>
          ${entities.map((e) => {
            const pct = Math.round(e.confidence * 100);
            const tier = pct >= 85 ? "high" : pct >= 60 ? "medium" : "low";
            return `<div class="sp-lib-entity-item">
              <span class="sp-lib-entity-text">"${escapeHtml(e.originalText)}"</span>
              <span class="sp-lib-entity-conf ${tier}">${pct}%</span>
            </div>`;
          }).join("")}
          <div class="sp-lib-entity-logic">How detected: ${escapeHtml(howItWorks)}</div>
        </div>`;
      }
    } else {
      detectedHtml = `<p class="sp-lib-empty">Nothing detected in this scan.</p>`;
    }

    // ── Detection rules grouped by category ──────────────────────
    const byCategory = new Map<string, typeof BUILT_IN_RULES>();
    for (const rule of BUILT_IN_RULES) {
      const list = byCategory.get(rule.category) ?? [];
      list.push(rule);
      byCategory.set(rule.category, list);
    }

    let rulesHtml = "";
    for (const [cat, rules] of byCategory) {
      const catLabel = CATEGORY_LABELS[cat] ?? cat;
      rulesHtml += `<div class="sp-lib-cat">${escapeHtml(catLabel)}</div>`;
      for (const rule of rules) {
        const on = enabledIds.has(rule.id);
        const logic = HOW_IT_WORKS[rule.id] ?? "";
        if (rule.alwaysRedact) {
          rulesHtml += `<div class="sp-lib-rule-block">
            <div class="sp-lib-rule-name">${escapeHtml(rule.description)}</div>
            ${logic ? `<div class="sp-lib-rule-logic">${escapeHtml(logic)}</div>` : ""}
            <span class="sp-lib-always">Always on</span>
          </div>`;
        } else {
          rulesHtml += `<div class="sp-lib-rule-block">
            <div class="sp-lib-rule-header">
              <span class="sp-lib-rule-name">${escapeHtml(rule.description)}</span>
              <label class="sp-toggle">
                <input type="checkbox" ${on ? "checked" : ""} data-action="toggle-rule" data-rule-id="${escapeHtml(rule.id)}">
                <span class="sp-toggle-track"><span class="sp-toggle-thumb"></span></span>
              </label>
            </div>
            ${logic ? `<div class="sp-lib-rule-logic">${escapeHtml(logic)}</div>` : ""}
          </div>`;
        }
      }
    }

    // ── Custom rules ─────────────────────────────────────────────
    let customHtml = "";
    if (settings.customRules.length > 0) {
      customHtml = `<div class="sp-lib-cat" style="margin-top:12px">YOUR CUSTOM RULES</div>`;
      for (const rule of settings.customRules) {
        const keywords = (rule.keywordAnchors ?? []).join(", ");
        customHtml += `<div class="sp-lib-rule-block">
          <div class="sp-lib-rule-header">
            <span class="sp-lib-rule-name">${escapeHtml(rule.name)}</span>
            <button class="sp-lib-delete-btn" data-action="delete-rule" data-rule-id="${escapeHtml(rule.id)}">Remove</button>
          </div>
          ${keywords ? `<div class="sp-lib-rule-logic">Exact matches: ${escapeHtml(keywords)}</div>` : ""}
        </div>`;
      }
    }

    return `
      <div class="sp-header">
        <div class="sp-header-left">
          <span class="sp-lock">🔒</span>
          <span class="sp-title">Prompt Library</span>
        </div>
        <button class="sp-close" data-action="close">×</button>
      </div>
      <div class="sp-disclaimer">${escapeHtml(DISCLAIMER)}</div>
      <div class="sp-body">
        <button class="sp-btn sp-btn-back" data-action="back" style="margin-bottom:8px">← Back to results</button>

        <div class="sp-lib-section">
          <div class="sp-lib-section-title">DETECTED IN THIS SCAN</div>
          <p class="sp-lib-desc">Each item shows what was found and why it was flagged.</p>
          ${detectedHtml}
        </div>

        <div class="sp-lib-section">
          <div class="sp-lib-section-title">DETECTION RULES</div>
          <p class="sp-lib-desc">Toggle rules on or off. Hit <em>Re-scan</em> below to apply changes to this text.</p>
          ${rulesHtml}
          ${customHtml}
        </div>

        <div class="sp-lib-section">
          <div class="sp-lib-section-title">ADD A RULE</div>
          <p class="sp-lib-desc">Describe what to detect. CAPITALISED words and "quoted phrases" become exact matches.</p>
          <p class="sp-lib-desc" style="color:#6b7280;font-style:italic">e.g. Redact any mention of project codename ATLAS or client "Horizon Ltd"</p>
          <textarea class="sp-rule-input" id="sp-rule-input" placeholder="What should always be redacted?"></textarea>
          <div id="sp-rule-error" class="sp-rule-error" style="display:none"></div>
          <button class="sp-btn sp-btn-submit" data-action="add-rule" style="margin-top:8px;font-size:13px;padding:9px">Add rule</button>
        </div>
      </div>

      <div class="sp-actions">
        <button class="sp-btn sp-btn-submit" data-action="rescan">↺ Re-scan with updated rules</button>
        <button class="sp-btn sp-btn-back" data-action="back">← Back without re-scanning</button>
      </div>`;
  }

  // ── Event handling ────────────────────────────────────────────

  private attachListeners(panel: HTMLDivElement): void {
    panel.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      const btn = target.closest("[data-action]") as HTMLElement | null;
      const action = btn?.dataset["action"];
      const id = btn?.dataset["id"] ?? btn?.dataset["ruleId"];

      switch (action) {
        case "close":
          this.onClose();
          this.unmount();
          break;
        case "submit":
          this.handleSubmit();
          break;
        case "review":
          this.view = "review";
          this.render();
          break;
        case "back":
          this.view = "main";
          this.render();
          break;
        case "approve":
          if (id) { this.reviewStates.set(id, true); this.render(); }
          break;
        case "reject":
          if (id) { this.reviewStates.set(id, false); this.render(); }
          break;
        case "library":
          this.enterLibrary();
          break;
        case "add-rule":
          this.handleAddRule(panel);
          break;
        case "delete-rule":
          if (id) this.handleDeleteRule(id);
          break;
        case "rescan":
          this.handleRescan();
          break;
      }
    });

    // Threshold slider — update DOM in-place to avoid destroying the slider mid-drag
    panel.addEventListener("input", (e) => {
      const target = e.target as HTMLInputElement;
      if (target.dataset["action"] === "threshold") {
        this.threshold = parseInt(target.value, 10) / 100;
        for (const entity of this.result.entities) {
          if (entity.confidence >= this.threshold && this.reviewStates.get(entity.id) === null) {
            this.reviewStates.set(entity.id, true);
          }
        }
        const valEl = panel.querySelector<HTMLElement>(".sp-threshold-val");
        if (valEl) valEl.textContent = `${Math.round(this.threshold * 100)}%`;
        const previewEl = panel.querySelector<HTMLElement>(".sp-preview-text");
        if (previewEl) previewEl.innerHTML = this.buildPreview();
      }
    });

    // Rule toggles (change event on checkboxes)
    panel.addEventListener("change", async (e) => {
      const target = e.target as HTMLInputElement;
      if (target.dataset["action"] !== "toggle-rule") return;
      const ruleId = target.dataset["ruleId"]!;
      if (!this.librarySettings) return;
      const state = this.librarySettings.ruleStates.find((s) => s.ruleId === ruleId);
      if (state) {
        state.enabled = target.checked;
      } else {
        this.librarySettings.ruleStates.push({ ruleId, enabled: target.checked });
      }
      await saveSettings(this.librarySettings);
    });
  }

  private enterLibrary(): void {
    this.view = "library";
    loadSettings().then((s) => {
      this.librarySettings = s;
      this.render();
    });
  }

  private handleAddRule(panel: HTMLDivElement): void {
    const textarea = panel.querySelector<HTMLTextAreaElement>("#sp-rule-input");
    const errorEl = panel.querySelector<HTMLDivElement>("#sp-rule-error");
    if (!textarea || !this.librarySettings) return;

    const promptText = textarea.value.trim();
    if (!promptText) return;

    const keywords = extractKeywords(promptText);
    if (keywords.length === 0) {
      if (errorEl) {
        errorEl.textContent = "No specific terms found. Use CAPITALISED words or \"quoted phrases\" to mark exact matches.";
        errorEl.style.display = "block";
      }
      return;
    }

    const rule: CustomRule = {
      id: nanoid(),
      entityType: "CUSTOM",
      label: "[REDACTED]",
      name: promptText.length > 60 ? promptText.slice(0, 57) + "…" : promptText,
      description: promptText,
      category: "universal_pii",
      patternType: "regex",
      patterns: [],
      keywordAnchors: keywords,
      baseConfidence: 0.90,
      enabled: true,
      validatedCount: 0,
      rejectedCount: 0,
      createdAt: Date.now(),
      builtIn: false,
    };

    this.librarySettings.customRules.push(rule);
    saveSettings(this.librarySettings).then(() => this.render());
  }

  private async handleDeleteRule(ruleId: string): Promise<void> {
    if (!this.librarySettings) return;
    this.librarySettings.customRules = this.librarySettings.customRules.filter((r) => r.id !== ruleId);
    await saveSettings(this.librarySettings);
    this.render();
  }

  private async handleRescan(): Promise<void> {
    if (!this.onRescan) { this.view = "main"; this.render(); return; }
    this.view = "main";
    this.render();
    try {
      const newResult = await this.onRescan(this.originalText);
      this.result = newResult;
      this.reviewStates = this.initReviewStates(newResult);
      this.render();
    } catch (err) {
      console.error("[SafePrompt] Re-scan error:", err);
    }
  }

  private handleSubmit(): void {
    const finalEntities = this.result.entities.map((e) => ({
      ...e,
      approved: this.reviewStates.get(e.id) ?? true,
    }));
    const redacted = applyRedactions(this.originalText, finalEntities);
    this.onApply(redacted);
    this.unmount();
    this.promptAuditSave(redacted, finalEntities);
  }

  private promptAuditSave(redactedText: string, entities: DetectedEntity[]): void {
    const prompt = document.createElement("div");
    prompt.style.cssText =
      "position:fixed;bottom:20px;right:20px;z-index:2147483647;" +
      "background:#1e293b;color:#fff;padding:14px 18px;border-radius:10px;" +
      "font-family:system-ui,sans-serif;font-size:13px;max-width:300px;" +
      "box-shadow:0 4px 20px rgba(0,0,0,0.3);";
    prompt.innerHTML = `
      <div style="font-weight:600;margin-bottom:6px;">Session complete</div>
      <div style="color:#cbd5e1;margin-bottom:12px;font-size:12px;">Save an audit record? (Redacted text only — no original stored.)</div>
      <div style="display:flex;gap:8px;">
        <button id="sp-save" style="background:#3b82f6;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:12px;flex:1;">Save record</button>
        <button id="sp-discard" style="background:#475569;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:12px;flex:1;">Delete — no trace</button>
      </div>`;
    document.body.appendChild(prompt);

    const remove = () => prompt.remove();
    prompt.querySelector("#sp-save")?.addEventListener("click", () => {
      this.saveAuditRecord(redactedText, entities);
      remove();
    });
    prompt.querySelector("#sp-discard")?.addEventListener("click", remove);
    setTimeout(remove, 30000);
  }

  private saveAuditRecord(redactedText: string, entities: DetectedEntity[]): void {
    const summary: Record<string, number> = {};
    for (const e of entities.filter((x) => x.approved === true)) {
      summary[e.type] = (summary[e.type] ?? 0) + 1;
    }
    chrome.storage.local.get("settings", (res) => {
      const settings = res["settings"] ?? {};
      const records = settings.auditRecords ?? [];
      records.push({
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        aiTool: location.hostname,
        itemCount: entities.filter((e) => e.approved === true).length,
        entitySummary: summary,
        redactedText,
      });
      chrome.storage.local.set({ settings: { ...settings, auditRecords: records } });
    });
  }
}

// ── Helpers ───────────────────────────────────────────────────

const HOW_IT_WORKS: Record<string, string> = {
  email:         "Matches user@domain.com pattern",
  phone_uk:      "Matches UK phone formats starting 07 or +44",
  phone_us:      "Matches US/international phone formats",
  date_of_birth: "Looks for keywords 'DOB' or 'date of birth' immediately followed by a date",
  address:       "Matches numbered street addresses (e.g. 42 Hartley Road)",
  postcode_uk:   "Matches UK postcode format (e.g. BS3 4PQ)",
  ssn:           "Matches US Social Security format 000-00-0000, validated structurally",
  ni_number:     "Matches UK NI format AB 123456 C, validated against HMRC character rules",
  passport:      "Matches passport number patterns preceded by the word 'passport'",
  credit_card:   "Matches 16-digit card numbers, validated with Luhn checksum algorithm",
  bank_account:  "Matches 'sort code XX-XX-XX' and 'account number 12345678' patterns",
  iban:          "Matches IBAN format (e.g. GB29 NWBK 6016...), validated with mod-97 checksum",
  ip_address:    "Matches IP addresses — excludes private ranges (10.x, 192.168.x)",
  api_key:       "Matches API keys, bearer tokens, and password= patterns",
  case_number:   "Matches 'matter', 'case', or 'file' followed by an alphanumeric reference",
  monetary_legal:"Matches £/$/€ amounts — flags as sensitive in legal/financial context",
  nhs_number:    "Matches 10-digit NHS numbers, optionally preceded by 'NHS'",
  tax_ref:       "Matches UK UTR (10-digit) and VAT registration numbers",
  date:          "Matches date patterns — low confidence (60%) unless near a person's name",
};

function extractKeywords(prompt: string): string[] {
  const keywords: string[] = [];

  // Quoted phrases: "Project Atlas" or 'HORIZON'
  for (const m of prompt.matchAll(/["']([^"']{1,}?)["']/g)) {
    keywords.push(m[1].trim());
  }

  // ALL_CAPS words (likely codenames / proper nouns), exclude very common abbreviations
  const common = new Set(["OR", "AND", "THE", "FOR", "NOT", "BUT", "ALL", "ANY", "ARE", "HAS"]);
  for (const m of prompt.matchAll(/\b([A-Z]{2,}(?:[-_][A-Z0-9]+)*)\b/g)) {
    if (!common.has(m[1])) keywords.push(m[1]);
  }

  return [...new Set(keywords)];
}
