# Manic Minute

A phone-first Manic Minute web app: draw a card, pick one of its two topics, and talk for 60 seconds without pausing, repeating yourself or wandering off topic. Anyone can tap the screen to ring the bell and challenge.

## Modes

- **How to play:** a six-step walkthrough for people who have never played. It opens automatically on the first visit, and you can reopen it from the home screen or the `?` button during a game.
- **Play with timer:** the speaker taps a topic, then Start. The timer goes full screen, and a tap anywhere rings the bell and pauses it. Resume continues from the time left. Tap the topic at the top to see the whole card.
- **Just the cards:** deal cards only, for when you're using a physical timer.
- **Scoreboard (optional):** add players. When a minute ends, tap whoever was talking at the buzzer to give them a point.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm lint && pnpm typecheck && pnpm build
```

## Edit the cards

Cards live in [`src/data/cards.json`](src/data/cards.json): one card per line, two topics each, e.g. `["Hot tubs", "Mondays"],`. Keep topics short (1–4 words). Commit and redeploy to update the live site. Saved games reshuffle automatically when the deck changes.

## Change the look

Every color, font and shadow is a token in [`src/styles/themes.css`](src/styles/themes.css); [`src/styles/base.css`](src/styles/base.css) only reads those tokens. The name and round length are in [`src/config.ts`](src/config.ts).

## Deploy (Vercel, free)

Push this repo to GitHub, then import it at [vercel.com/new](https://vercel.com/new). The defaults work, with no environment variables. On a phone, use "Add to Home Screen" for a full-screen, app-like launch.

## Privacy

Scores, player names and deck progress stay in your browser's local storage. The app has no accounts, backend, analytics or API keys. Clearing site data resets saved progress.

## Contributing

Keep the game phone-first. For card changes, edit `src/data/cards.json` using original topics and keep two topics per card. Before submitting changes, run `pnpm lint`, `pnpm typecheck` and `pnpm build`.

## License and credits

The code and original topic deck are available under the [MIT License](LICENSE). Icons are drawn in the app and sounds are synthesized with Web Audio. The app uses Next.js, React, Archivo Black and Space Mono.
