// Canonical generator for the NorthStar demo-league world. All dates are
// computed relative to the supplied "now", so a fresh seed (or demo reset)
// always has recently played games, upcoming events, and an enrolling next
// season — nothing goes stale. Consumed by seed.mjs (default fixture) and
// scripts/demo-reset.mjs (periodic demo-league refresh).
//
// Run directly to inspect the generated fixture:
//   node scripts/demo-fixture.mjs | less

const LEAGUE_ID = "l_northstar_hoops_aau";

// One entry point per demo persona. These ids are the only users the demo
// login path (src/lib/demo-league.ts) is allowed to mint sessions for.
export const DEMO_PERSONA_USER_IDS = {
  leagueAdmin: "u_demo_admin",
  headCoach: "u_demo_coach",
  assistantCoach: "u_demo_assistant",
  parent: "u_demo_parent",
  scorekeeper: "u_demo_scorekeeper"
};

const USERS = [
  ["u_kyle", "Kyle Morrison", "kyle.morrison@example.com", "612-555-0101"],
  ["u_marcus", "Marcus Lee", "marcus.lee@example.com", "612-555-0102"],
  ["u_priya", "Priya Shah", "priya.shah@example.com", "612-555-0103"],
  ["u_dana", "Dana Whitfield", "dana.whitfield@example.com", "612-555-0104"],
  ["u_tessa", "Tessa Bright", "tessa.bright@example.com", "612-555-0105"],
  ["u_chen", "Wei Chen", "wei.chen@example.com", "612-555-0106"],
  ["u_ali", "Ali Reyes", "ali.reyes@example.com", "612-555-0107"],
  ["u_noor", "Noor Haddad", "noor.haddad@example.com", "612-555-0108"],
  ["u_sam", "Sam Porter", "sam.porter@example.com", null],
  [DEMO_PERSONA_USER_IDS.leagueAdmin, "Demo League Admin", "demo.admin@demo.athletevault.local", null],
  [DEMO_PERSONA_USER_IDS.headCoach, "Demo Head Coach", "demo.coach@demo.athletevault.local", null, "Demo Coaching"],
  [DEMO_PERSONA_USER_IDS.parent, "Demo Parent", "demo.parent@demo.athletevault.local", null],
  [DEMO_PERSONA_USER_IDS.assistantCoach, "Demo Assistant Coach", "demo.assistant@demo.athletevault.local", null],
  [DEMO_PERSONA_USER_IDS.scorekeeper, "Demo Scorekeeper", "demo.scorekeeper@demo.athletevault.local", null]
];

export const DEMO_FIXTURE_USER_IDS = USERS.map(([id]) => id);

// Personal orgs are derived by seed.mjs for every head coach
// (u_<name> -> org_<name>), plus the league-operator org.
export const DEMO_FIXTURE_ORG_IDS = [
  "org_northstar_hoops_aau",
  "org_kyle",
  "org_marcus",
  "org_priya",
  "org_dana",
  "org_tessa",
  "org_demo_coach"
];

const FIRST = ["Jordan", "Avery", "Riley", "Quinn", "Micah", "Elliot", "Rowan", "Sage", "Tatum", "Emerson", "Finley", "Harper", "Dakota", "Reese", "Skyler", "Peyton", "Alex", "Casey", "Drew", "Jules"];
const LAST = ["Bennett", "Okafor", "Lindqvist", "Alvarez", "Kim", "Doyle", "Nakamura", "Price", "Whitaker", "Osei", "Marsh", "Delgado", "Foster", "Iverson", "Blake", "Chen", "Reyes", "Haddad", "Sandoval", "Petrov"];
const POSITIONS = ["Guard", "Guard", "Wing", "Wing", "Forward", "Forward", "Center", "Guard", "Wing", "Forward"];
const SKILL_TAGS = [["ball_handling", "speed"], ["shooting"], ["defense", "hustle"], ["rebounding"], ["passing", "vision"], ["finishing"], ["rim_protection"], ["speed"], ["shooting", "defense"], ["hustle"]];

function seasonNameFor(date) {
  const month = date.getMonth();
  const year = date.getFullYear();
  if (month >= 2 && month <= 4) return `Spring ${year}`;
  if (month >= 5 && month <= 7) return `Summer ${year}`;
  if (month >= 8 && month <= 10) return `Fall ${year}`;
  // Dec belongs to the winter labeled by the January year.
  return `Winter ${month === 11 ? year + 1 : year}`;
}

export function buildFixture(now = new Date()) {
  const day = (offset) => {
    const d = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    return { y: d.getFullYear(), m: pad(d.getMonth() + 1), d: pad(d.getDate()) };
  };
  // League-local timestamp (the app displays in APP_TIME_ZONE / US Central).
  const at = (offsetDays, time) => {
    const { y, m, d } = day(offsetDays);
    return `${y}-${m}-${d}T${time}:00-05:00`;
  };
  const dateOnly = (offsetDays) => {
    const { y, m, d } = day(offsetDays);
    return `${y}-${m}-${d}`;
  };

  const CUR = seasonNameFor(now);
  const NEXT = seasonNameFor(new Date(now.getTime() + 92 * 24 * 60 * 60 * 1000));

  // (id, name, age_group, season, head coach, assistant coach)
  // "su" = current in-flight season, "fa" = next enrolling season; the ids are
  // stable across resets so demo persona targets never move.
  const TEAMS = [
    ["t_su_storm_10u", "Northstar Storm 10U Boys", "10U", CUR, DEMO_PERSONA_USER_IDS.headCoach, "u_priya"],
    ["t_su_hawks_10u", "Riverside Hawks 10U Boys", "10U", CUR, "u_marcus", null],
    ["t_su_wolves_12u", "Cedar Wolves 12U Boys", "12U", CUR, "u_dana", null],
    ["t_su_comets_12u", "Lakeview Comets 12U Boys", "12U", CUR, "u_marcus", null],
    ["t_su_lynx_5g", "Northstar Lynx 5th Grade Girls", "5G", CUR, "u_kyle", null],
    ["t_su_fury_5g", "Twin Cities Fury 5th Grade Girls", "5G", CUR, "u_priya", null],
    ["t_fa_storm_5g", "Northstar Storm 5th Grade Girls", "5G", NEXT, "u_kyle", null],
    ["t_fa_eagles_6g", "Riverside Eagles 6th Grade Girls", "6G", NEXT, "u_marcus", null],
    ["t_fa_owls_11u", "Cedar Owls 11U Boys", "11U", NEXT, "u_tessa", null]
  ];

  // player slot -> guardian. The demo parent gets one child in the current
  // season (stats + upcoming events) and one in the enrolling next season.
  const guardians = {
    "t_su_storm_10u:0": "u_chen",
    "t_su_storm_10u:1": "u_ali",
    "t_su_storm_10u:2": "u_noor",
    "t_su_storm_10u:3": DEMO_PERSONA_USER_IDS.parent,
    "t_su_hawks_10u:0": "u_ali",
    "t_su_wolves_12u:0": "u_noor",
    "t_su_lynx_5g:0": "u_chen",
    "t_fa_storm_5g:0": "u_chen",
    "t_fa_storm_5g:1": DEMO_PERSONA_USER_IDS.parent
  };
  const rosterSize = { t_su_storm_10u: 9, t_su_hawks_10u: 8 };
  const birthYear = { "10U": 2016, "12U": 2014, "5G": 2015, "6G": 2014, "11U": 2015 };

  const players = [];
  let seq = 0;
  for (const [teamId, , ageGroup] of TEAMS) {
    const count = rosterSize[teamId] ?? 6;
    for (let i = 0; i < count; i += 1) {
      seq += 1;
      players.push({
        id: `p_${teamId.slice(2)}_${String(i + 1).padStart(2, "0")}`,
        team_id: teamId,
        name: `${FIRST[(seq * 3) % FIRST.length]} ${LAST[(seq * 7) % LAST.length]}`,
        jersey: ((i * 3 + 4) % 34) + 1,
        position: POSITIONS[i % POSITIONS.length],
        birthdate: `${birthYear[ageGroup]}-${String((i % 12) + 1).padStart(2, "0")}-${String(((i * 2 + 5) % 27) + 1).padStart(2, "0")}`,
        skill_tags: SKILL_TAGS[i % SKILL_TAGS.length],
        guardian_user_id: guardians[`${teamId}:${i}`] ?? null
      });
    }
  }

  const memberships = [];
  for (const [teamId, , , , head, assistant] of TEAMS) {
    memberships.push({ user_id: head, team_id: teamId, role: "head_coach" });
    if (assistant) {
      memberships.push({ user_id: assistant, team_id: teamId, role: "assistant" });
    }
  }
  memberships.push({
    user_id: DEMO_PERSONA_USER_IDS.assistantCoach,
    team_id: "t_su_storm_10u",
    role: "assistant"
  });
  for (const [slot, guardian] of Object.entries(guardians)) {
    memberships.push({ user_id: guardian, team_id: slot.split(":")[0], role: "parent" });
  }

  const result = (us, them) => ({
    us,
    them,
    outcome: us > them ? "W" : us < them ? "L" : "T"
  });

  const games = [];
  const stats = [];

  // Featured team: four played officials vs the Hawks with full box scores.
  const stormScores = [[41, 36], [33, 38], [45, 40], [38, 35]];
  const playedOffsets = [-27, -20, -13, -6];
  stormScores.forEach(([us, them], gi) => {
    const gameId = `g_su_storm10_${gi + 1}`;
    games.push({
      id: gameId,
      team_id: "t_su_storm_10u",
      game_type: "official",
      opponent: "Riverside Hawks 10U Boys",
      opponent_team_id: "t_su_hawks_10u",
      starts_at: at(playedOffsets[gi], "15:00"),
      location: "Northstar Fieldhouse Court 1",
      result: result(us, them)
    });
    for (let pi = 0; pi < 9; pi += 1) {
      const base = pi * 5 + gi * 3;
      stats.push({
        game_id: gameId,
        player_id: `p_su_storm_10u_${String(pi + 1).padStart(2, "0")}`,
        min: 10 + (base % 9),
        pts: (base * 2) % 13,
        reb: base % 7,
        ast: base % 5,
        stl: base % 3,
        fouls: base % 4,
        plus_minus: (base % 11) - 5
      });
    }
  });
  // The Hawks' own rows for the first two meetings (their perspective).
  stormScores.slice(0, 2).forEach(([them, us], gi) => {
    const gameId = `g_su_hawks10_${gi + 1}`;
    games.push({
      id: gameId,
      team_id: "t_su_hawks_10u",
      game_type: "official",
      opponent: "Northstar Storm 10U Boys",
      opponent_team_id: "t_su_storm_10u",
      starts_at: at(playedOffsets[gi], "15:00"),
      location: "Northstar Fieldhouse Court 1",
      result: result(us, them)
    });
    for (let pi = 0; pi < 8; pi += 1) {
      const base = pi * 4 + gi * 5;
      stats.push({
        game_id: gameId,
        player_id: `p_su_hawks_10u_${String(pi + 1).padStart(2, "0")}`,
        min: 9 + (base % 10),
        pts: (base * 2) % 11,
        reb: base % 6,
        ast: base % 4,
        stl: base % 3,
        fouls: base % 4
      });
    }
  });

  games.push(
    {
      id: "g_su_storm10_next",
      team_id: "t_su_storm_10u",
      game_type: "official",
      opponent: "Riverside Hawks 10U Boys",
      opponent_team_id: "t_su_hawks_10u",
      starts_at: at(5, "14:00"),
      location: "Northstar Fieldhouse Court 2",
      result: null
    },
    {
      id: "g_su_storm10_exhib",
      team_id: "t_su_storm_10u",
      game_type: "exhibition",
      opponent: "Metro Select 10U",
      starts_at: at(12, "13:00"),
      location: "Metro Community Gym",
      result: null,
      notes: "Exhibition tune-up; equal minutes for everyone."
    },
    {
      id: "g_su_wolves12_1",
      team_id: "t_su_wolves_12u",
      game_type: "official",
      opponent: "Lakeview Comets 12U Boys",
      opponent_team_id: "t_su_comets_12u",
      starts_at: at(-10, "17:00"),
      location: "Cedar Rec Center",
      result: result(52, 47)
    },
    {
      id: "g_su_wolves12_next",
      team_id: "t_su_wolves_12u",
      game_type: "official",
      opponent: "Lakeview Comets 12U Boys",
      opponent_team_id: "t_su_comets_12u",
      starts_at: at(9, "17:00"),
      location: "Cedar Rec Center",
      result: null
    },
    {
      id: "g_su_lynx5g_1",
      team_id: "t_su_lynx_5g",
      game_type: "official",
      opponent: "Twin Cities Fury 5th Grade Girls",
      opponent_team_id: "t_su_fury_5g",
      starts_at: at(-8, "10:00"),
      location: "Northstar Fieldhouse Court 3",
      result: result(28, 30)
    },
    {
      id: "g_su_lynx5g_next",
      team_id: "t_su_lynx_5g",
      game_type: "official",
      opponent: "Twin Cities Fury 5th Grade Girls",
      opponent_team_id: "t_su_fury_5g",
      starts_at: at(6, "18:00"),
      location: "Northstar Fieldhouse Court 3",
      result: null
    },
    {
      id: "g_su_fury5g_exhib",
      team_id: "t_su_fury_5g",
      game_type: "exhibition",
      opponent: "St. Croix Sparks",
      starts_at: at(13, "18:30"),
      location: "St. Croix Gym",
      result: null
    },
    {
      id: "g_fa_owls11_exhib",
      team_id: "t_fa_owls_11u",
      game_type: "exhibition",
      opponent: "Preseason Jamboree Select",
      starts_at: at(65, "11:00"),
      location: "Jamboree Fieldhouse",
      result: null,
      notes: "Preseason jamboree ahead of the new season."
    }
  );

  const practices = [
    { id: "pr_su_storm10_1", team_id: "t_su_storm_10u", starts_at: at(4, "18:00"), duration_min: 90, location: "Northstar Fieldhouse Court 1" },
    { id: "pr_su_storm10_2", team_id: "t_su_storm_10u", starts_at: at(11, "18:00"), duration_min: 90, location: "Northstar Fieldhouse Court 1" },
    { id: "pr_su_hawks10_1", team_id: "t_su_hawks_10u", starts_at: at(6, "17:30"), duration_min: 75, location: "Riverside Gym" },
    { id: "pr_su_lynx5g_1", team_id: "t_su_lynx_5g", starts_at: at(3, "17:00"), duration_min: 60, location: "Northstar Fieldhouse Court 3" },
    // Camps modeled as labeled practices until league-wide events exist.
    { id: "pr_fa_camp_d1", team_id: "t_fa_storm_5g", starts_at: at(53, "09:00"), duration_min: 180, location: "Northstar Fieldhouse (all courts)", notes: `${NEXT} Skills Camp — Day 1. League-wide fundamentals camp; all divisions welcome.` },
    { id: "pr_fa_camp_d2", team_id: "t_fa_eagles_6g", starts_at: at(54, "09:00"), duration_min: 180, location: "Northstar Fieldhouse (all courts)", notes: `${NEXT} Skills Camp — Day 2. Shooting, footwork, and small-sided games.` }
  ];

  const registrations = [
    { id: "reg_fa_ortiz_lena", league_id: LEAGUE_ID, season: NEXT, age_group: "5G", player_name: "Lena Ortiz", birthdate: "2015-04-12", grade: "5", guardian_name: "Maria Ortiz", guardian_email: "maria.ortiz@example.com", guardian_phone: "612-555-0110", skill_level: "intermediate", registration_status: "pending", source: "embedded_form", created_at: at(-2, "09:15") },
    { id: "reg_fa_banks_talia", league_id: LEAGUE_ID, season: NEXT, age_group: "5G", player_name: "Talia Banks", birthdate: "2015-09-30", grade: "5", guardian_name: "Jerome Banks", guardian_email: "jerome.banks@example.com", registration_status: "reviewed", requested_teammate: "Lena Ortiz", source: "embedded_form", created_at: at(-5, "19:40") },
    { id: "reg_fa_kim_soren", league_id: LEAGUE_ID, season: NEXT, age_group: "6G", player_name: "Soren Kim", birthdate: "2014-06-08", grade: "6", guardian_name: "Hana Kim", guardian_email: "hana.kim@example.com", registration_status: "pending", source: "embedded_form", created_at: at(-1, "12:05") },
    { id: "reg_fa_okafor_zuri", league_id: LEAGUE_ID, season: NEXT, age_group: "11U", player_name: "Zuri Okafor", birthdate: "2015-02-17", grade: "5", guardian_name: "Chidi Okafor", guardian_email: "chidi.okafor@example.com", registration_status: "waitlisted", balancing_notes: "Prefers Saturday practices.", source: "embedded_form", created_at: at(-9, "08:30") }
  ];

  const createdAt = at(-45, "12:00");

  return {
    _meta: {
      note: "Generated by scripts/demo-fixture.mjs — dates are relative to seed time. Do not hand-edit; change the generator."
    },
    users: USERS.map(([id, name, email, phone, personalOrgName]) => ({
      id,
      name,
      email,
      ...(phone ? { phone } : {}),
      ...(personalOrgName ? { personal_org_name: personalOrgName } : {}),
      created_at: createdAt
    })),
    leagues: [
      {
        id: LEAGUE_ID,
        name: "Northstar Hoops AAU",
        season: CUR,
        rules: {
          equal_play_minutes: 12,
          max_fouls: 5,
          quarters: 4,
          quarter_length_min: 8,
          shot_clock: null,
          notes: "Equal-play enforced; coaches submit playing-time logs after each game."
        }
      }
    ],
    seasons: [
      { league_id: LEAGUE_ID, name: CUR, status: "open", registration_open: false, starts_on: dateOnly(-30), ends_on: dateOnly(45) },
      { league_id: LEAGUE_ID, name: NEXT, status: "open", registration_open: true, registration_embed_key: "reg_demo_next_3kX9pQvR7wLm2tYc", starts_on: dateOnly(60), ends_on: dateOnly(140) }
    ],
    teams: TEAMS.map(([id, name, ageGroup, season]) => ({
      id,
      league_id: LEAGUE_ID,
      name,
      age_group: ageGroup,
      season,
      status: "active",
      games_played: games.filter((game) => game.team_id === id && game.result).length
    })),
    memberships,
    league_memberships: [
      { user_id: "u_kyle", league_id: LEAGUE_ID, role: "league_admin" },
      { user_id: "u_marcus", league_id: LEAGUE_ID, role: "league_admin" },
      { user_id: DEMO_PERSONA_USER_IDS.leagueAdmin, league_id: LEAGUE_ID, role: "league_admin" }
    ],
    player_registrations: registrations,
    players,
    practices,
    games,
    event_attendance_rsvps: [
      { player_id: "p_su_storm_10u_01", event_type: "game", event_id: "g_su_storm10_next", status: "going", set_by_user_id: "u_chen" },
      { player_id: "p_su_storm_10u_02", event_type: "game", event_id: "g_su_storm10_next", status: "going", set_by_user_id: "u_ali" },
      { player_id: "p_su_storm_10u_03", event_type: "game", event_id: "g_su_storm10_next", status: "maybe", set_by_user_id: "u_noor" },
      { player_id: "p_su_storm_10u_01", event_type: "practice", event_id: "pr_su_storm10_1", status: "going", set_by_user_id: "u_chen" },
      { player_id: "p_su_storm_10u_03", event_type: "practice", event_id: "pr_su_storm10_1", status: "not_going", set_by_user_id: "u_noor" }
    ],
    scorekeeper_assignments: [
      { user_id: "u_sam", game_id: "g_su_storm10_next" },
      { user_id: DEMO_PERSONA_USER_IDS.scorekeeper, game_id: "g_su_storm10_next" }
    ],
    player_game_stats: stats
  };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  process.stdout.write(`${JSON.stringify(buildFixture(new Date()), null, 2)}\n`);
}
