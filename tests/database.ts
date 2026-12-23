import { randomUUID } from "node:crypto";
import { localDatabaseUrl, openDatabase } from "../server/db.ts";

// Test runs never use DATABASE_URL. Only a freshly allocated database is writable.
export async function temporaryDatabase() {
  const url = new URL(process.env.TEST_DATABASE_URL || localDatabaseUrl());
  const admin = openDatabase(url.href);
  const name = "rosetta_test_" + randomUUID().replaceAll("-", "");
  try {
    await admin.query(`CREATE DATABASE ${name}`);
  } catch (error) {
    await admin.end();
    throw error;
  }
  url.pathname = "/" + name;
  const pool = openDatabase(url.href);
  return {
    pool,
    async close() {
      await pool.end();
      try {
        await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
      } finally {
        await admin.end();
      }
    },
  };
}
