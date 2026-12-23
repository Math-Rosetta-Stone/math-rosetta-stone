import { Lock, Trophy } from "lucide-react";
import type { Progress } from "../../shared/types.ts";

export function LevelCard({ progress, unlocked }: { progress: Progress; unlocked: number }) {
  const next = progress.next;
  return (
    <div className="card level">
      <div className="level-badge" aria-hidden="true">
        {progress.level}
      </div>
      <div className="level-info">
        <strong>
          Level {progress.level} · {unlocked} terms unlocked
        </strong>
        {next ? (
          <>
            <div
              className="meter"
              role="progressbar"
              aria-label={`Progress to level ${next.level}`}
              aria-valuenow={next.mastered}
              aria-valuemax={next.needed}
            >
              <span style={{ width: `${(100 * next.mastered) / next.needed}%` }} />
            </div>
            <span className="muted">
              <Lock size={14} /> Master {next.needed - next.mastered} more level {progress.level}{" "}
              {next.needed - next.mastered === 1 ? "term" : "terms"} to unlock level {next.level} (
              {next.unlocks} new terms)
            </span>
          </>
        ) : (
          <span className="muted">
            <Trophy size={14} /> Every level is unlocked.
          </span>
        )}
      </div>
    </div>
  );
}
