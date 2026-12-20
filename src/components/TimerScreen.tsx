"use client";

import { type Dispatch, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { ROUND_SECONDS } from "@/config";
import { vibrate } from "@/game/device";
import { playCue, unlockAudio } from "@/game/sound";
import type { Action, Card, State } from "@/game/state";
import { useCountdown } from "@/game/useCountdown";
import { useTapGuard } from "@/game/useTapGuard";
import Icon from "./Icon";
import TopicCard from "./TopicCard";

type Props = { state: State; card: Card; dispatch: Dispatch<Action>; notice: ReactNode };

const DURATION = ROUND_SECONDS * 1000;

export default function TimerScreen({ state, card, dispatch, notice }: Props) {
	const [bellRang, setBellRang] = useState(false);
	const [cardOpen, setCardOpen] = useState(false);
	const previewId = useId();
	const { muted, soundPreset } = state;
	useEffect(() => {
		if (!cardOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setCardOpen(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [cardOpen]);
	// The tap that pressed Start must not ring the bell at 1:00.
	const ringGuard = useTapGuard(400);
	// The tap that rang the bell must not also hit Resume or Skip, which appear under it.
	const actionGuard = useTapGuard(600);
	const finishTimer = useRef(0);

	const onDone = useCallback(() => {
		playCue({ muted, soundPreset }, "finish");
		vibrate([300, 100, 300]);
		// Let the buzzer land before switching screens.
		finishTimer.current = window.setTimeout(() => dispatch({ type: "finish" }), 900);
	}, [dispatch, muted, soundPreset]);
	useEffect(() => () => window.clearTimeout(finishTimer.current), []);

	const { status, remaining, pause, resume } = useCountdown(DURATION, onDone);
	const seconds = Math.ceil(remaining / 1000);
	const urgent = status === "running" && seconds <= 10;

	// Pause quietly if the phone leaves the page (call, notification shade, app switch),
	// so the round can't expire unseen.
	useEffect(() => {
		const onHide = () => {
			if (document.visibilityState === "hidden" && pause()) {
				setBellRang(false);
				actionGuard.arm();
			}
		};
		document.addEventListener("visibilitychange", onHide);
		return () => document.removeEventListener("visibilitychange", onHide);
	}, [pause, actionGuard]);

	// Tick through the last five seconds.
	const lastTick = useRef(seconds);
	useEffect(() => {
		if (status !== "running" || seconds === lastTick.current) return;
		lastTick.current = seconds;
		if (seconds <= 5 && seconds > 0) playCue({ muted, soundPreset }, seconds <= 3 ? "urgent-tick" : "tick");
	}, [seconds, status, muted, soundPreset]);

	const ring = () => {
		if (!ringGuard.ready() || !pause()) return;
		actionGuard.arm();
		setBellRang(true);
		setCardOpen(false);
		playCue(state, "bell");
		vibrate(120);
	};

	const guarded = (fn: () => void) => () => {
		if (!actionGuard.ready()) return;
		unlockAudio(state);
		fn();
	};

	const topic = card[state.pick ?? 0];
	const mm = Math.floor(seconds / 60);
	const ss = String(seconds % 60).padStart(2, "0");

	return (
		<main
			className="timer"
			data-status={status}
			data-card-open={cardOpen || undefined}
			data-urgent={urgent || undefined}
			// pointerdown rings instantly; the click that follows is a real user gesture, which
			// iOS needs before it lets audio start or recover.
			onPointerDown={ring}
			onClick={() => unlockAudio(state)}
		>
			{notice}
			<button
				type="button"
				className="timer__topic"
				onPointerDown={(e) => e.stopPropagation()}
				aria-expanded={cardOpen}
				aria-controls={cardOpen ? previewId : undefined}
				onClick={() => setCardOpen(!cardOpen)}
			>
				<span className="timer__label">
					{cardOpen ? (
						"Close card"
					) : (
						<>
							Topic <Icon name="expand" size={14} />
						</>
					)}
				</span>
				{!cardOpen && <span className="timer__topic-text">{topic}</span>}
			</button>

			{status === "paused" ? (
				<section className="paused" onPointerDown={(e) => e.stopPropagation()}>
					{bellRang && (
						<div className="paused__bell">
							<Icon name="bell" size={56} />
						</div>
					)}
					<h2 className="paused__title">{bellRang ? "Good call?" : "Paused"}</h2>
					<p className="paused__time">
						{mm}:{ss} left
					</p>
					{bellRang && (
						<p className="paused__help">
							If most of you agree, whoever rang the bell takes over. Otherwise, the speaker keeps going.
						</p>
					)}
					<div className="stack paused__actions">
						{bellRang && (
							<button
								type="button"
								className="btn btn--primary"
								onClick={guarded(() => {
									playCue(state, "steal");
									resume();
								})}
							>
								Steal the turn
							</button>
						)}
						<button
							type="button"
							className={`btn ${bellRang ? "btn--secondary" : "btn--primary btn--xl"}`}
							onClick={guarded(resume)}
						>
							<Icon name="play" /> {bellRang ? "Keep speaker" : "Resume"}
						</button>
						<button type="button" className="btn btn--ghost" onClick={guarded(() => dispatch({ type: "skip" }))}>
							Skip this card
						</button>
					</div>
				</section>
			) : (
				<>
					<div className="timer__face">
						<div className="timer__num" role="timer">
							{status === "done" ? "0" : seconds}
						</div>
						<div className="bar" aria-hidden="true">
							<div className="bar__fill" style={{ transform: `scaleX(${remaining / DURATION})` }} />
						</div>
					</div>
					{status === "done" ? (
						<p className="timer__done">Time!</p>
					) : (
						<>
							<button type="button" className="btn btn--bell btn--xl" onClick={ring}>
								<Icon name="bell" /> Bell
							</button>
							<p className="timer__hint">Tap the timer to ring the bell</p>
						</>
					)}
				</>
			)}

			{cardOpen && (
				<section
					id={previewId}
					className="timer__preview"
					aria-label="Full card"
					onPointerDown={(e) => e.stopPropagation()}
				>
					<TopicCard card={card} pick={state.pick} full />
				</section>
			)}
		</main>
	);
}
