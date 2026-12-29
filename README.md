# Manic Minute

> **[Play Manic Minute](https://games.elliotdrel.com/manic-minute)** · [Current source](https://github.com/ElliotDrel/Elliots-Games/tree/main/games/manic-minute) · [Contribute](https://github.com/ElliotDrel/Elliots-Games/blob/main/CONTRIBUTING.md) · [Report a problem](https://github.com/ElliotDrel/Elliots-Games/issues)
>
> Manic Minute has moved to [Elliot’s Games](https://github.com/ElliotDrel/Elliots-Games). This repository preserves the [last standalone version](https://github.com/ElliotDrel/manic-minute-online/tree/f640d112d4ad8f7dcf9aa035ce5caf0f55b8c64b). The notes below describe that archived version.

I play [Manic Minute](https://www.amazon.com/SolidRoots-Manic-Minute-Game-Model/dp/B08XG8Q1L3) by Solid Roots with friends. I built this version so we could play anywhere without bringing the cards, sand timer and bell. Everything runs on one phone.

## Modes

- How to play walks new players through the rules step by step. It opens the first time someone taps Play and can be reopened from the home screen or the `?` button during a game.
- Play with a timer: the speaker taps a topic, then Start. The timer fills the screen, and a tap on the timer rings the bell and pauses it. Resume continues from the time left. Tap the topic at the top to see the whole card without hiding the timer or bell.
- Just the cards deals cards without a timer, for groups using their own timer and bell.
- Pick a sound preset, or turn sounds off, from the home screen. In iPhone browsers that support it, the app asks to play sounds even when the silent switch is on. This isn't guaranteed.
- The scoreboard is optional. After each minute, tap whoever was talking at the buzzer to give them a point.

## Groups and game history

### Groups

Open **Groups & scores** to choose a group. Under **Manage groups**, you can create or rename a group, or delete one if you have more than one. Back up any history you want to keep before deleting a group.

Each group keeps its players, scores and place in the deck. When you create a group or cycle through its deck, the last 20 distinct cards seen in this browser go to the back of the new shuffle where possible. New two-topic cards also favor topics you have not seen recently. Switching groups during a round takes you home when you tap **Done**.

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

Original pairs are in [`src/data/cards.json`](src/data/cards.json) as an `id` and two `topics`. Individual topics in [`src/data/mixed-topics.json`](src/data/mixed-topics.json) have an `id` and a `topic`. The 28 individual topics make 14 cards with fresh pairings each shuffle, mixed in with the original 135 pairs. Reloading keeps your current pair and deck position. On upgrade, the new pairs are mixed in behind your current card without reordering your original cards. Keep IDs permanent and topics short. Add individual topics two at a time so each topic gets played in every shuffle.

## Local storage

Automatic saves require available browser storage and Web Locks. Use HTTPS or localhost. Locks serialize writes across tabs. If another tab changes the save, this tab stops saving to protect the newer data.

The original scoreboard becomes **My group**. Group saves use a separate key so older tabs cannot overwrite them. The original save stays intact.

Groups, scores and history are in `manic-minute:v2`, in the format the first release uses. A cached copy of that release can open and change them without losing scores or your place in the deck. Mixed cards, recent cards and the sound setting are in `manic-minute:extras`. On load the two are matched up, and the deck follows wherever the older version left off. Don't change the `v2` format or its card numbers.

When a save changes both keys, `manic-minute:pending` briefly holds the previous extras and a fingerprint of the new `v2` text. If the save is interrupted, the new extras count only if `v2` matches that fingerprint. Otherwise the app goes back to the previous extras. If both keys were written but the cleanup was interrupted, and an older version then edits the game before this one reopens, the latest sound setting, recent cards or mixed card order may go back to the save before.

If `v2` or `extras` is damaged, the app recovers what it can. A group needs a readable ID and name. Within it, valid players and games are kept, and so is the card order if it is intact. Valid recent cards and the sound setting are kept too. Anything else may remain only in the raw copy. The original text is first copied to a key starting with `manic-minute:damaged:`. If that copy can't be made, nothing is overwritten and the app says it can't save. These copies can't be restored from inside the app.

Duplicate group names in older saves get numbered without changing scores or history.

## Change the look

Colors, fonts and shadows are tokens in [`src/styles/themes.css`](src/styles/themes.css), and [`src/styles/base.css`](src/styles/base.css) reads only those tokens. The name and round length are in [`src/config.ts`](src/config.ts).

## Deploy to Vercel

Push the repo to GitHub and import it at [vercel.com/new](https://vercel.com/new). The default settings work and no environment variables are needed. Set `SITE_URL` in [`src/config.ts`](src/config.ts) to your domain so links, the sitemap and share previews point to it. On a phone, "Add to Home Screen" opens the app full screen.

## Privacy

Groups, player names, scores, dated final results and deck progress are stored in the browser's local storage. The app has no accounts, backend, analytics or API keys. Clearing site data resets saved progress.

## Contributing

For changes to the current game, follow the [contribution guide](https://github.com/ElliotDrel/Elliots-Games/blob/main/CONTRIBUTING.md). Keep original pairs and individual shuffle topics in their respective JSON files.

To check the live card preview at phone sizes, run the app locally and then `pnpm test:mobile` (Chrome required; set `CHROME` if its executable has a different name).

## License and credits

The code and the topic deck are under the [MIT License](LICENSE). The 28 individual topics are by [avitaldrel](https://github.com/avitaldrel). Icons are drawn in the app and sounds are synthesized with Web Audio. Built with Next.js and React, set in Archivo Black and Space Mono.
