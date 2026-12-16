import "server-only";
import { query } from "@/lib/db";

// Entitlement & capacity semantics — the authoritative implementation of
// docs/entitlement_capacity_plan.md §2. The state is computed lazily from
// paid_through + open seasons; the subscription_status column is updated
// opportunistically but never trusted for gating.

export const PLAYERS_PER_ENTITLEMENT_BLOCK = 100;
export const FREE_PARTIAL_ALLOWANCE = 99;

export type EntitlementState = "active" | "grace" | "locked" | "exempt";

export type LeagueEntitlement = {
  state: EntitlementState;
  paidThrough: Date | null;
  purchasedBlocks: number;
  capacity: number;
  activePlayers: number;
  atCapacity: boolean;
  organizationId: string;
  leagueName: string;
};

type EntitlementRow = {
  organization_id: string;
  league_name: string;
  subscription_status: string | null;
  paid_through: string | null;
  purchased_blocks: number | null;
  active_players: string;
  has_open_season: boolean;
};

export function blockCapacity(purchasedBlocks: number): number {
  return purchasedBlocks * PLAYERS_PER_ENTITLEMENT_BLOCK + FREE_PARTIAL_ALLOWANCE;
}

export async function getLeagueEntitlement(
  leagueId: string
): Promise<LeagueEntitlement | null> {
  const result = await query<EntitlementRow>(
    `
    select
      league.organization_id,
      league.name as league_name,
      subscription.subscription_status,
      subscription.paid_through,
      subscription.purchased_blocks,
      (
        select count(*)
        from players player
        join teams team on team.id = player.team_id
        where team.league_id = league.id
          and player.roster_status = 'active'
      )::text as active_players,
      exists (
        select 1 from seasons season
        where season.league_id = league.id and season.status = 'open'
      ) as has_open_season
    from leagues league
    left join account_subscriptions subscription
      on subscription.organization_id = league.organization_id
    where league.id = $1
    `,
    [leagueId]
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }

  const purchasedBlocks = row.purchased_blocks ?? 1;
  const capacity = blockCapacity(purchasedBlocks);
  const activePlayers = Number(row.active_players);
  const paidThrough = row.paid_through ? new Date(row.paid_through) : null;

  let state: EntitlementState;
  if (row.subscription_status === "beta") {
    state = "exempt";
  } else if (paidThrough && paidThrough.getTime() >= Date.now()) {
    state = "active";
  } else if (row.has_open_season) {
    state = "grace";
  } else {
    state = "locked";
  }

  // Opportunistically keep the status column truthful for platform-admin
  // views; the computed state above is what gates.
  const desiredStatus =
    state === "exempt"
      ? "beta"
      : state === "active"
        ? "active"
        : state === "grace"
          ? "past_due"
          : "canceled";
  if (row.subscription_status && row.subscription_status !== desiredStatus) {
    void query(
      `
      update account_subscriptions
      set subscription_status = $2, updated_at = now()
      where organization_id = $1 and subscription_status <> 'beta'
      `,
      [row.organization_id, desiredStatus]
    ).catch(() => {});
  }

  return {
    state,
    paidThrough,
    purchasedBlocks,
    capacity,
    activePlayers,
    atCapacity: state !== "exempt" && activePlayers >= capacity,
    organizationId: row.organization_id,
    leagueName: row.league_name
  };
}

export class EntitlementError extends Error {}

// Capacity guard for actions that add a NEW active rostered player to a
// league. Existing players are never touched by billing state.
export async function assertLeagueRosterCapacity(leagueId: string | null) {
  if (!leagueId) {
    return; // teams outside any league are never capacity-gated
  }
  const entitlement = await getLeagueEntitlement(leagueId);
  if (!entitlement || entitlement.state === "exempt") {
    return;
  }
  if (entitlement.atCapacity) {
    throw new EntitlementError(
      `${entitlement.leagueName} is at its player capacity (${entitlement.activePlayers} of ${entitlement.capacity}). Add a block from League Ops to roster more players.`
    );
  }
}

// Write guard for league-scoped management actions when the league is locked.
export async function assertLeagueWritable(leagueId: string | null) {
  if (!leagueId) {
    return;
  }
  const entitlement = await getLeagueEntitlement(leagueId);
  if (!entitlement || entitlement.state === "exempt" || entitlement.state === "active") {
    return;
  }
  if (entitlement.state === "locked") {
    throw new EntitlementError(
      `${entitlement.leagueName}'s subscription has ended and its last season is closed. Renew from League Ops to make changes — all records are preserved.`
    );
  }
  // grace: writable
}

// Season guard: new/opened seasons must start inside the paid window.
export async function assertSeasonStartCovered(
  leagueId: string,
  startsOn: Date | null
) {
  const entitlement = await getLeagueEntitlement(leagueId);
  if (!entitlement || entitlement.state === "exempt") {
    return;
  }
  if (entitlement.state === "grace" || entitlement.state === "locked") {
    throw new EntitlementError(
      "Your subscription has ended, so new seasons can't be scheduled. Renew from League Ops to keep planning."
    );
  }
  if (
    entitlement.paidThrough &&
    startsOn &&
    startsOn.getTime() > entitlement.paidThrough.getTime()
  ) {
    const covered = entitlement.paidThrough.toLocaleDateString("en-US", {
      dateStyle: "medium"
    });
    throw new EntitlementError(
      `Your subscription covers seasons starting before ${covered}. Renew to schedule this season.`
    );
  }
}
