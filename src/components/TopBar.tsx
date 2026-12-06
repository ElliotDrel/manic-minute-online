import type { Dispatch } from "react";
import type { Action, State } from "@/game/state";
import Icon from "./Icon";

/** Home button on the left, scoreboard shortcut on the right. */
export default function TopBar({ state, dispatch, title }: { state: State; dispatch: Dispatch<Action>; title: string }) {
  const leader = [...state.players].sort((a, b) => b.score - a.score)[0];
  return (
    <header className="topbar">
      <button type="button" className="iconbtn" aria-label="Home" onClick={() => dispatch({ type: "home" })}>
        <Icon name="back" />
      </button>
      <span className="topbar__title">{title}</span>
      <button type="button" className="chip" onClick={() => dispatch({ type: "players" })}>
        <Icon name="trophy" size={18} />
        {leader ? `${leader.name} ${leader.score}` : "Scores"}
      </button>
    </header>
  );
}
