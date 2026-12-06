"use client";

import type { Dispatch } from "react";
import type { Action, Card, State } from "@/game/state";
import { useTapGuard } from "@/game/useTapGuard";
import Icon from "./Icon";
import TopBar from "./TopBar";

type Props = { state: State; card: Card; dispatch: Dispatch<Action> };

/** End of a card: hand the point to whoever was talking at the buzzer. */
export default function AwardScreen({ state, card, dispatch }: Props) {
  // Players are still tapping the timer when it hits zero; don't let a stray tap award a point.
  const guard = useTapGuard(600);
  const award = (playerId: string | null) => () => {
    if (guard.ready()) dispatch({ type: "award", playerId });
  };
  const timed = state.mode === "timer";
  const topic = timed && state.pick !== null ? card[state.pick] : `${card[0]} / ${card[1]}`;

  return (
    <main className="app award">
      <TopBar state={state} dispatch={dispatch} title={`Card ${state.pos + 1}`} />

      <div className="award__head">
        <h1 className="award__title">{timed ? "Time's up!" : "Who won it?"}</h1>
        <p className="award__topic">{topic}</p>
      </div>

      {state.players.length > 0 ? (
        <>
          <p className="prompt">{timed ? "Who was talking at the buzzer?" : "Tap the winner"}</p>
          <div className="award__grid">
            {state.players.map((p) => (
              <button key={p.id} type="button" className="btn btn--player" onClick={award(p.id)}>
                <span className="btn--player__name">{p.name}</span>
                <span className="btn--player__score">{p.score}</span>
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--ghost" onClick={award(null)}>
            No point, next card
          </button>
        </>
      ) : (
        <div className="stack">
          <button type="button" className="btn btn--primary btn--xl" onClick={award(null)}>
            <Icon name="cards" /> Next card
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: "players" })}>
            <Icon name="trophy" size={20} /> Keep score
          </button>
        </div>
      )}
    </main>
  );
}
