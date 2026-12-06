# Manic Minute

This is a phone version of Manic Minute, a party game I play with friends. A player draws a card with two topics, picks one, and talks about it for a minute. If they stutter, repeat themselves, stop, or drift off topic, anyone can hit the bell. The timer stops, the group decides, and if the call was right, whoever rang the bell takes over the rest of the minute. Whoever is talking when time runs out wins the card.

The physical game already works. This app copies it closely and only removes what software can remove: the sand timer, passing the bell around, the box of cards. Everything else should feel like playing at the table.

## How it should feel

It gets played at a party, on one phone in the middle of the table, by people who are laughing and talking over each other. Keep that picture in mind for every change:

- Phone first, portrait. Desktop doesn't matter.
- Someone who has never played should understand the game from the How to play screens, without anyone explaining it.
- While the timer runs, the whole screen is the bell. Any tap stops the clock right away with a sound the whole table hears, and a big Resume button waits for the argument to end.
- People tap fast and they tap twice. A tap that rings the bell must not also skip a card or award a point. If a change affects what happens around a tap, try it on a phone.
- The topic stays visible at the top while someone talks, and tapping it shows the whole card.
- Fewer screens and fewer buttons beat more features. If something needs explaining, it's too complicated.

## Non-negotiables

- Keep it simple. Everything lives on the phone: no accounts, backend, analytics or outside services. Ask me before adding any of that, or a new dependency.
- Cards are data in a JSON file, not code, so I can edit them and redeploy. Topics are a few words, like "Hot tubs" or "The worst team in football", not sentences. They're original, not copied from the boxed game.
- Saved scores and decks have to survive app updates. Old or broken saved data resets quietly instead of crashing the game.
- The look is Brutalist: yellow, black and orange, thick borders, hard shadows. Colors and fonts stay in one token file so the theme changes in one place.
- Text in the app is short and plain, with no marketing tone.
- Accessibility work is out of scope unless I ask for it.
