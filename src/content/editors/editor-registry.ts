export interface EditorConfig {
  id: string;
  selector: string;
  readText: (el: Element) => string;
  writeText: (el: Element, text: string) => void;
}

function proseMirrorWrite(el: Element, text: string): void {
  (el as HTMLElement).focus();
  document.execCommand("selectAll");
  document.execCommand("insertText", false, text);
  // Fallback: dispatch input event so React state updates
  el.dispatchEvent(new InputEvent("input", { bubbles: true, data: text }));
}

function textareaWrite(el: Element, text: string): void {
  const ta = el as HTMLTextAreaElement;
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  nativeInputValueSetter?.call(ta, text);
  ta.dispatchEvent(new InputEvent("input", { bubbles: true }));
  ta.dispatchEvent(new Event("change", { bubbles: true }));
}

export const EDITOR_CONFIGS: EditorConfig[] = [
  {
    id: "claude",
    selector: [
      'div[contenteditable="true"].ProseMirror',
      'div[contenteditable="true"][data-placeholder]',
      'div[contenteditable="true"][aria-label]',
      'div[contenteditable="true"]',
    ].join(", "),
    readText: (el) => (el as HTMLElement).innerText,
    writeText: proseMirrorWrite,
  },
  {
    id: "chatgpt",
    selector: 'div[contenteditable="true"][data-testid="prompt-textarea"], #prompt-textarea',
    readText: (el) =>
      el.tagName === "TEXTAREA"
        ? (el as HTMLTextAreaElement).value
        : (el as HTMLElement).innerText,
    writeText: (el, text) => {
      if (el.tagName === "TEXTAREA") {
        textareaWrite(el, text);
      } else {
        proseMirrorWrite(el, text);
      }
    },
  },
  {
    id: "gemini",
    selector: 'div.ql-editor[contenteditable="true"], rich-textarea div[contenteditable="true"]',
    readText: (el) => (el as HTMLElement).innerText,
    writeText: proseMirrorWrite,
  },
  {
    id: "copilot",
    selector: 'div[contenteditable="true"][role="textbox"], textarea[name="userInput"]',
    readText: (el) =>
      el.tagName === "TEXTAREA"
        ? (el as HTMLTextAreaElement).value
        : (el as HTMLElement).innerText,
    writeText: (el, text) => {
      if (el.tagName === "TEXTAREA") {
        textareaWrite(el, text);
      } else {
        proseMirrorWrite(el, text);
      }
    },
  },
];
