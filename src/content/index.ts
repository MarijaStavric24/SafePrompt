import { EDITOR_CONFIGS } from "./editors/editor-registry.js";
import { injectButton, isAlreadyInjected } from "./button-injector.js";
import type { SafePromptButton } from "./button-injector.js";
import { detect } from "../detection/detector.js";
import type { DetectionResult } from "../detection/types.js";
import { RedactionPanel } from "../ui/panel.js";
import { loadSettings, getEnabledRuleIds } from "../shared/settings.js";

const DEFAULT_THRESHOLD = 0.90;

let activePanel: RedactionPanel | null = null;

function tryInjectEditors(): void {
  for (const config of EDITOR_CONFIGS) {
    const editors = document.querySelectorAll(config.selector);
    for (const editor of editors) {
      if (isAlreadyInjected(editor)) continue;

      const rescan = async (text: string): Promise<DetectionResult> => {
        const s = await loadSettings();
        const ids = await getEnabledRuleIds(s);
        return detect(text, { enabledRuleIds: ids, customRules: s.customRules, calibration: s.calibration });
      };

      const btn: SafePromptButton = injectButton(editor, config, async () => {
        if (activePanel) {
          activePanel.unmount();
          activePanel = null;
        }

        const text = config.readText(editor);
        if (!text.trim()) {
          showToast("Nothing to redact — the text input is empty.");
          return;
        }

        btn.setLoading(true);

        try {
          const settings = await loadSettings();
          const enabledRuleIds = await getEnabledRuleIds(settings);
          const threshold = (settings as { threshold?: number }).threshold ?? DEFAULT_THRESHOLD;

          const result = await detect(text, {
            enabledRuleIds,
            customRules: settings.customRules,
            calibration: settings.calibration,
          });

          btn.setLoading(false);

          if (result.entities.length === 0) {
            showToast("No sensitive information detected. Review your text manually.");
            btn.setLocked(false);
            return;
          }

          openPanel(result, text, threshold);

        } catch (err) {
          console.error("[SafePrompt] Error:", err);
          btn.setLoading(false);
          btn.setLocked(false);
          showToast("Something went wrong — check the browser console.");
        }

        function openPanel(result: DetectionResult, text: string, threshold: number): void {
          if (activePanel) { activePanel.unmount(); activePanel = null; }
          activePanel = new RedactionPanel(
            result,
            text,
            threshold,
            (redactedText) => {
              config.writeText(editor, redactedText);
              updateCalibration(result.entities);
              activePanel = null;
              btn.setLocked(true, () => openPanel(result, text, threshold));
              // After writeText fires its synthetic input events, watch for
              // real user edits and reset the button when they happen
              setTimeout(() => watchForReset(), 0);
            },
            () => {
              btn.setLocked(false);
              activePanel = null;
            },
            rescan
          );
          activePanel.mount();
        }

        function watchForReset(): void {
          const reset = () => {
            editor.removeEventListener("input", reset);
            if (activePanel) { activePanel.unmount(); activePanel = null; }
            btn.setLocked(false);
            btn.setEmptyState(!config.readText(editor).trim());
          };
          editor.addEventListener("input", reset);
        }
      });

      // Grey out button when editor is empty
      const updateEmpty = () => btn.setEmptyState(!config.readText(editor).trim());
      updateEmpty();
      editor.addEventListener("input", updateEmpty);
      editor.addEventListener("keyup", updateEmpty);
    }
  }
}

function showToast(message: string): void {
  const el = document.createElement("div");
  el.style.cssText =
    "position:fixed;bottom:20px;right:20px;z-index:2147483647;" +
    "background:#1e293b;color:#fff;padding:10px 16px;border-radius:8px;" +
    "font-family:system-ui,sans-serif;font-size:13px;max-width:320px;";
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function updateCalibration(
  entities: Array<{ type: string; approved: boolean | null }>
): void {
  chrome.storage.local.get("settings", (res) => {
    const settings = res["settings"] ?? {};
    const calibration: Array<{ ruleId: string; confirmCount: number; rejectCount: number }> =
      settings.calibration ?? [];
    const calMap = new Map(
      calibration.map((c: { ruleId: string; confirmCount: number; rejectCount: number }) => [c.ruleId, c])
    );
    for (const entity of entities) {
      if (entity.approved === null) continue;
      const existing = calMap.get(entity.type) ?? { ruleId: entity.type, confirmCount: 0, rejectCount: 0 };
      if (entity.approved) existing.confirmCount++;
      else existing.rejectCount++;
      calMap.set(entity.type, existing);
    }
    chrome.storage.local.set({
      settings: { ...settings, calibration: Array.from(calMap.values()) },
    });
  });
}

const observer = new MutationObserver(() => tryInjectEditors());
observer.observe(document.body, { childList: true, subtree: true });
tryInjectEditors();
