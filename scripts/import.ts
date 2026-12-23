import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { install, openDatabase } from "../server/db.ts";
import { extract } from "./excel.ts";

async function main() {
  const { values, positionals } = parseArgs({
    options: { "dry-run": { type: "boolean" } },
    allowPositionals: true,
  });
  const paths = positionals.map(path => resolve(path));
  const { terms, warnings } = await extract(paths.length ? paths : undefined);
  const topics = new Set(terms.map(term => term.topic));
  const images = terms.filter(term => term.image);
  const definitions = terms.flatMap(term => Object.values(term.translations)).filter(t => t.definition);
  console.log(`${terms.length} terms across ${topics.size} topics, ${images.length} illustrated, ${definitions.length} translated definitions.`);
  for (const warning of warnings) console.warn(warning);
  if (values["dry-run"]) return;
  const pool = openDatabase();
  try {
    const changed = await install(pool, terms);
    console.log(`PostgreSQL: ${changed} inserted or changed, ${terms.length - changed} unchanged.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
