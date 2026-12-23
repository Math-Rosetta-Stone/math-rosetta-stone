# Math Rosetta Stone

Practice math vocabulary through six games, with a dictionary of illustrations and translations in seven languages.

- **Stack:** React + Vite frontend, Express API, PostgreSQL through `pg` (no ORM).
- **Data:** `data/terms.xlsx` is the source of truth. `data/errata.json` holds reviewed fixes, applied only while the original cell is unchanged. Images live in `public/terms/`.
- **Games:** multiple choice, matching, fill in the blank, name the picture, listening (browser speech), hangman.
- **Accounts:** guests are tracked by an anonymous cookie. Signing up keeps guest progress, and logging in merges it into the account. Passwords are hashed with scrypt, and sessions are stored in PostgreSQL.
- **Guests:** they play a fixed sample of 40 terms (four per topic, levels 1 to 5) and can finish 10 rounds, then need an account. The server enforces the round limit; the sample is chosen in the browser. Edit both in `shared/guest.ts`. Clearing cookies starts a new guest.
- **Practice:** signed-in learners can play any term in any game, by topic or all together.
- **Story (beta):** each topic is a land with a path of 3 to 12 short levels, easiest terms first. Getting half of a level's terms right once opens the next. Right answers in practice count too, and a level never locks again. The rules are in `src/story/levels.ts` and the map art is in `public/lands/` (generated with Codex).
- **Progress:** accuracy per game and per topic, terms mastered (latest answer right) and story levels.
- **Typed answers:** typos and word families ("divide" for "Division") count as correct, with the exact term shown. Typing a different catalog term never counts (`grade` in `src/round.ts`).

New here? Run it locally with the steps below, then read [AGENTS.md](AGENTS.md) for the code map, the rules that are easy to break and how to add a game. AI agents read the same file.

## Run locally

Needs Node 22.18+ and Docker.

```sh
npm install
npm run dev        # starts the Compose database, imports the workbook if empty, serves http://127.0.0.1:3000
```

To use another database, set `DATABASE_URL` (see `.env.example`), then run `npm run db:import`.

Common problems:

- **Cannot connect to Docker:** start Docker Desktop or OrbStack first.
- **Port in use:** set `PORT` or `ROSETTA_DB_PORT` in `.env`.
- **Start over with an empty database:** `docker compose down -v`. This deletes all local accounts and progress.

## Update the terms

Edit `data/terms.xlsx`, then:

```sh
npm run db:check   # validate the workbook and image links without writing
npm run db:import  # upsert terms by workbook ID
```

## Checks

```sh
npm run check      # lint, unit tests, typecheck and production build
npm run test:db    # API and import tests against a temporary PostgreSQL database
npm run test:e2e   # Playwright tests against the dev server (first time: npx playwright install chromium)
```

`npm run test:db` needs the local database (`npm run db:up`). To run the browser tests against a local production stack, set `E2E_BASE_URL`, for example `E2E_BASE_URL=https://localhost npm run test:e2e`. They create test accounts, so do not run them against the real site.

## Deploy (Docker + nginx + HTTPS)

On the server (`kielstra-vm.utsc.utoronto.ca`, reached through the UofT VPN):

```sh
git clone https://github.com/Math-Rosetta-Stone/math-rosetta-stone.git
cd math-rosetta-stone
cp .env.example .env   # uncomment and set POSTGRES_PASSWORD (before the first start) and DOMAIN
docker compose --profile prod up -d --build --wait
```

Use only letters and digits in `POSTGRES_PASSWORD` (for example from `openssl rand -hex 24`), because it becomes part of a URL. PostgreSQL keeps the password from the first start, so changing `.env` later does not change it.

This starts PostgreSQL, the app (it imports `data/terms.xlsx` on every start, which changes nothing if the data is unchanged) and nginx. nginx redirects HTTP to HTTPS and serves the certificate in `./certs/`:

- **No certificate yet:** nginx creates a self-signed one, so HTTPS works with a browser warning.
- **Certificate from UofT IT (or any CA):** save it as `certs/fullchain.pem` and the key as `certs/privkey.pem`, then `docker compose --profile prod restart nginx`.
- **Let's Encrypt:** works only if the domain is reachable from the internet on port 80. Run `docker compose --profile letsencrypt run --rm certbot`, then restart nginx. Rerun the certbot command monthly (for example from cron) to renew; nginx reloads certificates every 6 hours.

To update: `git pull`, then `docker compose --profile prod up -d --build --wait`. The site is down for a few seconds while the app restarts.

Useful commands on the server:

```sh
docker compose --profile prod ps                  # all three services should be up, db and app healthy
docker compose --profile prod logs -f app nginx
docker compose exec -T db pg_dump -U rosetta rosetta > backup.sql   # accounts and progress
```

Never run `docker compose down -v` on the server: `-v` deletes the database.

## Known gaps

- 16 rows in the workbook name an image that is not in `public/terms/`. The import lists them as warnings, and those terms still work.
- Translated definitions cover 275 of 285 terms in every language, but the translated term itself is mostly missing from the workbook: 78 in French, 2 in Chinese and none in the other languages.
- There is no password reset, because accounts have no email address.
- Database backups are manual.
