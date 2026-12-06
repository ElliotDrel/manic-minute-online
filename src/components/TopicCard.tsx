import type { Card, TopicPick } from "@/game/state";
import Icon from "./Icon";

type Props = {
  card: Card;
  pick: TopicPick;
  /** When set, the two topics become buttons the speaker taps to choose. */
  onPick?: (topic: 0 | 1) => void;
  full?: boolean;
};

export default function TopicCard({ card, pick, onPick, full }: Props) {
  return (
    <div className="card" data-full={full || undefined}>
      {card.map((topic, i) => {
        const side = i as 0 | 1;
        const picked = pick === null ? undefined : pick === side;
        const content = (
          <>
            <span className="topic__tag">{side === 0 ? "A" : "B"}</span>
            <span className="topic__text">{topic}</span>
            {picked && (
              <span className="topic__check">
                <Icon name="check" size={20} />
              </span>
            )}
          </>
        );
        return (
          <div key={side} className="card__slot">
            {side === 1 && <div className="card__or">or</div>}
            {onPick ? (
              <button
                type="button"
                className="topic"
                data-side={side}
                data-picked={picked}
                aria-pressed={pick === side}
                onClick={() => onPick(side)}
              >
                {content}
              </button>
            ) : (
              <div className="topic" data-side={side} data-picked={picked}>
                {content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
