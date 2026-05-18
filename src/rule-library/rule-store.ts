import type { CustomRule, RuleState } from "../detection/types.js";
import { nanoid } from "../shared/utils.js";

export async function loadCustomRules(): Promise<CustomRule[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get("settings", (res) => {
      resolve(res["settings"]?.customRules ?? []);
    });
  });
}

export async function saveCustomRule(rule: Omit<CustomRule, "id" | "validatedCount" | "rejectedCount" | "createdAt">): Promise<CustomRule> {
  const newRule: CustomRule = {
    ...rule,
    id: nanoid(),
    validatedCount: 0,
    rejectedCount: 0,
    createdAt: Date.now(),
  };

  await updateStorage((settings) => {
    settings.customRules = [...(settings.customRules ?? []), newRule];
    return settings;
  });

  return newRule;
}

export async function updateCustomRule(
  id: string,
  updates: Partial<Omit<CustomRule, "id" | "createdAt">>
): Promise<void> {
  await updateStorage((settings) => {
    settings.customRules = (settings.customRules ?? []).map(
      (r: CustomRule) => (r.id === id ? { ...r, ...updates } : r)
    );
    return settings;
  });
}

export async function deleteCustomRule(id: string): Promise<void> {
  await updateStorage((settings) => {
    settings.customRules = (settings.customRules ?? []).filter(
      (r: CustomRule) => r.id !== id
    );
    return settings;
  });
}

export async function loadRuleStates(): Promise<RuleState[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get("settings", (res) => {
      resolve(res["settings"]?.ruleStates ?? []);
    });
  });
}

export async function setRuleEnabled(ruleId: string, enabled: boolean): Promise<void> {
  await updateStorage((settings) => {
    const states: RuleState[] = settings.ruleStates ?? [];
    const existing = states.findIndex((s: RuleState) => s.ruleId === ruleId);
    if (existing >= 0) {
      states[existing] = { ruleId, enabled };
    } else {
      states.push({ ruleId, enabled });
    }
    settings.ruleStates = states;
    return settings;
  });
}

export async function setAllRulesEnabled(
  ruleIds: string[],
  enabled: boolean
): Promise<void> {
  await updateStorage((settings) => {
    const existing: RuleState[] = settings.ruleStates ?? [];
    const map = new Map(existing.map((s: RuleState) => [s.ruleId, s]));
    for (const id of ruleIds) {
      map.set(id, { ruleId: id, enabled });
    }
    settings.ruleStates = Array.from(map.values());
    return settings;
  });
}

export function exportRules(rules: CustomRule[]): string {
  return JSON.stringify(rules, null, 2);
}

export function importRules(json: string): CustomRule[] {
  const parsed = JSON.parse(json);
  if (!Array.isArray(parsed)) throw new Error("Expected an array of rules");
  return parsed as CustomRule[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function updateStorage(updater: (settings: any) => any): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.get("settings", (res) => {
      const settings = updater(res["settings"] ?? {});
      chrome.storage.local.set({ settings }, resolve);
    });
  });
}
