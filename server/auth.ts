import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import type { User } from "../shared/types.ts";
import { transaction } from "./db.ts";

const derive = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  length: number,
) => Promise<Buffer>;
const sessionDays = 30;
const guestCookie = "rosetta_learner";
const sessionCookie = "rosetta_session";

export const credentials = z.object({
  username: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_.-]{3,32}$/),
  password: z.string().min(8).max(200),
});

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

// A hash that never matches, so unknown usernames take as long as wrong passwords.
const decoy = hashPassword(randomUUID());

export async function verifyPassword(password: string, stored: string | undefined) {
  const [scheme, salt, hash] = (stored ?? (await decoy)).split("$");
  if (scheme !== "scrypt") return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"), expected.length);
  return stored !== undefined && timingSafeEqual(actual, expected);
}

function cookie(req: Request, res: Response, name: string, value: string, days: number) {
  res.cookie(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure || process.env.SECURE_COOKIES === "true",
    maxAge: days * 24 * 60 * 60 * 1000,
  });
}

function readCookie(req: Request, name: string) {
  return req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1];
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest();

export interface Learner {
  id: string;
  user: User | null;
  guest: boolean;
}

// Signed-in requests use the session's account. Everyone else gets an anonymous guest ID.
// A guest cookie may never name an account, or logging out would leave the account open.
export async function identify(pool: Pool, req: Request, res: Response): Promise<Learner> {
  const token = readCookie(req, sessionCookie);
  if (token) {
    const { rows } = await pool.query<{ id: string; username: string }>(
      `SELECT u.id, u.username FROM rosetta.sessions s JOIN rosetta.users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [tokenHash(token)],
    );
    if (rows[0]) return { id: rows[0].id, user: { username: rows[0].username }, guest: false };
    res.clearCookie(sessionCookie);
  }
  const parsed = z.uuid().safeParse(readCookie(req, guestCookie));
  if (parsed.success) {
    const taken = await pool.query("SELECT 1 FROM rosetta.users WHERE id = $1", [parsed.data]);
    if (!taken.rowCount) return { id: parsed.data, user: null, guest: true };
  }
  const id = randomUUID();
  cookie(req, res, guestCookie, id, 365);
  return { id, user: null, guest: true };
}

export async function startSession(
  client: Pool | PoolClient,
  req: Request,
  res: Response,
  userId: string,
) {
  const token = randomBytes(32).toString("base64url");
  await client.query("DELETE FROM rosetta.sessions WHERE expires_at < now()");
  await client.query(
    `INSERT INTO rosetta.sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [tokenHash(token), userId, sessionDays],
  );
  cookie(req, res, sessionCookie, token, sessionDays);
  res.clearCookie(guestCookie);
}

export async function endSession(pool: Pool, req: Request, res: Response) {
  const token = readCookie(req, sessionCookie);
  if (token)
    await pool.query("DELETE FROM rosetta.sessions WHERE token_hash = $1", [tokenHash(token)]);
  res.clearCookie(sessionCookie);
}

export async function createAccount(
  pool: Pool,
  learner: Learner,
  username: string,
  password: string,
) {
  const hash = await hashPassword(password);
  // Guests keep their progress: the account takes over the guest's learner ID.
  const id = learner.guest ? learner.id : randomUUID();
  await pool.query("INSERT INTO rosetta.users (id, username, password_hash) VALUES ($1, $2, $3)", [
    id,
    username,
    hash,
  ]);
  return { id, username };
}

export async function findAccount(pool: Pool, username: string, password: string) {
  const { rows } = await pool.query<{ id: string; username: string; password_hash: string }>(
    "SELECT id, username, password_hash FROM rosetta.users WHERE lower(username) = lower($1)",
    [username],
  );
  return (await verifyPassword(password, rows[0]?.password_hash)) ? rows[0] : null;
}

// Rounds played as a guest before logging in move to the account.
export async function adoptGuestRounds(pool: Pool, guest: string, userId: string) {
  if (guest === userId) return;
  await transaction(pool, async (client) => {
    await client.query(
      `INSERT INTO rosetta.rounds (learner, id, game, completed_at)
       SELECT $2, id, game, completed_at FROM rosetta.rounds WHERE learner = $1
       ON CONFLICT DO NOTHING`,
      [guest, userId],
    );
    await client.query(
      `INSERT INTO rosetta.answers (learner, round_id, term_id, correct)
       SELECT $2, round_id, term_id, correct FROM rosetta.answers WHERE learner = $1
       ON CONFLICT DO NOTHING`,
      [guest, userId],
    );
    await client.query("DELETE FROM rosetta.rounds WHERE learner = $1", [guest]);
  });
}

// Slows password guessing for one username. Per process, which is enough for one app container.
const failures = new Map<string, number[]>();
const failureWindow = 15 * 60 * 1000;

export function tooManyFailures(username: string) {
  const key = username.toLowerCase();
  const recent = (failures.get(key) ?? []).filter((t) => Date.now() - t < failureWindow);
  failures.set(key, recent);
  return recent.length >= 10;
}

export function recordFailure(username: string) {
  const key = username.toLowerCase();
  failures.set(key, [...(failures.get(key) ?? []), Date.now()]);
}
