import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "./db.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(__dirname, "schema.sql");
const schema = await readFile(schemaPath, "utf8");
const client = createClient();

try {
  await client.connect();
  await client.query(schema);
  console.log("Database schema reset complete.");
} finally {
  await client.end();
}
