# SafePrompt — Redact Before You Send

A browser extension that detects and redacts sensitive information **entirely on your device** before you submit text to AI tools. Nothing is transmitted, logged, or stored on any server.

---

## Who it's for

Anyone who handles confidential information and needs AI assistance without risking exposure:

- **Legal professionals** — client names, case numbers, settlement figures, privileged communications
- **HR teams** — employee records, salary data, disciplinary matters
- **Finance** — account numbers, deal terms, portfolio values
- **Healthcare** — patient data, NHS numbers, clinical notes
- **Journalists** — source names, unpublished investigation details
- **Anyone subject to GDPR, HIPAA, or professional confidentiality obligations**

---

## How it works

1. A **Redact** button appears in the text input on Claude.ai, ChatGPT, Gemini, and Copilot
2. Click it — SafePrompt scans your text locally and highlights everything sensitive
3. Review the detections, approve or remove redactions
4. Click **Apply** — sensitive text is replaced with `[REDACTED]` labels before you submit

All detection runs in your browser using compiled regex rules and a bundled NLP library. No network calls are made at any point.

---

## Supported platforms

| AI Tool | URL |
|---|---|
| Claude.ai | claude.ai |
| ChatGPT | chat.openai.com / chatgpt.com |
| Gemini | gemini.google.com |
| Microsoft Copilot | copilot.microsoft.com |

Works in Chrome 112+, Edge, and Firefox 115+.

---

## What gets detected

**Universal PII**
- Email addresses
- Phone numbers (all international formats, E.164)
- Dates of birth
- Home addresses and UK postcodes
- National identity numbers (US SSN, UK NI number)
- Passport numbers
- Credit and debit card numbers (Luhn-validated)
- Bank account numbers, sort codes, IBANs (mod-97 validated)
- IP addresses
- API keys, passwords, bearer tokens

**Legal**
- Client and opposing party names (contextual — near "claimant", "Re:", "our client")
- Case numbers and matter references
- Settlement amounts and damages figures
- Witness and counsel names

**HR / Employment**
- Employee names in personnel contexts
- Salary, bonus, and compensation figures
- Medical information related to employment

**Healthcare**
- Patient names and NHS numbers
- Diagnosis, treatment, and clinical notes

**Financial**
- Tax reference numbers (UTR, VAT)
- SWIFT / BIC codes

**Journalism**
- Source names (near "source:", "told us", "confirmed by")

**Custom rules** — add your own patterns via the Prompt Library.

---

## Confidence scoring

Every detection gets a confidence score. The UI shows three tiers:

| Tier | Score | Treatment |
|---|---|---|
| Confident | 85–97% | Auto-approved for redaction |
| Uncertain | 60–84% | Flagged for manual review |
| Check this | < 60% | Blocked until explicitly acknowledged |

The document score is capped at 92% and no individual entity score ever reaches 100% — false confidence is more dangerous than acknowledged uncertainty.

---

## GDPR over-redact policy

SafePrompt defaults to **redacting everything**. The review panel asks you to choose what to *keep*, not what to remove. Names are always redacted — there is no "keep" option for personal names, phone numbers, financial identifiers, or other directly identifying data.

---

## Prompt Library

Click the **SafePrompt** title in the panel to open the Prompt Library. From there you can:

- See the detection logic behind every rule in plain English
- Toggle individual rules on or off
- Add custom rules using natural language or regex patterns
- Re-scan your text after making changes

---

## Security guarantees

| Guarantee | How |
|---|---|
| No network calls | `connect-src 'none'` in the extension CSP — verifiable via browser DevTools → Network tab |
| No server-side processing | All detection runs locally using bundled code |
| Original text never stored | Held in memory only; cleared when the panel closes |
| Minimal permissions | `storage` and `activeTab` only — no `tabs`, `webRequest`, or `cookies` |
| Open source | Auditable by your IT or legal team |

You can verify the zero-network guarantee yourself: open DevTools → Network tab, run a redaction, and observe that no requests appear.

---

## Build from source

```bash
npm install
npm run build       # outputs to dist/
npm test            # unit + integration tests
npm run typecheck   # TypeScript type check
```

Requires Node.js 18+. The build takes ~0.3 seconds (esbuild).

**Load in Chrome:**
1. Go to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select the `dist/` folder

---

## Project structure

```
src/
├── content/          # Injected into AI tool pages (button + panel)
├── detection/        # Regex engine, NLP engine, confidence scoring
├── ui/               # Shadow DOM redaction panel
├── options/          # Settings page (rule library, sandbox, learning)
├── popup/            # Extension icon popup
├── learning/         # Learn from before/after document pairs
├── sandbox/          # Test rule changes before applying them
└── shared/           # Settings, utilities
```

---

## Disclaimer

SafePrompt cannot guarantee complete redaction. Automated detection makes mistakes. Always review every highlighted item — especially those marked "Needs review" — before submitting. You are responsible for verifying the output.
