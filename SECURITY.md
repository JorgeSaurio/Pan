# Política de seguridad

Proceso diseñado en alineación con ISO/IEC 29147 (divulgación) e ISO/IEC 30111 (gestión de vulnerabilidades).

## Cómo reportar
Abre un **aviso de seguridad privado** en el repositorio (GitHub → Security → Report a vulnerability). No publiques detalles en issues abiertos.

Incluye la versión o commit afectado, los pasos para reproducir el problema y su impacto.

Plazos objetivo: acuse de recibo en 5 días hábiles, evaluación en 15 y corrección o mitigación según la gravedad. Se dará crédito a quien reporte, si lo desea.

## Superficie y medidas
- **Sin backend, cuentas, analítica, cookies ni terceros.** No se tratan datos personales (RGPD, COPPA y Ley 21.719 de Chile, por diseño).
- **CSP estricta** en el build: `default-src 'self'`, sin `unsafe-inline` ni `unsafe-eval`, con `object-src 'none'`, `base-uri 'none'` y `form-action 'none'`.
- **Prohibido** usar `eval`, `new Function`, `innerHTML`/`outerHTML`, `insertAdjacentHTML` y `document.write`. Las reglas de ESLint lo impiden; el DOM se construye con `createElement` y `textContent`.
- **Guardado validado**: un sobre con versión de esquema y checksum SHA-256 (Web Crypto). Los datos se validan con Zod (rangos, enumeraciones y largo máximo) y se descartan si no cumplen.
  - ⚠️ El checksum **detecta corrupción accidental, no trampas**: todo ocurre en el cliente y cualquiera puede recalcularlo.
- **Cadena de suministro**: una sola dependencia de ejecución (`zod`), versiones exactas, lockfile versionado y `npm audit` en CI. No se cargan recursos externos, así que SRI no aplica.
- **Sin secretos** en el repositorio (`.gitignore` excluye los archivos `.env`).
