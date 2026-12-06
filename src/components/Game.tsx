"use client";

import { useEffect, useReducer, useState } from "react";
import { exitFullscreen, useWakeLock } from "@/game/device";
import { activeGroup, currentCard, initialState, reducer, type SaveStatus, STORAGE_KEY, save } from "@/game/state";
import AwardScreen from "./AwardScreen";
import CardScreen from "./CardScreen";
import HomeScreen from "./HomeScreen";
import PlayersScreen from "./PlayersScreen";
import RulesScreen from "./RulesScreen";
import TimerScreen from "./TimerScreen";

export default function Game() {
	const [state, dispatch] = useReducer(reducer, initialState);
	const [saved, setSaved] = useState<SaveStatus>("saved");
	const inGame = state.screen !== "home";

	// Hydrate before saving so the first render cannot overwrite existing local data.
	useEffect(() => dispatch({ type: "hydrate" }), []);
	useEffect(() => {
		// Storage can be blocked or full; keep playing but make the failed save visible.
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setSaved(save(state));
	}, [state]);
	useEffect(() => {
		const changed = (event: StorageEvent) => {
			if (event.key === STORAGE_KEY || event.key === null) setSaved(save(state));
		};
		window.addEventListener("storage", changed);
		return () => window.removeEventListener("storage", changed);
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

	if (!state.ready) return <main className="app" />;

	const card = currentCard(state);
	const warning = saved !== "saved" && (
		<p className="save-warning">
			{saved === "conflict"
				? "Saved games changed in another tab. Changes here are not saving. Download a backup from Groups & scores before reloading."
				: "Could not save in this browser. Keep this page open and download a backup from Groups & scores."}
		</p>
	);
	const screen = () => {
		switch (state.screen) {
			case "home":
				return <HomeScreen state={state} dispatch={dispatch} />;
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
