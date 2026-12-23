import {
  BookOpen,
  ChartColumn,
  Dumbbell,
  LogIn,
  Map as MapIcon,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { guestTermIds } from "../shared/guest.ts";
import { gameIds, type Answer, type Game, type Progress, type Term } from "../shared/types.ts";
import { loadProgress, loadTerms, roundId, saveRound } from "./api.ts";
import { games } from "./games/index.ts";
import { canSpeak } from "./games/Listen.tsx";
import { Play } from "./games/Play.tsx";
import { pickTerms, shuffle } from "./round.ts";
import { storyLevels, type StoryLevel } from "./story/levels.ts";
import { Story } from "./story/Story.tsx";
import { Account } from "./ui/Account.tsx";
import { Backdrop, Celebration } from "./ui/Decor.tsx";
import { Dictionary } from "./ui/Dictionary.tsx";
import { ProgressView } from "./ui/ProgressView.tsx";

type Screen = "practice" | "story" | "dictionary" | "progress" | "account";
const screens: Screen[] = ["story", "dictionary", "progress", "account"];
const review = "__review__";
const sizes = [5, 10, 15];

interface Session {
  id: string;
  game: Game;
  terms: Term[];
  story?: { topic: string; level: number };
  answers?: Answer[];
  saved?: boolean;
  error?: string;
}

// "#/progress", or "#/story/Algebra" for one land. Anything else is practice.
function routeFromHash(): { screen: Screen; land: string } {
  const [name, ...rest] = location.hash.slice(2).split("/");
  let land = "";
  try {
    land = decodeURIComponent(rest.join("/"));
  } catch {
    // A mistyped address shows the whole map.
  }
  return { screen: screens.find((s) => s === name) ?? "practice", land };
}

export function App() {
  const [terms, setTerms] = useState<Term[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [{ screen, land }, setRoute] = useState(routeFromHash);
  const [topic, setTopic] = useState("");
  const [size, setSize] = useState(10);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    loadTerms().then(setTerms, (e: Error) => setLoadError(e.message));
    loadProgress().then(setProgress, () => {});
    const onHash = () => {
      setRoute(routeFromHash());
      setSession(null);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const topics = useMemo(() => [...new Set(terms?.map((t) => t.topic))].sort(), [terms]);
  const missed = useMemo(() => progress?.review ?? [], [progress]);
  // Guests play a fixed sample across topics. With an account, every term is open in practice.
  const guest = progress !== null && !progress.user;
  const unlocked = useMemo(
    () => (terms ?? []).filter((t) => !guest || guestTermIds.has(t.id)),
    [terms, guest],
  );
  const pool = useMemo(
    () =>
      topic === review
        ? (terms ?? []).filter((t) => missed.includes(t.id))
        : unlocked.filter((t) => !topic || t.topic === topic),
    [terms, unlocked, topic, missed],
  );
  useEffect(() => {
    if (topic === review && !missed.length) setTopic("");
  }, [topic, missed]);

  const guestLeft = progress?.guestRoundsLeft ?? null;

  function start(game: Game) {
    if (guestLeft === 0) {
      setSession(null);
      location.hash = "#/account";
      return;
    }
    setSession({ id: roundId(), game, terms: pickTerms(game, pool, size) });
  }

  function startLevel(topic: string, level: StoryLevel) {
    setSession({
      id: roundId(),
      game: level.game,
      terms: shuffle(level.terms),
      story: { topic, level: level.number },
    });
  }

  async function finish(current: Session, answers: Answer[]) {
    setSession({ ...current, answers, error: undefined });
    try {
      setProgress(await saveRound({ id: current.id, game: current.game, answers }));
      setSession({ ...current, answers, saved: true });
    } catch (error) {
      setSession({ ...current, answers, error: (error as Error).message });
    }
  }

  if (loadError) {
    return (
      <main className="shell">
        <p className="feedback wrong">Could not load the terms: {loadError}</p>
      </main>
    );
  }
  if (!terms) return <main className="shell muted">Loading…</main>;

  let body;
  if (session && !session.answers) {
    body = (
      <Play
        game={session.game}
        terms={session.terms}
        pool={terms}
        onQuit={() => setSession(null)}
        onFinish={(answers) => void finish(session, answers)}
      />
    );
  } else if (session?.answers) {
    const score = session.answers.filter((a) => a.correct).length;
    const byId = new Map(terms.map((t) => [t.id, t]));
    const { story } = session;
    const levels = story && storyLevels(terms, story.topic, new Set(progress?.solved));
    const played = levels?.[story!.level - 1];
    const nextLevel = levels?.[story!.level];
    body = (
      <section className="card results">
        {score / session.answers.length >= 0.8 && <Celebration />}
        <h2>{story ? `${story.topic}, level ${story.level}` : games[session.game].title}</h2>
        <p className="big">
          {score} / {session.answers.length}
        </p>
        {session.saved && played && (
          <p className={played.done ? "level-up" : ""} role="status">
            {played.done ? (
              <>
                <Sparkles size={20} />
                {nextLevel
                  ? `Level ${played.number} complete! Level ${nextLevel.number} is open.`
                  : `You finished ${story!.topic}!`}
              </>
            ) : (
              `Almost! Get ${played.needed - played.solved} more ${played.needed - played.solved === 1 ? "term" : "terms"} right to pass.`
            )}
          </p>
        )}
        <p className="muted" aria-live="polite">
          {session.error ? (
            <span className="feedback wrong">
              {session.error}{" "}
              <button className="ghost" onClick={() => void finish(session, session.answers!)}>
                Try again
              </button>
            </span>
          ) : session.saved ? (
            "Saved to your progress."
          ) : (
            "Saving…"
          )}
        </p>
        <ul className="recap">
          {session.answers.map((a) => (
            <li key={a.termId} className={a.correct ? "right" : "wrong"}>
              {a.correct ? "✓" : "✗"} {byId.get(a.termId)?.word}
            </li>
          ))}
        </ul>
        {guestLeft === 0 && <p>That was your last free round. Sign up to keep playing.</p>}
        <div className="row">
          {story && played ? (
            <>
              {session.saved && played.done && nextLevel && (
                <button className="primary" onClick={() => startLevel(story.topic, nextLevel)}>
                  Next level
                </button>
              )}
              <button
                className={played.done ? "ghost" : "primary"}
                onClick={() => startLevel(story.topic, played)}
              >
                {played.done ? "Play again" : "Try again"}
              </button>
              <button className="ghost" onClick={() => setSession(null)}>
                Back to the map
              </button>
            </>
          ) : (
            <>
              <button className="primary" onClick={() => start(session.game)}>
                {guestLeft === 0 ? "Sign up" : "Play again"}
              </button>
              <button className="ghost" onClick={() => setSession(null)}>
                Choose another game
              </button>
            </>
          )}
        </div>
      </section>
    );
  } else if (screen === "story") {
    body = <Story terms={terms} progress={progress} topic={land} onPlay={startLevel} />;
  } else if (screen === "dictionary") {
    body = <Dictionary terms={terms} topics={topics} unlocked={unlocked} />;
  } else if (screen === "account") {
    body = (
      <Account
        progress={progress}
        onChange={(next) => {
          setTopic("");
          if (next) setProgress(next);
          else loadProgress().then(setProgress, () => setProgress(null));
        }}
      />
    );
  } else if (screen === "progress") {
    body = (
      <ProgressView
        progress={progress}
        terms={terms}
        onReview={() => {
          setTopic(review);
          location.hash = "#/";
        }}
      />
    );
  } else {
    body = (
      <section className="home">
        {guestLeft !== null && (
          <p className="guest-note">
            {guestLeft === 0
              ? "You have played all your free rounds. "
              : `You have ${guestLeft} free ${guestLeft === 1 ? "round" : "rounds"} left with ${unlocked.length} sample terms. `}
            <a href="#/account">Sign up</a> to practice all {terms.length} terms and play story
            mode.
          </p>
        )}
        <div className="settings">
          <label>
            Topic
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">All topics</option>
              {missed.length > 0 && (
                <option value={review}>Missed last time ({missed.length})</option>
              )}
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <div className="sizes" role="radiogroup" aria-label="Round length">
            {sizes.map((n) => (
              <button
                key={n}
                role="radio"
                aria-checked={size === n}
                className={size === n ? "chip on" : "chip"}
                onClick={() => setSize(n)}
              >
                {n} terms
              </button>
            ))}
          </div>
        </div>
        <div className="games">
          {gameIds.map((id) => {
            const info = games[id];
            const available = pickTerms(id, pool, 1).length > 0;
            const blocked =
              id === "listen" && !canSpeak
                ? "Your browser can't play speech."
                : !available
                  ? "This game has no terms for this topic."
                  : "";
            return (
              <button
                key={id}
                className={`card game game-${id}`}
                disabled={!!blocked}
                onClick={() => start(id)}
              >
                <info.icon size={28} />
                <strong>{info.title}</strong>
                <span>{blocked || info.blurb}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  const tabs: [Screen, string, typeof MapIcon][] = [
    ["story", "Story", MapIcon],
    ["practice", "Practice", Dumbbell],
    ["dictionary", "Dictionary", BookOpen],
    ["progress", "Progress", ChartColumn],
  ];
  return (
    <>
      <Backdrop />
      <header className="top">
        <div className="bar">
          <h1>
            <img src="/icon.svg" alt="" width={38} height={38} /> Math Rosetta Stone
          </h1>
          <nav>
            {tabs.map(([id, label, Icon]) => (
              <a
                key={id}
                href={"#/" + (id === "practice" ? "" : id)}
                aria-current={screen === id && !session ? "page" : undefined}
                onClick={() => setSession(null)}
              >
                <Icon size={18} /> {label}
                {id === "story" && <span className="beta">Beta</span>}
              </a>
            ))}
            <a
              href="#/account"
              className={progress?.user ? "account-link signed-in" : "account-link"}
              aria-current={screen === "account" && !session ? "page" : undefined}
              onClick={() => setSession(null)}
            >
              {progress?.user ? (
                <>
                  <UserRound size={18} /> <span>{progress.user.username}</span>
                </>
              ) : (
                <>
                  <LogIn size={18} /> Log in
                </>
              )}
            </a>
          </nav>
        </div>
      </header>
      <main className="shell">{body}</main>
    </>
  );
}
