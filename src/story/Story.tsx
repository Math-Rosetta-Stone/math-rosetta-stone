import { ArrowLeft, Check, Lock, Play as PlayIcon } from "lucide-react";
import { useState } from "react";
import type { Progress, Term } from "../../shared/types.ts";
import { games } from "../games/index.ts";
import { lands, landSize, placeStops } from "./lands.ts";
import { storyLevels, type StoryLevel } from "./levels.ts";
import { WorldMap } from "./WorldMap.tsx";

export const landHash = (topic: string) => "#/story/" + encodeURIComponent(topic);

interface Props {
  terms: Term[];
  progress: Progress | null;
  topic: string; // empty shows the whole map
  onPlay: (topic: string, level: StoryLevel) => void;
}

export function Story({ terms, progress, topic, onPlay }: Props) {
  const solved = new Set(progress?.solved);
  const signedIn = Boolean(progress?.user);
  const note = (
    <p className="guest-note">
      Story mode is a <strong>beta</strong>.{" "}
      {signedIn ? (
        "Pick a land, follow its path and unlock new terms level by level."
      ) : (
        <>
          Have a look around, then <a href="#/account">sign up</a> to play it.
        </>
      )}
    </p>
  );
  if (lands[topic]) {
    const levels = storyLevels(terms, topic, solved);
    return (
      <LandView
        key={topic}
        topic={topic}
        levels={levels}
        note={signedIn ? null : note}
        onPlay={signedIn ? (level) => onPlay(topic, level) : null}
      />
    );
  }
  return (
    <section className="story">
      {note}
      <WorldMap
        items={Object.keys(lands).map((name) => {
          const levels = storyLevels(terms, name, solved);
          const done = levels.filter((l) => l.done).length;
          return { topic: name, href: landHash(name), done, total: levels.length };
        })}
      />
    </section>
  );
}

interface LandProps {
  topic: string;
  levels: StoryLevel[];
  note: React.ReactNode;
  onPlay: ((level: StoryLevel) => void) | null;
}

function LandView({ topic, levels, note, onPlay }: LandProps) {
  const land = lands[topic];
  const stops = placeStops(land.trail, levels.length);
  const current = levels.find((l) => !l.done) ?? levels[levels.length - 1];
  // Until a level is clicked, follow the current one: progress can load after this screen.
  const [clicked, setPicked] = useState<number | null>(null);
  const picked = clicked ?? current.number;
  const level = levels[picked - 1];
  const status = (l: StoryLevel) => (l.done ? "done" : l.open ? "open" : "locked");
  return (
    <section className="story">
      <header className="land-bar">
        <a className="ghost icon" href="#/story" aria-label="Back to the map">
          <ArrowLeft size={20} />
        </a>
        <h2>{topic}</h2>
        <span className="muted">
          {levels.filter((l) => l.done).length} of {levels.length} levels
        </span>
      </header>
      {note}
      <div className="land">
        <img src={land.image} alt="" {...landSize} />
        {levels.map((l) => (
          <button
            key={l.number}
            className={`stop ${status(l)}${l === current && !l.done ? " current" : ""}`}
            style={{
              left: `${stops[l.number - 1][0]}%`,
              top: `${stops[l.number - 1][1]}%`,
            }}
            aria-pressed={l.number === picked}
            aria-label={`Level ${l.number}, ${status(l)}`}
            onClick={() => setPicked(l.number)}
          >
            {l.done ? <Check size={16} strokeWidth={4} /> : l.open ? l.number : <Lock size={13} />}
          </button>
        ))}
      </div>
      <div className="card level-panel">
        <div>
          <h3>
            Level {level.number} <span className="tag">{games[level.game].title}</span>
          </h3>
          {level.open ? (
            <>
              <p>{level.terms.map((t) => t.word).join(", ")}</p>
              <p className="muted">
                {level.done
                  ? `Done. ${level.solved} of ${level.terms.length} terms solved.`
                  : `Get ${level.needed} of ${level.terms.length} terms right to pass. ${level.solved} so far.`}
              </p>
            </>
          ) : (
            <p className="muted">Finish level {level.number - 1} to unlock these terms.</p>
          )}
        </div>
        {level.open &&
          (onPlay ? (
            <button className="primary" onClick={() => onPlay(level)}>
              <PlayIcon size={16} /> {level.done ? "Play again" : "Play"}
            </button>
          ) : (
            <a className="primary" href="#/account">
              Sign up to play
            </a>
          ))}
      </div>
    </section>
  );
}
