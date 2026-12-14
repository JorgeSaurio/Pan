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
| 8 | Sleeping when not tired | If rest is 85 or more, Pan won't sleep. Between 40 and 85 she sleeps, but earns no points. Points, the nap count and the bond are credited **only when the nap is completed**. | Prevents point farming (sleep, wake, repeat). |
| 9 | Waking her up | Any care action during a nap wakes her (−3), credits nothing, and is **not** carried out. Switching caregiver doesn't wake her. | Rule from the brief, made clearer. |
| 10 | Walks | Points and effects are applied **when the walk ends**. With Tomás, a walk lasts 12 s instead of 8 and restores more. | The brief says "the walk is completed". |
| 11 | Other dogs | Toby accepts everything while he has energy. Luna needs trust: greet her twice before playing and 4 times before running. Coco never runs. Each dog waits 4 s between interactions. | Personalities from the brief. A refusal gives a tip, never a penalty. |
| 12 | Bond and licks | Pan gives a lick when the bond crosses 15, 35, 60 and 85. At a bond of 100, one lick every 8 care actions. | Visible, finite progression. |
| 13 | CSP | Injected **only in the production build** (Vite plugin). | Vite's dev server needs inline styles and a WebSocket. The E2E tests run against the build, with the CSP active. |
| 14 | Time away | No wall clock: time only advances with frames. Delta time is capped at 0.1 s and the game pauses automatically when the tab is hidden. | Pan never suffers from the player's absence. |
| 15 | Names | The player can't type names anywhere. | Removes an input vector entirely. |
| 16 | People | Neutral designs (no gender cues) and a range of skin tones. The names from the brief are kept. | Explicit request: people are interchangeable in shape, gender and ethnicity. |
| 17 | Slow speed | Multiplies delta time by 0.5. | Simple, and doesn't change the balance. |
| 18 | Socializing points | Socializing with the same dog earns points at most once every 45 s. In between, the interaction still happens (and still cheers Pan up), but a message explains it doesn't add points. The dog panel shows energy, rest time, Luna's trust and when each dog will give points again. | Greeting the three dogs in rotation used to beat every other strategy (about 200 points a minute) and contradicted the game's message. |
| 19 | Who gets the credit | Each activity remembers who started it (`pan.by`); when it ends, stats, bond and the Tomás bonus go to that person, even if the player switched caregiver halfway. | Switching mid-walk used to move the credit to someone else. |
| 20 | Rejected actions | Actions are validated **before** Pan moves or the scene changes. A refused action leaves everything as it was. Key `6` takes Pan to the park only if the dog accepts. | A refused action used to teleport Pan silently. |
| 21 | Save format | New fields have defaults in the Zod schema, so older saves keep loading without bumping the schema version. | Backwards compatible. |
| 22 | New game | If a saved game exists, "Nueva partida" asks for confirmation first. | Prevents losing progress by accident. |
| 23 | Screen-reader announcements | Messages produced by one action or frame are announced together instead of overwriting each other. | Screen readers used to read only the last message. |
| 24 | Walk and play points | Walking only earns points when the walk bar is below 70, and playing only when exercise is below 70 (like food and water). Otherwise the activity still happens, but it gives no points and doesn't count for the bond or stats, and a tip explains why. | A player could neglect food and water and still score almost as much as an attentive one. A balance simulation test now checks that attentive care scores well over twice a neglectful strategy. |
| 25 | Key 6 from home | From home (where the dogs aren't visible), key `6` picks a dog that is willing and currently gives points, rather than the one "nearest" to Pan's position inside the house. | The old choice looked random. |
| 26 | Old saves mid-activity | A save from before the `pan.by` field that was made during an activity loads with Pan idle. | The old code credited naps and bond when an activity started; finishing it again would count it twice. |
| 27 | Session points in the summary | "Puntos de esta sesión" is `max(0, score − scoreAtStart)`: it never goes negative even if penalties outweigh gains. | The player only sees a friendly progress figure; the total score is the source of truth. |
| 28 | Randomness | The only randomness is the new-game seed (`newSeed()`: `crypto.getRandomValues`, falling back to `Math.random`). The end-of-session tip is derived from the session's own RNG stream, not a separate `Math.random()`. | Keeps a single, swappable source of randomness so a session can be reproduced/mocked in tests. |
| 29 | Accessibility audit | axe-core (`@axe-core/playwright`) scans all seven views in `tests/e2e/a11y.spec.ts` with WCAG 2.0/2.1/2.2 A+AA tags, and fails the build on any violation. A written VPAT/ACR lives in `ACCESSIBILITY-CONFORMANCE.md`, upgrading the claim from WCAG 2.x to 2.2 AA. | The previous docs claimed WCAG alignment with no automated proof; automation was the cheapest, highest-credibility gap to close. Manual screen-reader and real-Safari passes remain documented as caveats. |
