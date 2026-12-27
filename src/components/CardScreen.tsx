"use client";

import type { Dispatch } from "react";
import { enterFullscreen } from "@/game/device";
import { playCue, unlockAudio } from "@/game/sound";
import { type Action, activeGroup, type Card, type State } from "@/game/state";
import Icon from "./Icon";
import TopBar from "./TopBar";
import TopicCard from "./TopicCard";

type Props = { state: State; card: Card; dispatch: Dispatch<Action> };

export default function CardScreen({ state, card, dispatch }: Props) {
	const group = activeGroup(state);
	const timed = state.mode === "timer";
	const hasPlayers = group.players.length > 0;

	return (
		<main className="app play">
			<TopBar state={state} dispatch={dispatch} title={`Card ${group.pos + 1}`} />

			<p className="prompt">{timed ? "Pick your topic" : "Pick a topic and talk for a minute"}</p>

			<div className="play__card">
				<TopicCard
					card={card}
					pick={state.pick}
					onPick={timed ? (topic) => dispatch({ type: "pick", topic }) : undefined}
				/>
			</div>

			<div className="stack">
				{timed ? (
					<button
						type="button"
						className="btn btn--primary btn--xl"
						disabled={state.pick === null}
						onClick={() => {
							unlockAudio(state.soundPreset);
							playCue(state.soundPreset, "start");
							enterFullscreen();
							dispatch({ type: "start" });
						}}
					>
						{state.pick === null ? (
							"Tap a topic first"
						) : (
							<>
								<Icon name="play" /> Start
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
								<Icon name="trophy" /> Who won the card?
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
