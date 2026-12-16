import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadDatabaseSettings,
  spawnCommand
} from "./backup-utils.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");
const backupDir = join(rootDir, "backups");
const retentionDays = readPositiveInteger(
  process.env.BACKUP_RETENTION_DAYS,
  14
);
const { database, user } = await loadDatabaseSettings(rootDir);
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const baseName = `${database}-${timestamp}`;
const temporaryPath = join(backupDir, `.${baseName}.dump.tmp`);
const backupPath = join(backupDir, `${baseName}.dump`);
const manifestPath = `${backupPath}.json`;

await mkdir(backupDir, { recursive: true, mode: 0o700 });

try {
  await createBackup();
  const backupStats = await stat(backupPath);
  const sha256 = await hashFile(backupPath);
  const manifest = {
    format: "postgres-custom",
    database,
    createdAt: new Date().toISOString(),
    filename: `${baseName}.dump`,
    bytes: backupStats.size,
    sha256,
    retentionDays
  };

  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, {
    mode: 0o600
  });
  await removeExpiredBackups();

  console.log(`Backup created: ${backupPath}`);
  console.log(`Size: ${backupStats.size} bytes`);
  console.log(`SHA-256: ${sha256}`);
} catch (error) {
  await rm(temporaryPath, { force: true });
  throw error;
}

async function createBackup() {
  const child = spawnCommand(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "db",
      "pg_dump",
      "-U",
      user,
      "-d",
      database,
      "-Fc",
      "--no-owner",
      "--no-acl"
    ],
    {
      cwd: rootDir,
      stdio: ["ignore", "pipe", "pipe"]
    }
  );
  const output = createWriteStream(temporaryPath, {
    flags: "wx",
    mode: 0o600
  });
  let stderr = "";

  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  child.stdout.pipe(output);

  await new Promise((resolve, reject) => {
    let childClosed = false;
    let outputFinished = false;

    const finishIfReady = () => {
      if (childClosed && outputFinished) {
        resolve();
      }
    };

    child.on("error", reject);
    output.on("error", reject);
    output.on("finish", () => {
      outputFinished = true;
      finishIfReady();
    });
    child.on("close", (code) => {
      if (code === 0) {
        childClosed = true;
        finishIfReady();
        return;
      }

      reject(
        new Error(
          `pg_dump failed with exit code ${code}: ${
            stderr.trim() || "No error output"
          }`
        )
      );
    });
  });

  await rename(temporaryPath, backupPath);
}

async function removeExpiredBackups() {
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const entries = await readdir(backupDir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".dump")) {
      continue;
    }

    const path = join(backupDir, entry.name);
    const details = await stat(path);

    if (details.mtimeMs >= cutoff) {
      continue;
    }

    await rm(path, { force: true });
    await rm(`${path}.json`, { force: true });
    console.log(`Removed expired backup: ${path}`);
  }
}

async function hashFile(path) {
  const contents = await readFile(path);
  return createHash("sha256").update(contents).digest("hex");
}

function readPositiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
