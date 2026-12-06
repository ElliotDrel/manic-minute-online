# Manic Minute

A phone web app for the [Manic Minute](https://www.amazon.com/SolidRoots-Manic-Minute-Game-Model/dp/B08XG8Q1L3) party game by Solid Roots. A player draws a card, picks one of its two topics, and talks about it for 60 seconds without hesitating, repeating themselves or going off topic. Anyone can tap the screen to ring the bell and challenge.

Play it at [manic-minute.elliotdrel.com](https://manic-minute.elliotdrel.com).

## Modes

- How to play walks new players through the rules step by step. It opens the first time someone taps Play and can be reopened from the home screen or the `?` button during a game.
- Play with timer: the speaker taps a topic, then Start. The timer fills the screen, and a tap anywhere rings the bell and pauses it. Resume continues from the time left. Tap the topic at the top to see the whole card.
- Just the cards deals cards without a timer, for groups using a physical one.
- The scoreboard is optional. After each minute, tap whoever was talking at the buzzer to give them a point.

## Groups and game history

Open **Groups & scores** on the home screen to choose a group, create one, or rename it. Each group keeps its own players, current scores, card order, and deck position. Switching groups preserves the game you leave. You can delete an unwanted group after confirmation when more than one group exists; download a backup first to keep its records. Switching during a round returns you to the home screen when you tap Done.

**Finish game & save scores** stores dated final scores in that group's **Game history**, then sets current scores to zero while keeping the players and deck progress. Award or skip a pending round before finishing the game. History contains final results, not a log of individual rounds. Open Game history to browse 10 games at a time with Newer and Older.

In **Backup & restore**, **Download backup** saves all groups, current games, and history as a JSON file. Import that file in another browser or device to add copies of its groups. Existing groups are never replaced; importing the same file again adds another copy with a numbered name. New or renamed groups also get a numbered name if it is already taken. Older saves with duplicate names are numbered automatically without changing their scores or history. The original single scoreboard migrates automatically to **My group**. Group saves use a separate storage key so an older app tab cannot overwrite them; the legacy save is left untouched.

Everything stays in the same browser profile and site address. Clearing site data removes local saves, private browsing may discard them, and there is no automatic device sync. Keep a downloaded backup for records you want to retain. On browsers or HTTP origins without Web Locks, automatic saving is unavailable; use HTTPS or localhost for local saves. If browser storage is blocked or full, the app shows a warning and you can still download a backup. Browser locks serialize saves across tabs. If another tab changes saved games, this tab stops saving to avoid overwriting them. Download a backup of any changes here before reloading.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm format     # Biome formatting
pnpm test       # saved-game regression tests
pnpm check      # ESLint, Biome, knip, typecheck and build (CI runs this)
```

## Edit the cards

Cards are in [`src/data/cards.json`](src/data/cards.json), one card per line with two topics, for example `["Hot tubs", "Mondays"],`. Keep topics to 1-4 words. Commit and redeploy to update the live site. Saved games reshuffle when the deck changes.

## Change the look

Colors, fonts and shadows are tokens in [`src/styles/themes.css`](src/styles/themes.css), and [`src/styles/base.css`](src/styles/base.css) reads only those tokens. The name and round length are in [`src/config.ts`](src/config.ts).

## Deploy to Vercel

Push the repo to GitHub and import it at [vercel.com/new](https://vercel.com/new). The default settings work and no environment variables are needed. Set `SITE_URL` in [`src/config.ts`](src/config.ts) to your domain so links, the sitemap and share previews point to it. On a phone, "Add to Home Screen" opens the app full screen.

## Privacy

Groups, player names, scores, dated final results and deck progress are stored in the browser's local storage. The app has no accounts, backend, analytics or API keys. Clearing site data resets saved progress.

## Contributing

Keep the game phone-first. Card changes go in `src/data/cards.json`, with original topics and two topics per card. Run `pnpm format` and `pnpm check` before opening a pull request.

## License and credits

The code and the topic deck are under the [MIT License](LICENSE). Icons are drawn in the app and sounds are synthesized with Web Audio. Built with Next.js and React, set in Archivo Black and Space Mono.
