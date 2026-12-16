"use client";

import { ClerkProvider, SignIn, SignUp } from "@clerk/nextjs";

const athleteVaultAppearance = {
  theme: "simple" as const,
  options: {
    elevation: "flush" as const,
    logoPlacement: "none" as const,
    socialButtonsPlacement: "top" as const,
    socialButtonsVariant: "blockButton" as const
  },
  variables: {
    borderRadius: "0.5rem",
    colorBackground: "#ffffff",
    colorBorder: "#dbe2ea",
    colorDanger: "#bb171e",
    colorForeground: "#111318",
    colorInput: "#ffffff",
    colorInputForeground: "#111318",
    colorMuted: "#f8fafc",
    colorMutedForeground: "#64748b",
    colorPrimary: "#bb171e",
    colorPrimaryForeground: "#ffffff",
    colorRing: "#bb171e",
    fontFamily:
      "var(--font-ubuntu-sans), ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif",
    fontFamilyButtons:
      "var(--font-ubuntu-sans), ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif",
    fontSize: "0.875rem",
    fontWeight: {
      bold: 900,
      medium: 700,
      normal: 600,
      semibold: 800
    },
    spacing: "1rem"
  },
  elements: {
    rootBox: {
      width: "100%"
    },
    cardBox: {
      width: "100%"
    },
    card: {
      width: "100%"
    },
    headerTitle: {
      color: "#111318",
      fontSize: "1.5rem",
      fontWeight: 900,
      letterSpacing: "-0.025em"
    },
    headerSubtitle: {
      color: "#64748b",
      fontWeight: 700
    },
    socialButtonsBlockButton: {
      border: "1px solid #dbe2ea",
      boxShadow: "0 8px 18px rgba(17, 19, 24, 0.10)",
      color: "#111318",
      fontWeight: 800,
      minHeight: "2.75rem"
    },
    socialButtonsBlockButtonText: {
      fontWeight: 800
    },
    dividerLine: {
      backgroundColor: "#e2e8f0"
    },
    dividerText: {
      color: "#94a3b8",
      fontSize: "0.6875rem",
      fontWeight: 900,
      textTransform: "uppercase"
    },
    formFieldLabel: {
      color: "#475569",
      fontWeight: 900
    },
    formFieldInput: {
      border: "1px solid #cbd5e1",
      boxShadow: "0 7px 16px rgba(17, 19, 24, 0.08)",
      color: "#111318",
      fontWeight: 700,
      minHeight: "2.75rem"
    },
    formButtonPrimary: {
      backgroundColor: "#bb171e",
      boxShadow: "0 12px 24px rgba(187, 23, 30, 0.28)",
      fontWeight: 900,
      minHeight: "2.75rem"
    },
    footerActionLink: {
      color: "#bb171e",
      fontWeight: 900
    },
    formFieldAction: {
      color: "#bb171e",
      fontWeight: 900
    },
    identityPreview: {
      backgroundColor: "#f8fafc",
      border: "1px solid #e2e8f0"
    },
    alert: {
      borderRadius: "0.5rem",
      fontWeight: 700
    },
    footer: {
      background: "transparent"
    }
  }
};

export function ClerkAuthPanel({
  mode,
  redirectUrl,
  routing = "hash"
}: {
  mode: "sign-in" | "sign-up";
  redirectUrl: string;
  routing?: "hash" | "path";
}) {
  const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(redirectUrl)}`;
  const signUpUrl = `/sign-up?redirect_url=${encodeURIComponent(redirectUrl)}`;

  return (
    <ClerkProvider appearance={athleteVaultAppearance}>
      {mode === "sign-in" ? routing === "path" ? (
        <SignIn
          appearance={athleteVaultAppearance}
          forceRedirectUrl={redirectUrl}
          path="/sign-in"
          routing="path"
          signUpUrl={signUpUrl}
          withSignUp
        />
      ) : (
        <SignIn
          appearance={athleteVaultAppearance}
          forceRedirectUrl={redirectUrl}
          routing="hash"
          signUpUrl={signUpUrl}
          withSignUp
        />
      ) : routing === "path" ? (
        <SignUp
          appearance={athleteVaultAppearance}
          forceRedirectUrl={redirectUrl}
          path="/sign-up"
          routing="path"
          signInUrl={signInUrl}
        />
      ) : (
        <SignUp
          appearance={athleteVaultAppearance}
          forceRedirectUrl={redirectUrl}
          routing="hash"
          signInUrl={signInUrl}
        />
      )}
    </ClerkProvider>
  );
}
