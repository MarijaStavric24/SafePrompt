import type { RuleState, CustomRule, CalibrationEntry, AuditRecord } from "../detection/types.js";
import { BUILT_IN_RULES } from "../detection/built-in-rules.js";

export interface Settings {
  ruleStates: RuleState[];
  customRules: CustomRule[];
  calibration: CalibrationEntry[];
  auditRecords: AuditRecord[];
}

const DEFAULT_SETTINGS: Settings = {
  ruleStates: BUILT_IN_RULES.map((r) => ({ ruleId: r.id, enabled: true })),
  customRules: [],
  calibration: [],
  auditRecords: [],
};

export async function loadSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    chrome.storage.local.get("settings", (result) => {
      if (result["settings"]) {
        resolve({ ...DEFAULT_SETTINGS, ...result["settings"] });
      } else {
        resolve(DEFAULT_SETTINGS);
      }
    });
  });
}

export async function saveSettings(settings: Settings): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ settings }, resolve);
  });
}

export async function getEnabledRuleIds(settings: Settings): Promise<Set<string>> {
  const enabled = new Set<string>();
  for (const state of settings.ruleStates) {
    if (state.enabled) enabled.add(state.ruleId);
  }
  // NLP rules are always on by default unless explicitly disabled
  if (!settings.ruleStates.find((s) => s.ruleId === "person_name")) {
    enabled.add("person_name");
  }
  if (!settings.ruleStates.find((s) => s.ruleId === "org_name")) {
    enabled.add("org_name");
  }
  return enabled;
}
