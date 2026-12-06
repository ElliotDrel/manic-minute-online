"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
import { ROUND_SECONDS } from "@/config";
import { vibrate } from "@/game/device";
import { playBell, playBuzzer, playTick, unlockAudio } from "@/game/sound";
import type { Action, Card, State } from "@/game/state";
import { useCountdown } from "@/game/useCountdown";
import { useTapGuard } from "@/game/useTapGuard";
import Icon from "./Icon";
import Sheet from "./Sheet";
import TopicCard from "./TopicCard";

type Props = { state: State; card: Card; dispatch: Dispatch<Action> };

const DURATION = ROUND_SECONDS * 1000;

export default function TimerScreen({ state, card, dispatch }: Props) {
  const [cardOpen, setCardOpen] = useState(false);
  const closeCard = useCallback(() => setCardOpen(false), []);
  // The tap that pressed Start must not ring the bell at 1:00.
  const ringGuard = useTapGuard(400);
  // The tap that rang the bell must not also hit Resume or Skip, which appear under it.
  const actionGuard = useTapGuard(600);
  const finishTimer = useRef(0);

  const onDone = useCallback(() => {
    playBuzzer();
    vibrate([300, 100, 300]);
    // Let the buzzer land before switching screens.
    finishTimer.current = window.setTimeout(() => dispatch({ type: "finish" }), 900);
  }, [dispatch]);
  useEffect(() => () => window.clearTimeout(finishTimer.current), []);

  const { status, remaining, pause, resume } = useCountdown(DURATION, onDone);
  const seconds = Math.ceil(remaining / 1000);
  const urgent = status === "running" && seconds <= 10;

  // Pause quietly if the phone leaves the page (call, notification shade, app switch),
  // so the round can't expire unseen.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden" && pause()) actionGuard.arm();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [pause, actionGuard]);

  // Tick through the last five seconds.
  const lastTick = useRef(seconds);
  useEffect(() => {
    if (status !== "running" || seconds === lastTick.current) return;
    lastTick.current = seconds;
    if (seconds <= 5 && seconds > 0) playTick(seconds <= 3);
  }, [seconds, status]);

  const ring = () => {
    if (!ringGuard.ready() || !pause()) return;
    actionGuard.arm();
    playBell();
    vibrate(120);
  };

  const guarded = (fn: () => void) => () => {
    if (!actionGuard.ready()) return;
    unlockAudio();
    fn();
  };

  const topic = card[state.pick ?? 0];
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <main
      className="timer"
      data-status={status}
      data-urgent={urgent || undefined}
      // pointerdown rings instantly; the click that follows is a real user gesture, which
      // iOS needs before it lets audio start or recover.
      onPointerDown={ring}
      onClick={unlockAudio}
    >
      <button
        type="button"
        className="timer__topic"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => setCardOpen(true)}
      >
        <span className="timer__label">
          Topic <Icon name="expand" size={14} />
        </span>
        <span className="timer__topic-text">{topic}</span>
      </button>

      {status === "paused" ? (
        <section className="paused" onPointerDown={(e) => e.stopPropagation()}>
          <div className="paused__bell">
            <Icon name="bell" size={56} />
          </div>
          <h2 className="paused__title">Ding!</h2>
          <p className="paused__time">
            {mm}:{ss} left
          </p>
          <p className="paused__help">
            If the challenge is right, the challenger takes over the rest of the minute. If not, the speaker carries on.
          </p>
          <div className="stack paused__actions">
            <button type="button" className="btn btn--primary btn--xl" onClick={guarded(resume)}>
              <Icon name="play" /> Resume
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
              <p className="timer__hint">Tap anywhere to ring the bell</p>
            </>
          )}
        </>
      )}

      {cardOpen && (
        <Sheet label="Card" tapToClose onClose={closeCard}>
          <TopicCard card={card} pick={state.pick} full />
          <button type="button" className="btn btn--secondary sheet__close">
            Close
          </button>
        </Sheet>
      )}
    </main>
  );
}
