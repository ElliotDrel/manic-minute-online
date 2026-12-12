import cards from "@/data/cards.json";

/** What the game is, under the home screen. Server-rendered so search engines can read it. */
export default function About() {
	return (
		<section className="about">
			<h2>What is Manic Minute?</h2>
			<p>
				You&apos;ve been talking about hot tubs for 55 seconds. You say &quot;um,&quot; your friend rings the bell, and
				the group agrees you slipped up. Now your friend only has to talk for five seconds to win the card.
			</p>
			<p>
				That&apos;s Manic Minute. You pick a topic and try to keep talking for a minute while everyone else listens for
				a chance to take over.
			</p>
			<h2>How to play</h2>
			<p>
				Pick a topic and talk for a minute. With <b>Play with a timer</b>, put the phone within reach and tap Start.
				With <b>Just the cards</b>, use your own timer and bell.
			</p>
			<p>
				If you stutter, repeat yourself, stop or go off topic, anyone can ring the bell. Tap the timer on the phone or
				pause your own timer. Everyone votes on the call.
			</p>
			<p>
				If most of you agree, whoever rang the bell takes over on the same topic. Otherwise, you keep talking.
				Whoever&apos;s talking when the buzzer sounds wins the card.
			</p>
			<h2>What you need</h2>
			<p>
				A few friends and one phone. The game comes with {cards.length} cards, a timer, a bell and an optional
				scoreboard. It&apos;s free to play in your browser.
			</p>
			<p className="about__credit">
				Based on the{" "}
				<a href="https://www.amazon.com/SolidRoots-Manic-Minute-Game-Model/dp/B08XG8Q1L3">Manic Minute card game</a> by
				Solid Roots. <a href="https://github.com/ElliotDrel/manic-minute-online">Source code</a>.
			</p>
		</section>
	);
}
