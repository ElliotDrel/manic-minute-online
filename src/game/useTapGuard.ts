"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

/**
 * Ignores taps for `ms` after mount and after each `arm()`. Screens swap under players'
 * fingers in this game (bell -> Resume, buzzer -> award grid), so a double tap or an iOS
 * delayed click must not land on whatever just appeared.
 */
export function useTapGuard(ms: number) {
  const since = useRef(Number.POSITIVE_INFINITY);
  useEffect(() => {
    since.current = performance.now();
  }, []);
  const arm = useCallback(() => {
    since.current = performance.now();
  }, []);
  const ready = useCallback(() => performance.now() - since.current >= ms, [ms]);
  return useMemo(() => ({ arm, ready }), [arm, ready]);
}
