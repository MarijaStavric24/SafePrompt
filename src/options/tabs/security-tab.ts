export function renderSecurityTab(el: HTMLElement): void {
  el.innerHTML = `
    <div class="tab-header">
      <h2>Why is SafeSubmit secure?</h2>
    </div>
    <div class="security-content">
      <div class="security-section">
        <h3>Your text never leaves your computer</h3>
        <p>Most software sends your data to a server to be processed. SafeSubmit works differently — every step of the redaction happens inside your browser, on your device, using your device's own processing power. Nothing is transmitted. Not to SafeSubmit, not to any third party, not anywhere.</p>
      </div>

      <div class="security-section">
        <h3>You can verify this yourself</h3>
        <p>Open your browser's Developer Tools (<kbd>F12</kbd>), click the <strong>Network</strong> tab, then run a redaction. You will see zero outgoing requests. The network tab will be completely empty. This is not a promise — it is something you can observe directly.</p>
      </div>

      <div class="security-section">
        <h3>Your original text is never saved. By default, nothing is.</h3>
        <p>After you apply or close the redaction panel, the original text is gone. It is not written to your hard drive, stored in your browser, or cached anywhere. When the session ends, it ends completely.</p>
        <p>At the end of each session you are shown one prompt: save an audit record (redacted text + entity summary only, no original) or delete everything. Nothing is saved without your explicit choice.</p>
      </div>

      <div class="security-section">
        <h3>What IS always stored (on your device only)</h3>
        <ul>
          <li>Your custom rules and guidance — the detection patterns you've set up. These contain no content, only pattern definitions.</li>
          <li>Confidence calibration counts — numbers only (e.g. "NI_NUMBER rule confirmed 12 times"), no text.</li>
          <li>Sandbox fixtures — only if you explicitly save them, and only the already-redacted version.</li>
        </ul>
        <p>None of this ever leaves your device. You can export or delete it all from the Rule Library and Sandbox tabs.</p>
      </div>

      <div class="security-section">
        <h3>Why "local" matters for confidentiality obligations</h3>
        <p>Many professions have legal or regulatory duties around data: solicitor-client privilege, GDPR, HIPAA, journalistic source protection. Sending client data to a third-party server — even briefly, even encrypted — may constitute a disclosure. Because SafeSubmit processes everything locally, no disclosure occurs. The data does not move.</p>
      </div>

      <div class="security-section">
        <h3>The source code is open and auditable</h3>
        <p>SafeSubmit is open source. If your organisation's IT or legal team wants to inspect every line before approving it, they can. The build is deterministic — you can compile it from source and compare the result to what's in the browser extension store.</p>
      </div>

      <div class="security-section security-limits">
        <h3>What SafeSubmit cannot protect against</h3>
        <ul>
          <li>Text you choose to submit after reviewing — you control the final decision</li>
          <li>The AI tool you submit to (Claude.ai, ChatGPT etc.) — their privacy policies govern what happens after you click Submit</li>
          <li>Redaction misses — which is why the confidence scoring and "Needs Review" system exists</li>
          <li>Malware on your device — SafeSubmit cannot protect against a compromised machine</li>
        </ul>
      </div>

      <div class="security-section">
        <h3>Technical summary</h3>
        <table class="security-table">
          <tr><th>Guarantee</th><th>Mechanism</th></tr>
          <tr><td>No network calls</td><td><code>connect-src 'none'</code> in manifest Content Security Policy</td></tr>
          <tr><td>Default zero storage</td><td>Text held in JS memory only; cleared on panel close</td></tr>
          <tr><td>Explicit save = redacted text only</td><td>Audit log stores entity categories + redacted output, never the original</td></tr>
          <tr><td>All storage local</td><td><code>chrome.storage.local</code> (rules, calibration) + IndexedDB (fixtures)</td></tr>
          <tr><td>Minimal permissions</td><td><code>storage</code>, <code>activeTab</code> + AI site host permissions only</td></tr>
          <tr><td>Auditable</td><td>Open source, deterministic build, locked package-lock.json</td></tr>
          <tr><td>User-verifiable</td><td>DevTools Network tab: zero requests during any redaction</td></tr>
        </table>
      </div>
    </div>
  `;
}
