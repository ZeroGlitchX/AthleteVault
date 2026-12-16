"use client";

import { useState } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import { clearAppSessionCookies } from "@/lib/actions/auth";

export function ClerkLogoutButton({
  className,
  label = "Log Out",
  redirectUrl = "/login?loggedOut=1"
}: {
  className: string;
  label?: string;
  redirectUrl?: string;
}) {
  const { signOut } = useClerk();
  const { sessionId } = useAuth();
  const [pending, setPending] = useState(false);

  return (
    <button
      className={className}
      disabled={pending}
      onClick={async () => {
        setPending(true);
        try {
          await clearAppSessionCookies();
          await signOut({
            redirectUrl,
            ...(sessionId ? { sessionId } : {})
          });
        } finally {
          window.location.assign(redirectUrl);
        }
      }}
      type="button"
    >
      {pending ? "Logging Out..." : label}
    </button>
  );
}
