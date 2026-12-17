# Pan y su manada 🐶❤️

![version](https://img.shields.io/github/v/tag/JorgeSaurio/Pan?label=version&color=a8430b)

*"Pan and her pack"*: a 2D browser game about **responsible pet care**. The game itself is in Spanish.

The main character is Pan, a real tricolor dog drawn in code from her photos. Three people look after her. At the park she meets Toby, Luna and Coco; at the beach, Coral and Marea; and in the doggy paradise, Copito and Canela.

> Designed in alignment with ISO/IEC 25010, ISO/IEC 27001/27002, OWASP, WCAG 2.2 AA (ISO/IEC 40500), ISO 21801-1 and ISO/IEC/IEEE 29119. It is **not certified** by any body. See [ACCESSIBILITY-CONFORMANCE.md](ACCESSIBILITY-CONFORMANCE.md) for the WCAG 2.2 A/AA report (axe-core: 0 violations).

## Play online
**https://jorgesaurio.github.io/Pan/** (deployed automatically from `main` with GitHub Actions).

## Requirements
Node.js 20 or later.

## Usage
```bash
npm install
npm run dev          # development server at http://localhost:5173
npm run build        # static files in dist/
npm run preview      # serves the build (with the CSP active) at http://localhost:4173
```

## Quality checks
```bash
npm run lint
npm run typecheck
npm run test:coverage      # Vitest, 85% threshold on src/core and src/persistence
npx playwright install     # all three engines (chromium, firefox, webkit)
npm run test:e2e           # Playwright against the production build (includes axe-core scans and an offline/PWA test)
npm audit
```

> **Windows:** run these commands from a path whose drive letter is uppercase (`C:\...`). With a lowercase `c:\...`, Vitest loads two copies of itself and every suite fails with `Cannot read properties of undefined (reading 'config')`.

## Controls
| Key | Action |
|---|---|
| `1`–`5` | Feed, water, walk, play, sleep |
| `6` | Greet the nearest dog |
| `7` | Go to the park / back home |
| `H` | Switch caregiver |
| Arrows / `WASD` | Move Pan |
| `P` / `Esc` | Pause |
| `M` | Mute |

Every action also has a large on-screen button (at least 44 px) for mouse and touch. **Tomar foto** (top-right) and **Descargar diploma** both open a **preview** first: you decide whether to download, so a stray tap never drops a file into your Downloads by accident.

## Progresión y escenarios
- **Premios (tecla 8):** un snack da +15 puntos y un poco de cariño, pero **nunca supera el 10 % de la comida diaria** de Pan (cupo que se reinicia cada día de juego). Los premios son un gusto, no su comida.
- **Escenarios desbloqueables:** además de la **casa** y el **parque**, al llegar a **150 puntos** se abre la **playa** (Coral y Marea) y a los **250** el **paraíso perruno** (Copito y Canela: pradera con huesitos, premios y amor). El botón de viajar (**7**) recorre en círculo los escenarios que ya tengas desbloqueados; cada uno tiene su propia manada.

## Offline / PWA
The production build registers a service worker (`sw.js`, generated at build time by `vite.config.ts`) that caches the app shell and the hashed assets on first visit. After that the game opens and is fully playable **without a network connection**. The build CSP allows it via `worker-src 'self'`; `script-src`/`style-src` stay `'self'` (no `unsafe-*`). The service worker is production-only (the dev server is untouched).

## Project structure
```
src/core         pure, deterministic game logic (no DOM), unit-tested
src/config       balance.ts: all tuning constants
src/render       canvas drawing: Pan, dogs, people, scenes and effects
src/ui           accessible HTML HUD and dialogs
src/input        keyboard
src/audio        sounds synthesized with Web Audio
src/persistence  saves validated with Zod and a SHA-256 checksum
tests/unit       Vitest
tests/e2e        Playwright
```

See also [DECISIONS.md](DECISIONS.md), [SECURITY.md](SECURITY.md), [ACCESSIBILITY.md](ACCESSIBILITY.md), [ACCESSIBILITY-CONFORMANCE.md](ACCESSIBILITY-CONFORMANCE.md) and [CREDITS.md](CREDITS.md).

*This game is not a substitute for advice from a veterinarian.*
