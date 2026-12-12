# Manic Minute

I play [Manic Minute](https://www.amazon.com/SolidRoots-Manic-Minute-Game-Model/dp/B08XG8Q1L3) by Solid Roots with friends. I built this version so we could play anywhere without bringing the cards, sand timer and bell. Everything runs on one phone.

Play it at [manic-minute.elliotdrel.com](https://manic-minute.elliotdrel.com).

## Modes

- How to play walks new players through the rules step by step. It opens the first time someone taps Play and can be reopened from the home screen or the `?` button during a game.
- Play with a timer: the speaker taps a topic, then Start. The timer fills the screen, and a tap on the timer rings the bell and pauses it. Resume continues from the time left. Tap the topic at the top to see the whole card.
- Just the cards deals cards without a timer, for groups using their own timer and bell.
- The scoreboard is optional. After each minute, tap whoever was talking at the buzzer to give them a point.

## Groups and game history

### Groups

Open **Groups & scores** to choose a group. Under **Manage groups**, you can create or rename a group, or delete one if you have more than one. Back up any history you want to keep before deleting a group.

Each group keeps its players, scores and place in the deck. Switching groups during a round takes you home when you tap **Done**.

### Scoring

Tap **Finish game** to save the final scores in **Game history** and reset scores to zero. Players and deck progress stay the same. If a card is waiting for a winner, score it or skip it first. History shows ten games at a time and only records final scores.

### Backups

Games stay in this browser on this site. Clearing site data removes them, and private browsing may discard them. Under **Backup & restore**, use **Download backup** to save every group, current game and past result in one JSON file.

Use **Import backup** to add copies on any device. Existing groups stay intact. Duplicate names get a number, even if you import the same backup twice.

If saving stops, download a backup before closing or reloading the page.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm format     # Biome formatting
pnpm test       # saved-game regression tests
pnpm check      # ESLint, Biome, knip, typecheck and build (CI runs this)
```

## Edit the cards

Cards are in [`src/data/cards.json`](src/data/cards.json), one card per line with two topics, for example `["Hot tubs", "Mondays"],`. Keep topics short enough to read at a glance. Commit and redeploy to update the live site. Changing the number of cards reshuffles saved decks. Editing topics in place preserves deck order and progress.

## Local storage

Automatic saves require available browser storage and Web Locks. Use HTTPS or localhost. Locks serialize writes across tabs. If another tab changes the save, this tab stops saving to protect the newer data.

The original scoreboard becomes **My group**. Group saves use a separate key so older tabs cannot overwrite them. The original save stays intact. Duplicate group names in older saves get numbered without changing scores or history.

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
