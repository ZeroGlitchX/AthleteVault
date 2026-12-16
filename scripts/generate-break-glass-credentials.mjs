import {
  randomBytes,
  scrypt as nodeScrypt
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(nodeScrypt);
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const password = Array.from(randomBytes(28), (byte) => alphabet[byte % alphabet.length]).join("");
const salt = randomBytes(16);
const options = {
  N: 65_536,
  r: 8,
  p: 1,
  maxmem: 128 * 1024 * 1024
};
const derivedKey = await scrypt(password, salt, 64, options);
const passwordHash = [
  "scrypt",
  options.N,
  options.r,
  options.p,
  salt.toString("base64url"),
  Buffer.from(derivedKey).toString("base64url")
].join(":");
const totpSecret = encodeBase32(randomBytes(20));
const fingerprintPepper = randomBytes(32).toString("base64url");
const username = process.env.BREAK_GLASS_USERNAME || "superadmin";
const account = process.env.BREAK_GLASS_USER_EMAIL || "owner@example.com";
const query = new URLSearchParams({
  secret: totpSecret,
  issuer: "AthleteVault",
  algorithm: "SHA1",
  digits: "6",
  period: "30"
});
const uri = `otpauth://totp/${encodeURIComponent(`AthleteVault:${account}`)}?${query}`;

console.log("Store the password and TOTP seed outside the server. They are shown only now.");
console.log("");
console.log(`Emergency username: ${username}`);
console.log(`Emergency password: ${password}`);
console.log(`TOTP secret: ${totpSecret}`);
console.log(`Authenticator URI: ${uri}`);
console.log("");
console.log("Add these server-side environment values:");
console.log("BREAK_GLASS_ENABLED=true");
console.log(`BREAK_GLASS_USERNAME=${username}`);
console.log(`BREAK_GLASS_PASSWORD_HASH=${passwordHash}`);
console.log(`BREAK_GLASS_TOTP_SECRET=${totpSecret}`);
console.log(`BREAK_GLASS_FINGERPRINT_PEPPER=${fingerprintPepper}`);

function encodeBase32(value) {
  let bits = "";
  let output = "";

  for (const byte of value) {
    bits += byte.toString(2).padStart(8, "0");
  }

  for (let index = 0; index < bits.length; index += 5) {
    const chunk = bits.slice(index, index + 5).padEnd(5, "0");
    output += base32Alphabet[Number.parseInt(chunk, 2)];
  }

  return output;
}
