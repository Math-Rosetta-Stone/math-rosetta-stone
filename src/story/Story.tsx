import { ArrowLeft, Check, Lock, Play as PlayIcon } from "lucide-react";
import { useState } from "react";
import type { Progress, Term } from "../../shared/types.ts";
import { games } from "../games/index.ts";
import { lands } from "./lands.ts";
import { storyLevels, type StoryLevel } from "./levels.ts";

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
      <div className="world">
        <svg className="shapes" width="0" height="0" aria-hidden="true">
          <clipPath id="island-a" clipPathUnits="objectBoundingBox">
            <path d="M.2 .2C.27 .06 .42 .1 .53 .06C.68 .01 .82 .1 .86 .24C.9 .37 .99 .46 .95 .63C.91 .8 .8 .82 .72 .92C.62 1.01 .47 .95 .36 .96C.22 .97 .12 .9 .08 .77C.04 .64 .11 .56 .1 .45C.09 .34 .14 .3 .2 .2Z" />
          </clipPath>
          <clipPath id="island-b" clipPathUnits="objectBoundingBox">
            <path d="M.14 .28C.18 .12 .32 .05 .46 .08C.57 .1 .66 .03 .77 .1C.9 .18 .88 .32 .93 .44C.98 .57 .93 .7 .85 .8C.76 .91 .64 .9 .53 .95C.4 1 .28 .94 .19 .87C.08 .79 .04 .66 .06 .53C.07 .43 .11 .38 .14 .28Z" />
          </clipPath>
        </svg>
        {Object.entries(lands).map(([name, land]) => {
          const levels = storyLevels(terms, name, solved);
          if (!levels.length) return null;
          const done = levels.filter((l) => l.done).length;
          return (
            <a key={name} href={landHash(name)} className="island">
              <span className="island-art">
                <img src={land.image} alt="" width={land.width} height={land.height} />
              </span>
              <strong>{name}</strong>
              <span className="island-progress">
                {done === levels.length ? "Complete!" : `${done} of ${levels.length} levels`}
              </span>
            </a>
          );
        })}
      </div>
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
  const current = levels.find((l) => !l.done) ?? levels[levels.length - 1];
  const [picked, setPicked] = useState(current.number);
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
        <img src={land.image} alt="" width={land.width} height={land.height} />
        {levels.map((l) => (
          <button
            key={l.number}
            className={`stop ${status(l)}${l === current && !l.done ? " current" : ""}`}
            style={{
              left: `${land.stops[l.number - 1][0]}%`,
              top: `${land.stops[l.number - 1][1]}%`,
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
