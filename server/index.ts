import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { resolve } from "node:path";
import express from "express";
import { createApp } from "./api.ts";
import { install, migrate, openDatabase } from "./db.ts";

const dev = process.argv.includes("--dev");
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const pool = openDatabase();

async function start() {
  if (dev && !process.env.DATABASE_URL) {
    execFileSync("docker", ["compose", "up", "-d", "--wait", "db"], { stdio: "inherit" });
    const { extract } = await import("../scripts/excel.ts");
    const { terms } = await extract();
    const inserted = await install(pool, terms, true);
    if (inserted) console.log(`Imported ${inserted} terms into the local database.`);
  }

  await migrate(pool);
  const check = await pool.query("SELECT 1 FROM rosetta.terms LIMIT 1");
  if (!check.rowCount) throw new Error("The catalog is empty. Run npm run db:import.");

  const app = createApp(pool);
  const server = createServer(app);
  if (dev) {
    const { createServer: createVite } = await import("vite");
    const vite = await createVite({ server: { middlewareMode: true, hmr: { server } } });
    app.use(vite.middlewares);
    server.on("close", () => void vite.close());
  } else {
    app.use(express.static("dist"));
    app.get("/{*path}", (req, res) => {
      if (req.path.startsWith("/terms/") || req.path.startsWith("/assets/")) {
        res.sendStatus(404);
        return;
      }
      res.sendFile(resolve("dist/index.html"));
    });
  }

  server.on("error", (error) => {
    console.error(error.message);
    process.exit(1);
  });
  server.listen(port, host, () =>
    console.log(`Math Rosetta Stone is running at http://${host}:${port}`),
  );
  function shutdown() {
    server.close();
    void pool.end();
  }
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch(async (error: Error) => {
  console.error(error.message);
  console.error("Check PostgreSQL and DATABASE_URL, then run npm run db:import.");
  await pool.end();
  process.exitCode = 1;
});
