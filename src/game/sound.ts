// All sounds are synthesized with Web Audio, so there are no audio files to load.
let ctx: AudioContext | null = null;

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

/**
 * Call from tap handlers: browsers only start or revive audio during a user gesture.
 * Also revives a context that iOS "interrupted" after a call or an app switch.
 */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  // iOS mutes Web Audio when the ring/silent switch is on unless the page asks for playback.
  const nav = navigator as AudioSessionNavigator;
  if (nav.audioSession && nav.audioSession.type !== "playback") nav.audioSession.type = "playback";
  ctx ??= new AudioContext();
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
}

function tone(freq: number, at: number, length: number, peak: number, type: OscillatorType = "sine") {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

/** A front-desk bell: a bright strike with inharmonic overtones that ring out. */
export function playBell() {
  unlockAudio();
  if (!ctx) return;
  const t = ctx.currentTime;
  const base = 1760;
  tone(base, t, 1.8, 0.35);
  tone(base * 2.76, t, 0.9, 0.12);
  tone(base * 5.4, t, 0.4, 0.05);
  tone(base * 0.5, t, 1.2, 0.08);
}

/** Time's up: three loud buzzes. */
export function playBuzzer() {
  unlockAudio();
  if (!ctx) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    tone(196, t + i * 0.32, 0.24, 0.18, "sawtooth");
    tone(207, t + i * 0.32, 0.24, 0.12, "square");
  }
}

/** Countdown tick for the last few seconds. */
export function playTick(high = false) {
  unlockAudio();
  if (!ctx) return;
  tone(high ? 1320 : 990, ctx.currentTime, 0.08, 0.15, "triangle");
}
