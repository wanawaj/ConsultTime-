import { ensureSchema, closePool } from "../db/postgres.mjs";

try {
  await ensureSchema();
  console.log("ConsultTime PostgreSQL schema, OTP and rate limits are ready.");
} catch (error) {
  console.error("Database migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
