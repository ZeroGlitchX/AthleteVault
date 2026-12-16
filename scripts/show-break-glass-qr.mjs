import qrcode from "qrcode-terminal";

const secret = process.env.BREAK_GLASS_TOTP_SECRET?.trim();
const account = process.env.BREAK_GLASS_USER_EMAIL?.trim();

if (!secret || !account) {
  throw new Error(
    "BREAK_GLASS_TOTP_SECRET and BREAK_GLASS_USER_EMAIL are required."
  );
}

if (!/^[A-Z2-7]+$/i.test(secret)) {
  throw new Error("BREAK_GLASS_TOTP_SECRET is not a valid Base32 setup key.");
}

const issuer = "AthleteVault";
const query = new URLSearchParams({
  secret: secret.toUpperCase(),
  issuer,
  algorithm: "SHA1",
  digits: "6",
  period: "30"
});
const uri = `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?${query}`;

console.log("Scan this QR code with your authenticator app:");
console.log("");
qrcode.generate(uri, { small: true });
console.log("");
console.log(`Account: ${account}`);
console.log("Type: Time-based (TOTP), 6 digits, 30 seconds");
console.log("");
console.log(
  "Treat this terminal output as sensitive. Close or clear the terminal after enrollment."
);
