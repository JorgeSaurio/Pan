# Accessibility

Designed in alignment with WCAG 2.x level AA (ISO/IEC 40500) and ISO 9241-110/210. No external audit has been done.

- **Fully keyboard-playable:** every action has a key and a button, with a visible focus outline (3 px). `Tab` is never captured. Game keys are ignored inside form controls and dialogs.
- **Menus and HUD in HTML**, not only on the canvas. The bars use `role="progressbar"` with an `aria-valuetext` such as "55 de 100, medio" ("55 of 100, medium"), and an `aria-live="polite"` region announces notices and tips.
- **Never color alone:** each bar has an icon, a name, a number, a striped pattern and a ⚠ symbol when low. The active caregiver wears a star as well as a color, and objects in the scene have text labels.
- **Contrast** of at least 4.5:1 for text (dark brown on cream; the primary button is #a8430b with white text), plus a high-contrast mode.
- **Options:** separate music and sound-effect volumes, mute all (`M`), slow speed, reduced motion (on by default when `prefers-reduced-motion` is set) and three text sizes. Changes apply immediately and can be undone.
- **No flashing:** stars twinkle at under 1 Hz.
- **Touch targets** of at least 44×44 px.
- **Automatic pause** when the tab is hidden; time doesn't pass while paused.

## Still to check by hand
- Testing with screen readers (NVDA, VoiceOver).
- Real Safari (the E2E tests only cover Chromium).
