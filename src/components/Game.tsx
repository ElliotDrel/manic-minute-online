"use client";

import { type ReactNode, useEffect, useReducer } from "react";
import { exitFullscreen, useWakeLock } from "@/game/device";
import { currentCard, initialState, reducer, save } from "@/game/state";
import AwardScreen from "./AwardScreen";
import CardScreen from "./CardScreen";
import HomeScreen from "./HomeScreen";
import PlayersScreen from "./PlayersScreen";
import RulesScreen from "./RulesScreen";
import TimerScreen from "./TimerScreen";

/** `about` is server-rendered text shown under the home screen, so search engines can read it. */
export default function Game({ about }: { about: ReactNode }) {
	const [state, dispatch] = useReducer(reducer, initialState);
	const inGame = state.screen !== "home";

	// Saved players and deck position live in localStorage, which only exists in the browser.
	useEffect(() => dispatch({ type: "hydrate" }), []);
	useEffect(() => save(state), [state]);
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
			return <TimerScreen key={state.pos} state={state} card={card} dispatch={dispatch} />;
		case "award":
			return <AwardScreen state={state} card={card} dispatch={dispatch} />;
	}
}
