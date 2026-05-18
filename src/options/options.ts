import { renderRulesTab } from "./tabs/rule-library-tab.js";
import { renderLearnRedactedTab } from "./tabs/learn-redacted-tab.js";
import { renderLearnPairTab } from "./tabs/learn-pair-tab.js";
import { renderSandboxTab } from "./tabs/sandbox-tab.js";
import { renderSecurityTab } from "./tabs/security-tab.js";

const TAB_RENDERERS: Record<string, (el: HTMLElement) => void | Promise<void>> = {
  rules: renderRulesTab,
  "learn-redacted": renderLearnRedactedTab,
  "learn-pair": renderLearnPairTab,
  sandbox: renderSandboxTab,
  security: renderSecurityTab,
};

function activateTab(tabId: string): void {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", (btn as HTMLButtonElement).dataset["tab"] === tabId);
  });
  const content = document.getElementById("tab-content");
  if (!content) return;
  content.innerHTML = "";
  const renderer = TAB_RENDERERS[tabId];
  if (renderer) renderer(content);
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tabId = (btn as HTMLButtonElement).dataset["tab"];
    if (tabId) activateTab(tabId);
  });
});

// Load default tab
activateTab("rules");
