"use client";

import type { Dispatch } from "react";
import { APP_NAME, APP_TAGLINE } from "@/config";
import type { Action, State } from "@/game/state";
import { unlockAudio } from "@/game/sound";
import Icon from "./Icon";

export default function HomeScreen({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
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
        <button type="button" className="btn btn--secondary" onClick={() => dispatch({ type: "rules" })}>
          <Icon name="help" /> How to play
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
    </main>
  );
}
