import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { readFileSync } from "fs";
import { resolve } from "path";
import postgres from "postgres";

let container: Awaited<ReturnType<PostgreSqlContainer["start"]>>;

export async function setup() {
  container = await new PostgreSqlContainer().start();

  const connectionString = container.getConnectionUri();
  const sql = postgres(connectionString);

  const migrationsDir = resolve(__dirname, "../../../supabase/migrations");
  const schema = readFileSync(
    resolve(migrationsDir, "001_initial_schema.sql"),
    "utf-8"
  );
  const disableRls = readFileSync(
    resolve(migrationsDir, "002_disable_rls_dev.sql"),
    "utf-8"
  );

  await sql.unsafe(schema);
  await sql.unsafe(disableRls);
  await sql.end();

  process.env.TEST_DATABASE_URL = connectionString;
}

export async function teardown() {
  if (container) {
    await container.stop();
  }
}
