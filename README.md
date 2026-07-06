# 🪐 Space Clicker

An incremental clicker game for the browser: mine stardust, build an automated fleet, unlock 27 achievements and reach **1,000,000**. Reaching the goal takes an active player **~22 minutes** — and that number is enforced by a simulation test in CI, not by hope.

Built with **React 19 + TypeScript (strict) + Tailwind CSS v4 + Vite**, tested with **Vitest**, validated with **Zod**, deployed as static assets on **Cloudflare Workers**. Runtime dependencies: `react`, `react-dom`, `zod` — nothing else. No state library, no i18n library, no audio assets.

> 🎮 **Play it:** [space-clicker.dyorch.com](https://space-clicker.dyorch.com) · Built by [dyorch.com](https://dyorch.com)

## Features

- **Core loop** — click the planet for stardust, buy 7 tiers of auto-generators and 7 one-time click upgrades with exponential cost scaling (`ceil(base × 1.15^owned)`), win at 1M lifetime earnings.
- **27 data-driven achievements** — typed predicates over game state, progress bars, unlock toasts, and 4 secret ones (play at 3 AM, idle like a monk, …).
- **Offline earnings** — passive production accrues while you're away (capped at 8h), with a "welcome back" summary on return. Tab-throttled gaps go through the same code path.
- **Versioned saves** — localStorage saves validated with Zod, an explicit migration chain for future format changes, corrupt-save backup (never data loss), and export/import as a base64 code.
- **i18n** — English, Spanish and French from hand-rolled typed dictionaries. A missing translation key is a *compile error*, not a runtime surprise.
- **Sound** — click blips, purchase chimes and a victory fanfare, all synthesized with the Web Audio API. Zero audio files.
- **Accessible** — the planet is a real `<button>` (Space/Enter mine, key auto-repeat rejected), `aria-live` announcements for unlocks, native `<dialog>` modals, `prefers-reduced-motion` support, 44px touch targets.

## Architecture

The defining decision: **the game engine is pure TypeScript with zero React imports**. React is just one subscriber.

```
src/engine/               src/ui/
┌────────────────────┐    ┌──────────────────────┐
│ Game (fixed-step   │    │ React components     │
│ tick loop, actions,│───▶│ useGameSelector ──── │──▶ re-render only when
│ victory, autosave) │    │ (useSyncExternalStore)│    selected value changes
│                    │    └──────────────────────┘
│ typed Emitter ─────│───▶ audio / particles / toasts (no React involved)
└────────────────────┘
```

- **Fixed timestep** — game logic advances in 100ms ticks via an accumulator over `requestAnimationFrame`. Rendering never dictates simulation speed; a 6-hour hidden tab collapses into one capped offline grant instead of six hours of queued ticks.
- **Snapshot store** — the engine mutates its state freely and publishes an immutable snapshot at most once per animation frame (dirty flag). `useGameSelector(s => ...)` + `useSyncExternalStore` means the stardust counter re-renders at 10 Hz while the rest of the tree only re-renders when *its* selected value changes — a shop row wakes up when its affordability flips, not on every tick.
- **Typed events** — `click`, `purchase`, `achievementUnlocked`, `victory`, `offlineEarnings`, `saveError`… Audio and the particle canvas subscribe to the engine directly and never touch React state.
- **Injectable clock & storage** — `new Game({ now, storage })` makes every test deterministic without mocking globals. The 3 AM secret achievement is unit-tested by injecting 3 AM.

## Game balance — enforced by CI

The pacing contract lives in [`balance.sim.test.ts`](src/engine/balance.sim.test.ts): a bot plays the **real `Game` class** (real ticks, real purchases, real victory detection) clicking at a human rate, scoring every candidate purchase by

```
score = time-to-afford + payback = max(0, (cost − bank) / income) + cost / ΔSPS
```

which — unlike naive greedy — knows how to *save up* for big-ticket generators. The test asserts victory lands in the 15–35 minute window at 4.0/4.5/5.0 clicks/sec, that the first purchase happens within 30 seconds, that no purchase gap in the first 10 minutes exceeds 90 seconds, and that passive production (not raw clicking) is what wins the game. Current sim results:

| Clicks/sec | Victory at | Peak passive production |
|---|---|---|
| 4.0 | 22.7 min | 3,010/s |
| 4.5 | 22.2 min | 3,010/s |
| 5.0 | 21.8 min | 3,010/s |

If a content tweak ever breaks the pacing, the build goes red. The catalog itself:

| Generator | Cost | Production | Upgrade | Cost | Effect |
|---|---|---|---|---|---|
| 🛸 Mining Drone | 15 | 0.5/s | 🧤 Reinforced Glove | 100 | ×2 clicks |
| 🔆 Solar Array | 120 | 2/s | ⛏️ Plasma Pickaxe | 600 | ×2 |
| ⛏️ Asteroid Rig | 1,100 | 10/s | ⚙️ Gravitic Drill | 3,500 | ×2 |
| 🌗 Lunar Base | 7,500 | 45/s | 🔦 Ion Beam Focuser | 20,000 | ×2.5 |
| 🛰️ Orbital Station | 50,000 | 240/s | ⚛️ Quantum Excavator | 90,000 | ×2.5 |
| ☀️ Dyson Swarm | 350,000 | 1,300/s | 🕳️ Singularity Scoop | 400,000 | ×3 |
| 🌀 Wormhole Extractor | 2,200,000 | 6,500/s | 🌟 Starforged Gauntlet | 1,500,000 | ×3 |

The production/cost ratio strictly decreases down the list (Cookie Clicker-style) so compound growth slows enough to stretch the run; the last tier of each column is post-victory chase content.

## Save format & migrations

Saves are versioned JSON validated with Zod on every load:

```
JSON.parse → peek version → run MIGRATIONS chain → schema.safeParse → hydrate
```

- Hydration **filters unknown ids** against the current catalogs, so renaming content can't brick a save.
- Any failure at any stage copies the raw string to a backup key, notifies the player, and starts fresh — corrupt data is never silently deleted.
- Export/import reuses the exact same pipeline on a `SC1.`-prefixed base64 string.
- Bumping the format = increment `SAVE_VERSION`, add one `{ from, migrate }` entry, done.

## i18n without a library

`en.ts` is the source of truth; its keys define the `TranslationKey` type. `es.ts` and `fr.ts` are declared as `Record<TranslationKey, string>`, so **`npm run typecheck` is the completeness test** — delete a key from the Spanish dictionary and the build fails. A runtime test only checks what types can't: that `{placeholder}` tokens match across locales. Numbers are formatted per locale with memoized `Intl.NumberFormat`.

## Testing

82 tests across 9 suites, all pure Node (no jsdom — the engine has no DOM):

- **economy** — cost tables, bulk pricing exactness, `maxAffordable` as the inverse of `bulkCost`
- **game** — click/buy/victory-fires-once semantics, autosave, offline grants (normal/capped/silent/corrupt), export-import roundtrips, reset keeping settings
- **achievements** — unlock logic, click-burst window, time-of-day injection, no re-unlocks, and a regression test for the "zen-master gifted on load" bug
- **save** — corrupt/foreign/future saves, migration chains, unknown-id filtering, backup-on-corruption
- **balance simulation** — the pacing contract described above

```bash
npm run typecheck   # strict TS build (also validates i18n completeness)
npm test            # vitest run
npm run dev         # local dev server
npm run build       # production bundle → dist/
```

## Deploying to Cloudflare Workers

The game ships as an **assets-only Worker** — no server code, no bindings, static files on the edge ([`wrangler.jsonc`](wrangler.jsonc)):

```bash
npx wrangler login   # once
npm run deploy       # build + wrangler deploy
```

The config declares `space-clicker.dyorch.com` as a [Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), so the first deploy provisions the DNS record and TLS certificate automatically — no dashboard steps.

## Project structure

```
src/
├── engine/            # pure TS — zero React imports
│   ├── game.ts        # tick loop, actions, victory, autosave
│   ├── economy.ts     # cost/production math (always derived, never stored)
│   ├── store.ts       # snapshot cache for useSyncExternalStore
│   ├── events.ts      # ~30-line typed emitter
│   ├── achievements.ts, offline.ts
│   ├── content/       # generators, upgrades, achievement definitions (data)
│   └── save/          # Zod schema, migrations, storage, export/import
├── ui/                # React — subscribes via selector hooks
│   ├── hooks/         # useGameSelector, useGameEvent, useReducedMotion
│   └── components/    # Planet, Hud, Shop, Achievements, modals, canvases
├── i18n/              # typed dictionaries: en (source of truth), es, fr
└── audio/sfx.ts       # Web Audio synth, wired to engine events
```

## License

[MIT](LICENSE) — © 2026 Deyvidyorch Sánchez · [dyorch.com](https://dyorch.com)
