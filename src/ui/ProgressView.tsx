import type { Progress, Term } from "../../shared/types.ts";
import { games } from "../games/index.ts";
import { storyLevels } from "../story/levels.ts";

interface Props {
  progress: Progress | null;
  terms: Term[];
  onReview: () => void;
}

export function ProgressView({ progress, terms, onReview }: Props) {
  if (!progress) return <p className="muted">Loading your progress…</p>;
  const review = terms.filter((t) => progress.review.includes(t.id));
  const stats = new Map(progress.games.map((g) => [g.game, g]));
  const mastered = new Set(progress.mastered);
  const solved = new Set(progress.solved);
  const topicStats = new Map(progress.topics.map((t) => [t.topic, t]));
  const topics = [...new Set(terms.map((t) => t.topic))].sort();
  return (
    <section className="progress">
      <div className="stats">
        <div className="stat">
          <strong>{progress.mastered.length}</strong>
          <span>terms mastered</span>
        </div>
        <div className="stat">
          <strong>{progress.practiced}</strong>
          <span>of {terms.length} terms practiced</span>
        </div>
        <div className="stat">
          <strong>{progress.games.reduce((n, g) => n + g.rounds, 0)}</strong>
          <span>rounds played</span>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Game</th>
            <th>Rounds</th>
            <th>Accuracy</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(games).map(([id, info]) => {
            const s = stats.get(id as keyof typeof games);
            return (
              <tr key={id}>
                <td>{info.title}</td>
                <td>{s?.rounds ?? 0}</td>
                <td>{s ? `${Math.round((100 * s.correct) / s.attempted)}%` : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h3>Topics</h3>
      <table className="topics">
        <thead>
          <tr>
            <th>Topic</th>
            <th>Accuracy</th>
            <th>Mastered</th>
            <th>Story levels</th>
          </tr>
        </thead>
        <tbody>
          {topics.map((topic) => {
            const s = topicStats.get(topic);
            const own = terms.filter((t) => t.topic === topic);
            const known = own.filter((t) => mastered.has(t.id)).length;
            const levels = storyLevels(terms, topic, solved);
            return (
              <tr key={topic}>
                <td>{topic}</td>
                <td>
                  {s ? (
                    <>
                      {Math.round((100 * s.correct) / s.attempted)}%{" "}
                      <span className="muted">
                        ({s.correct}/{s.attempted})
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  {known}/{own.length}
                  <span className="meter" aria-hidden="true">
                    <span style={{ width: `${(100 * known) / own.length}%` }} />
                  </span>
                </td>
                <td>
                  {levels.filter((l) => l.done).length}/{levels.length}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="hint">
        Accuracy counts every answer. A term is mastered when your latest answer was right.
      </p>
      <h3>Missed last time</h3>
      {review.length ? (
        <>
          <ul className="review">
            {review.map((t) => (
              <li key={t.id}>
                {t.word} <span className="tag">{t.topic}</span>
              </li>
            ))}
          </ul>
          <button className="primary" onClick={onReview}>
            Practice these
          </button>
        </>
      ) : (
        <p className="muted">Nothing to review. Terms you miss will show up here.</p>
      )}
    </section>
  );
}
