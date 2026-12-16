// Public demo-league access: one-click, credential-free sessions for a fixed
// set of demo personas inside the isolated NorthStar demo league. Sessions are
// short-lived and the world is recreated by scripts/demo-reset.mjs, so testers
// can explore (and break) every workflow safely.
//
// Only the user ids listed here can ever be minted through the demo path —
// the server action validates against this map, never client input.

export const DEMO_COOKIE_NAME = "athletevault_demo";
export const DEMO_INDICATOR_COOKIE_NAME = "athletevault_demo_active";
export const DEMO_SESSION_SECONDS = 60 * 60 * 4;
export const DEMO_LEAGUE_ID = "l_northstar_hoops_aau";

export type DemoPersonaKey =
  | "league-admin"
  | "head-coach"
  | "assistant-coach"
  | "parent"
  | "scorekeeper";

export type DemoPersona = {
  key: DemoPersonaKey;
  label: string;
  description: string;
  userId: string;
  target: string;
};

export const demoPersonas: DemoPersona[] = [
  {
    key: "league-admin",
    label: "League Admin",
    description: "Seasons, divisions, registrations, teams, and official results.",
    userId: "u_demo_admin",
    target: `/leagues/${DEMO_LEAGUE_ID}/admin`
  },
  {
    key: "head-coach",
    label: "Head Coach",
    description: "Roster, schedule, attendance, and AI Bench Notes on a stats-rich team.",
    userId: "u_demo_coach",
    target: "/teams/t_su_storm_10u"
  },
  {
    key: "assistant-coach",
    label: "Assistant Coach",
    description: "Coach View on the same team, without Team Management.",
    userId: "u_demo_assistant",
    target: "/teams/t_su_storm_10u"
  },
  {
    key: "parent",
    label: "Parent",
    description: "A linked child's schedule, RSVPs, announcements, and stats.",
    userId: "u_demo_parent",
    target: "/parent"
  },
  {
    key: "scorekeeper",
    label: "Scorekeeper",
    description: "Assigned-game score capture without team or league administration.",
    userId: "u_demo_scorekeeper",
    target: "/teams/t_su_storm_10u/games/g_su_storm10_next/scorekeeper"
  }
];

const demoUserIds = new Set(demoPersonas.map((persona) => persona.userId));

export function isDemoLeagueEnabled() {
  return process.env.ENABLE_DEMO_LEAGUE === "true";
}

export function getDemoPersona(value: string) {
  return demoPersonas.find((persona) => persona.key === value) ?? null;
}

export function isDemoUserId(userId: string) {
  return demoUserIds.has(userId);
}
