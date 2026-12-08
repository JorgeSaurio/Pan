# Security policy

This process is designed in alignment with ISO/IEC 29147 (vulnerability disclosure) and ISO/IEC 30111 (vulnerability handling).

## Reporting a vulnerability
Open a **private security advisory** on the repository (GitHub → Security → Report a vulnerability). Please don't post details in public issues.

Include the affected version or commit, the steps to reproduce the problem, and its impact.

Target timelines: acknowledgement within 5 business days, assessment within 15, then a fix or mitigation according to severity. Reporters are credited if they wish.

## Attack surface and safeguards
- **No backend, accounts, analytics, cookies or third parties.** No personal data is processed (GDPR, COPPA and Chile's Law 21.719 are met by design).
- **Strict CSP** in the production build: `default-src 'self'`, no `unsafe-inline` or `unsafe-eval`, with `object-src 'none'`, `base-uri 'none'` and `form-action 'none'`.
- **Banned APIs:** `eval`, `new Function`, `innerHTML`/`outerHTML`, `insertAdjacentHTML` and `document.write`. ESLint rules enforce this; the DOM is built with `createElement` and `textContent`.
- **Validated saves:** each save is wrapped in an envelope with a schema version and a SHA-256 checksum. SHA-256 is implemented synchronously in plain TypeScript (`src/persistence/sha256.ts`, checked against the standard test vectors and Web Crypto) so a save can finish while the page is closing, and so it also works in insecure contexts (plain HTTP on a LAN IP), where `crypto.subtle` is unavailable. If saving fails, the player is told. The data is validated with Zod (ranges, enums and maximum length) and discarded if it fails.
  - ⚠️ The checksum **detects accidental corruption, not cheating**: everything runs in the browser, so anyone can recompute it.
- **Supply chain:** a single runtime dependency (`zod`), exact versions, a committed lockfile and `npm audit` in CI. GitHub Actions are pinned to full commit SHAs (with the version in a comment), and workflows follow least privilege: jobs only read the repository, and only the Pages `deploy` job gets `pages: write` and `id-token: write`. No external resources are loaded, so Subresource Integrity doesn't apply.
- **No secrets** in the repository (`.gitignore` excludes `.env` files).
