import {
  createHmac,
  scrypt as nodeScrypt,
  timingSafeEqual
} from "node:crypto";

const passwordHash = process.env.BREAK_GLASS_PASSWORD_HASH?.trim();
const totpSecret = process.env.BREAK_GLASS_TOTP_SECRET?.trim();
const fingerprintPepper = process.env.BREAK_GLASS_FINGERPRINT_PEPPER?.trim();

if (!passwordHash || !fingerprintPepper) {
  throw new Error(
    "BREAK_GLASS_PASSWORD_HASH and BREAK_GLASS_FINGERPRINT_PEPPER are required."
  );
}

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  throw new Error("Run this command in an interactive terminal.");
}

let password = await readSecret("Emergency password: ");
// BREAK_GLASS_TOTP_SECRET is optional; without it sign-in is password-only.
let code = totpSecret ? await readSecret("Current authenticator code: ") : "";
const [passwordValid, codeValid] = await Promise.all([
  verifyPassword(password, passwordHash),
  Promise.resolve(totpSecret ? verifyTotp(code, totpSecret) : null)
]);
const passwordInputFingerprint = createHmac("sha256", fingerprintPepper)
  .update(password)
  .digest("hex")
  .slice(0, 12);
const passwordLength = password.length;

password = "";
code = "";

console.log("");
console.log(`Password: ${passwordValid ? "valid" : "invalid"}`);
console.log(`Password input check: ${passwordLength}:${passwordInputFingerprint}`);
console.log(
  `Authenticator code: ${codeValid === null ? "not required" : codeValid ? "valid" : "invalid"}`
);

if (!passwordValid || codeValid === false) {
  process.exitCode = 1;
}

async function verifyPassword(passwordValue, encodedHash) {
  const [algorithm, cost, blockSize, parallelization, saltValue, hashValue] =
    encodedHash.includes(":") ? encodedHash.split(":") : encodedHash.split("$");

  if (
    algorithm !== "scrypt" ||
    !cost ||
    !blockSize ||
    !parallelization ||
    !saltValue ||
    !hashValue
  ) {
    return false;
  }

  const expected = Buffer.from(hashValue, "base64url");
  const actual = await deriveScrypt(
    passwordValue,
    Buffer.from(saltValue, "base64url"),
    expected.length,
    {
      N: Number(cost),
      r: Number(blockSize),
      p: Number(parallelization),
      maxmem: 128 * 1024 * 1024
    }
  );

  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function verifyTotp(token, secret, now = Date.now()) {
  const normalizedToken = token.replace(/\s/g, "");

  if (!/^\d{6}$/.test(normalizedToken)) {
    return false;
  }

  const counter = Math.floor(now / 30_000);

  for (let offset = -1; offset <= 1; offset += 1) {
    const expected = generateTotp(secret, counter + offset);
    const suppliedBuffer = Buffer.from(normalizedToken);
    const expectedBuffer = Buffer.from(expected);

    if (
      suppliedBuffer.length === expectedBuffer.length &&
      timingSafeEqual(suppliedBuffer, expectedBuffer)
    ) {
      return true;
    }
  }

  return false;
}

function generateTotp(secret, counter) {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", decodeBase32(secret)).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const value =
    (((digest[offset] & 0x7f) << 24) |
      ((digest[offset + 1] & 0xff) << 16) |
      ((digest[offset + 2] & 0xff) << 8) |
      (digest[offset + 3] & 0xff)) %
    1_000_000;

  return value.toString().padStart(6, "0");
}

function decodeBase32(value) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const normalized = value.toUpperCase().replace(/=|\s/g, "");
  let bits = "";

  for (const character of normalized) {
    const index = alphabet.indexOf(character);

    if (index === -1) {
      throw new Error("BREAK_GLASS_TOTP_SECRET is not valid Base32.");
    }

    bits += index.toString(2).padStart(5, "0");
  }

  const bytes = [];

  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  }

  return Buffer.from(bytes);
}

function deriveScrypt(passwordValue, salt, keyLength, options) {
  return new Promise((resolve, reject) => {
    nodeScrypt(passwordValue, salt, keyLength, options, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(derivedKey);
    });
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
