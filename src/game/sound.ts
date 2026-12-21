// All sounds are synthesized with Web Audio, so there are no audio files to load.
let ctx: AudioContext | null = null;

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };
const SOUND_PRESETS = ["classic", "game-show", "quiet"] as const;
export type SoundPreset = (typeof SOUND_PRESETS)[number];
export type SoundSettings = { soundPreset: SoundPreset; muted: boolean };

export function isSoundPreset(value: unknown): value is SoundPreset {
	return SOUND_PRESETS.some((preset) => preset === value);
}

/** Call from a tap so browsers can start or revive audio after a call or app switch. */
export function unlockAudio({ muted }: SoundSettings) {
	if (muted || typeof window === "undefined" || typeof AudioContext === "undefined") return;
	try {
		// Ambient audio respects the iPhone ring/silent switch. Older Safari uses its default.
		const nav = navigator as AudioSessionNavigator;
		if (nav.audioSession && nav.audioSession.type !== "ambient") nav.audioSession.type = "ambient";
		if (!ctx || ctx.state === "closed") ctx = new AudioContext();
		if (ctx.state !== "running") void ctx.resume().catch(() => {});
	} catch {
		// Audio support must not stop the clock or block any game action.
	}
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

type Cue = "start" | "bell" | "steal" | "tick" | "urgent-tick" | "finish";

export function playCue({ soundPreset, muted }: SoundSettings, cue: Cue) {
	if (muted || !ctx || ctx.state === "closed") return;
	const t = ctx.currentTime;
	const quiet = soundPreset === "quiet";
	const show = soundPreset === "game-show";
	if (quiet) {
		const freq = { start: 660, bell: 880, steal: 1100, tick: 400, "urgent-tick": 500, finish: 330 }[cue];
		tone(freq, t, cue === "finish" ? 0.35 : 0.12, 0.045);
		return;
	}
	switch (cue) {
		case "start":
			tone(523, t, 0.16, 0.095, "triangle");
			tone(show ? 1047 : 784, t + 0.13, 0.24, 0.12, "triangle");
			break;
		case "steal":
			tone(show ? 988 : 659, t, 0.14, 0.12, "triangle");
			tone(show ? 1319 : 523, t + 0.12, 0.22, 0.14, "triangle");
			if (show) tone(1568, t + 0.24, 0.3, 0.16, "triangle");
			break;
		case "bell": {
			// The original front-desk bell, with a brighter strike in Game Show.
			const base = show ? 2093 : 1760;
			tone(base, t, 1.8, 0.35);
			tone(base * 2.76, t, 0.9, 0.12);
			tone(base * 5.4, t, 0.4, 0.05);
			tone(base * 0.5, t, 1.2, 0.08);
			break;
		}
		case "tick":
		case "urgent-tick":
			tone(cue === "urgent-tick" ? 1320 : 990, t, 0.08, 0.15, show ? "square" : "triangle");
			break;
		case "finish":
			for (let i = 0; i < 3; i++) {
				tone(show ? 392 - i * 65 : 196, t + i * 0.32, 0.24, 0.18, "sawtooth");
				tone(show ? 466 - i * 65 : 207, t + i * 0.32, 0.24, 0.12, "square");
			}
			break;
	}
}
