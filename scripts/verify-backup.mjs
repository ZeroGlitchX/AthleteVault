import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { access, readFile, readdir } from "node:fs/promises";
import { basename, dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadDatabaseSettings,
  runCommand,
  spawnCommand
} from "./backup-utils.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");
const backupDir = join(rootDir, "backups");
const { user } = await loadDatabaseSettings(rootDir);
const backupPath = await resolveBackupPath(process.argv[2]);
const verifyDatabase = `athletevault_verify_${Date.now()}_${process.pid}`;

await verifyManifest(backupPath);

try {
  await runCommand(
    "docker",
    ["compose", "exec", "-T", "db", "createdb", "-U", user, verifyDatabase],
    { cwd: rootDir }
  );
  await restoreBackup();
  const { stdout } = await runCommand(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "db",
      "psql",
      "-U",
      user,
      "-d",
      verifyDatabase,
      "-At",
      "-F",
      "|",
      "-c",
      `
      select
        (select count(*) from organizations),
        (select count(*) from users),
        (select count(*) from teams),
        (select count(*) from players),
        (select count(*) from games);
      `
    ],
    { cwd: rootDir }
  );
  const [organizations, users, teams, players, games] = stdout.trim().split("|");

  if ([organizations, users, teams, players, games].some((value) => !value)) {
    throw new Error("Restored database did not return all core table counts.");
  }

  console.log(`Backup verified: ${backupPath}`);
  console.log(
    `Core rows: ${organizations} organizations, ${users} users, ${teams} teams, ${players} players, ${games} games`
  );
} finally {
  await runCommand(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "db",
      "dropdb",
      "-U",
      user,
      "--if-exists",
      verifyDatabase
    ],
    { cwd: rootDir }
  ).catch((error) => {
    console.error(`Unable to remove verification database: ${error.message}`);
  });
}

async function restoreBackup() {
  const child = spawnCommand(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "db",
      "pg_restore",
      "-U",
      user,
      "-d",
      verifyDatabase,
      "--no-owner",
      "--no-acl",
      "--exit-on-error"
    ],
    {
      cwd: rootDir,
      stdio: ["pipe", "pipe", "pipe"]
    }
  );
  let stderr = "";

  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  createReadStream(backupPath).pipe(child.stdin);

  await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(
        new Error(
          `pg_restore failed with exit code ${code}: ${
            stderr.trim() || "No error output"
          }`
        )
      );
    });
  });
}

async function verifyManifest(path) {
  const manifestPath = `${path}.json`;

  try {
    await access(manifestPath);
  } catch {
    throw new Error(`Backup manifest is missing: ${manifestPath}`);
  }

  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const actualHash = createHash("sha256")
    .update(await readFile(path))
    .digest("hex");

  if (manifest.sha256 !== actualHash) {
    throw new Error(
      `Backup checksum mismatch for ${basename(path)}. Expected ${manifest.sha256}, received ${actualHash}.`
    );
  }
}

async function resolveBackupPath(argument) {
  if (argument) {
    const path = isAbsolute(argument) ? argument : join(rootDir, argument);
    await access(path);
    return path;
  }

  const backups = (await readdir(backupDir))
    .filter((entry) => entry.endsWith(".dump"))
    .sort()
    .reverse();

  if (!backups[0]) {
    throw new Error(
      "No database backup found. Run `npm run db:backup` first or provide a backup path."
    );
  }

  return join(backupDir, backups[0]);
}
