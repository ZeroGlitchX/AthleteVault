export function WorkspaceContextLabel({
  leagueNames,
  workspace
}: {
  leagueNames?: Array<string | null | undefined>;
  workspace: string;
}) {
  const leagues = [...new Set((leagueNames ?? []).filter((name): name is string => Boolean(name)))];
  const leagueLabel =
    leagues.length > 1 ? `${leagues[0]} +${leagues.length - 1}` : leagues[0] ?? null;
  const fullLabel = leagues.join(", ");

  return (
    <div
      className="mt-1 max-w-[180px] truncate text-xs font-bold uppercase text-slate-300 sm:max-w-[320px]"
      title={fullLabel || undefined}
    >
      <span>{workspace}</span>
      {leagueLabel ? (
        <span className="normal-case text-vault-gold"> · {leagueLabel}</span>
      ) : null}
    </div>
  );
}
