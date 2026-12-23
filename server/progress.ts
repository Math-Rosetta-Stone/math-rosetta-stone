import type { Pool } from "pg";
import { guestRounds } from "../shared/guest.ts";
import {
  type GameStats,
  type Progress,
  type Round,
  type TopicStats,
  type User,
} from "../shared/types.ts";
import { transaction } from "./db.ts";

export class GuestLimitError extends Error {}

export async function saveRound(pool: Pool, learner: string, round: Round, guest: boolean) {
  return transaction(pool, async (client) => {
    // One guest's rounds are saved one at a time, so parallel requests cannot pass the limit.
    if (guest) await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [learner]);
    const inserted = await client.query(
      "INSERT INTO rosetta.rounds (learner, id, game) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
      [learner, round.id, round.game],
    );
    // Retrying after a lost response must not count a round twice.
    if (!inserted.rowCount) return false;
    if (guest) {
      const { rows } = await client.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM rosetta.rounds WHERE learner = $1",
        [learner],
      );
      if (rows[0].count > guestRounds) throw new GuestLimitError();
    }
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
  const { rows: topics } = await pool.query<TopicStats>(
    `SELECT t.topic, count(*)::int AS attempted,
            (count(*) FILTER (WHERE a.correct))::int AS correct
       FROM rosetta.answers a JOIN rosetta.terms t ON t.id = a.term_id
      WHERE a.learner = $1 GROUP BY t.topic`,
    [learner],
  );
  // One row per term: its latest answer, and whether any answer was ever right.
  const { rows: latest } = await pool.query<{ term_id: number; correct: boolean; solved: boolean }>(
    `SELECT DISTINCT ON (a.term_id) a.term_id, a.correct,
            bool_or(a.correct) OVER (PARTITION BY a.term_id) AS solved
       FROM rosetta.answers a
       JOIN rosetta.rounds r ON (a.learner, a.round_id) = (r.learner, r.id)
      WHERE a.learner = $1
      ORDER BY a.term_id, r.completed_at DESC, r.id DESC`,
    [learner],
  );
  const ids = (rows: typeof latest) => rows.map((answer) => answer.term_id);
  return {
    games,
    topics,
    practiced: latest.length,
    review: ids(latest.filter((answer) => !answer.correct)),
    mastered: ids(latest.filter((answer) => answer.correct)),
    solved: ids(latest.filter((answer) => answer.solved)),
    user,
    guestRoundsLeft: user
      ? null
      : Math.max(0, guestRounds - games.reduce((sum, game) => sum + game.rounds, 0)),
  };
}
