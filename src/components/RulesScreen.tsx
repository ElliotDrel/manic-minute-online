"use client";

import { type Dispatch, type ReactNode, useState } from "react";
import { ROUND_SECONDS } from "@/config";
import type { Action, State } from "@/game/state";
import Icon from "./Icon";
import TopicCard from "./TopicCard";

type Step = { title: string; body: ReactNode; cardsBody?: ReactNode; art: ReactNode };

const STEPS: Step[] = [
	{
		title: "The goal",
		body: (
			<>
				Whoever&apos;s talking when the minute runs out <b>wins the card</b>. Anyone can steal your turn along the way.
			</>
		),
		art: <div className="howto__big">{ROUND_SECONDS}</div>,
	},
	{
		title: "Pick a topic",
		body: (
			<>
				Choose someone to go first. They pick <b>one</b> of the two topics on the card.
			</>
		),
		art: <TopicCard card={["Hot tubs", "Mondays"]} pick={0} />,
	},
	{
		title: "Start talking",
		cardsBody: "Use your own timer and bell. Start the timer and talk about your topic for one minute.",
		body: (
			<>
				Put the phone where everyone can reach it. Tap <b>Start</b> and talk about your topic for a minute.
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
		cardsBody: "Catch the speaker doing any of these? Ring your bell and pause your timer.",
		body: (
			<>
				Catch the speaker doing any of these? Tap the timer to <b>ring the bell</b> and stop the clock.
			</>
		),
		art: (
			<ul className="howto__slips">
				<li>Stuttering or pausing too long</li>
				<li>Repeating something they&apos;ve already said</li>
				<li>Going off topic</li>
			</ul>
		),
	},
	{
		title: "Good call?",
		cardsBody:
			"Vote on whether the speaker slipped up. A tie goes to the speaker. Restart your timer with the time left.",
		body: (
			<>
				Vote on whether the speaker slipped up. A tie goes to the speaker. Tap <b>Steal the turn</b> or{" "}
				<b>Keep speaker</b> to resume with the time left.
			</>
		),
		art: (
			<div className="howto__calls">
				<div className="howto__call" data-kind="yes">
					<b>Right call</b> Whoever rang the bell takes over on the same topic for the time left.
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
				Whoever&apos;s talking when time runs out wins the card. If you&apos;re keeping score, give them a point.
				Whoever has the most cards wins.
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
	const cardsOnly = state.mode === "cards";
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
				<p className="howto__body">{cardsOnly ? (step.cardsBody ?? step.body) : step.body}</p>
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
					<button
						type="button"
						className="btn btn--secondary btn--square"
						aria-label="Back"
						onClick={() => setI(i - 1)}
					>
						<Icon name="back" />
					</button>
				)}
				<button type="button" className="btn btn--primary btn--xl" onClick={() => (last ? close() : setI(i + 1))}>
					{last ? (state.back === "home" ? "Done" : state.seenRules ? "Back to the game" : "Let's play") : "Next"}
				</button>
			</div>
		</main>
	);
}
