import { readFile, writeFile } from "node:fs/promises";

const envPath = new URL("../.env", import.meta.url);
const env = await readFile(envPath, "utf8");
const match = env.match(/^BREAK_GLASS_PASSWORD_HASH=(.*)$/m);

if (!match) {
  throw new Error("BREAK_GLASS_PASSWORD_HASH is missing from .env.");
}

const currentValue = match[1].trim().replace(/^'(.*)'$/, "$1");
const segments = currentValue.split("$");

if (segments.length === 6 && segments[0] === "scrypt") {
  const normalized = segments.join(":");
  const nextEnv = env.replace(
    /^BREAK_GLASS_PASSWORD_HASH=.*$/m,
    `BREAK_GLASS_PASSWORD_HASH=${normalized}`
  );
  await writeFile(envPath, nextEnv, { mode: 0o600 });
  console.log("Converted BREAK_GLASS_PASSWORD_HASH to interpolation-safe format.");
} else if (currentValue.split(":").length === 6) {
  console.log("BREAK_GLASS_PASSWORD_HASH is already interpolation-safe.");
} else {
  throw new Error("BREAK_GLASS_PASSWORD_HASH has an unexpected format.");
}
