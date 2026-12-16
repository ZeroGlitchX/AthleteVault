import { randomBytes, scrypt as nodeScrypt } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  throw new Error("Run this command in an interactive terminal.");
}

let password = await readSecret("New emergency password: ");
let confirmation = await readSecret("Confirm emergency password: ");

if (password !== confirmation) {
  throw new Error("Passwords do not match.");
}

if (password.length < 20) {
  throw new Error("Use at least 20 characters.");
}

if (
  !/[a-z]/.test(password) ||
  !/[A-Z]/.test(password) ||
  !/[0-9]/.test(password) ||
  !/[^A-Za-z0-9]/.test(password)
) {
  throw new Error(
    "Include uppercase, lowercase, a number, and a symbol."
  );
}

const salt = randomBytes(16);
const options = {
  N: 65_536,
  r: 8,
  p: 1,
  maxmem: 128 * 1024 * 1024
};
const derivedKey = await deriveScrypt(password, salt, 64, options);
const passwordHash = [
  "scrypt",
  options.N,
  options.r,
  options.p,
  salt.toString("base64url"),
  derivedKey.toString("base64url")
].join(":");
const envPath = new URL("../.env", import.meta.url);
const env = await readFile(envPath, "utf8");
const nextLine = `BREAK_GLASS_PASSWORD_HASH=${passwordHash}`;
const nextEnv = /^BREAK_GLASS_PASSWORD_HASH=.*$/m.test(env)
  ? env.replace(/^BREAK_GLASS_PASSWORD_HASH=.*$/m, nextLine)
  : `${env.trimEnd()}\n${nextLine}\n`;

await writeFile(envPath, nextEnv, { mode: 0o600 });
password = "";
confirmation = "";

console.log("");
console.log("Updated BREAK_GLASS_PASSWORD_HASH in .env.");
console.log("Recreate the web container before testing the new password.");

function deriveScrypt(passwordValue, saltValue, keyLength, scryptOptions) {
  return new Promise((resolve, reject) => {
    nodeScrypt(
      passwordValue,
      saltValue,
      keyLength,
      scryptOptions,
      (error, derivedKeyValue) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKeyValue);
      }
    );
  });
}

function readSecret(prompt) {
  return new Promise((resolve) => {
    let value = "";
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");

    const onData = (character) => {
      if (character === "\u0003") {
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write("\n");
        process.exit(130);
      }

      if (character === "\r" || character === "\n") {
        process.stdin.off("data", onData);
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write("\n");
        resolve(value);
        return;
      }

      if (character === "\u007f" || character === "\b") {
        value = value.slice(0, -1);
        return;
      }

      if (character >= " ") {
        value += character;
      }
    };

    process.stdin.on("data", onData);
  });
}
