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

## Cabeceras HTTP y CSP (limitación de GitHub Pages)
Hoy el sitio se publica en **GitHub Pages**, que **no permite definir cabeceras HTTP**. La CSP se inyecta como `<meta http-equiv="Content-Security-Policy">` en el build (ver `vite.config.ts`). Una CSP por `<meta>` aplica al contenido, pero **no admite** `frame-ancestors`, `report-uri` ni `sandbox`, así que **no hay protección anti-clickjacking posible** mientras el hosting sea Pages. El riesgo actual es bajo (sin cuentas, datos ni acciones sensibles), pero es deuda de seguridad.

Para cuando se sirva desde un hosting con cabeceras (**Cloudflare Pages** o **Netlify**), el repo ya incluye **`public/_headers`** → `dist/_headers`, con la política objetivo:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self';
  img-src 'self' data:; worker-src 'self'; object-src 'none'; base-uri 'none';
  form-action 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
Cross-Origin-Opener-Policy: same-origin
Permissions-Policy: geolocation=(), camera=(), microphone=()
```

**Cómo verificarlo al migrar de hosting:**
1. CSP sin desplegar: pegar el string en **Google CSP Evaluator** (csp-evaluator.withgoogle.com).
2. Preview real: desplegar `dist/` a Cloudflare/Netlify y revisar `curl -I https://<preview>`, **securityheaders.com** y **Mozilla Observatory**.
3. Confirmar que `frame-ancestors 'none'` y `X-Frame-Options: DENY` aparecen y que los tests axe + «consola/CSP limpia» siguen verdes.

> Mientras el hosting siga siendo GitHub Pages esta sección es un **plan**; el `_headers` no tiene efecto allí.
