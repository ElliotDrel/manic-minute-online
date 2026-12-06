"use client";

import { useState, type Dispatch, type ReactNode } from "react";
import { ROUND_SECONDS } from "@/config";
import type { Action, State } from "@/game/state";
import Icon from "./Icon";
import TopicCard from "./TopicCard";

type Step = { title: string; body: ReactNode; art: ReactNode };

const STEPS: Step[] = [
  {
    title: "The goal",
    body: (
      <>
        Talk about one topic for <b>{ROUND_SECONDS} seconds</b> without hesitating, repeating yourself or going off
        topic.
      </>
    ),
    art: <div className="howto__big">{ROUND_SECONDS}</div>,
  },
  {
    title: "Pick a topic",
    body: (
      <>
        Every card has two topics. The speaker picks <b>one</b> and taps it.
      </>
    ),
    art: <TopicCard card={["Hot tubs", "Mondays"]} pick={0} />,
  },
  {
    title: "Talk!",
    body: (
      <>
        Hit <b>Start</b> and put the phone in the middle of the table where everyone can reach it.
      </>
    ),
    art: (
      <div className="howto__timer">
        <span>48</span>
        <span className="howto__bar" />
      </div>
    ),
  },
  {
    title: "Ring the bell",
    body: (
      <>
        Anyone can tap the screen to <b>ring the bell</b> when the speaker slips.
      </>
    ),
    art: (
      <ul className="howto__slips">
        <li>
          <b>Hesitation</b> &quot;Um...&quot; or a long pause
        </li>
        <li>
          <b>Repetition</b> Saying the same thing twice
        </li>
        <li>
          <b>Deviation</b> Wandering off topic
        </li>
      </ul>
    ),
  },
  {
    title: "Judge the call",
    body: (
      <>
        The group votes on the challenge, and a tied vote goes to the speaker. Tap <b>Resume</b> to restart the timer.
      </>
    ),
    art: (
      <div className="howto__calls">
        <div className="howto__call" data-kind="yes">
          <b>Right call</b> The challenger takes over the rest of the minute.
        </div>
        <div className="howto__call" data-kind="no">
          <b>Wrong call</b> The speaker keeps going.
        </div>
      </div>
    ),
  },
  {
    title: "Win the card",
    body: (
      <>
        Whoever is talking when the <b>buzzer</b> goes wins the card. The player with the most cards wins the game.
      </>
    ),
    art: (
      <div className="howto__win">
        <Icon name="trophy" size={56} />
        <span>+1</span>
      </div>
    ),
  },
];

/** Step-by-step walkthrough for people who have never played. */
export default function RulesScreen({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const close = () => dispatch({ type: "closeRules" });

  return (
    <main className="app howto">
      <header className="topbar">
        <span className="topbar__title howto__count">
          {i + 1}/{STEPS.length}
        </span>
        <span className="topbar__title">How to play</span>
        <button type="button" className="link" onClick={close}>
          Skip
        </button>
      </header>

      <section className="howto__step" key={i} aria-live="polite">
        <div className="howto__art">{step.art}</div>
        <h1 className="howto__title">{step.title}</h1>
        <p className="howto__body">{step.body}</p>
      </section>

      <div className="howto__dots" role="tablist" aria-label="Steps">
        {STEPS.map((s, n) => (
          <button
            key={s.title}
            type="button"
            role="tab"
            aria-selected={n === i}
            aria-label={`Step ${n + 1}: ${s.title}`}
            className="howto__dot"
            onClick={() => setI(n)}
          />
        ))}
      </div>

      <div className="howto__nav">
        {i > 0 && (
          <button type="button" className="btn btn--secondary btn--square" aria-label="Back" onClick={() => setI(i - 1)}>
            <Icon name="back" />
          </button>
        )}
        <button
          type="button"
          className="btn btn--primary btn--xl"
          onClick={() => (last ? close() : setI(i + 1))}
        >
          {last ? (state.back === "home" ? "Let's play" : "Back to the game") : "Next"}
        </button>
      </div>
    </main>
  );
}
