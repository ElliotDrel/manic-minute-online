# Manic Minute

A phone web app for the [Manic Minute](https://www.amazon.com/SolidRoots-Manic-Minute-Game-Model/dp/B08XG8Q1L3) party game by Solid Roots. A player draws a card, picks one of its two topics, and talks about it for 60 seconds without hesitating, repeating themselves or going off topic. Anyone can tap the screen to ring the bell and challenge.

Play it at [manic-minute.elliotdrel.com](https://manic-minute.elliotdrel.com).

## Modes

- How to play walks new players through the rules step by step. It opens the first time someone taps Play and can be reopened from the home screen or the `?` button during a game.
- Play with timer: the speaker taps a topic, then Start. The timer fills the screen, and a tap anywhere rings the bell and pauses it. Resume continues from the time left. Tap the topic at the top to see the whole card.
- Just the cards deals cards without a timer, for groups using a physical one.
- The scoreboard is optional. After each minute, tap whoever was talking at the buzzer to give them a point.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm format     # Biome formatting
pnpm check      # ESLint, Biome, knip, typecheck and build (CI runs this)
```

## Edit the cards

Cards are in [`src/data/cards.json`](src/data/cards.json), one card per line with two topics, for example `["Hot tubs", "Mondays"],`. Keep topics to 1-4 words. Commit and redeploy to update the live site. Saved games reshuffle when the deck changes.

## Change the look

Colors, fonts and shadows are tokens in [`src/styles/themes.css`](src/styles/themes.css), and [`src/styles/base.css`](src/styles/base.css) reads only those tokens. The name and round length are in [`src/config.ts`](src/config.ts).

## Deploy to Vercel

Push the repo to GitHub and import it at [vercel.com/new](https://vercel.com/new). The default settings work and no environment variables are needed. Set `SITE_URL` in [`src/config.ts`](src/config.ts) to your domain so links, the sitemap and share previews point to it. On a phone, "Add to Home Screen" opens the app full screen.

## Privacy

Scores, player names and deck progress are stored in the browser's local storage. The app has no accounts, backend, analytics or API keys. Clearing site data resets saved progress.

## Contributing

Keep the game phone-first. Card changes go in `src/data/cards.json`, with original topics and two topics per card. Run `pnpm format` and `pnpm check` before opening a pull request.

## License and credits

The code and the topic deck are under the [MIT License](LICENSE). Icons are drawn in the app and sounds are synthesized with Web Audio. Built with Next.js and React, set in Archivo Black and Space Mono.
