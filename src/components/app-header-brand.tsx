import Link from "next/link";
import { WorkspaceContextLabel } from "@/components/workspace-context-label";

// Shared workspace-header brand lockup. Sized to shrink on narrow screens so the
// header's account actions never get pushed off the right edge: the link shrinks
// (min-w-0), the monogram never shrinks (shrink-0), and the brand text + workspace
// label truncate.
export function AppHeaderBrand({
  leagueNames,
  workspace
}: {
  leagueNames?: Array<string | null | undefined>;
  workspace: string;
}) {
  return (
    <Link className="flex min-w-0 items-center gap-3" href="/">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-vault-red text-sm font-black">
        AV
      </div>
      <div className="min-w-0">
        <div className="truncate text-lg font-black leading-none">AthleteVault</div>
        <WorkspaceContextLabel leagueNames={leagueNames} workspace={workspace} />
      </div>
    </Link>
  );
}
