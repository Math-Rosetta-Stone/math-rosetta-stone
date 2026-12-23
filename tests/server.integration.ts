import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import { extract } from "../scripts/excel.ts";
import { createApp } from "../server/api.ts";
import { catalog, install } from "../server/db.ts";
import { guestRounds } from "../shared/guest.ts";
import { temporaryDatabase } from "./database.ts";

test("real PostgreSQL import, round transactions and learner isolation", async (t) => {
  const database = await temporaryDatabase();
  const { pool } = database;
  const { terms } = await extract();
  const server = createApp(pool).listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    await database.close();
  });
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}/api`;

  await t.test("re-import changes nothing and updates retain other terms", async () => {
    assert.equal(await install(pool, terms), 285);
    assert.equal(await install(pool, terms), 0);
    assert.equal(await install(pool, [{ ...terms[0], word: "Test update" }]), 1);
    const after = await catalog(pool);
    assert.equal(after.length, 285);
    assert.equal(after[0].word, "Test update");
    assert.equal(await install(pool, terms, true), 0);
    assert.equal(await install(pool, terms), 1);
    const response = await fetch(url + "/terms");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), JSON.parse(JSON.stringify(terms)));
  });

  await t.test("invalid batches leave existing rows untouched", async () => {
    await assert.rejects(
      install(pool, [
        { ...terms[0], word: "This must roll back" },
        { ...terms[1], level: -1 },
      ]),
    );
    assert.equal((await catalog(pool))[0].word, terms[0].word);
  });

  // Topic and account fields have their own tests below.
  const core = async (response: Response) => {
    const { games, practiced, review } = await response.json();
    return { games, practiced, review };
  };
  const empty = { games: [], practiced: 0, review: [] };
  const initial = await fetch(url + "/progress");
  assert.deepEqual(await core(initial), empty);
  const setCookie = initial.headers.get("set-cookie")!;
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Lax/);
  const cookie = setCookie.split(";")[0];
  const submit = (body: unknown) =>
    fetch(url + "/rounds", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify(body),
    });
  const round = {
    id: randomUUID(),
    game: "fib",
    answers: [
      { termId: 1, correct: true },
      { termId: 2, correct: false },
    ],
  };

  await t.test(
    "invalid payloads, duplicate terms and unknown IDs cannot create rounds",
    async () => {
      for (const invalid of [
        {},
        { ...round, answers: [] },
        { ...round, game: "unknown" },
        { ...round, answers: [{ termId: 1, correct: "false" }] },
        { ...round, answers: [round.answers[0], round.answers[0]] },
        { ...round, answers: [...round.answers, { termId: 9999, correct: false }] },
      ])
        assert.equal((await submit(invalid)).status, 400);
      assert.equal((await pool.query("SELECT * FROM rosetta.rounds")).rowCount, 0);
      assert.equal((await pool.query("SELECT * FROM rosetta.answers")).rowCount, 0);
      assert.equal((await fetch(url + "/missing")).status, 404);
    },
  );

  await t.test(
    "concurrent retries produce one result and a second guest stays separate",
    async () => {
      const saved = await Promise.all([submit(round), submit(round)]);
      assert.deepEqual(saved.map((r) => r.status).sort(), [200, 201]);
      const expected = {
        games: [{ game: "fib", rounds: 1, attempted: 2, correct: 1 }],
        practiced: 2,
        review: [2],
      };
      for (const response of saved) assert.deepEqual(await core(response), expected);
      assert.deepEqual(await core(await fetch(url + "/progress")), empty);
      assert.equal(await install(pool, terms), 0);
      assert.deepEqual(
        await core(await fetch(url + "/progress", { headers: { cookie } })),
        expected,
      );
      const next = await submit({
        ...round,
        id: randomUUID(),
        answers: [{ termId: 2, correct: true }],
      });
      assert.deepEqual(await core(next), {
        games: [{ game: "fib", rounds: 2, attempted: 3, correct: 2 }],
        practiced: 2,
        review: [],
      });
    },
  );

  const cookieOf = (response: Response) =>
    response.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .filter((c) => !c.endsWith("="))
      .join("; ");
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(url + path, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  await t.test("topics count every answer and solved terms stay solved", async () => {
    const guest = { cookie: cookieOf(await fetch(url + "/progress")) };
    const [first, second] = terms.filter((term) => term.topic === "Algebra");
    const other = terms.find((term) => term.topic === "Sets")!;
    const play = (answers: [number, boolean][]) =>
      post(
        "/rounds",
        {
          id: randomUUID(),
          game: "mcq",
          answers: answers.map(([termId, correct]) => ({ termId, correct })),
        },
        guest,
      );
    await play([
      [first.id, true],
      [second.id, false],
      [other.id, false],
    ]);
    const state = await (await play([[first.id, false]])).json();
    const byTopic = (a: { topic: string }, b: { topic: string }) => a.topic.localeCompare(b.topic);
    assert.deepEqual(state.topics.sort(byTopic), [
      { topic: "Algebra", attempted: 3, correct: 1 },
      { topic: "Sets", attempted: 1, correct: 0 },
    ]);
    assert.deepEqual(state.mastered, [], "the latest answer was wrong");
    assert.deepEqual(state.solved, [first.id]);
  });

  await t.test("accounts keep guest progress, merge on login and end on logout", async () => {
    const guest = cookieOf(await fetch(url + "/progress"));
    await post(
      "/rounds",
      { id: randomUUID(), game: "hangman", answers: [{ termId: 3, correct: true }] },
      { cookie: guest },
    );

    for (const invalid of [
      { username: "ab", password: "long enough" },
      { username: "ada", password: "short" },
      {},
    ]) {
      assert.equal((await post("/signup", invalid, { cookie: guest })).status, 400);
    }
    const signup = await post(
      "/signup",
      { username: "Ada", password: "correct horse" },
      { cookie: guest },
    );
    assert.equal(signup.status, 201);
    const signedUp = await signup.json();
    assert.deepEqual(signedUp.user, { username: "Ada" });
    assert.equal(signedUp.practiced, 1, "guest progress becomes the account's");
    const session = cookieOf(signup);
    assert.match(session, /^rosetta_session=/);
    assert.match(signup.headers.getSetCookie().join(), /rosetta_learner=;/, "guest cookie cleared");
    assert.equal((await post("/signup", { username: "ada", password: "another one" })).status, 409);

    // The old guest ID now belongs to the account and must not grant access to it.
    const reused = await (await fetch(url + "/progress", { headers: { cookie: guest } })).json();
    assert.equal(reused.user, null);
    assert.equal(reused.practiced, 0);

    assert.equal((await post("/logout", {}, { cookie: session })).status, 204);
    const afterLogout = await fetch(url + "/progress", { headers: { cookie: session } });
    assert.equal((await afterLogout.json()).user, null);

    const otherGuest = cookieOf(await fetch(url + "/progress"));
    await post(
      "/rounds",
      { id: randomUUID(), game: "fib", answers: [{ termId: 4, correct: false }] },
      { cookie: otherGuest },
    );
    const wrong = await post(
      "/login",
      { username: "ada", password: "wrong password" },
      { cookie: otherGuest },
    );
    assert.equal(wrong.status, 401);
    const login = await post(
      "/login",
      { username: "ADA", password: "correct horse" },
      { cookie: otherGuest },
    );
    assert.equal(login.status, 200);
    const merged = await login.json();
    assert.equal(merged.user.username, "Ada");
    assert.equal(merged.practiced, 2);
    assert.deepEqual(merged.review, [4]);
    const leftover = await fetch(url + "/progress", { headers: { cookie: otherGuest } });
    assert.equal((await leftover.json()).practiced, 0);

    const stored = await pool.query("SELECT password_hash FROM rosetta.users");
    assert.match(stored.rows[0].password_hash, /^scrypt\$/);
  });

  await t.test("guests must sign up after their free rounds", async () => {
    const guest = { cookie: cookieOf(await fetch(url + "/progress")) };
    const newRound = () => ({
      id: randomUUID(),
      game: "mcq",
      answers: [{ termId: 1, correct: true }],
    });
    const rounds = Array.from({ length: guestRounds + 3 }, newRound);
    const saved = await Promise.all(rounds.map((r) => post("/rounds", r, guest)));
    assert.equal(saved.filter((r) => r.status === 201).length, guestRounds);
    assert.equal(saved.filter((r) => r.status === 403).length, 3);
    const accepted = rounds[saved.findIndex((r) => r.status === 201)];
    assert.equal((await post("/rounds", accepted, guest)).status, 200, "retries still succeed");
    const state = await (await fetch(url + "/progress", { headers: guest })).json();
    assert.equal(state.guestRoundsLeft, 0);

    const signup = await post("/signup", { username: "grace", password: "correct horse" }, guest);
    assert.equal((await signup.json()).guestRoundsLeft, null);
    const account = { cookie: cookieOf(signup) };
    const next = await post("/rounds", newRound(), account);
    assert.equal(next.status, 201);
    assert.equal((await next.json()).games[0].rounds, guestRounds + 1);
  });

  await t.test("repeated wrong passwords are rate limited", async () => {
    for (let i = 0; i < 9; i++) {
      const attempt = await post("/login", { username: "ada", password: "wrong guess" });
      assert.equal(attempt.status, 401);
    }
    const blocked = await post("/login", { username: "ada", password: "correct horse" });
    assert.equal(blocked.status, 429);
  });
});
