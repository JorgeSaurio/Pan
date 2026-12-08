# Design decisions

Where the original brief was ambiguous or contradictory, we chose the simplest, safest option.

| # | Topic | Decision | Reason |
|---|---|---|---|
| 1 | Pan's look | Large **upright** ears, a black head with tan eyebrows and cheeks, a white body with grey ticking, a black patch at the base of the tail, a red harness and a beaded collar. | That is how Pan looks in her photos; the brief said "floppy ears". Her ears only fold back when she is sad or asleep. |
| 2 | Real photos | The photos in `img/` are **not committed** and not shipped with the game. Pan is drawn with canvas shapes. | Privacy (the photos show the inside of a home), and the brief requires original graphics. |
| 3 | Switching caregiver | `H` key instead of `Tab`. | Capturing `Tab` breaks keyboard navigation (WCAG 2.1.2). |
| 4 | Action keys | `1`–`5` as in the brief, plus `6` (socialize) and `7` (change location). | There are more than 5 actions. |
| 5 | Energy bar | Renamed **Exercise** ("Ejercicio" in the game). It drops over time like the other bars (100 = good). | The inverted version ("rises when she doesn't run") clashed with the "all bars above 60" bonus. |
| 6 | Hunger | The bar measures **fullness** (100 = full). "Hungry" means the bar is below 70; "overfed" means above 90. | Matches the thresholds in the brief. |
| 7 | Actions she doesn't need | Feeding when she isn't hungry, or giving water when she isn't thirsty, **neither adds nor removes points**: it only shows a tip. Overfeeding does remove points. | Teaches without punishing too hard. |
| 8 | Sleeping when not tired | If rest is 85 or more, Pan won't sleep. Between 40 and 85 she sleeps, but earns no points. | Prevents point farming. |
| 9 | Waking her up | Any care action during a nap wakes her (−3) and is **not** carried out. Switching caregiver doesn't wake her. | Rule from the brief, made clearer. |
| 10 | Walks | Points and effects are applied **when the walk ends**. With Tomás, a walk lasts 12 s instead of 8 and restores more. | The brief says "the walk is completed". |
| 11 | Other dogs | Toby accepts everything while he has energy. Luna needs trust: greet her twice before playing and 4 times before running. Coco never runs. Each dog waits 4 s between interactions. | Personalities from the brief. A refusal gives a tip, never a penalty. |
| 12 | Bond and licks | Pan gives a lick when the bond crosses 15, 35, 60 and 85. At a bond of 100, one lick every 8 care actions. | Visible, finite progression. |
| 13 | CSP | Injected **only in the production build** (Vite plugin). | Vite's dev server needs inline styles and a WebSocket. The E2E tests run against the build, with the CSP active. |
| 14 | Time away | No wall clock: time only advances with frames. Delta time is capped at 0.1 s and the game pauses automatically when the tab is hidden. | Pan never suffers from the player's absence. |
| 15 | Names | The player can't type names anywhere. | Removes an input vector entirely. |
| 16 | People | Neutral designs (no gender cues) and a range of skin tones. The names from the brief are kept. | Explicit request: people are interchangeable in shape, gender and ethnicity. |
| 17 | Slow speed | Multiplies delta time by 0.5. | Simple, and doesn't change the balance. |
