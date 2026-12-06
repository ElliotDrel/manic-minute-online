import { ROUND_SECONDS } from "@/config";
import cards from "@/data/cards.json";

/** What the game is, under the home screen. Server-rendered so search engines can read it. */
export default function About() {
	return (
		<section className="about">
			<h2>What is Manic Minute?</h2>
			<p>
				A party game where you talk about a random topic for {ROUND_SECONDS} seconds without hesitating, repeating
				yourself or going off topic. This version runs on one phone, so you don&apos;t need cards, a sand timer or a
				bell. It&apos;s free, with nothing to download and no sign-up.
			</p>

			<h2>How a round works</h2>
			<ol>
				<li>Draw a card and pick one of its two topics, like &quot;Hot tubs&quot; or &quot;Mondays&quot;.</li>
				<li>Start the timer and talk.</li>
				<li>
					If the speaker hesitates, repeats themselves or drifts off topic, anyone taps the screen to ring the bell.
				</li>
				<li>If the group agrees with the call, the challenger takes over the rest of the minute.</li>
				<li>Whoever is talking when time runs out wins the card.</li>
			</ol>

			<h2>What you need</h2>
			<p>
				A few friends and one phone. The deck has {cards.length} cards with two topics each. Have your own timer? Pick
				Just the cards to deal topics only. On a phone, Add to Home Screen opens the game full screen.
			</p>

			<p className="about__credit">
				Based on the{" "}
				<a href="https://www.amazon.com/SolidRoots-Manic-Minute-Game-Model/dp/B08XG8Q1L3">Manic Minute card game</a> by
				Solid Roots. <a href="https://github.com/ElliotDrel/manic-minute-online">Source code</a>.
			</p>
		</section>
	);
}
