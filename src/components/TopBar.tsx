import type { Dispatch } from "react";
import { type Action, activeGroup, type State } from "@/game/state";
import Icon from "./Icon";

/** Home and rules buttons on the left, scoreboard shortcut on the right. */
export default function TopBar({
	state,
	dispatch,
	title,
}: {
	state: State;
	dispatch: Dispatch<Action>;
	title: string;
}) {
	const group = activeGroup(state);
	const leader = [...group.players].sort((a, b) => b.score - a.score)[0];
	return (
		<header className="topbar">
			<div className="topbar__left">
				<button type="button" className="iconbtn" aria-label="Home" onClick={() => dispatch({ type: "home" })}>
					<Icon name="back" />
				</button>
				<button
					type="button"
					className="iconbtn iconbtn--help"
					aria-label="How to play"
					onClick={() => dispatch({ type: "rules" })}
				>
					<Icon name="help" />
				</button>
			</div>
			<span className="topbar__title">{title}</span>
			<button type="button" className="chip" onClick={() => dispatch({ type: "players" })}>
				<Icon name="trophy" size={18} />
				{leader ? `${leader.name} ${leader.score}` : "Scores"}
			</button>
		</header>
	);
}
