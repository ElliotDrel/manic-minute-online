"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type CountdownStatus = "running" | "paused" | "done";

/** Re-render about 10 times a second; the progress bar's CSS transition smooths the steps. */
const STEP_MS = 100;

/**
 * A pausable countdown that starts running on mount. Time is measured against a deadline
 * (not by counting frames), so it stays accurate if frames drop.
 */
export function useCountdown(durationMs: number, onDone: () => void) {
  const [status, setStatus] = useState<CountdownStatus>("running");
  const [remaining, setRemaining] = useState(durationMs);
  // Mirrors `status` so pause/resume can check it synchronously, even twice in one event.
  const current = useRef<CountdownStatus>("running");
  const deadline = useRef(0);
  const left = useRef(durationMs);
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (status !== "running") return;
    deadline.current = performance.now() + left.current;
    let frame = 0;
    let shown = -1;
    const tick = () => {
      const r = Math.max(0, deadline.current - performance.now());
      left.current = r;
      const step = Math.ceil(r / STEP_MS);
      if (step !== shown) {
        shown = step;
        setRemaining(r);
      }
      if (r <= 0) {
        current.current = "done";
        setStatus("done");
        done.current();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [status]);

  /** Returns true only if this call actually paused a running countdown. */
  const pause = useCallback(() => {
    if (current.current !== "running") return false;
    left.current = Math.max(0, deadline.current - performance.now());
    current.current = "paused";
    setStatus("paused");
    setRemaining(left.current);
    return true;
  }, []);

  const resume = useCallback(() => {
    if (current.current !== "paused") return;
    current.current = "running";
    setStatus("running");
  }, []);

  return { status, remaining, pause, resume };
}
