# Pan y su manada 🐶❤️

Juego 2D para el navegador sobre el **cuidado responsable de los animales**. La protagonista es Pan, una perrita tricolor real que se dibujó por código a partir de sus fotos. La cuidan tres personas y en el parque se encuentra con Toby, Luna y Coco.

> Diseñado en alineación con ISO/IEC 25010, ISO/IEC 27001/27002, OWASP, WCAG 2.x AA (ISO/IEC 40500) e ISO/IEC/IEEE 29119. **No está certificado** por ningún organismo.

## Requisitos
Node.js 20 o superior.

## Uso
```bash
npm install
npm run dev          # desarrollo en http://localhost:5173
npm run build        # genera archivos estáticos en dist/
npm run preview      # sirve el build (con la CSP activa) en http://localhost:4173
```

## Calidad
```bash
npm run lint
npm run typecheck
npm run test:coverage      # Vitest, umbral de 85 % en src/core y src/persistence
npx playwright install chromium
npm run test:e2e           # Playwright contra el build
npm audit
```

> **Windows:** ejecuta los comandos desde una ruta con la letra de unidad en mayúscula (`C:\...`). Si usas `c:\...` en minúscula, Vitest carga dos copias de sí mismo y todas las suites fallan con `Cannot read properties of undefined (reading 'config')`.

## Controles
| Tecla | Acción |
|---|---|
| `1`–`5` | Comer, agua, pasear, jugar, dormir |
| `6` | Saludar al perrito más cercano |
| `7` | Ir al parque / volver a casa |
| `H` | Cambiar de persona que cuida |
| Flechas / `WASD` | Mover a Pan |
| `P` / `Esc` | Pausa |
| `M` | Silenciar |

Todo también está disponible con botones grandes (de al menos 44 px) para ratón y pantalla táctil.

## Estructura
```
src/core         lógica pura y determinista (sin DOM), con pruebas
src/config       balance.ts: todas las constantes
src/render       canvas: Pan, perritos, humanos, escenarios y efectos
src/ui           HUD y diálogos accesibles en HTML
src/input        teclado
src/audio        sonidos sintetizados con Web Audio
src/persistence  guardado validado con Zod y checksum SHA-256
tests/unit       Vitest
tests/e2e        Playwright
```

Más detalles en [DECISIONES.md](DECISIONES.md), [SECURITY.md](SECURITY.md), [ACCESIBILIDAD.md](ACCESIBILIDAD.md) y [CREDITOS.md](CREDITOS.md).

*Este juego no reemplaza el consejo de un médico veterinario.*
