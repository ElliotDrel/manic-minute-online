"use client";

import type { Dispatch, ReactNode } from "react";
import { APP_NAME, APP_TAGLINE } from "@/config";
import { type SoundPreset, unlockAudio } from "@/game/sound";
import { type Action, activeGroup, type State } from "@/game/state";
import Icon from "./Icon";

export default function HomeScreen({
	state,
	dispatch,
	about,
}: {
	state: State;
	dispatch: Dispatch<Action>;
	about: ReactNode;
}) {
	const group = activeGroup(state);
	const ranked = [...group.players].sort((a, b) => b.score - a.score);

	return (
		<>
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
							unlockAudio(state);
							dispatch({ type: "play", mode: "timer" });
						}}
					>
						<Icon name="play" /> Play with a timer
					</button>
					<button
						type="button"
						className="btn btn--secondary"
						onClick={() => dispatch({ type: "play", mode: "cards" })}
					>
						<Icon name="cards" /> Just the cards
					</button>
					<button type="button" className="btn btn--help" onClick={() => dispatch({ type: "rules" })}>
						<Icon name="help" /> How to play
					</button>
				</div>

				<section className="panel play-options" aria-label="Sound settings">
					<label>
						<span>Sounds</span>
						<select
							value={state.soundPreset}
							onChange={(e) => dispatch({ type: "setSoundPreset", preset: e.target.value as SoundPreset })}
						>
							<option value="classic">Classic</option>
							<option value="game-show">Game Show</option>
							<option value="quiet">Quiet</option>
						</select>
					</label>
					<label className="play-options__mute">
						<input type="checkbox" checked={state.muted} onChange={() => dispatch({ type: "toggleMute" })} />
						<span>Mute sounds</span>
					</label>
				</section>

				<section className="panel">
					<div className="panel__head">
						<h2 className="panel__title">{group.name}</h2>
						<button type="button" className="link" onClick={() => dispatch({ type: "players" })}>
							Groups & scores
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
						<p className="muted">Add players if you want the app to keep score.</p>
					)}
				</section>
			</main>
			{about}
		</>
	);
}
