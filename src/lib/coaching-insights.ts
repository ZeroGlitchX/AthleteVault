export type CoachingNote = {
  label: string;
  body: string;
};

export type CoachingLineupPlayer = {
  playerId: string;
  name: string;
  jersey: number | null;
  position: string | null;
  tag: string;
};

export type CoachingLineupOption = {
  id: string;
  label: string;
  focus: string;
  players: CoachingLineupPlayer[];
  reasons: CoachingNote[];
};

export type CoachingPracticeDrill = {
  minutes: number;
  title: string;
  body: string;
};

export type CoachingPlayerProfile = {
  playerId: string;
  name: string;
  jersey: number | null;
  position: string | null;
  skillTags: string[];
  gamesLogged: number;
  avgMinutes: number;
  avgPoints: number;
  avgRebounds: number;
  avgAssists: number;
  avgSteals: number;
  avgFouls: number;
  playTimeViolations: number;
  availabilityStatus: "available" | "limited" | "uncertain" | "out";
  availabilityNotes: string | null;
};

export type CoachingTeamTrends = {
  gamesLogged: number;
  avgPoints: number;
  avgRebounds: number;
  avgAssists: number;
  avgSteals: number;
  avgFouls: number;
  playTimeViolations: number;
};

export type CoachingGamePlan = {
  preferredLineupId: "balanced" | "equal-play" | "pressure";
  primaryEmphasis:
    | "balanced"
    | "ball_security"
    | "rebounding"
    | "defend_without_fouling"
    | "equal_play"
    | "transition";
  pace: "controlled" | "balanced" | "fast";
  opponentNotes: string | null;
};

export function buildLineupOptions(
  players: CoachingPlayerProfile[],
  equalPlayMinutes: number | null,
  gamePlan: CoachingGamePlan
): CoachingLineupOption[] {
  const eligiblePlayers = players.filter(
    (player) => player.availabilityStatus !== "out"
  );

  if (!eligiblePlayers.length) {
    return [];
  }

  const options = [
    buildLineupOption({
      id: "balanced",
      label: "Balanced Start",
      focus: "Ball handling, scoring, rebounding, and defensive stability",
      players: eligiblePlayers,
      score: (player) =>
        player.avgPoints * 2 +
        player.avgRebounds * 1.25 +
        player.avgAssists * 1.5 +
        player.avgSteals * 1.5 +
        player.avgMinutes * 0.2 -
        player.avgFouls * 0.35 +
        availabilityScore(player),
      reasons: [
        {
          label: "Why this group",
          body: "Blends recent production with a primary ball handler and frontcourt presence instead of simply choosing the five highest scorers."
        },
        {
          label: "Coach check",
          body: "Confirm availability and matchup assignments before treating this as a starting five."
        }
      ]
    }),
    buildLineupOption({
      id: "equal-play",
      label: "Equal-Play Reset",
      focus: "Protect minimum-minute commitments without losing structure",
      players: eligiblePlayers,
      score: (player) =>
        player.playTimeViolations * 20 +
        Math.max(0, (equalPlayMinutes ?? 12) - player.avgMinutes) * 2 +
        player.avgRebounds +
        player.avgAssists +
        player.avgSteals +
        availabilityScore(player),
      reasons: [
        {
          label: "Minutes pressure",
          body: equalPlayMinutes
            ? `Prioritizes players trending below the ${equalPlayMinutes}-minute league target while retaining guard and frontcourt balance.`
            : "Prioritizes historically underplayed players while retaining guard and frontcourt balance."
        },
        {
          label: "Rotation use",
          body: "Consider this group for an early planned shift rather than assuming every player must start."
        }
      ]
    }),
    buildLineupOption({
      id: "pressure",
      label: "Pressure & Pace",
      focus: "Create ball pressure and faster first-pass decisions",
      players: eligiblePlayers,
      score: (player) =>
        player.avgSteals * 3 +
        player.avgAssists * 2 +
        player.avgPoints +
        skillBonus(player.skillTags, ["ball_pressure", "backup_pg", "athletic", "hustle"]) +
        availabilityScore(player),
      reasons: [
        {
          label: "Tempo profile",
          body: "Weights recent steals, assists, and ball-pressure traits to create more transition chances."
        },
        {
          label: "Risk",
          body: "Use shorter bursts for players carrying elevated foul averages."
        }
      ]
    })
  ];

  return options.sort((left, right) => {
    if (left.id === gamePlan.preferredLineupId) {
      return -1;
    }
    if (right.id === gamePlan.preferredLineupId) {
      return 1;
    }
    return 0;
  });
}

export function mapLineupPlayer(
  player: CoachingPlayerProfile
): CoachingLineupPlayer {
  return {
    playerId: player.playerId,
    name: player.name,
    jersey: player.jersey,
    position: player.position,
    tag: coachingPlayerTag(player)
  };
}

export function buildBenchReasons(
  players: CoachingPlayerProfile[],
  trends: CoachingTeamTrends,
  equalPlayMinutes: number | null,
  gamePlan: CoachingGamePlan
): CoachingNote[] {
  const owedPlayers = players
    .filter((player) => player.playTimeViolations > 0)
    .sort((left, right) => right.playTimeViolations - left.playTimeViolations);
  const foulRiskPlayers = players
    .filter((player) => player.avgFouls >= 3)
    .sort((left, right) => right.avgFouls - left.avgFouls);
  const unavailablePlayers = players.filter(
    (player) => player.availabilityStatus === "out"
  );
  const limitedPlayers = players.filter(
    (player) =>
      player.availabilityStatus === "limited" ||
      player.availabilityStatus === "uncertain"
  );

  return [
    {
      label: "Coach direction",
      body: `${formatEmphasis(gamePlan.primaryEmphasis)} is the primary emphasis at a ${gamePlan.pace} pace. ${
        gamePlan.opponentNotes
          ? `Opponent note: ${gamePlan.opponentNotes}`
          : "No opponent-specific note has been recorded."
      }`
    },
    {
      label: "Availability",
      body:
        unavailablePlayers.length || limitedPlayers.length
          ? [
              unavailablePlayers.length
                ? `${unavailablePlayers.map((player) => player.name).join(", ")} ${
                    unavailablePlayers.length === 1 ? "is" : "are"
                  } out and excluded from all options.`
                : null,
              limitedPlayers.length
                ? `${limitedPlayers
                    .map(
                      (player) =>
                        `${player.name} (${formatAvailability(player.availabilityStatus)})`
                    )
                    .join(", ")} ${
                    limitedPlayers.length === 1 ? "remains" : "remain"
                  } visible with reduced recommendation weight.`
                : null
            ]
              .filter(Boolean)
              .join(" ")
          : "All active-roster players are currently marked available."
    },
    {
      label: "Equal-play pressure",
      body: owedPlayers.length
        ? `${owedPlayers
            .slice(0, 3)
            .map((player) => player.name)
            .join(", ")} ${owedPlayers.length === 1 ? "has" : "have"} recent minute flags${
            equalPlayMinutes ? ` against the ${equalPlayMinutes}-minute target` : ""
          }.`
        : "No recent player stat line is marked below the current play-time target."
    },
    {
      label: "Foul-risk check",
      body: foulRiskPlayers.length
        ? `${foulRiskPlayers
            .slice(0, 3)
            .map((player) => `${player.name} (${player.avgFouls.toFixed(1)})`)
            .join(", ")} carry the highest recent foul averages.`
        : "No elevated foul trend appears in the recent player data."
    },
    {
      label: "Recent sample",
      body:
        trends.gamesLogged > 0
          ? `Recommendations use ${trends.gamesLogged} recent logged games, not live game state or unverified scorekeeper data.`
          : "No recent game sample exists, so recommendations rely on roster roles and skill tags."
    }
  ];
}

export function buildTeamPriorities(
  trends: CoachingTeamTrends,
  gamePlan?: CoachingGamePlan
) {
  const coachPriority = gamePlanPriority(gamePlan);

  if (!trends.gamesLogged) {
    return [
      ...(coachPriority ? [coachPriority] : []),
      "Start with role clarity, spacing, and a controlled scrimmage so the next logged game creates a useful baseline."
    ].slice(0, 3);
  }

  const priorities: string[] = coachPriority ? [coachPriority] : [];

  if (trends.avgAssists < 8) {
    priorities.push(
      `Build quicker advantage passes; the team is averaging ${trends.avgAssists.toFixed(1)} assists.`
    );
  }
  if (trends.avgRebounds < 30) {
    priorities.push(
      `Reinforce hit-find-get rebounding; the recent average is ${trends.avgRebounds.toFixed(1)} boards.`
    );
  }
  if (trends.avgFouls >= 15) {
    priorities.push(
      `Clean up defensive angles; the team is averaging ${trends.avgFouls.toFixed(1)} fouls.`
    );
  }
  if (trends.playTimeViolations > 0) {
    priorities.push(
      `Rehearse substitution checkpoints because ${trends.playTimeViolations} recent stat lines missed the play-time target.`
    );
  }
  if (!priorities.length) {
    priorities.push(
      `Protect the current balance: ${trends.avgPoints.toFixed(1)} points, ${trends.avgRebounds.toFixed(1)} rebounds, and ${trends.avgAssists.toFixed(1)} assists per game.`
    );
  }

  return priorities.slice(0, 3);
}

export function buildPracticePlan(
  trends: CoachingTeamTrends,
  opponent: string | null,
  gamePlan: CoachingGamePlan
): CoachingPracticeDrill[] {
  const priorities = buildTeamPriorities(trends, gamePlan);
  const emphasis = practiceEmphasis(gamePlan.primaryEmphasis, trends);
  const secondEmphasis =
    trends.playTimeViolations > 0
      ? {
          title: "Rotation rehearsal",
          body: "Run timed shifts and substitution checkpoints so equal-play decisions are planned before pressure arrives."
        }
      : trends.avgFouls >= 15
        ? {
            title: "Wall-up defense",
            body: "Rehearse legal guarding position, vertical contests, and recovery without reach-in fouls."
          }
        : {
            title: "Pressure release",
            body: "Simulate traps, sideline pressure, and the next safe pass before crossing half court."
          };

  return [
    {
      minutes: 10,
      title: "Movement and touch",
      body: "Dynamic warm-up with ball-handling, finishing footwork, and communication cues."
    },
    {
      minutes: 20,
      title: emphasis.title,
      body: emphasis.body
    },
    {
      minutes: 20,
      title: secondEmphasis.title,
      body: secondEmphasis.body
    },
    {
      minutes: 15,
      title: opponent ? `${opponent} game script` : "Controlled game script",
      body: `${priorities[0]} Run this block at a ${gamePlan.pace} pace and finish each possession with a coachable reset.`
    },
    {
      minutes: 10,
      title: "Free throws and review",
      body: "Close with pressure free throws, player recall of the practice emphasis, and next-game assignments."
    }
  ];
}

function buildLineupOption({
  focus,
  id,
  label,
  players,
  reasons,
  score
}: {
  focus: string;
  id: string;
  label: string;
  players: CoachingPlayerProfile[];
  reasons: CoachingNote[];
  score: (player: CoachingPlayerProfile) => number;
}): CoachingLineupOption {
  const ranked = [...players].sort((left, right) => score(right) - score(left));
  const selected: CoachingPlayerProfile[] = [];
  const addFirst = (predicate: (player: CoachingPlayerProfile) => boolean) => {
    const player = ranked.find(
      (candidate) => predicate(candidate) && !selected.includes(candidate)
    );
    if (player) {
      selected.push(player);
    }
  };

  addFirst(isGuard);
  addFirst(isFrontcourt);

  for (const player of ranked) {
    if (selected.length >= 5) {
      break;
    }
    if (!selected.includes(player)) {
      selected.push(player);
    }
  }

  return {
    id,
    label,
    focus,
    players: selected.map(mapLineupPlayer),
    reasons
  };
}

function coachingPlayerTag(player: CoachingPlayerProfile) {
  if (player.availabilityStatus === "limited") {
    return "Limited";
  }

  if (player.availabilityStatus === "uncertain") {
    return "Uncertain";
  }

  if (player.playTimeViolations > 0) {
    return `${player.playTimeViolations} minutes flag${player.playTimeViolations === 1 ? "" : "s"}`;
  }

  if (player.avgFouls >= 3.5) {
    return "Foul watch";
  }

  if (player.skillTags[0]) {
    return formatSkillTag(player.skillTags[0]);
  }

  if (player.gamesLogged > 0) {
    return `${player.avgMinutes.toFixed(1)} avg min`;
  }

  return "Roster option";
}

function isGuard(player: CoachingPlayerProfile) {
  const position = player.position?.toLowerCase() ?? "";
  return (
    position.includes("pg") ||
    position.includes("sg") ||
    position.includes("guard") ||
    player.skillTags.some((tag) => ["backup_pg", "ball_pressure"].includes(tag))
  );
}

function isFrontcourt(player: CoachingPlayerProfile) {
  const position = player.position?.toLowerCase() ?? "";
  return (
    position === "f" ||
    position === "c" ||
    position.includes("forward") ||
    position.includes("center") ||
    player.skillTags.some((tag) => ["rebounder", "rim_protection"].includes(tag))
  );
}

function skillBonus(skillTags: string[], preferredTags: string[]) {
  return skillTags.reduce(
    (total, tag) => total + (preferredTags.includes(tag) ? 4 : 0),
    0
  );
}

function availabilityScore(player: CoachingPlayerProfile) {
  if (player.availabilityStatus === "limited") {
    return -8;
  }

  if (player.availabilityStatus === "uncertain") {
    return -4;
  }

  return 0;
}

function gamePlanPriority(gamePlan: CoachingGamePlan | undefined) {
  if (!gamePlan || gamePlan.primaryEmphasis === "balanced") {
    return null;
  }

  const messages: Record<
    Exclude<CoachingGamePlan["primaryEmphasis"], "balanced">,
    string
  > = {
    ball_security:
      "Protect possession quality and rehearse the next safe pass against pressure.",
    rebounding:
      "Make hit-find-get rebounding the non-negotiable finish to every defensive possession.",
    defend_without_fouling:
      "Defend with legal angles and vertical contests instead of reaching.",
    equal_play:
      "Build substitution checkpoints into the plan before game pressure changes the rotation.",
    transition:
      "Create pace through defensive stops, first-pass decisions, and wide running lanes."
  };

  return messages[gamePlan.primaryEmphasis];
}

function practiceEmphasis(
  emphasis: CoachingGamePlan["primaryEmphasis"],
  trends: CoachingTeamTrends
) {
  const coachSelected: Record<
    Exclude<CoachingGamePlan["primaryEmphasis"], "balanced">,
    { title: string; body: string }
  > = {
    ball_security: {
      title: "Pressure decisions",
      body: "Use sideline traps and two-second decisions to rehearse the next safe pass."
    },
    rebounding: {
      title: "Rebound to outlet",
      body: "Pair frontcourt box-outs with guards finding a safe first passing window."
    },
    defend_without_fouling: {
      title: "Wall-up defense",
      body: "Rehearse legal guarding position, vertical contests, and recovery without reach-in fouls."
    },
    equal_play: {
      title: "Rotation rehearsal",
      body: "Run timed shifts and substitution checkpoints so equal-play decisions are planned before pressure arrives."
    },
    transition: {
      title: "Stop to sprint",
      body: "Turn rebounds and steals into wide lanes, an early outlet, and a controlled rim decision."
    }
  };

  if (emphasis !== "balanced") {
    return coachSelected[emphasis];
  }

  return trends.avgAssists < 8
    ? {
        title: "Advantage passing",
        body: "Use drive-kick-extra-pass reps with a two-second decision limit."
      }
    : {
        title: "Rebound to outlet",
        body: "Pair frontcourt box-outs with guards finding a safe first passing window."
      };
}

function formatEmphasis(value: CoachingGamePlan["primaryEmphasis"]) {
  const labels: Record<CoachingGamePlan["primaryEmphasis"], string> = {
    balanced: "Balanced preparation",
    ball_security: "Ball security",
    rebounding: "Rebounding",
    defend_without_fouling: "Defend without fouling",
    equal_play: "Equal-play planning",
    transition: "Transition pace"
  };

  return labels[value];
}

function formatAvailability(value: CoachingPlayerProfile["availabilityStatus"]) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatSkillTag(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
