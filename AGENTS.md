# AGENTS.md — Pan y su manada

Contexto persistente para retomar el proyecto en cualquier sesión futura.
Mantener actualizado al final de cada sesión de trabajo.

## Proyecto
Juego web **Pan y su manada** (cuidado de una perrita). Canvas 2D, TypeScript estricto,
Vite, sin backend ni cuentas ni analítica (todo client-side; CSP estricta). Español en UI.

- Stack: TypeScript 6.0.3, Vite 8, Vitest 5, Playwright, Zod 4, ESLint 10 + typescript-eslint 8.
- Repo: `https://github.com/JorgeSaurio/Pan.git` — usuario git/gh: **JorgeSaurio** <jorge.sretamal@gmail.com>.
- Deploy: GitHub Pages → `https://jorgesaurio.github.io/Pan/` (sirve bajo subpath `/Pan/`).
- Plataforma dev: Windows + PowerShell. `git`/`gh` escriben a stderr aunque tengan éxito → ignorar "NativeCommandError" si el resultado real es correcto.

## Ramas y flujo
- `main` = producción (dispara Deploy a Pages). `develop` = integración.
- Trabajo por features en ramas → PR draft a `develop` → merge → cuando se pide, PR `develop → main`.
- `main` y `develop` no son fast-forward entre sí (merge commits de PRs); se promueve con PR, no con ff.
- **Nunca mergear a `main`/`develop` sin que el usuario lo apruebe explícitamente.**

## Comandos
`npm run typecheck` · `npm run lint` · `npm test` (unit) · `npm run test:coverage` · `npm run build` · `npx playwright test` (E2E, 3 motores: chromium/firefox/webkit).
Umbral de cobertura: 85% en `src/core` + `src/persistence` (no en `src/app`).
`actionlint` en `%TEMP%\opencode\actionlint-bin\actionlint.exe` para validar workflows.
E2E: si Playwright se actualiza, `npx playwright install chromium firefox webkit` (el `npm install` puede revertir versiones).

## Arquitectura (clave)
- `src/config/ids.ts`: tuplas de ids (HUMAN_IDS, DOG_IDS=7 perros, SOCIAL_KINDS). Fuente única.
- `src/config/entities.ts`: datos de personas y perros (look, reglas de aceptación, velocidad, spawn). **Añadir un perro/persona empieza aquí.**
- `src/core/`: lógica pura (`state.ts`, `dogs-ai.ts`, `scoring.ts`, `scene-access.ts`, `bond.ts`, `album.ts`).
- `src/app/controller.ts`: GameController (estado+bucle sin DOM; HUD/render/audio/input inyectados). `main.ts` = cableado.
- `src/persistence/`: guardado validado con Zod + checksum SHA-256 + migraciones. `z.config({ jitless: true })` en `save.ts` es OBLIGATORIO (CSP sin `unsafe-eval`; si no, rompe en Firefox/Safari).
- `src/render/`: dibujo en canvas (`scenes.ts`, `renderer.ts`, `palette.ts`).
- `src/ui/`: HUD, foto/diploma/preview. DOM solo con `createElement`/`textContent` (innerHTML prohibido por lint).
- `vite.config.ts`: inyecta CSP como `<meta>`, emite `sw.js` (PWA offline), quita `crossorigin` de stylesheets y del `<script type=module>`.

## Funcionalidad ya en producción
- Cuidado de Pan (comer, beber, pasear, jugar, dormir), 3 cuidadores con especialidad y vínculo, álbum de 31 hitos, diploma PNG, foto PNG.
- **Vista previa** antes de descargar foto y diploma (diálogo `<dialog>`, no descarga accidental).
- **Premio/snack (tecla 8)**: +15 pts, tope 10% de la comida diaria, cupo por día de juego.
- **Escenarios desbloqueables por puntaje**: playa a 150, paraíso perruno a 250 (casa/parque siempre). Viaje (tecla 7) circular entre desbloqueados. Render propio por escenario.
- **Manada por escenario** (7 perros): parque (Toby/Luna/Coco), playa (Coral/Marea), paraíso (Copito/Canela). `DOGS_BY_SCENE`; migración rellena perros nuevos en guardados de 3.
- **PWA offline** (service worker generado en build; registro solo en producción). Verificado offline real en `/Pan/`.
- CI deduplicado: `quality.yml` reutilizable, invocado por `ci.yml` (PRs) y `pages.yml` (publicación). `pages.yml`: jobs `quality` → `build` (upload artifact) → `deploy` (**deben ir en jobs separados**; `deploy-pages` solo ve artefactos de un job anterior — fusionarlos rompe el deploy).
- Headers HTTP: `public/_headers` listo para Cloudflare/Netlify; GitHub Pages **no** emite cabeceras (anti-clickjacking imposible ahí, documentado en SECURITY.md).

## Decisiones registradas
`DECISIONS.md` — tabla numerada (1..44). Leer antes de cambios de diseño. La #44 registra que **TypeScript 7 está bloqueado por `typescript-eslint`** (el código typechequea en TS7 con 0 errores, pero eslint falla en runtime; esperar typescript-eslint#10940).

## Lecciones (evitar repetir errores)
- **El deploy de Pages solo se prueba en producción.** Un push a `main` ejecuta `pages.yml` (build/deploy); el CI de PR NO valida el deploy real. Antes de dar por bueno algo que toque build/SW/Pages, verificar contra `https://jorgesaurio.github.io/Pan/` o sirviendo `dist/` bajo `/Pan/`.
- `upload-pages-artifact` + `deploy-pages` DEBEN estar en jobs distintos.
- Cambios de CSP/zod: si aparece `eval`/`new Function` en Firefox, revisar `jitless`.
- E2E con firefox a veces falla por `NS_ERROR_CONNECTION_REFUSED` (flake de arranque del webServer) → re-ejecutar en aislado antes de asumir bug real.

## Estado al cierre (2026-12-17)
- `develop` al día con esta sesión; `main` todavía sin estos cambios (pendiente de promoción con aprobación). **Cero PRs e issues abiertos.** Solo ramas `main` y `develop`.
- Sesión previa mergeada: #7 (CI dedup), #10 (headers), #11 (presenter), #13→#20 (data-driven + GameController), #14 (deps), #15 (PWA), #8 (spike TS7).
- Esta sesión: #27/#28 (PR #34), #30/#31/#32 (PR #35), #29 (PR #36) → todo en `develop`.
- Pendiente: promover `develop → main` cuando el usuario lo pida (dispara Deploy a Pages); subir TS7 cuando typescript-eslint lo soporte; migrar hosting para `_headers`.


## Sesión 2026-12-17 (interacciones mouse + HUD) — HECHO
Las 6 tareas se implementaron y mergearon a `develop` (issues #27–#32 cerradas):

| Issue | PR | Qué |
|---|---|---|
| **#27** | #34 | Click en perrito → ladrido **controlado** (máx 4 seguidos, pausa entre ladridos, descanso; no forzable, respeta energía) |
| **#28** | #34 | Click en cama/agua/comida → `sleep`/`water`/`feed` (hit-testing en casa) |
| **#29** | #36 | Necesidades **pipí/popó** (`bladder`/`bowels`) + acción `relieve` (tecla 9/botón) + aviso al bajar |
| **#30** | #35 | Avisos como **toast a la izquierda**; al desvanecerse se archivan en `#log` inferior |
| **#31** | #35 | Barra de necesidades del **mismo ancho** que el canvas |
| **#32** | #35 | Botones de acción **más compactos** (≥44px) bajo canvas + barra |

**Nuevo:** `src/app/hit-test.ts` (hit-testing puro: perro→`bark`, objeto de casa→acción). Click en canvas en `main.ts` (`onCanvasClick`).
**Ladrido:** `BARK` en `config/balance.ts` + `bark()` en `core/dogs-ai.ts`; estado por perro `barksInRow/barkCooldown/barkIdle` (defaults en save).
**Necesidades fisiológicas:** alto = cómoda; decay en `step`; `relieve` (+8 pts si a tiempo); `MAIN_NEED_KEYS` para que felicidad/bono ejemplar no se inflen; save con defaults + migración.
**HUD:** `.stage` = canvas + `.needs-bar` + `.actions` (mismo ancho); `.hud` lateral solo "Quién cuida"; `.toasts` fijo a la izquierda.

Tests al cierre: **137 unit**, **81 E2E** (3 motores, axe OK), cobertura ≥85% en core+persistence.
