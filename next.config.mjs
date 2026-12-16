const allowedOrigins = (
  process.env.NEXT_ALLOWED_ORIGINS ??
  "athletevault.local,localhost,127.0.0.1"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  allowedDevOrigins: allowedOrigins,
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
      allowedOrigins
    }
  },
  turbopack: {
    root: process.cwd()
  }
};

export default nextConfig;
