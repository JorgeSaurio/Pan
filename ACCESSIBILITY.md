# Accessibility

Designed in alignment with WCAG 2.2 level AA (ISO/IEC 40500), ISO 9241-110/210 and ISO 21801-1 (cognitive accessibility). No external audit has been done.

**Automated check:** every view is scanned with axe-core (`@axe-core/playwright`, tags `wcag2a…wcag22aa`) in `tests/e2e/a11y.spec.ts`; the current build reports **0 violations**. See [ACCESSIBILITY-CONFORMANCE.md](ACCESSIBILITY-CONFORMANCE.md) for the WCAG 2.2 A/AA criterion-by-criterion report (VPAT/ACR format).

- **Fully keyboard-playable:** every action has a key and a button, with a visible focus outline (3 px). `Tab` is never captured. Game keys are ignored inside form controls and dialogs.
- **Menus and HUD in HTML**, not only on the canvas. The bars use `role="progressbar"` with an `aria-valuetext` such as "55 de 100, medio" ("55 of 100, medium"), and an `aria-live="polite"` region announces notices and tips.
- **Never color alone:** each bar has an icon, a name, a number, a striped pattern and a ⚠ symbol when low. The active caregiver wears a star as well as a color, and objects in the scene have text labels.
- **Contrast** of at least 4.5:1 for text (dark brown on cream; the primary button is #a8430b with white text), plus a high-contrast mode.
- **Options:** separate music and sound-effect volumes, mute all (`M`), slow speed, reduced motion (on by default when `prefers-reduced-motion` is set) and three text sizes. Changes apply immediately and can be undone.
- **No flashing:** stars twinkle at under 1 Hz.
- **Touch targets** of at least 44×44 px.
- **Automatic pause** when the tab is hidden; time doesn't pass while paused.

## Still to check by hand
- Testing with screen readers (NVDA, VoiceOver). Automated axe scans pass, but a recorded manual pass is still pending (see ACCESSIBILITY-CONFORMANCE.md).
- Real Safari (the E2E tests only cover Chromium locally; CI runs Chromium, Firefox and WebKit).
