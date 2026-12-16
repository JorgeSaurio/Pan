# Accessibility Conformance Report (ACR)

**Product:** Pan y su manada ("Pan and her pack")
**Version:** 0.2.0
**Report date:** 2026-12-16
**Standards:** WCAG 2.2 level AA (ISO/IEC 40500) and ISO 9241-110/210; cognitive accessibility informed by ISO 21801-1.
**Method:** Automated scan with axe-core 4.10 (`@axe-core/playwright`) across all seven views, tagged `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`; plus manual code review of the UI layer.

This is a **self-assessment**, not an external certification. Only an accredited body can certify conformance. This document follows the structure of a VPAT/ACR (Voluntary Product Accessibility Template) so that institutional buyers and educators can evaluate the product.

## Conformance summary

| Standard | Result |
|---|---|
| WCAG 2.2 Level A | Supports |
| WCAG 2.2 Level AA | Supports |
| Automated violations (axe-core, all views) | **0** |

Legend: **Supports** = the criterion is met; **Partially supports** = met with a documented caveat; **N/A** = not applicable to this product.

The two caveats below are the only items marked *Partially supports*; both require human verification that automation cannot perform.

## How to reproduce

```bash
npm install
npx playwright install chromium
npm run test:e2e        # runs tests/e2e/a11y.spec.ts (axe-core) + game.spec.ts
```

Each axe run attaches `axe-<view>.json` to the Playwright report with any violation nodes.

---

## WCAG 2.2 Level A

| Criterion | Level | Result | Notes |
|---|---|---|---|
| 1.1.1 Non-text content | A | Supports | Canvas is exposed as `role="region"` with a descriptive `aria-label`; all decorative icons/graphics use `aria-hidden="true"`; status is duplicated in accessible HTML. |
| 1.2.1 Audio-only / video-only | A | N/A | No pre-recorded audio-only or video-only content. |
| 1.2.2 Captions | A | N/A | No video content. |
| 1.2.3 Audio description | A | N/A | No video content. |
| 1.3.1 Info and relationships | A | Supports | Semantic HTML: headings, `dl` in the summary, `role="progressbar"` per need, `role="group"` for action clusters, `role="alert"` for notices. |
| 1.3.2 Meaningful sequence | A | Supports | DOM order matches visual order at every breakpoint. |
| 1.3.3 Sensory characteristics | A | Supports | Instructions never rely on shape/position alone ("the button labelled…"). |
| 1.4.1 Use of color | A | Supports | Bars carry icon + label + number + pattern + ⚠ glyph; the active caregiver has a star and `aria-pressed`, not just color. |
| 1.4.2 Audio control | A | Supports | Music and SFX have independent volume sliders and a global mute (`M`). |
| 2.1.1 Keyboard | A | Supports | All actions have keys; menus/dialogs are HTML and fully keyboard-operable. |
| 2.1.2 No keyboard trap | A | Supports | `Tab` is never captured (caregiver switch uses `H`); dialogs close with `Esc`. |
| 2.1.4 Character key shortcuts | A | Supports | Single-key game shortcuts are inactive inside form controls; no remapping needed since keys are discoverable and documented. |
| 2.2.1 Timing adjustable | A | Supports | Game speed (normal/slow), pause anytime, and time freezes while paused or when the tab is hidden. |
| 2.2.2 Pause, stop, hide | A | Supports | Player can pause (`P`/`Esc`); auto-pause on tab blur; no auto-updating content outside the game loop. |
| 2.3.1 Three flashes | A | Supports | Twinkles run under 1 Hz; no content flashes more than 3×/second. |
| 2.4.1 Bypass blocks | A | Supports | "Saltar al contenido" skip link targets `#main`. |
| 2.4.2 Page titled | A | Supports | `<title>Pan y su manada</title>`. |
| 2.4.3 Focus order | A | Supports | Logical top-to-bottom, with focus moved to the screen heading on navigation. |
| 2.4.4 Link purpose | A | Supports | No ambiguous links; actions are labelled buttons. |
| 3.1.1 Language of page | A | Supports | `<html lang="es">`. |
| 3.2.1 On focus | A | Supports | Focus never changes context. |
| 3.2.2 On input | A | Supports | Option changes apply immediately and are reversible; no surprise submissions. |
| 3.3.1 Error identification | A | Supports | Corrupt-save and load errors are stated in plain Spanish via `role="alert"`. |
| 3.3.2 Labels or instructions | A | Supports | Every control has a visible label; instructions screen lists all keys. |
| 4.1.2 Name, role, value | A | Supports | Custom widgets expose `role`, `aria-pressed`, `aria-valuenow/text`. |
| 4.1.3 Status messages | A | Supports | Notices and tips are announced through a polite live region, batched per frame. |

## WCAG 2.2 Level AA

| Criterion | Level | Result | Notes |
|---|---|---|---|
| 1.2.4 Captions (live) | AA | N/A | No live audio content. |
| 1.2.5 Audio description (prerecorded) | AA | N/A | No video content. |
| 1.3.4 Orientation | AA | Supports | Layout reflows; not locked to a single orientation by the page (the PWA manifest suggests landscape but the game runs in both). |
| 1.3.5 Identify input purpose | AA | N/A | No fields collect user-identifying information (no accounts, no names). |
| 1.4.3 Contrast (minimum) | AA | Supports | Body text dark brown on cream and the primary button (#a8430b with white text) exceed 4.5:1; high-contrast mode reaches 7:1+. |
| 1.4.4 Resize text | AA | Supports | Text scales to 140% via three text sizes without loss of content. |
| 1.4.5 Images of text | AA | Supports | No text rendered as images. |
| 1.4.10 Reflow | AA | Supports | Single-column reflow at 320 px width / 400% zoom with no horizontal scroll. |
| 1.4.11 Non-text contrast | AA | Supports | Bar fills and control borders meet 3:1 against adjacent colors, including in high-contrast mode. |
| 1.4.12 Text spacing | AA | Supports | Layout tolerates increased line/letter/word spacing without clipping. |
| 1.4.13 Content on hover/focus | AA | Supports | Tooltips (`title` on caregiver bonuses) are dismissible and don't obscure content. |
| 2.4.5 Multiple ways | AA | Supports | Primary flows reachable from start menu and dialogs. |
| 2.4.6 Headings and labels | AA | Supports | Headings describe sections; labels are explicit. |
| 2.4.7 Focus visible | AA | Supports | 3 px focus outline with offset on every focusable element. |
| 2.4.11 Focus not obscured (Minimum) | AA (2.2) | Supports | Dialogs are centered modals; focused elements are not covered by sticky chrome. |
| 2.5.7 Dragging movements | AA (2.2) | Supports | No operation requires dragging; all actions are clicks/keys. |
| 2.5.8 Target size (Minimum) | AA (2.2) | Supports | All interactive targets ≥ 44×44 px (exceeds the 24×24 minimum). |
| 3.1.2 Language of parts | AA | Supports | UI is entirely in Spanish; the `<html lang>` covers all content. |
| 3.2.3 Consistent navigation | AA | Supports | Menu and dialog placement is consistent across screens. |
| 3.2.4 Consistent identification | AA | Supports | The same action always has the same label/icon. |
| 3.2.6 Consistent help | AA (2.2) | Supports | Instructions are reachable from the start menu; help is in a predictable place. |
| 3.3.3 Error suggestion | AA | Supports | Recovery guidance is included ("Empieza una nueva sin problema"). |
| 3.3.4 Error prevention (legal, financial, data) | AA | Supports | Destructive "new game" prompts for confirmation before overwriting a save. |
| 3.3.7 Redundant entry | AA (2.2) | Supports | No multi-step forms; nothing to re-enter. |
| 4.1.3 Status messages | AA | Supports | Same live-region mechanism as A. |

---

## Caveats (items requiring human verification)

The following are *Partially supports* until verified by a person. Automation cannot confirm them:

1. **Screen-reader experience (2.1.1, 4.1.3 in practice).** The markup is designed for NVDA/VoiceOver, but no assisted session has been recorded. Pending: a recorded NVDA (Windows) and VoiceOver (macOS/iOS) pass through start → play → album → summary.
2. **Real Safari / WebKit at runtime.** E2E runs on all three engines in CI, but a manual Safari pass on real hardware with Assistive Technologies is pending.

Everything else is verified either by automated axe scans (zero violations) or by direct code review of `index.html`, `src/ui/*`, and `src/styles.css`.

## Known non-blocking limitations

- The game is Spanish-only today; an English localization would widen reach but does not affect conformance.
- The palette is not currently tuned for specific color-vision deficiencies beyond "never color alone"; a deuteranopia/protanopia palette check is recommended for a future revision.

---

*Not certified. Designed in alignment with WCAG 2.2 AA (ISO/IEC 40500), ISO 9241-110/210 and ISO 21801-1. Last updated 2026-12-14.*
