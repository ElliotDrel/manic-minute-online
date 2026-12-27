"use client";

import { type ReactNode, useEffect, useReducer, useState } from "react";
import { exitFullscreen, useWakeLock } from "@/game/device";
import {
	activeGroup,
	currentCard,
	EXTRAS_KEY,
	initialState,
	reducer,
	type SaveStatus,
	STORAGE_KEY,
	save,
} from "@/game/state";
import AwardScreen from "./AwardScreen";
import CardScreen from "./CardScreen";
import HomeScreen from "./HomeScreen";
import PlayersScreen from "./PlayersScreen";
import RulesScreen from "./RulesScreen";
import TimerScreen from "./TimerScreen";

/** `about` is server-rendered text shown under the home screen, so search engines can read it. */
export default function Game({ about }: { about: ReactNode }) {
	const [state, dispatch] = useReducer(reducer, initialState);
	const [saved, setSaved] = useState<SaveStatus>("saved");
	const inGame = state.screen !== "home";

	// Hydrate before saving so the first render cannot overwrite existing local data.
	useEffect(() => dispatch({ type: "hydrate" }), []);
	useEffect(() => {
		let active = true;
		const persist = async () => {
			const status = await save(state);
			if (active) setSaved(status);
		};
		void persist();
		const changed = (event: StorageEvent) => {
			if (event.key === STORAGE_KEY || event.key === EXTRAS_KEY || event.key === null) void persist();
		};
		window.addEventListener("storage", changed);
		return () => {
			active = false;
			window.removeEventListener("storage", changed);
		};
	}, [state]);
	useWakeLock(inGame);

	// The phone's back gesture returns to the home screen instead of leaving the site.
	useEffect(() => {
		if (!inGame) {
			exitFullscreen();
			return;
		}
		if (!history.state?.inGame) history.pushState({ inGame: true }, "");
		const onBack = () => dispatch({ type: "home" });
		window.addEventListener("popstate", onBack);
		return () => {
			window.removeEventListener("popstate", onBack);
			// Left via the Home button: retire the entry so the next game pushes a fresh one.
			if (history.state?.inGame) history.replaceState(null, "");
		};
	}, [inGame]);

	const card = currentCard(state);
	const warning = saved !== "saved" && (
		<p className="save-warning">
			{saved === "conflict"
				? "Another tab changed your saved games. This tab has stopped saving. Download a backup in Groups & scores before you reload."
				: "Could not save in this browser. Keep this page open and download a backup from Groups & scores."}
		</p>
	);
	const screen = () => {
		switch (state.screen) {
			case "home":
				return <HomeScreen state={state} dispatch={dispatch} about={about} />;
			case "rules":
				return <RulesScreen state={state} dispatch={dispatch} />;
			case "players":
				return <PlayersScreen state={state} dispatch={dispatch} />;
			case "card":
				return <CardScreen state={state} card={card} dispatch={dispatch} />;
			case "timer":
				return (
					<TimerScreen
						key={`${state.activeGroupId}:${activeGroup(state).pos}`}
						state={state}
						card={card}
						dispatch={dispatch}
						notice={warning}
					/>
				);
			case "award":
				return <AwardScreen state={state} card={card} dispatch={dispatch} />;
		}
	};
	return (
		<>
			{state.screen !== "timer" && warning}
			{screen()}
		</>
	);
}
