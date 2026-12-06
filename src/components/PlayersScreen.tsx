"use client";

import { type Dispatch, useState } from "react";
import { type Action, activeGroup, exportBackup, type Group, importBackup, newId, type State } from "@/game/state";
import Icon from "./Icon";

const MAX_PLAYERS = 10;

export default function PlayersScreen({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
	const group = activeGroup(state);
	const [name, setName] = useState("");
	const [groupName, setGroupName] = useState("");
	const [message, setMessage] = useState("");

	const download = () => {
		const url = URL.createObjectURL(new Blob([exportBackup(state)], { type: "application/json" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = "manic-minute-backup.json";
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	};

	const restore = async (file: File) => {
		try {
			const groups = importBackup(await file.text());
			dispatch({ type: "importGroups", groups });
			setMessage(`Added ${groups.length} group${groups.length === 1 ? "" : "s"}. Existing groups kept.`);
		} catch {
			setMessage("Could not import. Choose a Manic Minute backup. Nothing changed.");
		}
	};
	const full = group.players.length >= MAX_PLAYERS;

	const add = () => {
		if (!name.trim() || full) return;
		dispatch({ type: "addPlayer", name });
		setName("");
	};

	return (
		<main className="app players">
			<header className="topbar">
				<span />
				<span className="topbar__title">Scoreboard</span>
				<span />
			</header>

			<label className="stack">
				Group
				<select
					className="input"
					value={group.id}
					onChange={(e) => {
						dispatch({ type: "selectGroup", id: e.target.value });
						setName("");
					}}
				>
					{state.groups.map((item) => (
						<option key={item.id} value={item.id}>
							{item.name}
						</option>
					))}
				</select>
			</label>
			<details className="panel">
				<summary>New or rename group</summary>
				<form
					className="stack"
					onSubmit={(e) => {
						e.preventDefault();
						dispatch({ type: "addGroup", name: groupName, id: newId() });
						setGroupName("");
						setName("");
					}}
				>
					<input
						className="input"
						placeholder="Group name"
						value={groupName}
						maxLength={40}
						onChange={(e) => setGroupName(e.target.value)}
					/>
					<button type="submit" className="btn btn--secondary" disabled={!groupName.trim()}>
						Create group
					</button>
					<button
						type="button"
						className="btn btn--ghost"
						disabled={!groupName.trim()}
						onClick={() => {
							dispatch({ type: "renameGroup", name: groupName });
							setGroupName("");
						}}
					>
						Rename current group
					</button>
					{state.groups.length > 1 && (
						<button
							type="button"
							className="btn btn--ghost"
							onClick={() => {
								if (
									!window.confirm(
										`Delete "${group.name}" and all its scores and history? Download a backup first if you want to keep them.`,
									)
								)
									return;
								dispatch({ type: "deleteGroup" });
								setName("");
								setGroupName("");
								setMessage("");
							}}
						>
							Delete current group
						</button>
					)}
				</form>
			</details>

			<form
				className="addrow"
				onSubmit={(e) => {
					e.preventDefault();
					add();
				}}
			>
				<input
					className="input"
					value={name}
					onChange={(e) => setName(e.target.value)}
					placeholder={full ? "10 players max" : "Player name"}
					maxLength={20}
					disabled={full}
					enterKeyHint="done"
					aria-label="Player name"
				/>
				<button type="submit" className="btn btn--secondary btn--square" aria-label="Add player" disabled={full}>
					<Icon name="plus" />
				</button>
			</form>

			{group.players.length ? (
				<ul className="plist">
					{group.players.map((p) => (
						<li key={p.id} className="plist__row">
							<button
								type="button"
								className="iconbtn iconbtn--sm"
								aria-label={`Remove ${p.name}`}
								onClick={() => dispatch({ type: "removePlayer", id: p.id })}
							>
								<Icon name="close" size={18} />
							</button>
							<span className="plist__name">{p.name}</span>
							<button
								type="button"
								className="iconbtn iconbtn--sm"
								aria-label={`Take a point from ${p.name}`}
								onClick={() => dispatch({ type: "adjust", id: p.id, delta: -1 })}
							>
								<Icon name="minus" size={18} />
							</button>
							<span className="plist__score">{p.score}</span>
							<button
								type="button"
								className="iconbtn iconbtn--sm"
								aria-label={`Give ${p.name} a point`}
								onClick={() => dispatch({ type: "adjust", id: p.id, delta: 1 })}
							>
								<Icon name="plus" size={18} />
							</button>
						</li>
					))}
				</ul>
			) : (
				<p className="muted center">Add each player. Whoever is talking when the buzzer goes gets a point.</p>
			)}

			<div className="stack push-bottom">
				<button type="button" className="btn btn--primary btn--xl" onClick={() => dispatch({ type: "closePlayers" })}>
					Done
				</button>
				{group.players.length > 0 && (
					<button
						type="button"
						className="btn btn--ghost"
						disabled={state.back === "award"}
						onClick={() => {
							if (!window.confirm("Save these final scores to history and start at 0?")) return;
							dispatch({ type: "finishGame", id: newId(), finishedAt: new Date().toISOString() });
							setMessage("Game saved to history. Scores start at 0.");
						}}
					>
						Finish game & save scores
					</button>
				)}
				{state.back === "award" && (
					<p className="muted">Tap Done and award or skip this round before finishing the game.</p>
				)}
			</div>
			<GameHistory key={group.id} group={group} />
			<details className="panel">
				<summary>Backup & restore</summary>
				<div className="stack">
					<p className="muted">
						Saved only in this browser. Download all groups and history to keep a copy or move to another device. Import
						adds groups without replacing existing ones.
					</p>
					<button type="button" className="btn btn--secondary" onClick={download}>
						Download backup
					</button>
					<label className="stack">
						Import backup
						<input
							type="file"
							accept=".json,application/json"
							onChange={(e) => {
								const file = e.target.files?.[0];
								e.target.value = "";
								if (file) void restore(file);
							}}
						/>
					</label>
				</div>
			</details>
			{message && <p className="muted">{message}</p>}
		</main>
	);
}

/** Keep large backups usable: closed history has no rows, and open history has at most ten games. */
function GameHistory({ group }: { group: Group }) {
	const [open, setOpen] = useState(false);
	const [page, setPage] = useState(0);
	const pages = Math.ceil(group.games.length / 10);
	return (
		<details className="panel" onToggle={(event) => setOpen(event.currentTarget.open)}>
			<summary>Game history ({group.games.length})</summary>
			{open && (
				<div className="stack">
					{group.games.length ? (
						group.games.slice(page * 10, (page + 1) * 10).map((game) => (
							<section key={game.id}>
								<h2 className="panel__title">{new Date(game.finishedAt).toLocaleString()}</h2>
								<ol className="scores">
									{[...game.players]
										.sort((a, b) => b.score - a.score)
										.map((player) => (
											<li key={player.id} className="scores__row">
												<span>{player.name}</span>
												<span className="scores__pts">{player.score}</span>
											</li>
										))}
								</ol>
							</section>
						))
					) : (
						<p className="muted">Finish a game to save its final scores here.</p>
					)}
					{pages > 1 && (
						<>
							<p className="center">
								Page {page + 1} of {pages}
							</p>
							<div className="addrow">
								<button
									type="button"
									className="btn btn--secondary"
									disabled={page === 0}
									onClick={() => setPage(page - 1)}
								>
									Newer
								</button>
								<button
									type="button"
									className="btn btn--secondary"
									disabled={page + 1 >= pages}
									onClick={() => setPage(page + 1)}
								>
									Older
								</button>
							</div>
						</>
					)}
				</div>
			)}
		</details>
	);
}
