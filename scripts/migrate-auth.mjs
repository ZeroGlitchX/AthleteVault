import { readFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "./db.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsPath = join(__dirname, "migrations");
const migrationFiles = (await readdir(migrationsPath))
  .filter((file) => file.endsWith(".sql"))
  .sort();
const client = createClient();

try {
  await client.connect();
  for (const migrationFile of migrationFiles) {
    const migration = await readFile(join(migrationsPath, migrationFile), "utf8");
    await client.query("begin");
    try {
      await client.query(migration);
      await client.query("commit");
      console.log(`Applied ${migrationFile}.`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }
} finally {
  await client.end();
}
