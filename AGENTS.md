# Manic Minute

Phone-first (portrait) web app for a talk-for-60-seconds party game. Next.js 16 App Router, React 19, TypeScript, pnpm. Deployed on Vercel. No backend, accounts, analytics, or env vars.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Files

- Screens: `src/components/Game.tsx` renders one screen at a time from a `useReducer`.
- Game state, actions, deck shuffle, localStorage save/load: `src/game/state.ts` (key `manic-minute:v1`).
- Timer: `src/game/useCountdown.ts` measures against a deadline, not frames.
- Tap guards: `src/game/useTapGuard.ts`.
- Sound: `src/game/sound.ts` (Web Audio).
- Cards: `src/data/cards.json`, one `["Topic A", "Topic B"]` pair per line.
- Styles: `src/styles/themes.css` holds every color, font, and shadow token. `src/styles/base.css` reads only those tokens.

Read the file for the area you change. A full repo read is not needed first.

## Rules and reasons

- Saved data: `load()` in `state.ts` validates every saved field so old or bad data does not crash the app. Keep that check when you change the saved shape, because existing players have data in localStorage.
- Card count: a change in the number of cards reshuffles saved decks automatically. Expect this when you add or remove pairs.
- Tap guards: `useTapGuard.ts` ignores taps for a few hundred ms after a screen swaps under players' fingers (Start to timer, bell to Resume/Skip, buzzer to award grid). Removing or shortening them brings back double-tap bugs (skipped cards, wrong points). Change them only with a phone test that shows the bug does not return.
- Audio: call `unlockAudio()` inside a tap handler. iOS starts or revives audio only on a user gesture.
- Timer: `TimerScreen` pauses on `visibilitychange`. Keep timing based on the deadline so pauses and backgrounded tabs do not drift.
- Styling: plain CSS, no Tailwind. Put new colors, fonts, and shadows in `themes.css`, and have `base.css` read them from there, so the theme can change in one place.
- Cards: topics are 1-4 words and original, not copied from the commercial game.
- Accessibility is out of scope by the owner's choice, and the Biome a11y rules are off. Add a11y changes only when asked.
- Copy: UI and docs text is plain and literal, with no marketing tone or filler.

## Approvals

Routine, no approval needed:
- Editing files under `src/`, including adding or fixing card pairs.
- Running `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm build` and `pnpm check`.

Ask before doing these:
- Adding a dependency, a backend, accounts, analytics, or env vars.
- Changing the saved shape in `state.ts` or the storage key `manic-minute:v1`. This affects existing players' saved data.
- Changing or removing tap guards, or changing the timer's pause behavior.
- Deleting files, or pushing to `main`, which Vercel deploys.

## Commands

- `pnpm format`: Biome formatting.
- `pnpm lint`: ESLint, Biome, and knip.
- `pnpm typecheck`: `next typegen && tsc --noEmit`. Plain `tsc` fails on a fresh clone until route types are generated.
- `pnpm check`: lint, typecheck, then build. GitHub Actions runs this on every push and PR.
