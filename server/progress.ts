import type { Pool } from "pg";
import { levelState } from "../shared/levels.ts";
import type { GameStats, Progress, Round, User } from "../shared/types.ts";
import { transaction } from "./db.ts";

export async function saveRound(pool: Pool, learner: string, round: Round) {
  return transaction(pool, async (client) => {
    const inserted = await client.query(
      "INSERT INTO rosetta.rounds (learner, id, game) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
      [learner, round.id, round.game],
    );
    // Retrying after a lost response must not count a round twice.
    if (!inserted.rowCount) return false;
    await client.query(
      `INSERT INTO rosetta.answers (learner, round_id, term_id, correct)
       SELECT $1, $2, "termId", correct
       FROM jsonb_to_recordset($3::jsonb) AS answer("termId" int, correct boolean)`,
      [learner, round.id, JSON.stringify(round.answers)],
    );
    return true;
  });
}

export async function progress(
  pool: Pool,
  learner: string,
  user: User | null = null,
): Promise<Progress> {
  const { rows: games } = await pool.query<GameStats>(
    `SELECT r.game, count(DISTINCT r.id)::int AS rounds, count(*)::int AS attempted,
            (count(*) FILTER (WHERE a.correct))::int AS correct
       FROM rosetta.rounds r
       JOIN rosetta.answers a ON (a.learner, a.round_id) = (r.learner, r.id)
      WHERE r.learner = $1 GROUP BY r.game`,
    [learner],
  );
  const { rows: latest } = await pool.query<{ term_id: number; correct: boolean }>(
    `SELECT DISTINCT ON (a.term_id) a.term_id, a.correct
       FROM rosetta.answers a
       JOIN rosetta.rounds r ON (a.learner, a.round_id) = (r.learner, r.id)
      WHERE a.learner = $1
      ORDER BY a.term_id, r.completed_at DESC, r.id DESC`,
    [learner],
  );
  const { rows: terms } = await pool.query<{ id: number; level: number }>(
    "SELECT id, level FROM rosetta.terms",
  );
  const mastered = latest.filter((answer) => answer.correct).map((answer) => answer.term_id);
  return {
    games,
    practiced: latest.length,
    review: latest.filter((answer) => !answer.correct).map((answer) => answer.term_id),
    mastered,
    ...levelState(terms, new Set(mastered)),
    user,
  };
}
