import { readFile } from "node:fs/promises";
import { Pool, type PoolClient } from "pg";
import type { Term } from "../shared/types.ts";

export function localDatabaseUrl() {
  const port = process.env.ROSETTA_DB_PORT ?? "54329";
  return `postgresql://rosetta:rosetta-local@127.0.0.1:${port}/rosetta`;
}

export function openDatabase(connectionString = process.env.DATABASE_URL || localDatabaseUrl()) {
  const pool = new Pool({
    connectionString,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 15000,
  });
  pool.on("error", (error) => console.error("Idle PostgreSQL connection failed", error.message));
  return pool;
}

export async function transaction<T>(pool: Pool, task: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await task(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

const schema = () => readFile(new URL("./schema.sql", import.meta.url), "utf8");

// The schema is idempotent. Two local dev servers may start against an empty database at once.
async function applySchema(client: PoolClient) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('rosetta.import'))");
  await client.query(await schema());
}

export async function migrate(pool: Pool) {
  await transaction(pool, applySchema);
}

export async function install(pool: Pool, terms: Term[], onlyIfEmpty = false) {
  if (!terms.length) throw new Error("No terms to import");
  return transaction(pool, async (client) => {
    await applySchema(client);
    if (onlyIfEmpty && (await client.query("SELECT 1 FROM rosetta.terms LIMIT 1")).rowCount) {
      return 0;
    }
    const result = await client.query(
      `INSERT INTO rosetta.terms AS current_term
        SELECT * FROM jsonb_populate_recordset(NULL::rosetta.terms, $1::jsonb)
        ON CONFLICT (id) DO UPDATE SET
          topic = EXCLUDED.topic,
          level = EXCLUDED.level,
          word = EXCLUDED.word,
          definition = EXCLUDED.definition,
          example = EXCLUDED.example,
          image = EXCLUDED.image,
          thumbnail = EXCLUDED.thumbnail,
          courses = EXCLUDED.courses,
          translations = EXCLUDED.translations
        WHERE current_term IS DISTINCT FROM EXCLUDED`,
      [JSON.stringify(terms)],
    );
    return result.rowCount ?? 0;
  });
}

export async function catalog(pool: Pool): Promise<Term[]> {
  const { rows } = await pool.query<Term>(
    `SELECT id, topic, level, word, definition, example, image, thumbnail, courses, translations
     FROM rosetta.terms ORDER BY id`,
  );
  return rows;
}
