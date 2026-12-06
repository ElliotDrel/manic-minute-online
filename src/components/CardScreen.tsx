"use client";

import type { Dispatch } from "react";
import { enterFullscreen } from "@/game/device";
import { unlockAudio } from "@/game/sound";
import type { Action, Card, State } from "@/game/state";
import Icon from "./Icon";
import TopBar from "./TopBar";
import TopicCard from "./TopicCard";

type Props = { state: State; card: Card; dispatch: Dispatch<Action> };

export default function CardScreen({ state, card, dispatch }: Props) {
  const timed = state.mode === "timer";
  const hasPlayers = state.players.length > 0;

  return (
    <main className="app play">
      <TopBar state={state} dispatch={dispatch} title={`Card ${state.pos + 1}`} />

      <p className="prompt">{timed ? "Speaker, pick your topic" : "Pick a topic and talk for a minute"}</p>

      <div className="play__card">
        <TopicCard card={card} pick={state.pick} onPick={timed ? (topic) => dispatch({ type: "pick", topic }) : undefined} />
      </div>

      <div className="stack">
        {timed ? (
          <button
            type="button"
            className="btn btn--primary btn--xl"
            disabled={state.pick === null}
            onClick={() => {
              unlockAudio();
              enterFullscreen();
              dispatch({ type: "start" });
            }}
          >
            {state.pick === null ? (
              "Tap a topic first"
            ) : (
              <>
                <Icon name="play" /> Start the minute
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary btn--xl"
            onClick={() => dispatch(hasPlayers ? { type: "finish" } : { type: "skip" })}
          >
            {hasPlayers ? (
              <>
                <Icon name="trophy" /> Who won it?
              </>
            ) : (
              <>
                <Icon name="cards" /> Next card
              </>
            )}
          </button>
        )}
        {(timed || hasPlayers) && (
          <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: "skip" })}>
            <Icon name="shuffle" size={20} /> Skip this card
          </button>
        )}
      </div>
    </main>
  );
}
