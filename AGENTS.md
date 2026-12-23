# Agent guide

Math vocabulary practice: six games, a dictionary with translations, accounts, practice and a story mode (beta).
Read `README.md` for setup, deployment and data updates. This file covers what you need to change code safely.

## Commands

```sh
npm run dev        # http://127.0.0.1:3000, starts the Compose database (needs Docker)
npm run check      # lint, unit tests, typecheck, build
npm run test:db    # API/import tests in a temporary database (needs `npm run db:up`)
npm run test:e2e   # Playwright; starts the dev server if it is not running
E2E_BASE_URL=https://localhost npm run test:e2e   # same tests against a running deployment
```

Run `check` for every change, `test:db` for `server/` or `scripts/`, and `test:e2e` for UI changes.
For changes to `Dockerfile`, `compose.yaml` or `deploy/`, start the `prod` profile and run the browser tests against it.
The browser tests create `e2e_*` accounts, so do not point them at the real site.

## Where things are

| Path                                          | Purpose                                                                                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `src/App.tsx`                                 | Screens (hash routes), round setup, results                                                                                        |
| `src/games/`                                  | One component per game; `index.ts` registers them, `Play.tsx` runs a round                                                         |
| `src/round.ts`                                | Pure game logic: answer grading, options, blanks, hiding the term in definitions                                                   |
| `src/story/`                                  | Story map: `world.ts` outlines the regions on the world map, `lands.ts` traces the trail on each land, `levels.ts` holds the rules |
| `src/ui/`, `src/styles/app.css`               | Other screens and all styles                                                                                                       |
| `shared/`                                     | Types and guest limits, used by both browser and server                                                                            |
| `server/api.ts`                               | All HTTP routes and input validation                                                                                               |
| `server/auth.ts`, `progress.ts`, `db.ts`      | Accounts and sessions, saved rounds, database access                                                                               |
| `server/schema.sql`                           | Whole schema, reapplied on every start                                                                                             |
| `scripts/`                                    | Workbook import and image lookup                                                                                                   |
| `data/`, `public/terms/`                      | Term workbook, reviewed fixes, illustrations                                                                                       |
| `deploy/nginx/`, `compose.yaml`, `Dockerfile` | Production stack                                                                                                                   |

## Rules that are easy to break

- **Node runs the TypeScript directly.** Import with the `.ts` extension and avoid syntax that needs compiling (enums, parameter properties). Only the frontend is bundled.
- **Terms come from `data/terms.xlsx`.** Never edit them in the database: production re-imports the workbook on every start.
- **Workbook IDs are permanent.** Saved answers reference them. Removing a row does not remove the term from existing databases.
- **`data/errata.json` maps ID, then lowercase column header, to `[original, replacement]`.** A fix is skipped once the workbook cell no longer equals `original`.
- **`schema.sql` must stay safe to rerun.** `CREATE TABLE IF NOT EXISTS` does not alter existing tables, so add columns with `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
- **Round IDs make saving retry-safe.** Keep the `ON CONFLICT DO NOTHING` behaviour.
- **A guest cookie must never identify an account** (see `identify` in `server/auth.ts`).
- **Scores are reported by the browser.** Fine for practice, not for grading students.
- **Definitions may contain `$LaTeX$`.** Render them with `MathText`, and do not alter text inside `$...$`.

## Adding a game

1. Add its ID to `gameIds` in `shared/types.ts`.
2. Add the ID to the `rounds.game` check in `server/schema.sql`, plus an `ALTER TABLE` that replaces the constraint in existing databases.
3. Create the component in `src/games/` (props in `types.ts`) and register it in `src/games/index.ts`.
4. If some terms cannot be used, handle that in `playable` in `src/round.ts`.
5. Add a browser test.

## Conventions

- Prettier with 100 columns; `oxlint` warnings fail the check.
- Plain SQL through `pg` with parameters. No ORM, no CSS framework.
- Never commit `.env` or `certs/`.
