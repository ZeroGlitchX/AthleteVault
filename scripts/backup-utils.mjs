import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function loadDatabaseSettings(rootDir) {
  const fileValues = await readEnvFile(join(rootDir, ".env"));

  return {
    database: process.env.POSTGRES_DB ?? fileValues.POSTGRES_DB ?? "athletevault_dev",
    user: process.env.POSTGRES_USER ?? fileValues.POSTGRES_USER ?? "athletevault"
  };
}

export function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: process.env,
      stdio: options.stdio ?? ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";

    child.stdout?.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr?.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }

      reject(
        new Error(
          `${command} ${args.join(" ")} failed with exit code ${code}: ${
            stderr.trim() || "No error output"
          }`
        )
      );
    });
  });
}

export function spawnCommand(command, args, options = {}) {
  return spawn(command, args, {
    cwd: options.cwd,
    env: process.env,
    stdio: options.stdio ?? ["pipe", "pipe", "pipe"]
  });
}

async function readEnvFile(path) {
  try {
    const contents = await readFile(path, "utf8");

    return Object.fromEntries(
      contents
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#") && line.includes("="))
        .map((line) => {
          const separator = line.indexOf("=");
          return [
            line.slice(0, separator),
            line.slice(separator + 1).replace(/^['"]|['"]$/g, "")
          ];
        })
    );
  } catch (error) {
    if (error?.code === "ENOENT") {
      return {};
    }

    throw error;
  }
}
