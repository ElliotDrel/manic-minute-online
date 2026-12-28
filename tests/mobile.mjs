// Run against a local dev or production server: node tests/mobile.mjs [url] [screenshot-directory]
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import cards from "../src/data/cards.json" with { type: "json" };

const url = new URL(process.argv[2] ?? "http://localhost:3000").href;
const screenshotDir = process.argv[3];
const profile = await mkdtemp(join(tmpdir(), "manic-minute-test-"));
const chrome = spawn(
	process.env.CHROME ?? "google-chrome",
	["--headless", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"],
	{ stdio: "ignore" },
);
const exited = once(chrome, "exit").catch(() => {});
let socket;

async function until(check, description, timeout = 10000) {
	const end = Date.now() + timeout;
	do {
		const result = await check();
		if (result) return result;
		await delay(50);
	} while (Date.now() < end);
	assert.fail(`Timed out: ${description}`);
}

try {
	const portFile = join(profile, "DevToolsActivePort");
	const port = (await until(() => readFile(portFile, "utf8").catch(() => ""), "Chrome startup")).split("\n")[0];
	const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
	socket = new WebSocket(tabs.find(({ type }) => type === "page").webSocketDebuggerUrl);
	await once(socket, "open");
	const pending = new Map();
	let id = 0;
	socket.addEventListener("message", ({ data }) => {
		const { id, result, error } = JSON.parse(data);
		const waiter = pending.get(id);
		if (!waiter) return;
		pending.delete(id);
		if (error) waiter.reject(new Error(error.message));
		else waiter.resolve(result);
	});
	function call(method, params = {}) {
		return new Promise((resolve, reject) => {
			pending.set(++id, { resolve, reject });
			socket.send(JSON.stringify({ id, method, params }));
		});
	}
	async function evaluate(expression) {
		const { result, exceptionDetails } = await call("Runtime.evaluate", {
			expression,
			returnByValue: true,
			awaitPromise: true,
		});
		if (exceptionDetails) throw new Error(result.description);
		return result.value;
	}
	async function tap(selector) {
		const { x, y } = await evaluate(`(() => {
			const el = document.querySelector(${JSON.stringify(selector)});
			el.scrollIntoView({ block: 'nearest' });
			const box = el.getBoundingClientRect();
			return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		})()`);
		await call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
		await call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
	}
	const topicCard = cards.find(({ topics }) => topics.includes("Nature documentaries"));
	const legacy = { order: cards.map((_, i) => i), pos: cards.indexOf(topicCard), players: [], seenRules: true };
	await call("Page.navigate", { url });
	await until(
		() => evaluate("!!document.querySelector('main.home') && !!localStorage.getItem('manic-minute:v2')"),
		"home loaded",
	);
	const seed = `localStorage.removeItem('manic-minute:v2'); localStorage.setItem('manic-minute:v1', ${JSON.stringify(JSON.stringify(legacy))});`;
	await call("Emulation.setTouchEmulationEnabled", { enabled: true });
	for (const [width, height, side] of [
		[390, 844, 0],
		[320, 568, 1],
	]) {
		await call("Emulation.setDeviceMetricsOverride", { width, height, mobile: true, deviceScaleFactor: 1 });
		await evaluate(seed);
		await call("Page.reload");
		await until(
			() => evaluate("!!document.querySelector('main.home') && !!localStorage.getItem('manic-minute:v2')"),
			"home hydrated",
		);
		await tap(".home .btn--primary");
		await until(() => evaluate("!!document.querySelector('button.topic')"), "card shown");
		await tap(`.play button.topic[data-side="${side}"]`);
		await tap(".play .btn--primary");
		await until(() => evaluate("document.querySelector('.timer')?.dataset.status === 'running'"), "timer running");
		await tap(".timer__topic");
		await evaluate("document.fonts.ready.then(() => true)");
		const preview = await until(
			() =>
				evaluate(`(() => {
			const preview = document.querySelector('.timer__preview');
			if (!preview) return null;
			const boxes = [...preview.querySelectorAll('.topic__text')].map((el) => {
				const range = new Range();
				range.selectNodeContents(el);
				const { left, right, top, bottom } = range.getBoundingClientRect();
				const { left: clipLeft, right: clipRight, top: clipTop, bottom: clipBottom } = preview.getBoundingClientRect();
				return { text: el.textContent, fits: left >= clipLeft && right <= clipRight && top >= clipTop && bottom <= clipBottom };
			});
			return boxes;
		})()`),
			"full card visible",
		);
		assert.deepEqual(
			preview,
			topicCard.topics.map((text) => ({ text, fits: true })),
		);
		const time = () => evaluate("Number(document.querySelector('[role=timer]')?.textContent ?? NaN)");
		const before = await time();
		await until(async () => (await time()) < before, "timer counts down in preview");
		if (screenshotDir) {
			const { data } = await call("Page.captureScreenshot", { format: "png" });
			await writeFile(join(screenshotDir, `manic-minute-${width}.png`), Buffer.from(data, "base64"));
		}
		assert.ok(
			await evaluate(`(() => {
			const bell = document.querySelector('.btn--bell');
			const b = bell.getBoundingClientRect();
			return b.bottom <= innerHeight && bell.contains(document.elementFromPoint(b.left + b.width/2, b.top + b.height/2));
		})()`),
			"bell is visible and not obstructed by full card",
		);
		await tap(side === 0 ? ".timer__preview .topic__text" : ".btn--bell");
		await until(() => evaluate("document.querySelector('.timer')?.dataset.status === 'paused'"), "bell pauses timer");
		assert.ok(await evaluate("!document.querySelector('.timer__preview')"), "bell reveals challenge controls");
		const pausedSeconds = await evaluate(`(() => {
			const [minutes, seconds] = document.querySelector('.paused__time').textContent.match(/\\d+/g).map(Number);
			return minutes * 60 + seconds;
		})()`);
		assert.ok(pausedSeconds < before, "paused after the clock actually advanced");
		await delay(650);
		await tap(".paused__actions .btn--primary");
		await until(
			() => evaluate("document.querySelector('.timer')?.dataset.status === 'running'"),
			"Resume restarts the timer",
		);
		const resumed = await time();
		assert.ok(resumed <= pausedSeconds && resumed >= pausedSeconds - 1, "the round resumes at the paused time");
		console.log(`PASS at ${width}x${height}: both topics visible, countdown runs, bell pauses the round`);
	}

	// On a very short screen the full card scrolls: dragging it must not ring the bell, but a tap must.
	await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 440, mobile: true, deviceScaleFactor: 1 });
	await tap(".timer__topic");
	const box = await until(
		() =>
			evaluate(`(() => {
			const el = document.querySelector('.timer__preview');
			if (!el || el.scrollHeight <= el.clientHeight) return null;
			const { x, y, width, height } = el.getBoundingClientRect();
			return { x: x + width / 2, y: y + height - 12 };
		})()`),
		"full card scrolls on a short screen",
	);
	await call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [box] });
	for (let moved = 7; moved <= 84; moved += 7) {
		await call("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: box.x, y: box.y - moved }] });
	}
	await call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
	await until(() => evaluate("document.querySelector('.timer__preview')?.scrollTop > 0"), "drag scrolls the card");
	assert.equal(
		await evaluate("document.querySelector('.timer').dataset.status"),
		"running",
		"drag keeps the round going",
	);
	await tap(".timer__preview");
	await until(() => evaluate("document.querySelector('.timer')?.dataset.status === 'paused'"), "tap rings the bell");
	console.log("PASS at 390x440: dragging the full card scrolls it, tapping it rings the bell");

	// Leaving the page pauses the round and closes the card, so Resume is in view on return.
	await delay(650);
	await tap(".paused__actions .btn--primary");
	await until(() => evaluate("document.querySelector('.timer')?.dataset.status === 'running'"), "timer resumed");
	await tap(".timer__topic");
	await until(() => evaluate("!!document.querySelector('.timer__preview')"), "full card open");
	await evaluate(`Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
		document.dispatchEvent(new Event("visibilitychange"));`);
	await until(() => evaluate("document.querySelector('.timer')?.dataset.status === 'paused'"), "leaving pauses");
	assert.ok(await evaluate("!document.querySelector('.timer__preview')"), "leaving closes the full card");
	console.log("PASS: leaving the page pauses the round and closes the full card");
} finally {
	socket?.close();
	chrome.kill();
	await exited;
	await rm(profile, { recursive: true, force: true, maxRetries: 3 });
}
