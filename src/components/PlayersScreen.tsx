"use client";

import { useState, type Dispatch } from "react";
import type { Action, State } from "@/game/state";
import Icon from "./Icon";

const MAX_PLAYERS = 10;

export default function PlayersScreen({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const [name, setName] = useState("");
  const full = state.players.length >= MAX_PLAYERS;

  const add = () => {
    if (!name.trim() || full) return;
    dispatch({ type: "addPlayer", name });
    setName("");
  };

  return (
    <main className="app players">
      <header className="topbar">
        <span />
        <span className="topbar__title">Scoreboard</span>
        <span />
      </header>

      <form
        className="addrow"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={full ? "10 players max" : "Player name"}
          maxLength={20}
          disabled={full}
          enterKeyHint="done"
          aria-label="Player name"
        />
        <button type="submit" className="btn btn--secondary btn--square" aria-label="Add player" disabled={full}>
          <Icon name="plus" />
        </button>
      </form>

      {state.players.length ? (
        <ul className="plist">
          {state.players.map((p) => (
            <li key={p.id} className="plist__row">
              <button
                type="button"
                className="iconbtn iconbtn--sm"
                aria-label={`Remove ${p.name}`}
                onClick={() => dispatch({ type: "removePlayer", id: p.id })}
              >
                <Icon name="close" size={18} />
              </button>
              <span className="plist__name">{p.name}</span>
              <button
                type="button"
                className="iconbtn iconbtn--sm"
                aria-label={`Take a point from ${p.name}`}
                onClick={() => dispatch({ type: "adjust", id: p.id, delta: -1 })}
              >
                <Icon name="minus" size={18} />
              </button>
              <span className="plist__score">{p.score}</span>
              <button
                type="button"
                className="iconbtn iconbtn--sm"
                aria-label={`Give ${p.name} a point`}
                onClick={() => dispatch({ type: "adjust", id: p.id, delta: 1 })}
              >
                <Icon name="plus" size={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted center">Add each player. Whoever is talking when the buzzer goes gets a point.</p>
      )}

      <div className="stack push-bottom">
        <button type="button" className="btn btn--primary btn--xl" onClick={() => dispatch({ type: "closePlayers" })}>
          Done
        </button>
        {state.players.some((p) => p.score > 0) && (
          <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: "resetScores" })}>
            Reset scores to 0
          </button>
        )}
      </div>
    </main>
  );
}
