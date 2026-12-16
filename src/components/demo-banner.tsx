"use client";

import { useSyncExternalStore } from "react";
import { exitDemoSession } from "@/lib/actions/demo";

const demoIndicatorCookieName = "athletevault_demo_active";

export function DemoBanner() {
  const active = useSyncExternalStore(
    () => () => {},
    () =>
      document.cookie
        .split(";")
        .some((cookie) => cookie.trim() === `${demoIndicatorCookieName}=1`),
    () => false
  );

  if (!active) {
    return null;
  }

  return (
    <div className="sticky top-0 z-50 flex min-h-10 flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-vault-gold px-4 py-2 text-center text-xs font-black text-vault-ink print:hidden">
      <span>
        You&rsquo;re exploring the AthleteVault demo league — data resets
        regularly, so try anything.
      </span>
      <form action={exitDemoSession}>
        <button
          className="rounded-md border border-vault-ink/20 bg-white/70 px-3 py-1 hover:bg-white"
          type="submit"
        >
          Exit Demo
        </button>
      </form>
    </div>
  );
}
