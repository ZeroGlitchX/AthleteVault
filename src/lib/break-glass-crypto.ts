import {
  createHmac,
  randomBytes,
  scrypt as nodeScrypt,
  timingSafeEqual
} from "node:crypto";

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_OPTIONS = {
  N: 65_536,
  r: 8,
  p: 1,
  maxmem: 128 * 1024 * 1024
};
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export async function hashBreakGlassPassword(password: string) {
  const salt = randomBytes(16);
  const derivedKey = await deriveScrypt(password, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS);

  return [
    "scrypt",
    SCRYPT_OPTIONS.N,
    SCRYPT_OPTIONS.r,
    SCRYPT_OPTIONS.p,
    salt.toString("base64url"),
    derivedKey.toString("base64url")
  ].join(":");
}

export async function verifyBreakGlassPassword(password: string, encodedHash: string) {
  const [algorithm, cost, blockSize, parallelization, saltValue, hashValue] =
    splitPasswordHash(encodedHash);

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
    password,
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

function splitPasswordHash(encodedHash: string) {
  return encodedHash.includes(":") ? encodedHash.split(":") : encodedHash.split("$");
}

export function generateTotpSecret() {
  return encodeBase32(randomBytes(20));
}

export function verifyTotp(
  token: string,
  secret: string,
  now = Date.now(),
  allowedWindow = 1
) {
  const normalizedToken = token.replace(/\s/g, "");

  if (!/^\d{6}$/.test(normalizedToken)) {
    return false;
  }

  const counter = Math.floor(now / 30_000);

  for (let offset = -allowedWindow; offset <= allowedWindow; offset += 1) {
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

export function buildTotpUri({
  account,
  issuer,
  secret
}: {
  account: string;
  issuer: string;
  secret: string;
}) {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const query = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: "6",
    period: "30"
  });

  return `otpauth://totp/${label}?${query.toString()}`;
}

function generateTotp(secret: string, counter: number) {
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

function encodeBase32(value: Buffer) {
  let bits = "";
  let output = "";

  for (const byte of value) {
    bits += byte.toString(2).padStart(8, "0");
  }

  for (let index = 0; index < bits.length; index += 5) {
    const chunk = bits.slice(index, index + 5).padEnd(5, "0");
    output += BASE32_ALPHABET[Number.parseInt(chunk, 2)];
  }

  return output;
}

function decodeBase32(value: string) {
  const normalized = value.toUpperCase().replace(/=|\s/g, "");
  let bits = "";

  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character);

    if (index === -1) {
      throw new Error("Invalid TOTP secret.");
    }

    bits += index.toString(2).padStart(5, "0");
  }

  const bytes: number[] = [];

  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  }

  return Buffer.from(bytes);
}

function deriveScrypt(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: typeof SCRYPT_OPTIONS
) {
  return new Promise<Buffer>((resolve, reject) => {
    nodeScrypt(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(derivedKey);
    });
  });
}
