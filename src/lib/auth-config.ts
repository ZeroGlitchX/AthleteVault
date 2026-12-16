export type AuthProvider = "local" | "clerk";

export function getAuthProvider(): AuthProvider {
  const provider = process.env.AUTH_PROVIDER?.trim().toLowerCase() || "local";

  if (provider !== "local" && provider !== "clerk") {
    throw new Error(`Unsupported AUTH_PROVIDER "${provider}". Use "local" or "clerk".`);
  }

  if (
    provider === "clerk" &&
    (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY)
  ) {
    throw new Error(
      "AUTH_PROVIDER=clerk requires NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY."
    );
  }

  return provider;
}

export function isClerkAuthEnabled() {
  return getAuthProvider() === "clerk";
}

export function isDemoAuthEnabled() {
  if (getAuthProvider() !== "local") {
    return false;
  }

  if (process.env.ALLOW_DEMO_AUTH) {
    return process.env.ALLOW_DEMO_AUTH === "true";
  }

  return process.env.NODE_ENV !== "production";
}
