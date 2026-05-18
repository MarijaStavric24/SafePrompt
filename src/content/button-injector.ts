import type { EditorConfig } from "./editors/editor-registry.js";

const INJECTED_ATTR = "data-sp-injected";

export interface SafePromptButton {
  element: HTMLButtonElement;
  setLoading: (loading: boolean) => void;
  setLocked: (locked: boolean, onClickWhenLocked?: () => void) => void;
  setEmptyState: (isEmpty: boolean) => void;
}

// Open padlock: body on left, shackle swung open to upper-right
const SVG_UNLOCKED = `
<svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;display:block">
  <!-- Lock body -->
  <rect x="1" y="10" width="13" height="10" rx="2" fill="white"/>
  <!-- Keyhole -->
  <circle cx="7.5" cy="15" r="1.8" fill="#2563eb"/>
  <rect x="6.8" y="15" width="1.4" height="2.5" rx="0.7" fill="#2563eb"/>
  <!-- Open shackle: goes up from right side of body, swings right -->
  <path d="M11 10 L11 5.5 Q11 2 15 2 Q19 2 19 5.5 L19 9"
        stroke="white" stroke-width="2.5" stroke-linecap="round" fill="none"/>
</svg>`;

// Closed padlock
const SVG_LOCKED = `
<svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;display:block">
  <!-- Lock body -->
  <rect x="3" y="10" width="16" height="11" rx="2" fill="white"/>
  <!-- Keyhole -->
  <circle cx="11" cy="15.5" r="1.8" fill="#16a34a"/>
  <rect x="10.3" y="15.5" width="1.4" height="2.5" rx="0.7" fill="#16a34a"/>
  <!-- Closed shackle -->
  <path d="M7 10 L7 6.5 Q7 2 11 2 Q15 2 15 6.5 L15 10"
        stroke="white" stroke-width="2.5" stroke-linecap="round" fill="none"/>
</svg>`;

const SPINNER_STYLE = `
  @keyframes sp-spin { to { transform: rotate(360deg); } }
  .sp-spinner {
    display: inline-block;
    width: 15px;
    height: 15px;
    border: 2px solid rgba(255,255,255,0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: sp-spin 0.7s linear infinite;
    flex-shrink: 0;
  }
`;

const BTN_BASE = [
  "display:inline-flex",
  "align-items:center",
  "gap:8px",
  "padding:7px 16px",
  "color:#fff",
  "border:none",
  "border-radius:7px",
  "cursor:pointer",
  "font-size:13px",
  "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
  "font-weight:700",
  "margin:4px 0",
  "z-index:10000",
  "position:relative",
  "transition:background 0.15s,transform 0.1s",
  "line-height:1.2",
].join(";");

export function injectButton(
  editor: Element,
  config: EditorConfig,
  onClick: () => void
): SafePromptButton {
  if (!document.getElementById("sp-spinner-styles")) {
    const style = document.createElement("style");
    style.id = "sp-spinner-styles";
    style.textContent = SPINNER_STYLE;
    document.head.appendChild(style);
  }

  const btn = document.createElement("button");
  btn.setAttribute("type", "button");
  btn.setAttribute("data-sp-button", "true");
  btn.style.cssText = BTN_BASE + ";background:#2563eb";

  let isLocked = false;
  let isEmpty = false;

  const setUnlocked = () => {
    btn.innerHTML = `${SVG_UNLOCKED}<span>Click for SafePrompt</span>`;
  };

  setUnlocked();

  btn.addEventListener("mouseenter", () => {
    if (!btn.disabled && !isEmpty) btn.style.transform = "translateY(-1px)";
  });
  btn.addEventListener("mouseleave", () => {
    btn.style.transform = "translateY(0)";
  });

  let currentHandler = onClick;
  btn.addEventListener("click", () => {
    if (isEmpty && !isLocked) return;
    currentHandler();
  });

  const container = findInsertionPoint(editor);
  if (container.parentElement) {
    container.insertAdjacentElement("afterend", btn);
  } else {
    editor.parentElement?.appendChild(btn);
  }

  editor.setAttribute(INJECTED_ATTR, "true");

  return {
    element: btn,

    setLoading(loading: boolean) {
      if (loading) {
        btn.disabled = true;
        btn.innerHTML = `<span class="sp-spinner"></span><span>Redacting… please wait</span>`;
        btn.style.background = "#6b7280";
      } else {
        btn.disabled = false;
        btn.style.background = isLocked ? "#16a34a" : "#2563eb";
      }
    },

    setLocked(locked: boolean, onClickWhenLocked?: () => void) {
      isLocked = locked;
      btn.disabled = false;
      if (locked) {
        btn.style.background = "#16a34a";
        btn.style.opacity = "1";
        btn.style.cursor = "pointer";
        btn.innerHTML = `${SVG_LOCKED}<span>SafePrompt Completed</span>`;
        currentHandler = onClickWhenLocked ?? onClick;
      } else {
        btn.style.background = "#2563eb";
        setUnlocked();
        currentHandler = onClick;
      }
    },

    setEmptyState(empty: boolean) {
      isEmpty = empty;
      if (isLocked || btn.disabled) return;
      btn.style.opacity = empty ? "0.4" : "1";
      btn.style.cursor = empty ? "default" : "pointer";
    },
  };
}


function findInsertionPoint(editor: Element): Element {
  let el: Element | null = editor;
  for (let i = 0; i < 5; i++) {
    const parent = el?.parentElement;
    if (!parent) break;
    if (
      parent.tagName === "FORM" ||
      parent.tagName === "FOOTER" ||
      parent.getAttribute("role") === "complementary" ||
      parent.classList.contains("input-area") ||
      parent.classList.contains("composer")
    ) {
      return el ?? editor;
    }
    el = parent;
  }
  return editor;
}

export function isAlreadyInjected(editor: Element): boolean {
  return editor.hasAttribute(INJECTED_ATTR);
}
