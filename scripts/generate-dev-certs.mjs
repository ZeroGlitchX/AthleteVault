import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadDatabaseSettings, runCommand } from "./backup-utils.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");
const certificateDir = join(rootDir, "certs", "dev");
const env = await readLocalEnv();
const hostname =
  process.env.DEV_HOSTNAME ?? env.DEV_HOSTNAME ?? "athletevault.local";
const configuredIps = (
  process.env.DEV_CERT_IPS ??
  env.DEV_CERT_IPS ??
  "127.0.0.1"
)
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const caKey = join(certificateDir, "athletevault-dev-ca.key");
const caCertificate = join(certificateDir, "athletevault-dev-ca.crt");
const serverKey = join(certificateDir, "server.key");
const serverRequest = join(certificateDir, "server.csr");
const serverCertificate = join(certificateDir, "server.crt");
const extensionPath = join(certificateDir, "server.ext");

await mkdir(certificateDir, { recursive: true, mode: 0o700 });
await ensureCertificateAuthority();

const subjectAltNames = [
  `DNS:${hostname}`,
  "DNS:localhost",
  ...configuredIps.map((ip) => `IP:${ip}`)
];

await writeFile(
  extensionPath,
  [
    "authorityKeyIdentifier=keyid,issuer",
    "basicConstraints=CA:FALSE",
    "keyUsage=digitalSignature,keyEncipherment",
    "extendedKeyUsage=serverAuth",
    `subjectAltName=${subjectAltNames.join(",")}`,
    ""
  ].join("\n"),
  { mode: 0o600 }
);

await runCommand(
  "openssl",
  [
    "req",
    "-new",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    serverKey,
    "-out",
    serverRequest,
    "-subj",
    `/CN=${hostname}`
  ],
  { cwd: rootDir }
);
await runCommand(
  "openssl",
  [
    "x509",
    "-req",
    "-in",
    serverRequest,
    "-CA",
    caCertificate,
    "-CAkey",
    caKey,
    "-CAcreateserial",
    "-out",
    serverCertificate,
    "-days",
    "825",
    "-sha256",
    "-extfile",
    extensionPath
  ],
  { cwd: rootDir }
);

await chmod(caKey, 0o600);
await chmod(serverKey, 0o600);
await chmod(caCertificate, 0o644);
await chmod(serverCertificate, 0o644);

console.log(`Development certificate created for ${hostname}.`);
console.log(`IP SANs: ${configuredIps.join(", ")}`);
console.log(`Trust this CA on each client device: ${caCertificate}`);
console.log(`Server certificate: ${serverCertificate}`);

async function ensureCertificateAuthority() {
  try {
    await readFile(caCertificate);
    await readFile(caKey);
    return;
  } catch {
    await runCommand(
      "openssl",
      [
        "req",
        "-x509",
        "-new",
        "-nodes",
        "-newkey",
        "rsa:4096",
        "-keyout",
        caKey,
        "-out",
        caCertificate,
        "-sha256",
        "-days",
        "3650",
        "-subj",
        "/CN=AthleteVault Development CA"
      ],
      { cwd: rootDir }
    );
  }
}

async function readLocalEnv() {
  // Reuse the same tolerant parser used by operational database scripts.
  await loadDatabaseSettings(rootDir);

  try {
    const contents = await readFile(join(rootDir, ".env"), "utf8");
    return Object.fromEntries(
      contents
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#") && line.includes("="))
        .map((line) => {
          const separator = line.indexOf("=");
          return [line.slice(0, separator), line.slice(separator + 1)];
        })
    );
  } catch {
    return {};
  }
}
