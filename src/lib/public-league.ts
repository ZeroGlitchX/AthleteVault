import { query } from "./db";

// Public, unauthenticated read model for a league's marketing microsite. Exposes
// only non-PII, publicly-appropriate data (league identity, seasons/divisions,
// published schedule) — never rosters, guardians, or coaching content.

export type PublicLeagueSeason = {
  id: string;
  name: string;
  status: string;
  startsOn: string | null;
  endsOn: string | null;
  registrationOpen: boolean;
  registrationEmbedKey: string | null;
  divisions: string[];
};

export type PublicLeagueGame = {
  team: string;
  opponent: string;
  startsAt: string;
  location: string | null;
};

export type PublicLeagueSite = {
  slug: string;
  leagueId: string;
  name: string;
  organizationName: string;
  teamCount: number;
  seasons: PublicLeagueSeason[];
  upcomingGames: PublicLeagueGame[];
};

// Leagues carry a readable slug column (unique, lowercase). Pre-slug URLs
// derived the slug from the id (`l_northstar_hoops_aau` -> `northstar-hoops-aau`),
// so lookups keep an id-shaped fallback to avoid breaking shared links.
export function slugifyLeagueName(name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "league";
}

function legacyLeagueSlugToId(slug: string) {
  return `l_${slug.replace(/-/g, "_")}`;
}

// Runs on the caller's client so provisioning can pick a slug inside its
// transaction. Suffixes -2, -3, ... until free.
export async function pickFreeLeagueSlug(
  client: { query: (text: string, values: unknown[]) => Promise<{ rows: unknown[] }> },
  name: string
): Promise<string> {
  const base = slugifyLeagueName(name);
  let slug = base;
  for (let attempt = 2; attempt < 50; attempt += 1) {
    const duplicate = await client.query(
      "select 1 from leagues where lower(slug) = lower($1) limit 1",
      [slug]
    );
    if (!duplicate.rows[0]) {
      break;
    }
    slug = `${base}-${attempt}`;
  }
  return slug;
}

export async function resolveLeagueIdBySlug(slug: string): Promise<string | null> {
  const result = await query<{ id: string }>(
    "select id from leagues where lower(slug) = lower($1) or id = $2 limit 1",
    [slug, legacyLeagueSlugToId(slug)]
  );
  return result.rows[0]?.id ?? null;
}

export async function getPublicLeagueSite(slug: string): Promise<PublicLeagueSite | null> {
  const leagueResult = await query<{
    id: string;
    slug: string;
    name: string;
    organization_name: string;
    team_count: string;
  }>(
    `
    select
      l.id,
      l.slug,
      l.name,
      o.name as organization_name,
      (select count(*) from teams t where t.league_id = l.id)::text as team_count
    from leagues l
    join organizations o on o.id = l.organization_id
    where lower(l.slug) = lower($1) or l.id = $2
    limit 1
    `,
    [slug, legacyLeagueSlugToId(slug)]
  );
  const league = leagueResult.rows[0];
  if (!league) {
    return null;
  }
  const leagueId = league.id;

  const [seasonsResult, gamesResult] = await Promise.all([
    query<{
      id: string;
      name: string;
      status: string;
      starts_on: string | null;
      ends_on: string | null;
      registration_open: boolean;
      registration_embed_key: string | null;
      divisions: string[];
    }>(
      `
      select
        s.id,
        s.name,
        s.status,
        s.starts_on::text as starts_on,
        s.ends_on::text as ends_on,
        s.registration_open,
        s.registration_embed_key,
        coalesce(
          array_agg(d.name order by d.name) filter (where d.name is not null),
          '{}'
        ) as divisions
      from seasons s
      left join divisions d on d.season_id = s.id
      where s.league_id = $1 and s.status <> 'archived'
      group by s.id
      order by s.created_at
      `,
      [leagueId]
    ),
    query<{
      team: string;
      opponent: string;
      starts_at: string;
      location: string | null;
    }>(
      `
      select t.name as team, g.opponent, g.starts_at::text as starts_at, g.location
      from games g
      join teams t on t.id = g.team_id
      where t.league_id = $1 and g.starts_at >= now()
      order by g.starts_at
      limit 6
      `,
      [leagueId]
    )
  ]);

  return {
    // The canonical slug from the row, so links normalize even when the
    // page was reached through a legacy id-derived URL.
    slug: league.slug,
    leagueId,
    name: league.name,
    organizationName: league.organization_name,
    teamCount: Number(league.team_count),
    seasons: seasonsResult.rows.map((season) => ({
      id: season.id,
      name: season.name,
      status: season.status,
      startsOn: season.starts_on,
      endsOn: season.ends_on,
      registrationOpen: season.registration_open,
      registrationEmbedKey: season.registration_embed_key,
      divisions: season.divisions ?? []
    })),
    upcomingGames: gamesResult.rows.map((game) => ({
      team: game.team,
      opponent: game.opponent,
      startsAt: game.starts_at,
      location: game.location
    }))
  };
}
