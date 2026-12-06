"use client";

import { useState, type Dispatch } from "react";
import { APP_NAME, APP_TAGLINE, ROUND_SECONDS } from "@/config";
import type { Action, State } from "@/game/state";
import { unlockAudio } from "@/game/sound";
import Icon from "./Icon";
import Sheet from "./Sheet";

export default function HomeScreen({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const ranked = [...state.players].sort((a, b) => b.score - a.score);

  return (
    <main className="app home">
      <div className="home__hero">
        <div className="logo" aria-hidden="true">
          60
        </div>
        <h1 className="wordmark">{APP_NAME}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
      </div>

      <div className="stack">
        <button
          type="button"
          className="btn btn--primary btn--xl"
          onClick={() => {
            unlockAudio();
            dispatch({ type: "play", mode: "timer" });
          }}
        >
          <Icon name="play" /> Play with timer
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => dispatch({ type: "play", mode: "cards" })}
        >
          <Icon name="cards" /> Just the cards
        </button>
      </div>

      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">Scoreboard</h2>
          <button type="button" className="link" onClick={() => dispatch({ type: "players" })}>
            {state.players.length ? "Edit" : "Add players"}
          </button>
        </div>
        {ranked.length ? (
          <ol className="scores">
            {ranked.map((p) => (
              <li key={p.id} className="scores__row">
                <span>{p.name}</span>
                <span className="scores__pts">{p.score}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Optional. Add players and the app keeps score for you.</p>
        )}
      </section>

      <button type="button" className="btn btn--ghost" onClick={() => setRulesOpen(true)}>
        How to play
      </button>

      {rulesOpen && (
        <Sheet label="How to play" onClose={() => setRulesOpen(false)}>
          <div className="rules">
            <h2 className="rules__title">How to play</h2>
            <ol className="rules__list">
              <li>Draw a card. The speaker picks one of its two topics.</li>
              <li>Hit Start and talk about it for {ROUND_SECONDS} seconds straight.</li>
              <li>
                Hear a <b>pause</b>, a <b>repeat</b> or a <b>wander off topic</b>? Tap anywhere on the screen to ring
                the bell.
              </li>
              <li>Good call? The challenger takes over the rest of the minute. Bad call? The speaker carries on.</li>
              <li>Whoever is talking when time runs out wins the card.</li>
            </ol>
            <button type="button" className="btn btn--primary" onClick={() => setRulesOpen(false)}>
              Got it
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
