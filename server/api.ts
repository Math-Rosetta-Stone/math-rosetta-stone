import compression from "compression";
import express, { type ErrorRequestHandler } from "express";
import type { Pool } from "pg";
import { z } from "zod";
import { guestRounds } from "../shared/guest.ts";
import { gameIds } from "../shared/types.ts";
import {
  adoptGuestRounds,
  createAccount,
  credentials,
  endSession,
  findAccount,
  identify,
  recordFailure,
  startSession,
  tooManyFailures,
} from "./auth.ts";
import { catalog } from "./db.ts";
import { GuestLimitError, progress, saveRound } from "./progress.ts";

const roundSchema = z.object({
  id: z.uuid(),
  game: z.enum(gameIds),
  answers: z
    .array(
      z.object({
        termId: z.int32().positive(),
        correct: z.boolean(),
      }),
    )
    .min(1)
    .max(50)
    .refine((answers) => new Set(answers.map((a) => a.termId)).size === answers.length),
});

const reportError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
    res.status(error.status).json({ error: "Invalid JSON request." });
  } else if (error instanceof GuestLimitError) {
    res.status(403).json({
      error: `You have played your ${guestRounds} free rounds. Sign up to keep playing.`,
    });
  } else if (error.code === "23505" && error.constraint === "users_username_key") {
    res.status(409).json({ error: "That username is taken." });
  } else if (error.code === "23503") {
    res
      .status(400)
      .json({ error: "A term is missing from the catalog. Refresh to load the latest terms." });
  } else {
    console.error("Database request failed", error.message);
    res.status(503).json({ error: "The database is unavailable. Please try again." });
  }
};

export function createApp(pool: Pool) {
  const app = express();
  app.disable("x-powered-by");
  // Behind nginx, X-Forwarded-Proto tells Express the request was HTTPS (for secure cookies).
  if (process.env.TRUST_PROXY) app.set("trust proxy", process.env.TRUST_PROXY);
  app.use(compression());
  app.use("/api", express.json({ limit: "8kb" }), (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.get("/api/terms", async (_req, res) => {
    res.json(await catalog(pool));
  });
  app.get("/api/progress", async (req, res) => {
    const learner = await identify(pool, req, res);
    res.json(await progress(pool, learner.id, learner.user));
  });

  app.post("/api/signup", async (req, res) => {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          "Use 3-32 letters, numbers, dots, dashes or underscores, and a password of at least 8 characters.",
      });
      return;
    }
    const learner = await identify(pool, req, res);
    const user = await createAccount(pool, learner, parsed.data.username, parsed.data.password);
    await startSession(pool, req, res, user.id);
    res.status(201).json(await progress(pool, user.id, { username: user.username }));
  });

  app.post("/api/login", async (req, res) => {
    const parsed = credentials.safeParse(req.body);
    const username = parsed.data?.username ?? "";
    if (parsed.success && tooManyFailures(username)) {
      res.status(429).json({ error: "Too many failed attempts. Try again in 15 minutes." });
      return;
    }
    const user = parsed.success ? await findAccount(pool, username, parsed.data.password) : null;
    if (!user) {
      if (parsed.success) recordFailure(username);
      res.status(401).json({ error: "Wrong username or password." });
      return;
    }
    const learner = await identify(pool, req, res);
    if (learner.guest) await adoptGuestRounds(pool, learner.id, user.id);
    await startSession(pool, req, res, user.id);
    res.json(await progress(pool, user.id, { username: user.username }));
  });

  app.post("/api/logout", async (req, res) => {
    await endSession(pool, req, res);
    res.status(204).end();
  });
  app.post("/api/rounds", async (req, res) => {
    const parsed = roundSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "A round needs a valid game and one answer per term." });
      return;
    }
    const learner = await identify(pool, req, res);
    const created = await saveRound(pool, learner.id, parsed.data, learner.guest);
    res.status(created ? 201 : 200).json(await progress(pool, learner.id, learner.user));
  });
  app.use("/api", (_req, res) => res.status(404).json({ error: "Unknown endpoint." }));
  app.use(reportError);
  return app;
}
