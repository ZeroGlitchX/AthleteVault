import Link from "next/link";
import { ClerkLogoutButton } from "@/components/clerk-logout-button";
import { logout } from "@/lib/actions/auth";
import { isClerkAuthEnabled } from "@/lib/auth-config";

export function AccountActions({
  context,
  emergencySession = false
}: {
  context: string;
  emergencySession?: boolean;
}) {
  const logoutClassName =
    "inline-flex min-h-9 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-xs font-black text-slate-200 transition hover:bg-white/10 hover:text-white";

  return (
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
      <div className="hidden text-sm font-bold text-slate-300 sm:block">{context}</div>
      <Link
        className="inline-flex min-h-9 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-xs font-black text-slate-200 transition hover:bg-white/10 hover:text-white"
        href="/workspaces"
      >
        <span className="sm:hidden">Switch</span>
        <span className="hidden sm:inline">Switch Workspace</span>
      </Link>
      {isClerkAuthEnabled() && !emergencySession ? (
        <ClerkLogoutButton className={logoutClassName} />
      ) : (
        <form action={logout}>
          <button className={logoutClassName} type="submit">
            Log Out
          </button>
        </form>
      )}
    </div>
  );
}
