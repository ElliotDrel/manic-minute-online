"use client";

import { useEffect } from "react";

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // iOS Safari has no vibration API.
  }
}

/** Needs a user gesture. iPhone Safari has no fullscreen API, so the timer screen also fills the viewport itself. */
export function enterFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
}

export function exitFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

/** Keeps the phone screen awake while `active` (re-acquired when the tab comes back into view). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = () => {
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (cancelled) return void l.release();
          lock = l;
          // The system can drop the lock (e.g. battery saver); ask again while still in view.
          l.addEventListener("release", () => {
            if (!cancelled && document.visibilityState === "visible") request();
          });
        })
        .catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") request();
    };
    request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
