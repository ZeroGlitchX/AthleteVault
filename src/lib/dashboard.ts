import { query } from "./db";
import { MOCK_USER_IDS } from "./current-user";
import {
  mapLineupPlayer,
  type CoachingPlayerProfile,
  type CoachingTeamTrends
} from "./coaching-insights";
import {
  coachingRecommendationOutputSchema,
  generateDeterministicCoachingRecommendations,
  type CoachingRecommendationOutput
} from "./coaching-provider";

export type CoachTeam = {
  id: string;
  name: string;
  ageGroup: string | null;
  status: string;
  gamesPlayed: number;
  organizationName: string;
  leagueId: string | null;
  leagueName: string | null;
  seasonName: string | null;
  playerCount: number;
  nextPracticeAt: string | null;
  hasScheduleConflict: boolean;
  aiEnabled: boolean;
  viewerIsCoach: boolean;
};

export type BenchNote = {
  label: string;
  body: string;
};

export type DashboardLineupPlayer = {
  playerId: string;
  name: string;
  jersey: number | null;
  position: string | null;
  tag: string;
};

export type DashboardLineupOption = {
  id: string;
  label: string;
  focus: string;
  players: DashboardLineupPlayer[];
  reasons: BenchNote[];
};

export type DashboardPracticeDrill = {
  minutes: number;
  title: string;
  body: string;
};

export type DashboardAvailabilityPlayer = {
  playerId: string;
  name: string;
  jersey: number | null;
  position: string | null;
  status: "available" | "limited" | "uncertain" | "out";
  notes: string | null;
  rsvpStatus: "going" | "maybe" | "not_going" | null;
};

export type DashboardGamePlan = {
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

export type DashboardCoachingSelection = {
  selectedLineupId: "balanced" | "equal-play" | "pressure" | null;
  selectedPlayerIds: string[];
  lineupSavedAt: string | null;
  savedPracticePlan: DashboardPracticeDrill[];
  practiceSavedAt: string | null;
  history: DashboardCoachingHistoryEntry[];
};

export type DashboardCoachingHistoryEntry = {
  id: number;
  decisionType: "lineup" | "practice_plan";
  selectedLineupId: "balanced" | "equal-play" | "pressure" | null;
  selectedPlayerIds: string[];
  practicePlan: DashboardPracticeDrill[];
  savedByName: string;
  savedAt: string;
};

export type DashboardSpotlight = {
  gameId: string | null;
  opponent: string;
  startsAt: string | null;
  location: string | null;
  gameState: string;
  equalPlayPercent: number | null;
  recentGameCount: number;
  recommendationsEnabled: boolean;
  recommendationMode: string;
  lineupPlayers: DashboardLineupPlayer[];
  lineupOptions: DashboardLineupOption[];
  reasons: BenchNote[];
  askBench: {
    question: string;
    answer: string;
  };
  practicePlan: DashboardPracticeDrill[];
  availabilityPlayers: DashboardAvailabilityPlayer[];
  gamePlan: DashboardGamePlan;
  savedSelection: DashboardCoachingSelection;
  recommendationGeneratedBy: string | null;
  recommendationGeneratedRole: "head_coach" | "assistant_coach" | null;
  recommendationGeneratedAt: string | null;
  recommendationRunCount: number;
};

export type DashboardData = {
  coachName: string;
  teams: CoachTeam[];
  activeTeam: CoachTeam | null;
  spotlight: DashboardSpotlight;
  benchNotes: BenchNote[];
  canManageAvailability: boolean;
  canAccessCoachingWorkspace: boolean;
  canManageLeagueOperations: boolean;
  canManageTeamOperations: boolean;
  counts: {
    organizations: number;
    leagues: number;
    teams: number;
    players: number;
  };
};

export type RosterPlayer = {
  id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  heightIn: number | null;
  birthdate: string;
  guardianUserId: string | null;
  guardianName: string | null;
  guardianEmail: string | null;
  guardianConsentAt: string | null;
  guardianIsTeamParent: boolean;
  parentInviteStatus: "queued" | "sent" | "accepted" | "revoked" | null;
  parentInviteCreatedAt: string | null;
  parentInviteExpiresAt: string | null;
  ageException: boolean;
  skillTags: string[];
  notes: string | null;
  gamesLogged: number;
  avgMinutes: number | null;
  playTimeViolations: number;
  isGhost: boolean;
  rosterStatus: "active" | "retired";
  retiredAt: string | null;
  retiredByName: string | null;
  retirementNote: string | null;
};

export type TeamRosterData = {
  dashboard: DashboardData;
  players: RosterPlayer[];
  canManageRoster: boolean;
  canUseRosterCsv: boolean;
};

export type ScheduleEvent = {
  id: string;
  type: "game" | "practice";
  gameType: string | null;
  competitionStage: string | null;
  postseasonLabel: string | null;
  title: string;
  startsAt: string;
  durationMin: number | null;
  location: string | null;
  result: string | null;
  statsStatus: string | null;
  pendingCorrectionCount: number;
  notes: string | null;
  hasConflict: boolean;
  conflictWith: string | null;
  attendanceRecordedCount: number;
  rsvpGoingCount: number;
  rsvpMaybeCount: number;
  rsvpNotGoingCount: number;
  rsvpNoReplyCount: number;
};

export type TeamScheduleData = {
  dashboard: DashboardData;
  upcoming: ScheduleEvent[];
  past: ScheduleEvent[];
  canPostAnnouncements: boolean;
  canRecordAttendance: boolean;
};

export type PracticeAttendancePlayer = {
  id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  rosterStatus: "active" | "retired";
  status: "present" | "absent" | "excused" | null;
  notes: string | null;
  rsvpStatus: "going" | "maybe" | "not_going" | null;
};

export type PracticeAttendanceData = {
  dashboard: DashboardData;
  canRecordAttendance: boolean;
  practice: {
    id: string;
    startsAt: string;
    durationMin: number;
    location: string | null;
    notes: string | null;
    lastRecordedAt: string | null;
    lastRecordedByName: string | null;
  } | null;
  players: PracticeAttendancePlayer[];
};

export type ParentLinkedPlayer = {
  id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  birthdate: string;
  guardianConsentAt: string | null;
  teamId: string;
  teamName: string;
  leagueId: string | null;
  leagueName: string | null;
  seasonId: string | null;
  seasonName: string | null;
  divisionId: string | null;
  divisionName: string | null;
};

export type ParentScheduleEvent = {
  id: string;
  childId: string;
  teamId: string;
  teamName: string;
  childName: string;
  type: "game" | "practice";
  title: string;
  startsAt: string;
  durationMin: number | null;
  location: string | null;
  result: string | null;
  attendanceStatus: "present" | "absent" | "excused" | null;
  rsvpStatus: "going" | "maybe" | "not_going" | null;
  rsvpCounts: { going: number; maybe: number; notGoing: number; noReply: number };
};

export type ParentAnnouncement = {
  id: string;
  teamId: string;
  teamName: string;
  leagueId: string | null;
  scopeType: "league" | "team";
  title: string;
  body: string;
  createdAt: string;
  authorName: string;
};

export type ParentPlayerStat = {
  playerId: string;
  gameId: string;
  opponent: string;
  startsAt: string;
  result: string | null;
  minutes: number;
  points: number;
  rebounds: number;
  assists: number;
  fouls: number;
};

export type ParentDataRequest = {
  id: string;
  playerId: string;
  playerName: string;
  teamName: string;
  requestType: "access" | "deletion";
  status: "submitted" | "in_review" | "completed" | "denied";
  requestNote: string | null;
  resolutionNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  completedAt: string | null;
};

export type ParentDashboardData = {
  parentName: string;
  children: ParentLinkedPlayer[];
  upcomingEvents: ParentScheduleEvent[];
  recentEvents: ParentScheduleEvent[];
  announcements: ParentAnnouncement[];
  playerStats: ParentPlayerStat[];
  dataRequests: ParentDataRequest[];
};

export type TeamAnnouncement = {
  id: string;
  title: string;
  body: string;
  scopeId: string;
  createdAt: string;
  authorName: string;
  queuedCount: number;
  sentCount: number;
  canRemove: boolean;
  canEdit: boolean;
  canDelete: boolean;
  scopeType?: "league" | "team";
};

export type TeamAnnouncementsData = {
  dashboard: DashboardData;
  announcements: TeamAnnouncement[];
  canPostAnnouncements: boolean;
  recipientSummary: {
    teamRecipients: number;
    emailEnabled: number;
  };
};

export type PlayerGameLog = {
  gameId: string;
  opponent: string;
  startsAt: string;
  outcome: string | null;
  score: string | null;
  minutes: number;
  points: number;
  freeThrowsMade: number;
  freeThrowsAttempted: number;
  twoPointersMade: number;
  twoPointersAttempted: number;
  threePointersMade: number;
  threePointersAttempted: number;
  rebounds: number;
  assists: number;
  steals: number;
  turnovers: number;
  fouls: number;
  plusMinus: number | null;
  playTimeViolation: boolean;
  notes: string | null;
};

export type PlayerDetailData = {
  dashboard: DashboardData;
  player: RosterPlayer | null;
  gameLogs: PlayerGameLog[];
  summary: {
    gamesLogged: number;
    avgMinutes: number | null;
    avgPoints: number | null;
    avgRebounds: number | null;
    totalFouls: number;
    playTimeViolations: number;
  };
};

export type GuardianOption = {
  id: string;
  name: string;
  email: string;
  isTeamParent: boolean;
};

export type PlayerEditData = {
  dashboard: DashboardData;
  player: RosterPlayer | null;
  guardians: GuardianOption[];
  canManageRoster: boolean;
};

export type GameBoxScoreRow = {
  playerId: string;
  playerName: string;
  jersey: number | null;
  position: string | null;
  minutes: number;
  points: number;
  freeThrowsMade: number;
  freeThrowsAttempted: number;
  twoPointersMade: number;
  twoPointersAttempted: number;
  threePointersMade: number;
  threePointersAttempted: number;
  rebounds: number;
  assists: number;
  steals: number;
  turnovers: number;
  fouls: number;
  plusMinus: number | null;
  playTimeViolation: boolean;
  notes: string | null;
};

export type GameDetail = {
  id: string;
  gameType: string;
  competitionStage: string;
  postseasonLabel: string | null;
  homeSeed: number | null;
  awaySeed: number | null;
  opponent: string;
  opponentTeamId: string | null;
  startsAt: string;
  location: string | null;
  outcome: string | null;
  ourScore: number | null;
  opponentScore: number | null;
  statsStatus: string;
  officialStatSource: string | null;
  notes: string | null;
  canUseLiveView: boolean;
  canRequestCorrection: boolean;
  canEditNonOfficialScore: boolean;
};

export type StatCorrectionRequest = {
  id: string;
  status: string;
  correctionType: string;
  requestedChange: string;
  rationale: string | null;
  resolutionNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  requestedByName: string;
  reviewedByName: string | null;
  playerName: string | null;
};

export type NonOfficialScoreAuditEvent = {
  id: string;
  previousOurScore: number | null;
  previousOpponentScore: number | null;
  newOurScore: number;
  newOpponentScore: number;
  teamDelta: number;
  opponentDelta: number;
  createdAt: string;
  changedByName: string | null;
};

export type GameDetailData = {
  dashboard: DashboardData;
  game: GameDetail | null;
  boxScore: GameBoxScoreRow[];
  correctionRequests: StatCorrectionRequest[];
  scoreAuditEvents: NonOfficialScoreAuditEvent[];
  summary: {
    playersLogged: number;
    totalPoints: number;
    totalFreeThrowsMade: number;
    totalFreeThrowsAttempted: number;
    totalTwoPointersMade: number;
    totalTwoPointersAttempted: number;
    totalThreePointersMade: number;
    totalThreePointersAttempted: number;
    totalRebounds: number;
    totalAssists: number;
    totalTurnovers: number;
    totalFouls: number;
    playTimeViolations: number;
  };
};

export type GameStatEntryRow = {
  playerId: string;
  playerName: string;
  jersey: number | null;
  position: string | null;
  minutes: number;
  points: number;
  freeThrowsMade: number;
  freeThrowsAttempted: number;
  twoPointersMade: number;
  twoPointersAttempted: number;
  threePointersMade: number;
  threePointersAttempted: number;
  rebounds: number;
  assists: number;
  steals: number;
  fouls: number;
  plusMinus: number | null;
};

export type GameStatEntryData = {
  dashboard: DashboardData;
  game: GameDetail | null;
  equalPlayMinutes: number | null;
  rows: GameStatEntryRow[];
};

export type StatCapturePlayer = {
  playerId: string;
  playerName: string;
  jersey: number | null;
  position: string | null;
  liveSeconds: number;
  onCourt: boolean;
  points: number;
  freeThrowsMade: number;
  freeThrowsAttempted: number;
  twoPointersMade: number;
  twoPointersAttempted: number;
  threePointersMade: number;
  threePointersAttempted: number;
  rebounds: number;
  assists: number;
  steals: number;
  turnovers: number;
  fouls: number;
};

export type RecentStatEvent = {
  id: number;
  eventType: string;
  value: number;
  occurredAt: string;
  periodNumber: number | null;
  playerName: string | null;
};

export type GamePeriodInfo = {
  currentPeriod: number;
  periodCount: number;
  periodLengthMin: number | null;
  label: string;
};

export type GameStatCaptureData = {
  dashboard: DashboardData;
  game: GameDetail | null;
  teamScore: number;
  opponentScore: number;
  equalPlayMinutes: number | null;
  periodInfo: GamePeriodInfo;
  players: StatCapturePlayer[];
  awayPlayers: StatCapturePlayer[];
  recentEvents: RecentStatEvent[];
  correctionRequests: StatCorrectionRequest[];
};

export type SimpleScoreboardEvent = {
  id: number;
  side: "home" | "away";
  delta: number;
  periodNumber: number;
  previousHomeScore: number;
  previousAwayScore: number;
  newHomeScore: number;
  newAwayScore: number;
  createdAt: string;
};

export type SimpleScoreboardData = GameStatCaptureData & {
  canUndoScore: boolean;
  scoreboardEvents: SimpleScoreboardEvent[];
};

export type ScheduleAdminTeamOption = {
  id: string;
  name: string;
  ageGroup: string | null;
  leagueName: string | null;
  divisionName: string | null;
};

export type ScheduleAdminScorekeeperOption = {
  id: string;
  name: string;
  email: string;
  assignedGameCount: number;
};

export type ScheduleAdminData = {
  dashboard: DashboardData;
  opponentTeams: ScheduleAdminTeamOption[];
  scorekeepers: ScheduleAdminScorekeeperOption[];
  canManageSchedule: boolean;
};

export type AdminOpsGame = {
  id: string;
  gameType: string;
  opponent: string;
  startsAt: string;
  location: string | null;
  result: string | null;
  ourScore: number | null;
  opponentScore: number | null;
  statsStatus: string;
  scorekeeperUserId: string | null;
  scorekeeperName: string | null;
  scorekeeperAccessExpiresAt: string | null;
  pendingCorrectionCount: number;
  canRemove: boolean;
  removeBlockedReason: string;
};

export type AdminOpsPractice = {
  id: string;
  startsAt: string;
  durationMin: number;
  location: string | null;
  notes: string | null;
  attendanceRecordedCount: number;
  canRemove: boolean;
  removeBlockedReason: string;
};

export type AdminOpsCorrection = {
  id: string;
  gameId: string;
  opponent: string;
  status: string;
  correctionType: string;
  requestedChange: string;
  createdAt: string;
  requestedByName: string;
  playerName: string | null;
};

export type LeagueOpsTeam = {
  id: string;
  name: string;
  ageGroup: string | null;
  divisionId: string | null;
  divisionName: string | null;
  divisionStatus: "active" | "archived" | null;
  seasonId: string | null;
  seasonName: string | null;
  seasonStatus: "open" | "closed" | "archived" | null;
  status: string;
  notes: string | null;
  gamesPlayed: number;
  activePlayers: number;
  rosterWarnings: number;
  staff: LeagueOpsTeamStaff[];
  staffInvites: LeagueOpsTeamStaffInvite[];
};

export type LeagueOpsTeamStaff = {
  userId: string;
  name: string;
  email: string;
  role: "team_head_coach" | "team_assistant_coach";
};

export type LeagueOpsTeamStaffInvite = {
  id: string;
  inviteeName: string | null;
  inviteeEmail: string;
  role: "team_head_coach" | "team_assistant_coach";
  status: "queued" | "sent" | "accepted" | "revoked";
  expiresAt: string;
  createdAt: string;
  invitedByName: string | null;
};

export type LeagueOpsStaffCandidate = {
  id: string;
  name: string;
  email: string;
};

export type LeagueOpsSeason = {
  id: string;
  name: string;
  startsOn: string | null;
  endsOn: string | null;
  status: "open" | "closed" | "archived";
  teamCount: number;
  divisionCount: number;
  // Wind-down blockers for archiving; populated by getLeagueAdminOpsData only
  // (other season loaders don't need them).
  unarchivedTeamCount?: number;
  futureEventCount?: number;
  openRegistrationCount?: number;
};

export type LeagueOpsRegistrationWindow = {
  seasonId: string;
  seasonName: string;
  status: "open" | "closed" | "archived";
  open: boolean;
  embedKey: string | null;
};

export type LeagueOpsDivision = {
  id: string;
  seasonId: string;
  seasonName: string;
  name: string;
  status: "active" | "archived";
  teamCount: number;
};

export type LeagueOpsPlayerRegistration = {
  id: string;
  seasonId: string;
  seasonName: string;
  seasonStatus: "open" | "closed" | "archived";
  divisionId: string | null;
  divisionName: string | null;
  playerName: string;
  birthdate: string;
  grade: string | null;
  guardianName: string;
  guardianEmail: string;
  guardianPhone: string | null;
  relationshipLabel: string | null;
  requestedTeammate: string | null;
  preferredCoach: string | null;
  preferredTeam: string | null;
  skillLevel: "beginner" | "basic" | "intermediate" | "advanced" | "unknown" | null;
  balancingNotes: string | null;
  registrationStatus: "pending" | "reviewed" | "assigned" | "waitlisted" | "withdrawn" | "not_placed";
  paymentStatus: "not_applicable" | "pending" | "paid" | "waived";
  waiverStatus: "not_applicable" | "pending" | "received";
  source: "manual" | "csv" | "hosted_form" | "embedded_form" | "provider" | "seed" | "guardian";
  guardianUserId: string | null;
  verifiedAt: string | null;
  assignedTeamId: string | null;
  assignedTeamName: string | null;
  assignedPlayerId: string | null;
  createdAt: string;
};

export type LeagueOpsEvent = {
  id: string;
  teamId: string;
  teamName: string;
  type: "game" | "practice";
  title: string;
  startsAt: string;
  location: string | null;
  status: string | null;
  gameType: string | null;
  opponentTeamId: string | null;
  competitionStage: "preseason" | "regular_season" | "postseason" | null;
  postseasonLabel: string | null;
  homeSeed: number | null;
  awaySeed: number | null;
  notes: string | null;
  canEditSchedule: boolean;
};

export type LeagueOpsResultEntryGame = {
  id: string;
  teamId: string;
  teamName: string;
  opponent: string;
  startsAt: string;
  location: string | null;
};

export type LeagueOpsCoverageGame = {
  id: string;
  teamId: string;
  teamName: string;
  opponent: string;
  startsAt: string;
  statsStatus: string;
  hasActiveAccessLink: boolean;
};

export type LeagueOpsSubmittedGame = {
  id: string;
  teamId: string;
  teamName: string;
  opponent: string;
  startsAt: string;
  ourScore: number;
  opponentScore: number;
  statsStatus: string;
  submittedAt: string | null;
  verifiedAt: string | null;
  pendingCorrectionCount: number;
  attachment: LeagueOpsOfficialResultAttachment | null;
  auditEvents: LeagueOpsOfficialResultAuditEvent[];
};

export type LeagueOpsOfficialResultAttachment = {
  id: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedByName: string | null;
  createdAt: string;
};

export type LeagueOpsOfficialResultAuditEvent = {
  id: string;
  actionType: "recorded" | "verified" | "locked";
  changedByName: string | null;
  sourceType: string | null;
  sourceNote: string | null;
  ourScore: number;
  opponentScore: number;
  createdAt: string;
};

export type LeagueOpsCorrectionRequest = {
  id: string;
  gameId: string;
  teamId: string;
  teamName: string;
  opponent: string;
  playerName: string | null;
  correctionType: string;
  requestedChange: string;
  rationale: string | null;
  requestedByName: string;
  createdAt: string;
};

export type LeagueOpsStatImportBatch = {
  id: string;
  gameId: string;
  teamId: string;
  teamName: string;
  opponent: string;
  sourceType: string;
  sourceFileName: string | null;
  status: string;
  rowCount: number;
  submittedByName: string | null;
  submittedAt: string | null;
};

export type LeagueOpsRosterWarning = {
  teamId: string;
  teamName: string;
  warningType: string;
  count: number;
};

export type LeagueRosterReadinessDetailData = {
  canManageLeague: boolean;
  league: {
    id: string;
    name: string;
    organizationName: string;
  } | null;
  team: {
    id: string;
    name: string;
    ageGroup: string | null;
    divisionName: string | null;
    seasonName: string | null;
    activePlayers: number;
  } | null;
  warnings: LeagueRosterReadinessWarning[];
  activeRoster: {
    playerId: string;
    name: string;
    jersey: number | null;
    guardianName: string | null;
    hasGuardian: boolean;
    guardianConsentAt: string | null;
  }[];
  transferTeams: { id: string; name: string }[];
};

export type LeaguePlayerOnboardingData = {
  canManageLeague: boolean;
  league: LeagueRosterReadinessDetailData["league"];
  team: LeagueRosterReadinessDetailData["team"];
  player: {
    id: string;
    athleteId: string;
    name: string;
    jersey: number | null;
    birthdate: string;
    guardianUserId: string | null;
    guardianName: string | null;
    guardianEmail: string | null;
    guardianConsentAt: string | null;
    guardianIsTeamParent: boolean;
    parentInviteStatus: string | null;
    parentInviteExpiresAt: string | null;
  } | null;
  guardians: GuardianOption[];
  registrationContact: {
    guardianName: string;
    guardianEmail: string;
    guardianPhone: string | null;
    relationshipLabel: string | null;
    requestedTeammate: string | null;
    balancingNotes: string | null;
    matchedGuardianUserId: string | null;
  } | null;
};

export type LeagueRosterReadinessWarning = {
  playerId: string | null;
  playerName: string | null;
  jersey: number | null;
  birthdate: string | null;
  guardianName: string | null;
  guardianEmail: string | null;
  guardianConsentAt: string | null;
  parentInviteStatus: string | null;
  parentInviteExpiresAt: string | null;
  warningType: "missing_guardian" | "missing_consent" | "small_roster";
  description: string;
};

export type LeagueOpsParentDataRequest = {
  id: string;
  parentName: string;
  parentEmail: string;
  playerName: string;
  teamName: string;
  requestType: "access" | "deletion";
  status: "submitted" | "in_review" | "completed" | "denied";
  requestNote: string | null;
  resolutionNote: string | null;
  reviewedByName: string | null;
  createdAt: string;
  reviewedAt: string | null;
  completedAt: string | null;
};

export type LeagueCompetitionGame = {
  id: string;
  seasonId: string;
  divisionId: string | null;
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
  competitionStage: "preseason" | "regular_season" | "postseason";
  postseasonLabel: string | null;
  homeSeed: number | null;
  awaySeed: number | null;
  startsAt: string;
  location: string | null;
  homeScore: number | null;
  awayScore: number | null;
  statsStatus: string;
};

export type LeagueCompetitionTeam = {
  id: string;
  name: string;
  seasonId: string | null;
  divisionId: string | null;
  status: string;
};

export type LeagueAdminOpsData = {
  dashboard: DashboardData;
  canManageLeague: boolean;
  league: {
    id: string;
    name: string;
    organizationName: string;
    rules: LeagueOpsRules;
  } | null;
  seasons: LeagueOpsSeason[];
  registrationWindows: LeagueOpsRegistrationWindow[];
  divisions: LeagueOpsDivision[];
  staffCandidates: LeagueOpsStaffCandidate[];
  playerRegistrations: LeagueOpsPlayerRegistration[];
  teams: LeagueOpsTeam[];
  upcomingEvents: LeagueOpsEvent[];
  resultEntryGames: LeagueOpsResultEntryGame[];
  openCoverageGames: LeagueOpsCoverageGame[];
  submittedGames: LeagueOpsSubmittedGame[];
  correctionRequests: LeagueOpsCorrectionRequest[];
  importBatches: LeagueOpsStatImportBatch[];
  rosterWarnings: LeagueOpsRosterWarning[];
  parentDataRequests: LeagueOpsParentDataRequest[];
  competitionGames: LeagueCompetitionGame[];
  announcements: TeamAnnouncement[];
  scorekeepers: ScheduleAdminScorekeeperOption[];
  summary: {
    teams: number;
    upcomingEvents: number;
    openCoverageGames: number;
    submittedGames: number;
    importBatches: number;
    playerRegistrations: number;
    rosterWarnings: number;
    parentDataRequests: number;
  };
};

export type LeagueCompetitionData = {
  canViewLeague: boolean;
  league: {
    id: string;
    name: string;
    organizationName: string;
    tieBreakPolicy: string;
  } | null;
  seasons: LeagueOpsSeason[];
  divisions: LeagueOpsDivision[];
  teams: LeagueCompetitionTeam[];
  games: LeagueCompetitionGame[];
};

export type LeagueOpsRules = {
  periodType: "quarters" | "halves";
  periodCount: number;
  periodLengthMin: number | null;
  maxFouls: number;
  equalPlayMode: "none" | "minutes" | "halves";
  equalPlayMinutes: number | null;
  shotClock: number | null;
  notes: string;
  tieBreakPolicy: string;
};

export type TeamAdminOpsData = {
  dashboard: DashboardData;
  canManageSchedule: boolean;
  games: AdminOpsGame[];
  practices: AdminOpsPractice[];
  scorekeepers: ScheduleAdminScorekeeperOption[];
  corrections: AdminOpsCorrection[];
  summary: {
    totalGames: number;
    upcomingPractices: number;
    unassignedScorekeepers: number;
    submittedGames: number;
    verifiedOrLockedGames: number;
    pendingCorrections: number;
  };
};

type CoachTeamRow = {
  id: string;
  name: string;
  age_group: string | null;
  status: string;
  games_played: number;
  organization_name: string;
  league_id: string | null;
  league_name: string | null;
  season_id: string | null;
  season_name: string | null;
  division_id: string | null;
  division_name: string | null;
  player_count: string;
  next_practice_at: string | null;
  has_schedule_conflict: boolean;
  ai_enabled: boolean;
  viewer_is_coach: boolean;
};

type CountRow = {
  organizations: string;
  leagues: string;
  teams: string;
  players: string;
};

type SpotlightGameRow = {
  id: string;
  opponent: string;
  competition_stage: "preseason" | "regular_season" | "postseason";
  postseason_label: string | null;
  starts_at: string;
  location: string | null;
  our_score: number | null;
  opponent_score: number | null;
  stats_status: string;
  notes: string | null;
  preferred_lineup_id: DashboardGamePlan["preferredLineupId"] | null;
  primary_emphasis: DashboardGamePlan["primaryEmphasis"] | null;
  pace: DashboardGamePlan["pace"] | null;
  opponent_notes: string | null;
  selected_lineup_id: DashboardCoachingSelection["selectedLineupId"];
  selected_player_ids: string[] | null;
  lineup_saved_at: string | null;
  practice_plan: unknown;
  practice_saved_at: string | null;
  coaching_history: unknown;
  recommendation_output: unknown;
  recommendation_provider: string | null;
  recommendation_model: string | null;
  recommendation_status: "succeeded" | "fallback" | null;
  recommendation_generated_by: string | null;
  recommendation_generated_role: "head_coach" | "assistant_coach" | null;
  recommendation_generated_at: string | null;
  recommendation_run_count: string | null;
};

type SpotlightPlayerRow = {
  player_id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  skill_tags: string[];
  games_logged: string;
  avg_minutes: string;
  avg_points: string;
  avg_rebounds: string;
  avg_assists: string;
  avg_steals: string;
  avg_fouls: string;
  play_time_violations: string;
  availability_status: "available" | "limited" | "uncertain" | "out" | null;
  availability_notes: string | null;
  rsvp_status: "going" | "maybe" | "not_going" | null;
};

type EqualPlaySummaryRow = {
  total_rows: string;
  clean_rows: string;
};

type SpotlightTeamTrendRow = {
  games_logged: string;
  avg_points: string;
  avg_rebounds: string;
  avg_assists: string;
  avg_steals: string;
  avg_fouls: string;
  play_time_violations: string;
};

type SpotlightLeagueRulesRow = {
  rules: Record<string, unknown> | null;
};

type ScheduleAdminTeamOptionRow = {
  id: string;
  name: string;
  age_group: string | null;
  league_name: string | null;
  division_name: string | null;
};

type ScheduleAdminScorekeeperOptionRow = {
  id: string;
  name: string;
  email: string;
  assigned_game_count: string;
};

type AdminOpsGameRow = {
  id: string;
  game_type: string;
  opponent: string;
  starts_at: string;
  location: string | null;
  result: string | null;
  our_score: number | null;
  opponent_score: number | null;
  outcome: string | null;
  stats_status: string;
  scorekeeper_user_id: string | null;
  scorekeeper_name: string | null;
  scorekeeper_access_expires_at: string | null;
  pending_correction_count: string;
  stat_event_count: string;
  player_stat_count: string;
  correction_count: string;
};

type AdminOpsPracticeRow = {
  id: string;
  starts_at: string;
  duration_min: number;
  location: string | null;
  notes: string | null;
  attendance_recorded_count: string;
  can_remove: boolean;
};

type AdminOpsCorrectionRow = {
  id: string;
  game_id: string;
  opponent: string;
  status: string;
  correction_type: string;
  requested_change: string;
  created_at: string;
  requested_by_name: string;
  player_name: string | null;
};

type LeagueOpsLeagueRow = {
  id: string;
  name: string;
  organization_name: string;
  rules: Record<string, unknown>;
};

type LeagueOpsTeamRow = {
  id: string;
  name: string;
  age_group: string | null;
  division_id: string | null;
  division_name: string | null;
  division_status: "active" | "archived" | null;
  season_id: string | null;
  season_name: string | null;
  season_status: "open" | "closed" | "archived" | null;
  status: string;
  notes: string | null;
  games_played: number;
  active_players: string;
  roster_warnings: string;
};

type LeagueOpsTeamStaffRow = {
  team_id: string;
  user_id: string;
  name: string;
  email: string;
  role: "team_head_coach" | "team_assistant_coach";
};

type LeagueOpsTeamStaffInviteRow = {
  id: string;
  team_id: string;
  invitee_name: string | null;
  invitee_email: string;
  role: "team_head_coach" | "team_assistant_coach";
  status: "queued" | "sent" | "accepted" | "revoked";
  expires_at: string;
  created_at: string;
  invited_by_name: string | null;
};

type LeagueOpsStaffCandidateRow = {
  id: string;
  name: string;
  email: string;
};

type LeagueOpsSeasonRow = {
  id: string;
  name: string;
  starts_on: string | null;
  ends_on: string | null;
  status: "open" | "closed" | "archived";
  team_count: string;
  division_count: string;
  // Present only on the League Ops query (wind-down blockers).
  unarchived_team_count?: string;
  future_event_count?: string;
  open_registration_count?: string;
};

type LeagueOpsDivisionRow = {
  id: string;
  season_id: string;
  season_name: string;
  name: string;
  status: "active" | "archived";
  team_count: string;
};

type LeagueOpsPlayerRegistrationRow = {
  id: string;
  season_id: string;
  season_name: string;
  season_status: "open" | "closed" | "archived";
  division_id: string | null;
  division_name: string | null;
  player_name: string;
  birthdate: string;
  grade: string | null;
  guardian_name: string;
  guardian_email: string;
  guardian_phone: string | null;
  relationship_label: string | null;
  requested_teammate: string | null;
  preferred_coach: string | null;
  preferred_team: string | null;
  skill_level: "beginner" | "basic" | "intermediate" | "advanced" | "unknown" | null;
  balancing_notes: string | null;
  registration_status: "pending" | "reviewed" | "assigned" | "waitlisted" | "withdrawn" | "not_placed";
  payment_status: "not_applicable" | "pending" | "paid" | "waived";
  waiver_status: "not_applicable" | "pending" | "received";
  source: "manual" | "csv" | "hosted_form" | "embedded_form" | "provider" | "seed" | "guardian";
  guardian_user_id: string | null;
  verified_at: string | null;
  assigned_team_id: string | null;
  assigned_team_name: string | null;
  assigned_player_id: string | null;
  created_at: string;
};

type LeagueOpsEventRow = {
  id: string;
  team_id: string;
  team_name: string;
  type: "game" | "practice";
  title: string;
  starts_at: string;
  location: string | null;
  status: string | null;
  game_type: string | null;
  opponent_team_id: string | null;
  competition_stage: "preseason" | "regular_season" | "postseason" | null;
  postseason_label: string | null;
  home_seed: number | null;
  away_seed: number | null;
  notes: string | null;
  can_edit_schedule: boolean;
};

type LeagueOpsResultEntryGameRow = {
  id: string;
  team_id: string;
  team_name: string;
  opponent: string;
  starts_at: string;
  location: string | null;
};

type LeagueOpsCoverageGameRow = {
  id: string;
  team_id: string;
  team_name: string;
  opponent: string;
  starts_at: string;
  stats_status: string;
  has_active_access_link: boolean;
};

type LeagueOpsSubmittedGameRow = {
  id: string;
  team_id: string;
  team_name: string;
  opponent: string;
  starts_at: string;
  our_score: number;
  opponent_score: number;
  stats_status: string;
  submitted_at: string | null;
  verified_at: string | null;
  pending_correction_count: string;
  attachment_id: string | null;
  attachment_file_name: string | null;
  attachment_content_type: string | null;
  attachment_file_size: number | null;
  attachment_uploaded_by_name: string | null;
  attachment_created_at: string | null;
};

type LeagueOpsOfficialResultAuditEventRow = {
  id: string;
  game_id: string;
  action_type: "recorded" | "verified" | "locked";
  changed_by_name: string | null;
  source_type: string | null;
  source_note: string | null;
  our_score: number;
  opponent_score: number;
  created_at: string;
};

type LeagueOpsCorrectionRequestRow = {
  id: string;
  game_id: string;
  team_id: string;
  team_name: string;
  opponent: string;
  player_name: string | null;
  correction_type: string;
  requested_change: string;
  rationale: string | null;
  requested_by_name: string;
  created_at: string;
};

type LeagueOpsStatImportBatchRow = {
  id: string;
  game_id: string;
  team_id: string;
  team_name: string;
  opponent: string;
  source_type: string;
  source_file_name: string | null;
  status: string;
  row_count: string;
  submitted_by_name: string | null;
  submitted_at: string | null;
};

type LeagueOpsRosterWarningRow = {
  team_id: string;
  team_name: string;
  warning_type: string;
  count: string;
};

type LeagueRosterReadinessDetailRow = {
  league_id: string;
  league_name: string;
  organization_name: string;
  team_id: string;
  team_name: string;
  age_group: string | null;
  division_name: string | null;
  season_name: string | null;
  active_players: string;
};

type LeagueRosterActivePlayerRow = {
  id: string;
  name: string;
  jersey: number | null;
  guardian_user_id: string | null;
  guardian_name: string | null;
  guardian_consent_at: string | null;
};

type LeagueRosterTransferTeamRow = {
  id: string;
  name: string;
};

type LeagueRosterReadinessWarningRow = {
  player_id: string | null;
  player_name: string | null;
  jersey: number | null;
  birthdate: string | null;
  guardian_name: string | null;
  guardian_email: string | null;
  guardian_consent_at: string | null;
  parent_invite_status: string | null;
  parent_invite_expires_at: string | null;
  warning_type: "missing_guardian" | "missing_consent" | "small_roster";
  description: string;
};

type LeaguePlayerOnboardingRow = {
  league_id: string;
  league_name: string;
  organization_name: string;
  team_id: string;
  team_name: string;
  age_group: string | null;
  division_name: string | null;
  season_name: string | null;
  active_players: string;
  player_id: string;
  athlete_id: string;
  player_name: string;
  jersey: number | null;
  birthdate: string;
  guardian_user_id: string | null;
  guardian_name: string | null;
  guardian_email: string | null;
  guardian_consent_at: string | null;
  guardian_is_team_parent: boolean;
  parent_invite_status: string | null;
  parent_invite_expires_at: string | null;
};

type LeagueRosterRegistrationContactRow = {
  guardian_name: string;
  guardian_email: string;
  guardian_phone: string | null;
  relationship_label: string | null;
  requested_teammate: string | null;
  balancing_notes: string | null;
  matched_guardian_user_id: string | null;
};

type LeagueOpsParentDataRequestRow = {
  id: string;
  parent_name: string;
  parent_email: string;
  player_name: string;
  team_name: string;
  request_type: "access" | "deletion";
  status: "submitted" | "in_review" | "completed" | "denied";
  request_note: string | null;
  resolution_note: string | null;
  reviewed_by_name: string | null;
  created_at: string;
  reviewed_at: string | null;
  completed_at: string | null;
};

type LeagueCompetitionGameRow = {
  id: string;
  season_id: string;
  division_id: string | null;
  home_team_id: string;
  home_team_name: string;
  away_team_id: string;
  away_team_name: string;
  competition_stage: "preseason" | "regular_season" | "postseason";
  postseason_label: string | null;
  home_seed: number | null;
  away_seed: number | null;
  starts_at: string;
  location: string | null;
  home_score: number | null;
  away_score: number | null;
  stats_status: string;
};

type LeagueCompetitionTeamRow = {
  id: string;
  name: string;
  season_id: string | null;
  division_id: string | null;
  status: string;
};

const coachTeamAccessRoles = ["team_head_coach", "team_assistant_coach"];
const spectatorTeamAccessRoles = [
  "team_head_coach",
  "team_assistant_coach",
  "parent",
  "player_self"
];

// AV-002: user pickers must not expose every adult in the system. These
// predicates constrain a `users u` candidate set to people who already have a
// membership relationship to the given team (or league), directly or through
// the team's org/league/games/players. `teamParam`/`leagueParam` are the SQL
// placeholder strings (e.g. "$1", "$2") bound to the relevant id.
function teamRelatedAdultClause(teamParam: string) {
  return `
    exists (
      select 1
      from memberships rel
      left join teams team_scope on team_scope.id = ${teamParam}
      where rel.user_id = u.id
        and (
          (rel.scope_type = 'team' and rel.scope_id = ${teamParam})
          or (rel.scope_type = 'organization' and rel.scope_id = team_scope.organization_id)
          or (rel.scope_type = 'league' and rel.scope_id = team_scope.league_id)
          or (rel.scope_type = 'game' and rel.scope_id in (
                select g.id from games g where g.team_id = ${teamParam}))
          or (rel.scope_type = 'player' and rel.scope_id in (
                select p.id from players p where p.team_id = ${teamParam}))
        )
    )`;
}

function leagueRelatedAdultClause(leagueParam: string) {
  return `
    exists (
      select 1
      from memberships rel
      where rel.user_id = u.id
        and (
          (rel.scope_type = 'league' and rel.scope_id = ${leagueParam})
          or (rel.scope_type = 'organization' and rel.scope_id in (
                select t.organization_id from teams t where t.league_id = ${leagueParam}))
          or (rel.scope_type = 'team' and rel.scope_id in (
                select t.id from teams t where t.league_id = ${leagueParam}))
          or (rel.scope_type = 'game' and rel.scope_id in (
                select g.id from games g join teams t on t.id = g.team_id
                where t.league_id = ${leagueParam}))
          or (rel.scope_type = 'player' and rel.scope_id in (
                select p.id from players p join teams t on t.id = p.team_id
                where t.league_id = ${leagueParam}))
        )
    )`;
}

export async function getDashboardData(
  userId: string = MOCK_USER_IDS.coach,
  activeTeamId = "t_storm_5g",
  teamAccessRoles = coachTeamAccessRoles,
  includeAdministrativeAccess = false,
  includeLeagueRead = false
): Promise<DashboardData> {
  const [coachResult, teamsResult, countsResult] = await Promise.all([
    query<{ name: string }>("select name from users where id = $1", [userId]),
    query<CoachTeamRow>(
      `
      with accessible_team_ids as (
        select t.id
        from teams t
        where exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $1
            and platform_role.role = 'platform_super_admin'
        )
        union
        select t.id
        from teams t
        join memberships m
          on m.scope_type = 'team'
         and m.scope_id = t.id
         and m.user_id = $1
         and m.role = any($2::text[])
        union
        select t.id
        from teams t
        join memberships m
          on m.user_id = $1
         and $3::boolean
         and (
           (
             m.scope_type = 'organization'
             and m.scope_id = t.organization_id
             and m.role in ('org_owner', 'org_admin')
           )
           or (
             m.scope_type = 'league'
             and m.scope_id = t.league_id
             and m.role = 'league_admin'
           )
         )
        union
        select g.team_id as id
        from games g
        join memberships m
          on m.scope_type = 'game'
         and m.scope_id = g.id
         and m.user_id = $1
         and m.role = any($2::text[])
        union
        -- League-wide read: any team in a league the user is connected to (via a
        -- league/team/org membership). Used for read-only oversight surfaces such
        -- as game detail; the caller decides what stays editable. ($4 opt-in)
        select t.id
        from teams t
        where $4::boolean
          and t.league_id is not null
          and exists (
            select 1
            from memberships m
            where m.user_id = $1
              and (
                (m.scope_type = 'league' and m.scope_id = t.league_id)
                or (m.scope_type = 'team' and m.scope_id in (
                      select t2.id from teams t2 where t2.league_id = t.league_id))
                or (m.scope_type = 'organization' and m.scope_id in (
                      select t2.organization_id from teams t2 where t2.league_id = t.league_id))
              )
          )
      ),
      coach_teams as (
        select t.*
        from teams t
        join accessible_team_ids ati on ati.id = t.id
      ),
      practice_conflicts as (
        select distinct p1.team_id
        from practices p1
        join practices p2
          on p1.id <> p2.id
         and tstzrange(
           p1.starts_at,
           p1.starts_at + (p1.duration_min || ' minutes')::interval,
           '[)'
         ) && tstzrange(
           p2.starts_at,
           p2.starts_at + (p2.duration_min || ' minutes')::interval,
           '[)'
         )
        join coach_teams ct2 on ct2.id = p2.team_id
        where p1.team_id in (select id from coach_teams)
      )
      select
        ct.id,
        ct.name,
        ct.age_group,
        ct.status,
        ct.games_played,
        ct.ai_enabled,
        exists (
          select 1
          from memberships vm
          where vm.scope_type = 'team'
            and vm.scope_id = ct.id
            and vm.user_id = $1
            and vm.role in ('team_head_coach', 'team_assistant_coach')
        ) as viewer_is_coach,
        o.name as organization_name,
        ct.league_id,
        l.name as league_name,
        s.name as season_name,
        count(distinct p.id)::text as player_count,
        min(pr.starts_at) filter (where pr.starts_at >= now())::text as next_practice_at,
        (pc.team_id is not null) as has_schedule_conflict
      from coach_teams ct
      join organizations o on o.id = ct.organization_id
      left join leagues l on l.id = ct.league_id
      left join seasons s on s.id = ct.season_id
      left join players p on p.team_id = ct.id and p.roster_status = 'active'
      left join practices pr on pr.team_id = ct.id
      left join practice_conflicts pc on pc.team_id = ct.id
      group by ct.id, ct.name, ct.age_group, ct.status, ct.games_played, ct.ai_enabled,
        o.name, ct.league_id, l.name, s.name, pc.team_id
      order by
        case ct.status when 'active' then 0 else 1 end,
        ct.name
      `,
      [userId, teamAccessRoles, includeAdministrativeAccess, includeLeagueRead]
    ),
    query<CountRow>(
      `
      select
        (select count(*) from organizations)::text as organizations,
        (select count(*) from leagues)::text as leagues,
        (select count(*) from teams)::text as teams,
        (select count(*) from players where roster_status = 'active')::text as players
      `
    )
  ]);

  const teams = teamsResult.rows.map((team) => ({
    id: team.id,
    name: team.name,
    ageGroup: team.age_group,
    status: team.status,
    gamesPlayed: team.games_played,
    organizationName: team.organization_name,
    leagueId: team.league_id,
    leagueName: team.league_name,
    seasonName: team.season_name,
    playerCount: Number(team.player_count),
    nextPracticeAt: team.next_practice_at,
    hasScheduleConflict: team.has_schedule_conflict,
    aiEnabled: team.ai_enabled,
    viewerIsCoach: team.viewer_is_coach
  }));

  const activeTeam = teams.find((team) => team.id === activeTeamId) ?? teams[0] ?? null;
  const counts = countsResult.rows[0];
  const [
    spotlight,
    canManageAvailability,
    canAccessCoachingWorkspace,
    canManageTeamOperations,
    canManageLeagueOperations
  ] = activeTeam
    ? await Promise.all([
        getDashboardSpotlight(activeTeam.id, activeTeam.aiEnabled),
        userCanManageGameAvailability(userId, activeTeam.id),
        userCanCoachTeam(userId, activeTeam.id),
        userCanManageTeamSchedule(userId, activeTeam.id),
        activeTeam.leagueId
          ? userCanManageLeague(userId, activeTeam.leagueId)
          : Promise.resolve(false)
      ])
    : [emptyDashboardSpotlight(), false, false, false, false];

  return {
    coachName: coachResult.rows[0]?.name ?? "Coach",
    teams,
    activeTeam,
    spotlight,
    canManageAvailability,
    canAccessCoachingWorkspace,
    canManageLeagueOperations,
    canManageTeamOperations,
    benchNotes: [
      {
        label: "Schedule conflict",
        body: "Kyle has two practices at the same time Tuesday. The database now detects that across teams."
      },
      {
        label: "Parent-proof minutes",
        body: "Kai has been short of the equal-play minimum twice in the seeded stats."
      },
      {
        label: "AI opt-out",
        body: "The varsity test team is seeded with AI disabled, while coach workflow still works."
      }
    ],
    counts: {
      organizations: Number(counts?.organizations ?? 0),
      leagues: Number(counts?.leagues ?? 0),
      teams: Number(counts?.teams ?? 0),
      players: Number(counts?.players ?? 0)
    }
  };
}

async function getDashboardSpotlight(
  teamId: string,
  recommendationsEnabled: boolean
): Promise<DashboardSpotlight> {
  const [
    gameResult,
    lineupResult,
    equalPlayResult,
    teamTrendResult,
    leagueRulesResult
  ] = await Promise.all([
    query<SpotlightGameRow>(
      `
      select
        game.id,
        opponent,
        competition_stage,
        postseason_label,
        starts_at::text,
        location,
        our_score,
        opponent_score,
        stats_status,
        game.notes,
        plan.preferred_lineup_id,
        plan.primary_emphasis,
        plan.pace,
        plan.opponent_notes,
        selection.selected_lineup_id,
        selection.selected_player_ids,
        selection.lineup_saved_at::text,
        selection.practice_plan,
        selection.practice_saved_at::text,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', history.id,
                'decisionType', history.decision_type,
                'selectedLineupId', history.selected_lineup_id,
                'selectedPlayerIds', history.selected_player_ids,
                'practicePlan', history.practice_plan,
                'savedByName', coalesce(saved_by.name, 'Former user'),
                'savedAt', history.saved_at
              )
              order by history.saved_at desc, history.id desc
            )
            from game_coaching_selection_history history
            left join users saved_by on saved_by.id = history.saved_by_user_id
            where history.game_id = game.id
          ),
          '[]'::jsonb
        ) as coaching_history,
        recommendation.output as recommendation_output,
        recommendation.provider as recommendation_provider,
        recommendation.model as recommendation_model,
        recommendation.status as recommendation_status,
        rec_user.name as recommendation_generated_by,
        rec_role.role as recommendation_generated_role,
        recommendation.created_at::text as recommendation_generated_at,
        (
          select count(*)
          from game_coaching_recommendation_runs run_count
          where run_count.game_id = game.id
        )::text as recommendation_run_count
      from games game
      left join game_coaching_plans plan on plan.game_id = game.id
      left join game_coaching_selections selection on selection.game_id = game.id
      left join lateral (
        select run.output, run.provider, run.model, run.status,
          run.created_at, run.requested_by_user_id
        from game_coaching_recommendation_runs run
        where run.game_id = game.id
        order by run.created_at desc, run.id desc
        limit 1
      ) recommendation on true
      left join users rec_user on rec_user.id = recommendation.requested_by_user_id
      left join lateral (
        select case recmem.role
                 when 'team_head_coach' then 'head_coach'
                 when 'team_assistant_coach' then 'assistant_coach'
               end as role
        from memberships recmem
        where recmem.scope_type = 'team'
          and recmem.scope_id = game.team_id
          and recmem.user_id = recommendation.requested_by_user_id
          and recmem.role in ('team_head_coach', 'team_assistant_coach')
        order by case recmem.role when 'team_head_coach' then 0 else 1 end
        limit 1
      ) rec_role on true
      where game.team_id = $1
      order by
        case when game.our_score is null and game.opponent_score is null then 0 else 1 end,
        case when game.our_score is null and game.opponent_score is null then game.starts_at end asc,
        game.starts_at desc
      limit 1
      `,
      [teamId]
    ),
    query<SpotlightPlayerRow>(
      `
      with recent_games as (
        select game.id
        from games game
        where game.team_id = $1
          and exists (
            select 1
            from player_game_stats stat
            where stat.game_id = game.id
          )
        order by game.starts_at desc
        limit 5
      ),
      selected_game as (
        select game.id
        from games game
        where game.team_id = $1
          and game.our_score is null
          and game.opponent_score is null
        order by
          game.starts_at asc
        limit 1
      )
      select
        p.id as player_id,
        p.name,
        p.jersey,
        p.position,
        p.skill_tags,
        count(pgs.id)::text as games_logged,
        coalesce(round(avg(pgs.minutes), 1), 0)::text as avg_minutes,
        coalesce(round(avg(pgs.points), 1), 0)::text as avg_points,
        coalesce(round(avg(pgs.rebounds), 1), 0)::text as avg_rebounds,
        coalesce(round(avg(pgs.assists), 1), 0)::text as avg_assists,
        coalesce(round(avg(pgs.steals), 1), 0)::text as avg_steals,
        coalesce(round(avg(pgs.fouls), 1), 0)::text as avg_fouls,
        count(pgs.id) filter (where pgs.play_time_violation)::text as play_time_violations,
        availability.status as availability_status,
        availability.notes as availability_notes,
        rsvp.status as rsvp_status
      from players p
      left join player_game_stats pgs
        on pgs.player_id = p.id
       and pgs.game_id in (select id from recent_games)
      left join game_player_availability availability
        on availability.player_id = p.id
       and availability.game_id in (select id from selected_game)
      left join event_attendance_rsvps rsvp
        on rsvp.player_id = p.id
       and rsvp.event_type = 'game'
       and rsvp.event_id in (select id from selected_game)
      where p.team_id = $1
        and p.roster_status = 'active'
      group by p.id, availability.status, availability.notes, rsvp.status
      order by
        coalesce(avg(pgs.minutes), 0) desc,
        p.jersey nulls last,
        p.name
      `,
      [teamId]
    ),
    query<EqualPlaySummaryRow>(
      `
      select
        count(pgs.id)::text as total_rows,
        count(pgs.id) filter (where not pgs.play_time_violation)::text as clean_rows
      from player_game_stats pgs
      join players p on p.id = pgs.player_id
      where p.team_id = $1
      `,
      [teamId]
    ),
    query<SpotlightTeamTrendRow>(
      `
      with recent_games as (
        select game.id
        from games game
        where game.team_id = $1
          and exists (
            select 1
            from player_game_stats stat
            where stat.game_id = game.id
          )
        order by game.starts_at desc
        limit 5
      ),
      game_totals as (
        select
          stat.game_id,
          sum(stat.points) as points,
          sum(stat.rebounds) as rebounds,
          sum(stat.assists) as assists,
          sum(stat.steals) as steals,
          sum(stat.fouls) as fouls,
          count(stat.id) filter (where stat.play_time_violation) as play_time_violations
        from player_game_stats stat
        where stat.game_id in (select id from recent_games)
        group by stat.game_id
      )
      select
        count(*)::text as games_logged,
        coalesce(round(avg(points), 1), 0)::text as avg_points,
        coalesce(round(avg(rebounds), 1), 0)::text as avg_rebounds,
        coalesce(round(avg(assists), 1), 0)::text as avg_assists,
        coalesce(round(avg(steals), 1), 0)::text as avg_steals,
        coalesce(round(avg(fouls), 1), 0)::text as avg_fouls,
        coalesce(sum(play_time_violations), 0)::text as play_time_violations
      from game_totals
      `,
      [teamId]
    ),
    query<SpotlightLeagueRulesRow>(
      `
      select league.rules
      from teams team
      left join leagues league on league.id = team.league_id
      where team.id = $1
      `,
      [teamId]
    )
  ]);

  const game = gameResult.rows[0];
  const equalPlay = equalPlayResult.rows[0];
  const totalRows = Number(equalPlay?.total_rows ?? 0);
  const cleanRows = Number(equalPlay?.clean_rows ?? 0);
  const players = lineupResult.rows.map(mapCoachingPlayerProfile);
  const rsvpByPlayer = new Map(
    lineupResult.rows.map((row) => [row.player_id, row.rsvp_status])
  );
  const trends = mapCoachingTeamTrends(teamTrendResult.rows[0]);
  const leagueRules = normalizeLeagueRules(leagueRulesResult.rows[0]?.rules ?? null);
  const gamePlan = mapDashboardGamePlan(game);
  const storedRecommendation = coachingRecommendationOutputSchema.safeParse(
    game?.recommendation_output
  );
  const recommendationResult = recommendationsEnabled
    ? storedRecommendation.success
      ? {
          output: storedRecommendation.data,
          provider: game?.recommendation_provider ?? "deterministic"
        }
      : generateDeterministicCoachingRecommendations({
          players,
          trends,
          equalPlayMinutes: leagueRules.equalPlayMinutes,
          gamePlan,
          opponent: game?.opponent ?? null,
          competitionStage: game?.competition_stage ?? "regular_season",
          postseasonLabel: game?.postseason_label ?? null,
          coachQuery: null,
          savedPracticePlan: parseSavedPracticePlan(game?.practice_plan)
        })
    : null;
  const lineupOptions = recommendationResult?.output.lineupOptions ?? [];
  const primaryLineup = lineupOptions[0]?.players ?? players.slice(0, 5).map(mapLineupPlayer);
  const practicePlan = recommendationResult?.output.practicePlan ?? [];

  return {
    gameId:
      game && game.our_score === null && game.opponent_score === null
        ? game.id
        : null,
    opponent: game?.opponent ?? "Next opponent pending",
    startsAt: game?.starts_at ?? null,
    location: game?.location ?? null,
    gameState: formatDashboardGameState(game),
    equalPlayPercent: totalRows > 0 ? Math.round((cleanRows / totalRows) * 100) : null,
    recentGameCount: trends.gamesLogged,
    recommendationsEnabled,
    // Coach-facing label stays uniform — whether a generation came from the AI
    // provider or the deterministic fallback is an operational detail kept in the
    // run log, not something a coach needs to reason about.
    recommendationMode: recommendationsEnabled
      ? "Bench Notes ready"
      : "Disabled for this team",
    lineupPlayers: primaryLineup,
    lineupOptions,
    reasons: recommendationResult?.output.reasons ?? [],
    askBench:
      recommendationResult?.output.askBench ?? {
        question: `What should we prioritize before ${
          game?.opponent ?? "the next game"
        }?`,
        answer:
          "Bench Notes recommendations are disabled for this team. Roster, schedule, and official record workflows remain available."
      },
    practicePlan,
    availabilityPlayers: players.map((player) => ({
      playerId: player.playerId,
      name: player.name,
      jersey: player.jersey,
      position: player.position,
      status: player.availabilityStatus,
      notes: player.availabilityNotes,
      rsvpStatus: rsvpByPlayer.get(player.playerId) ?? null
    })),
    gamePlan,
    savedSelection: mapDashboardCoachingSelection(game),
    recommendationGeneratedBy: game?.recommendation_generated_by ?? null,
    recommendationGeneratedRole: game?.recommendation_generated_role ?? null,
    recommendationGeneratedAt: game?.recommendation_generated_at ?? null,
    recommendationRunCount: Number(game?.recommendation_run_count ?? 0)
  };
}

function emptyDashboardSpotlight(): DashboardSpotlight {
  return {
    gameId: null,
    opponent: "Opponent pending",
    startsAt: null,
    location: null,
    gameState: "Schedule pending",
    equalPlayPercent: null,
    recentGameCount: 0,
    recommendationsEnabled: false,
    recommendationMode: "Waiting for team data",
    lineupPlayers: [],
    lineupOptions: [],
    reasons: [],
    askBench: {
      question: "What should we work on this week?",
      answer: "Add a team first, then AthleteVault can shape practice notes around roster and schedule context."
    },
    practicePlan: [],
    availabilityPlayers: [],
    gamePlan: defaultDashboardGamePlan(),
    savedSelection: emptyDashboardCoachingSelection(),
    recommendationGeneratedBy: null,
    recommendationGeneratedRole: null,
    recommendationGeneratedAt: null,
    recommendationRunCount: 0
  };
}

function mapDashboardGamePlan(game: SpotlightGameRow | undefined): DashboardGamePlan {
  return {
    preferredLineupId: game?.preferred_lineup_id ?? "balanced",
    primaryEmphasis: game?.primary_emphasis ?? "balanced",
    pace: game?.pace ?? "balanced",
    opponentNotes: game?.opponent_notes ?? null
  };
}

function defaultDashboardGamePlan(): DashboardGamePlan {
  return {
    preferredLineupId: "balanced",
    primaryEmphasis: "balanced",
    pace: "balanced",
    opponentNotes: null
  };
}

function mapDashboardCoachingSelection(
  game: SpotlightGameRow | undefined
): DashboardCoachingSelection {
  return {
    selectedLineupId: game?.selected_lineup_id ?? null,
    selectedPlayerIds: game?.selected_player_ids ?? [],
    lineupSavedAt: game?.lineup_saved_at ?? null,
    savedPracticePlan: parseSavedPracticePlan(game?.practice_plan),
    practiceSavedAt: game?.practice_saved_at ?? null,
    history: parseCoachingHistory(game?.coaching_history)
  };
}

function emptyDashboardCoachingSelection(): DashboardCoachingSelection {
  return {
    selectedLineupId: null,
    selectedPlayerIds: [],
    lineupSavedAt: null,
    savedPracticePlan: [],
    practiceSavedAt: null,
    history: []
  };
}

function parseCoachingHistory(value: unknown): DashboardCoachingHistoryEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.id !== "number" ||
      (item.decisionType !== "lineup" &&
        item.decisionType !== "practice_plan") ||
      typeof item.savedByName !== "string" ||
      typeof item.savedAt !== "string"
    ) {
      return [];
    }

    const selectedLineupId =
      item.selectedLineupId === "balanced" ||
      item.selectedLineupId === "equal-play" ||
      item.selectedLineupId === "pressure"
        ? item.selectedLineupId
        : null;

    return [
      {
        id: item.id,
        decisionType: item.decisionType,
        selectedLineupId,
        selectedPlayerIds: Array.isArray(item.selectedPlayerIds)
          ? item.selectedPlayerIds.filter(
              (playerId: unknown): playerId is string =>
                typeof playerId === "string"
            )
          : [],
        practicePlan: parseSavedPracticePlan(item.practicePlan),
        savedByName: item.savedByName,
        savedAt: item.savedAt
      }
    ];
  });
}

function parseSavedPracticePlan(value: unknown): DashboardPracticeDrill[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.minutes !== "number" ||
      typeof item.title !== "string" ||
      typeof item.body !== "string"
    ) {
      return [];
    }

    return [
      {
        minutes: item.minutes,
        title: item.title,
        body: item.body
      }
    ];
  });
}

function mapCoachingPlayerProfile(player: SpotlightPlayerRow): CoachingPlayerProfile {
  return {
    playerId: player.player_id,
    name: player.name,
    jersey: player.jersey,
    position: player.position,
    skillTags: player.skill_tags ?? [],
    gamesLogged: Number(player.games_logged),
    avgMinutes: Number(player.avg_minutes),
    avgPoints: Number(player.avg_points),
    avgRebounds: Number(player.avg_rebounds),
    avgAssists: Number(player.avg_assists),
    avgSteals: Number(player.avg_steals),
    avgFouls: Number(player.avg_fouls),
    playTimeViolations: Number(player.play_time_violations),
    availabilityStatus: player.availability_status ?? "available",
    availabilityNotes: player.availability_notes
  };
}

function mapCoachingTeamTrends(
  trends: SpotlightTeamTrendRow | undefined
): CoachingTeamTrends {
  return {
    gamesLogged: Number(trends?.games_logged ?? 0),
    avgPoints: Number(trends?.avg_points ?? 0),
    avgRebounds: Number(trends?.avg_rebounds ?? 0),
    avgAssists: Number(trends?.avg_assists ?? 0),
    avgSteals: Number(trends?.avg_steals ?? 0),
    avgFouls: Number(trends?.avg_fouls ?? 0),
    playTimeViolations: Number(trends?.play_time_violations ?? 0)
  };
}

function formatDashboardGameState(game: SpotlightGameRow | undefined) {
  if (!game) {
    return "Schedule pending";
  }

  if (game.our_score !== null && game.opponent_score !== null) {
    return `${formatStatusLabel(game.stats_status)} · ${game.our_score}-${game.opponent_score}`;
  }

  return formatShortDate(game.starts_at);
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function formatStatusLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

type RosterPlayerRow = {
  id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  height_in: number | null;
  birthdate: string;
  guardian_user_id: string | null;
  guardian_name: string | null;
  guardian_email: string | null;
  guardian_consent_at: string | null;
  guardian_is_team_parent: boolean;
  parent_invite_status: "queued" | "sent" | "accepted" | "revoked" | null;
  parent_invite_created_at: string | null;
  parent_invite_expires_at: string | null;
  age_exception: boolean;
  skill_tags: string[];
  notes: string | null;
  games_logged: string;
  avg_minutes: string | null;
  play_time_violations: string;
  is_ghost: boolean;
  roster_status: "active" | "retired";
  retired_at: string | null;
  retired_by_name: string | null;
  retirement_note: string | null;
};

export async function getTeamRosterData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  includeRetired = false,
  includeAdministrativeAccess = false
): Promise<TeamRosterData> {
  const viewerIsCoach = await userCanCoachTeam(userId, teamId);
  const [dashboard, canManageRoster, canUseRosterCsv] = await Promise.all([
    getDashboardData(userId, teamId, coachTeamAccessRoles, includeAdministrativeAccess && !viewerIsCoach),
    userCanManageTeamRoster(userId, teamId),
    userCanUseRosterCsv(userId, teamId)
  ]);

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    return { dashboard, players: [], canManageRoster, canUseRosterCsv };
  }

  const playersResult = await query<RosterPlayerRow>(
    `
    select
      p.id,
      p.name,
      p.jersey,
      p.position,
      p.height_in,
      p.birthdate::text,
      p.guardian_user_id,
      u.name as guardian_name,
      u.email as guardian_email,
      p.guardian_consent_at::text,
      exists (
        select 1
        from memberships parent_membership
        where parent_membership.user_id = p.guardian_user_id
          and parent_membership.scope_type = 'team'
          and parent_membership.scope_id = p.team_id
          and parent_membership.role = 'parent'
      ) as guardian_is_team_parent,
      parent_invite.status as parent_invite_status,
      parent_invite.created_at::text as parent_invite_created_at,
      parent_invite.expires_at::text as parent_invite_expires_at,
      p.age_exception,
      p.skill_tags,
      p.notes,
      p.roster_status,
      p.retired_at::text,
      retired_by.name as retired_by_name,
      p.retirement_note,
      count(pgs.id)::text as games_logged,
      round(avg(pgs.minutes), 1)::text as avg_minutes,
      count(pgs.id) filter (where pgs.play_time_violation)::text as play_time_violations,
      (
        p.notes ilike '%ghost%'
        or (
          count(pgs.id) = 0
          and not exists (
            select 1 from practices pr
            where pr.team_id = p.team_id
          )
        )
      ) as is_ghost
    from players p
    left join users u on u.id = p.guardian_user_id
    left join users retired_by on retired_by.id = p.retired_by_user_id
    left join lateral (
      select pi.status, pi.created_at, pi.expires_at
      from parent_invites pi
      where pi.team_id = p.team_id
        and pi.player_id = p.id
        and pi.status <> 'revoked'
      order by pi.created_at desc
      limit 1
    ) parent_invite on true
    left join player_game_stats pgs on pgs.player_id = p.id
    where p.team_id = $1
      and ($2::boolean or p.roster_status = 'active')
    group by
      p.id,
      u.name,
      u.email,
      retired_by.name,
      parent_invite.status,
      parent_invite.created_at,
      parent_invite.expires_at
    order by
      case p.roster_status when 'active' then 0 else 1 end,
      p.jersey nulls last,
      p.name
    `,
    [teamId, includeRetired]
  );

  return {
    dashboard,
    canManageRoster,
    canUseRosterCsv,
    players: playersResult.rows.map((player) => ({
      id: player.id,
      name: player.name,
      jersey: player.jersey,
      position: player.position,
      heightIn: player.height_in,
      birthdate: player.birthdate,
      guardianUserId: player.guardian_user_id,
      guardianName: player.guardian_name,
      guardianEmail: player.guardian_email,
      guardianConsentAt: player.guardian_consent_at,
      guardianIsTeamParent: player.guardian_is_team_parent,
      parentInviteStatus: player.parent_invite_status,
      parentInviteCreatedAt: player.parent_invite_created_at,
      parentInviteExpiresAt: player.parent_invite_expires_at,
      ageException: player.age_exception,
      skillTags: player.skill_tags ?? [],
      notes: player.notes,
      gamesLogged: Number(player.games_logged),
      avgMinutes: player.avg_minutes === null ? null : Number(player.avg_minutes),
      playTimeViolations: Number(player.play_time_violations),
      isGhost: player.is_ghost,
      rosterStatus: player.roster_status,
      retiredAt: player.retired_at,
      retiredByName: player.retired_by_name,
      retirementNote: player.retirement_note
    }))
  };
}

type ScheduleEventRow = {
  id: string;
  type: "game" | "practice";
  game_type: string | null;
  competition_stage: string | null;
  postseason_label: string | null;
  title: string;
  starts_at: string;
  duration_min: number | null;
  location: string | null;
  result: string | null;
  stats_status: string | null;
  pending_correction_count: string;
  notes: string | null;
  has_conflict: boolean;
  conflict_with: string | null;
  attendance_recorded_count: string;
  rsvp_going_count: string;
  rsvp_maybe_count: string;
  rsvp_not_going_count: string;
  rsvp_no_reply_count: string;
};

type TeamAnnouncementRow = {
  id: string;
  title: string;
  body: string;
  scope_id: string;
  created_at: string;
  author_user_id: string;
  author_name: string;
  queued_count: string;
  sent_count: string;
  nonqueued_count: string;
  scope_type: "league" | "team";
};

type AnnouncementRecipientSummaryRow = {
  team_recipients: string;
  email_enabled: string;
};

type PracticeAttendancePracticeRow = {
  id: string;
  starts_at: string;
  duration_min: number;
  location: string | null;
  notes: string | null;
  last_recorded_at: string | null;
  last_recorded_by_name: string | null;
};

type PracticeAttendancePlayerRow = {
  id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  roster_status: "active" | "retired";
  attendance_status: "present" | "absent" | "excused" | null;
  attendance_notes: string | null;
  rsvp_status: "going" | "maybe" | "not_going" | null;
};

type ParentLinkedPlayerRow = {
  id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  birthdate: string;
  guardian_consent_at: string | null;
  team_id: string;
  team_name: string;
  league_id: string | null;
  league_name: string | null;
  season_id: string | null;
  season_name: string | null;
  division_id: string | null;
  division_name: string | null;
};

type ParentScheduleEventRow = {
  id: string;
  player_id: string;
  team_id: string;
  team_name: string;
  child_name: string;
  type: "game" | "practice";
  title: string;
  starts_at: string;
  duration_min: number | null;
  location: string | null;
  result: string | null;
  attendance_status: "present" | "absent" | "excused" | null;
  rsvp_status: "going" | "maybe" | "not_going" | null;
  rsvp_going_count: string;
  rsvp_maybe_count: string;
  rsvp_not_going_count: string;
  rsvp_no_reply_count: string;
};

type ParentAnnouncementRow = {
  id: string;
  team_id: string;
  team_name: string;
  league_id: string | null;
  scope_type: "league" | "team";
  title: string;
  body: string;
  created_at: string;
  author_name: string;
};

type ParentPlayerStatRow = {
  player_id: string;
  game_id: string;
  opponent: string;
  starts_at: string;
  result: string | null;
  minutes: number;
  points: number;
  rebounds: number;
  assists: number;
  fouls: number;
};

type ParentDataRequestRow = {
  id: string;
  player_id: string;
  player_name: string;
  team_name: string;
  request_type: "access" | "deletion";
  status: "submitted" | "in_review" | "completed" | "denied";
  request_note: string | null;
  resolution_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  completed_at: string | null;
};

export async function getParentDashboardData(
  userId: string = MOCK_USER_IDS.spectator
): Promise<ParentDashboardData> {
  const parentResult = await query<{ name: string }>("select name from users where id = $1", [userId]);
  const parentName = parentResult.rows[0]?.name ?? "Parent";

  const childrenResult = await query<ParentLinkedPlayerRow>(
    `
    select
      p.id,
      p.name,
      p.jersey,
      p.position,
      p.birthdate::text,
      p.guardian_consent_at::text,
      t.id as team_id,
      t.name as team_name,
      l.id as league_id,
      l.name as league_name,
      s.id as season_id,
      s.name as season_name,
      d.id as division_id,
      d.name as division_name
    from players p
    join teams t on t.id = p.team_id
    left join leagues l on l.id = t.league_id
    left join seasons s on s.id = t.season_id
    left join divisions d on d.id = t.division_id
    where p.guardian_user_id = $1
      and p.roster_status = 'active'
      and exists (
        select 1
        from memberships m
        where m.user_id = $1
          and m.scope_type = 'team'
          and m.scope_id = t.id
          and m.role = 'parent'
      )
    order by t.name, p.name
    `,
    [userId]
  );
  const children = childrenResult.rows.map((child) => ({
    id: child.id,
    name: child.name,
    jersey: child.jersey,
    position: child.position,
    birthdate: child.birthdate,
    guardianConsentAt: child.guardian_consent_at,
    teamId: child.team_id,
    teamName: child.team_name,
    leagueId: child.league_id,
    leagueName: child.league_name,
    seasonId: child.season_id,
    seasonName: child.season_name,
    divisionId: child.division_id,
    divisionName: child.division_name
  }));
  const dataRequestsResult = await query<ParentDataRequestRow>(
    `
    select
      request.id,
      request.player_id,
      player.name as player_name,
      team.name as team_name,
      request.request_type,
      request.status,
      request.request_note,
      request.resolution_note,
      request.created_at::text,
      request.reviewed_at::text,
      request.completed_at::text
    from parent_data_requests request
    join players player on player.id = request.player_id
    join teams team on team.id = request.team_id
    where request.requested_by_user_id = $1
    order by request.created_at desc
    limit 12
    `,
    [userId]
  );
  const dataRequests = dataRequestsResult.rows.map((request) => ({
    id: request.id,
    playerId: request.player_id,
    playerName: request.player_name,
    teamName: request.team_name,
    requestType: request.request_type,
    status: request.status,
    requestNote: request.request_note,
    resolutionNote: request.resolution_note,
    createdAt: request.created_at,
    reviewedAt: request.reviewed_at,
    completedAt: request.completed_at
  }));

  if (!children.length) {
    return {
      parentName,
      children: [],
      upcomingEvents: [],
      recentEvents: [],
      announcements: [],
      playerStats: [],
      dataRequests
    };
  }

  const childIds = children.map((child) => child.id);
  const teamIds = [...new Set(children.map((child) => child.teamId))];

  const [scheduleResult, announcementsResult, statsResult] = await Promise.all([
    query<ParentScheduleEventRow>(
      `
      with parent_children as (
        select p.id as player_id, p.name as child_name, p.team_id, t.name as team_name
        from players p
        join teams t on t.id = p.team_id
        where p.id = any($1::text[])
      ),
      practice_events as (
        select
          pr.id,
          pc.player_id,
          pc.team_id,
          pc.team_name,
          pc.child_name,
          'practice'::text as type,
          'Practice'::text as title,
          pr.starts_at,
          pr.duration_min,
          pr.location,
          null::text as result,
          pa.status as attendance_status,
          prsvp.status as rsvp_status,
          rsvp_counts.going_count::text as rsvp_going_count,
          rsvp_counts.maybe_count::text as rsvp_maybe_count,
          rsvp_counts.not_going_count::text as rsvp_not_going_count,
          rsvp_counts.no_reply_count::text as rsvp_no_reply_count
        from parent_children pc
        join practices pr on pr.team_id = pc.team_id
        left join practice_attendance pa
          on pa.practice_id = pr.id
         and pa.player_id = pc.player_id
        left join event_attendance_rsvps prsvp
          on prsvp.event_type = 'practice'
         and prsvp.event_id = pr.id
         and prsvp.player_id = pc.player_id
        left join lateral (
          select
            count(*) filter (where team_rsvp.status = 'going') as going_count,
            count(*) filter (where team_rsvp.status = 'maybe') as maybe_count,
            count(*) filter (where team_rsvp.status = 'not_going') as not_going_count,
            count(*) filter (where team_rsvp.status is null) as no_reply_count
          from players teammate
          left join event_attendance_rsvps team_rsvp
            on team_rsvp.player_id = teammate.id
           and team_rsvp.event_type = 'practice'
           and team_rsvp.event_id = pr.id
          where teammate.team_id = pr.team_id
            and teammate.roster_status = 'active'
        ) rsvp_counts on true
      ),
      game_events as (
        select
          g.id,
          pc.player_id,
          pc.team_id,
          pc.team_name,
          pc.child_name,
          'game'::text as type,
          'vs. ' || g.opponent as title,
          g.starts_at,
          null::integer as duration_min,
          g.location,
          case
            when g.outcome is null then null
            else g.outcome || ' ' || g.our_score || '-' || g.opponent_score
          end as result,
          null::text as attendance_status,
          grsvp.status as rsvp_status,
          rsvp_counts.going_count::text as rsvp_going_count,
          rsvp_counts.maybe_count::text as rsvp_maybe_count,
          rsvp_counts.not_going_count::text as rsvp_not_going_count,
          rsvp_counts.no_reply_count::text as rsvp_no_reply_count
        from parent_children pc
        join games g on g.team_id = pc.team_id
        left join event_attendance_rsvps grsvp
          on grsvp.event_type = 'game'
         and grsvp.event_id = g.id
         and grsvp.player_id = pc.player_id
        left join lateral (
          select
            count(*) filter (where team_rsvp.status = 'going') as going_count,
            count(*) filter (where team_rsvp.status = 'maybe') as maybe_count,
            count(*) filter (where team_rsvp.status = 'not_going') as not_going_count,
            count(*) filter (where team_rsvp.status is null) as no_reply_count
          from players teammate
          left join event_attendance_rsvps team_rsvp
            on team_rsvp.player_id = teammate.id
           and team_rsvp.event_type = 'game'
           and team_rsvp.event_id = g.id
          where teammate.team_id = g.team_id
            and teammate.roster_status = 'active'
        ) rsvp_counts on true
      )
      select
        id,
        player_id,
        team_id,
        team_name,
        child_name,
        type,
        title,
        starts_at::text,
        duration_min,
        location,
        result,
        attendance_status,
        rsvp_status,
        rsvp_going_count,
        rsvp_maybe_count,
        rsvp_not_going_count,
        rsvp_no_reply_count
      from (
        select * from practice_events
        union all
        select * from game_events
      ) events
      where starts_at >= now() - interval '45 days'
      order by starts_at asc
      limit 24
      `,
      [childIds]
    ),
    query<ParentAnnouncementRow>(
      `
      select *
      from (
        select
          announcement.id,
          team.id as team_id,
          team.name as team_name,
          team.league_id,
          'team'::text as scope_type,
          announcement.title,
          announcement.body,
          announcement.created_at::text,
          author.name as author_name
        from announcements announcement
        join teams team
          on team.id = announcement.scope_id
         and announcement.scope_type = 'team'
        join users author on author.id = announcement.author_user_id
        where team.id = any($1::text[])

        union all

        select
          announcement.id,
          min(team.id) as team_id,
          league.name as team_name,
          league.id as league_id,
          'league'::text as scope_type,
          announcement.title,
          announcement.body,
          announcement.created_at::text,
          author.name as author_name
        from announcements announcement
        join leagues league
          on league.id = announcement.scope_id
         and announcement.scope_type = 'league'
        join teams team on team.league_id = league.id
        join users author on author.id = announcement.author_user_id
        where team.id = any($1::text[])
        group by announcement.id, league.id, league.name, author.name
      ) visible_announcement
      order by created_at desc
      limit 8
      `,
      [teamIds]
    ),
    query<ParentPlayerStatRow>(
      `
      select
        pgs.player_id,
        g.id as game_id,
        g.opponent,
        g.starts_at::text,
        case
          when g.outcome is null then null
          else g.outcome || ' ' || g.our_score || '-' || g.opponent_score
        end as result,
        pgs.minutes,
        pgs.points,
        pgs.rebounds,
        pgs.assists,
        pgs.fouls
      from player_game_stats pgs
      join games g on g.id = pgs.game_id
      where pgs.player_id = any($1::text[])
      order by g.starts_at desc
      limit 12
      `,
      [childIds]
    )
  ]);
  const now = new Date();
  const scheduleEvents = scheduleResult.rows.map((event) => ({
    id: event.id,
    childId: event.player_id,
    teamId: event.team_id,
    teamName: event.team_name,
    childName: event.child_name,
    type: event.type,
    title: event.title,
    startsAt: event.starts_at,
    durationMin: event.duration_min,
    location: event.location,
    result: event.result,
    attendanceStatus: event.attendance_status,
    rsvpStatus: event.rsvp_status,
    rsvpCounts: {
      going: Number(event.rsvp_going_count ?? 0),
      maybe: Number(event.rsvp_maybe_count ?? 0),
      notGoing: Number(event.rsvp_not_going_count ?? 0),
      noReply: Number(event.rsvp_no_reply_count ?? 0)
    }
  }));

  return {
    parentName,
    children,
    upcomingEvents: scheduleEvents.filter((event) => new Date(event.startsAt) >= now).slice(0, 8),
    recentEvents: scheduleEvents.filter((event) => new Date(event.startsAt) < now).reverse().slice(0, 8),
    announcements: announcementsResult.rows.map((announcement) => ({
      id: announcement.id,
      teamId: announcement.team_id,
      teamName: announcement.team_name,
      leagueId: announcement.league_id,
      scopeType: announcement.scope_type,
      title: announcement.title,
      body: announcement.body,
      createdAt: announcement.created_at,
      authorName: announcement.author_name
    })),
    playerStats: statsResult.rows.map((stat) => ({
      playerId: stat.player_id,
      gameId: stat.game_id,
      opponent: stat.opponent,
      startsAt: stat.starts_at,
      result: stat.result,
      minutes: stat.minutes,
      points: stat.points,
      rebounds: stat.rebounds,
      assists: stat.assists,
      fouls: stat.fouls
    })),
    dataRequests
  };
}

export async function getTeamScheduleData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  includeAdministrativeAccess = false
): Promise<TeamScheduleData> {
  const viewerIsCoach = await userCanCoachTeam(userId, teamId);
  const [dashboard, canPostAnnouncements, canRecordAttendance] = await Promise.all([
    getDashboardData(userId, teamId, coachTeamAccessRoles, includeAdministrativeAccess && !viewerIsCoach),
    userCanPostTeamAnnouncement(userId, teamId),
    userCanRecordPracticeAttendance(userId, teamId)
  ]);

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    return { dashboard, upcoming: [], past: [], canPostAnnouncements, canRecordAttendance };
  }

  const eventsResult = await query<ScheduleEventRow>(
    `
    with coach_teams as (
      select t.id, t.name
      from teams t
      join memberships m
        on m.scope_type = 'team'
       and m.scope_id = t.id
       and m.user_id = $1
       and m.role in ('team_head_coach', 'team_assistant_coach')
    ),
    team_practices as (
      select
        p.id,
        'practice'::text as type,
        null::text as game_type,
        null::text as competition_stage,
        null::text as postseason_label,
        'Practice'::text as title,
        p.starts_at,
        p.duration_min,
        p.location,
        null::text as result,
        null::text as stats_status,
        '0'::text as pending_correction_count,
        p.notes,
        conflict_team.name as conflict_with,
        count(pa.id)::text as attendance_recorded_count,
        rsvp_counts.going_count::text as rsvp_going_count,
        rsvp_counts.maybe_count::text as rsvp_maybe_count,
        rsvp_counts.not_going_count::text as rsvp_not_going_count,
        rsvp_counts.no_reply_count::text as rsvp_no_reply_count
      from practices p
      left join practice_attendance pa on pa.practice_id = p.id
      left join lateral (
        select ct.name
        from practices p2
        join coach_teams ct on ct.id = p2.team_id
        where p2.id <> p.id
          and p2.team_id <> p.team_id
          and tstzrange(
            p.starts_at,
            p.starts_at + (p.duration_min || ' minutes')::interval,
            '[)'
          ) && tstzrange(
            p2.starts_at,
            p2.starts_at + (p2.duration_min || ' minutes')::interval,
            '[)'
          )
        order by ct.name
        limit 1
      ) conflict_team on true
      left join lateral (
        select
          count(*) filter (where rsvp.status = 'going') as going_count,
          count(*) filter (where rsvp.status = 'maybe') as maybe_count,
          count(*) filter (where rsvp.status = 'not_going') as not_going_count,
          count(*) filter (where rsvp.status is null) as no_reply_count
        from players player
        left join event_attendance_rsvps rsvp
          on rsvp.player_id = player.id
         and rsvp.event_type = 'practice'
         and rsvp.event_id = p.id
        where player.team_id = p.team_id
          and player.roster_status = 'active'
      ) rsvp_counts on true
      where p.team_id = $2
      group by p.id, conflict_team.name, rsvp_counts.going_count, rsvp_counts.maybe_count,
        rsvp_counts.not_going_count, rsvp_counts.no_reply_count
    ),
    team_games as (
      select
        g.id,
        'game'::text as type,
        g.game_type,
        g.competition_stage,
        g.postseason_label,
        'vs. ' || g.opponent as title,
        g.starts_at,
        null::integer as duration_min,
        g.location,
        case
          when g.outcome is null then null
          else g.outcome || ' ' || g.our_score || '-' || g.opponent_score
        end as result,
        g.stats_status,
        count(scr.id) filter (where scr.status = 'pending')::text as pending_correction_count,
        g.notes,
        null::text as conflict_with,
        '0'::text as attendance_recorded_count,
        rsvp_counts.going_count::text as rsvp_going_count,
        rsvp_counts.maybe_count::text as rsvp_maybe_count,
        rsvp_counts.not_going_count::text as rsvp_not_going_count,
        rsvp_counts.no_reply_count::text as rsvp_no_reply_count
      from games g
      left join stat_correction_requests scr
        on scr.game_id = g.id
       and scr.team_id = g.team_id
      left join lateral (
        select
          count(*) filter (where rsvp.status = 'going') as going_count,
          count(*) filter (where rsvp.status = 'maybe') as maybe_count,
          count(*) filter (where rsvp.status = 'not_going') as not_going_count,
          count(*) filter (where rsvp.status is null) as no_reply_count
        from players player
        left join event_attendance_rsvps rsvp
          on rsvp.player_id = player.id
         and rsvp.event_type = 'game'
         and rsvp.event_id = g.id
        where player.team_id = g.team_id
          and player.roster_status = 'active'
      ) rsvp_counts on true
      where g.team_id = $2
      group by g.id, rsvp_counts.going_count, rsvp_counts.maybe_count,
        rsvp_counts.not_going_count, rsvp_counts.no_reply_count
    )
    select
      id,
      type,
      game_type,
      competition_stage,
      postseason_label,
      title,
      starts_at::text,
      duration_min,
      location,
      result,
      stats_status,
      pending_correction_count,
      notes,
      (conflict_with is not null) as has_conflict,
      conflict_with,
      attendance_recorded_count,
      rsvp_going_count,
      rsvp_maybe_count,
      rsvp_not_going_count,
      rsvp_no_reply_count
    from (
      select * from team_practices
      union all
      select * from team_games
    ) events
    order by starts_at asc
    `,
    [userId, teamId]
  );

  const events = eventsResult.rows.map((event) => ({
    id: event.id,
    type: event.type,
    gameType: event.game_type,
    competitionStage: event.competition_stage,
    postseasonLabel: event.postseason_label,
    title: event.title,
    startsAt: event.starts_at,
    durationMin: event.duration_min,
    location: event.location,
    result: event.result,
    statsStatus: event.stats_status,
    pendingCorrectionCount: Number(event.pending_correction_count),
    notes: event.notes,
    hasConflict: event.has_conflict,
    conflictWith: event.conflict_with,
    attendanceRecordedCount: Number(event.attendance_recorded_count),
    rsvpGoingCount: Number(event.rsvp_going_count),
    rsvpMaybeCount: Number(event.rsvp_maybe_count),
    rsvpNotGoingCount: Number(event.rsvp_not_going_count),
    rsvpNoReplyCount: Number(event.rsvp_no_reply_count)
  }));

  const now = new Date();

  return {
    dashboard,
    upcoming: events.filter((event) => new Date(event.startsAt) >= now),
    past: events.filter((event) => new Date(event.startsAt) < now).reverse(),
    canPostAnnouncements,
    canRecordAttendance
  };
}

export async function getTeamAnnouncementsData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string
): Promise<TeamAnnouncementsData> {
  const [dashboard, canPostAnnouncements] = await Promise.all([
    getDashboardData(userId, teamId),
    userCanPostTeamAnnouncement(userId, teamId)
  ]);

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    return {
      dashboard,
      announcements: [],
      canPostAnnouncements,
      recipientSummary: {
        teamRecipients: 0,
        emailEnabled: 0
      }
    };
  }

  const [announcementsResult, recipientSummaryResult] = await Promise.all([
    query<TeamAnnouncementRow>(
      `
      select
        a.id,
        a.title,
        a.body,
        a.scope_id,
        a.scope_type,
        a.created_at::text,
        a.author_user_id,
        u.name as author_name,
        count(om.id) filter (where om.status = 'queued')::text as queued_count,
        count(om.id) filter (where om.status in ('sent', 'delivered'))::text as sent_count,
        count(om.id) filter (where om.status <> 'queued')::text as nonqueued_count
      from announcements a
      join users u on u.id = a.author_user_id
      left join outbound_messages om on om.announcement_id = a.id
      where (
          a.scope_type = 'team'
          and a.scope_id = $1
        )
        or (
          a.scope_type = 'league'
          and a.scope_id = (
            select league_id from teams where id = $1
          )
        )
      group by a.id, u.name
      order by a.created_at desc
      limit 20
      `,
      [teamId]
    ),
    query<AnnouncementRecipientSummaryRow>(
      `
      with recipients as (
        select distinct m.user_id
        from memberships m
        join users u on u.id = m.user_id
        where m.scope_type = 'team'
          and m.scope_id = $1
          and m.role in ('team_head_coach', 'team_assistant_coach', 'parent')
          and not u.is_minor
      )
      select
        count(r.user_id)::text as team_recipients,
        count(r.user_id) filter (where coalesce(np.email_enabled, true))::text as email_enabled
      from recipients r
      left join notification_preferences np
        on np.user_id = r.user_id
       and np.scope_type = 'team'
       and np.scope_id = $1
      `,
      [teamId]
    )
  ]);

  const recipientSummary = recipientSummaryResult.rows[0] ?? {
    team_recipients: "0",
    email_enabled: "0"
  };

  return {
    dashboard,
    announcements: announcementsResult.rows.map((announcement) => ({
      id: announcement.id,
      title: announcement.title,
      body: announcement.body,
      scopeId: announcement.scope_id,
      createdAt: announcement.created_at,
      authorName: announcement.author_name,
      queuedCount: Number(announcement.queued_count),
      sentCount: Number(announcement.sent_count),
      canRemove:
        announcement.scope_type === "team" &&
        Number(announcement.nonqueued_count) === 0,
      canEdit: announcement.author_user_id === userId,
      canDelete: announcement.author_user_id === userId,
      scopeType: announcement.scope_type
    })),
    canPostAnnouncements,
    recipientSummary: {
      teamRecipients: Number(recipientSummary.team_recipients),
      emailEnabled: Number(recipientSummary.email_enabled)
    }
  };
}

export async function getPracticeAttendanceData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  practiceId: string
): Promise<PracticeAttendanceData> {
  const [dashboard, canRecordAttendance] = await Promise.all([
    getDashboardData(userId, teamId),
    userCanRecordPracticeAttendance(userId, teamId)
  ]);

  if (!dashboard.teams.some((team) => team.id === teamId) || !canRecordAttendance) {
    return {
      dashboard,
      canRecordAttendance,
      practice: null,
      players: []
    };
  }

  const [practiceResult, playersResult] = await Promise.all([
    query<PracticeAttendancePracticeRow>(
      `
      select
        p.id,
        p.starts_at::text,
        p.duration_min,
        p.location,
        p.notes,
        latest.recorded_at::text as last_recorded_at,
        recorder.name as last_recorded_by_name
      from practices p
      left join lateral (
        select pa.recorded_at, pa.recorded_by_user_id
        from practice_attendance pa
        where pa.practice_id = p.id
        order by pa.recorded_at desc, pa.id desc
        limit 1
      ) latest on true
      left join users recorder on recorder.id = latest.recorded_by_user_id
      where p.id = $1
        and p.team_id = $2
      `,
      [practiceId, teamId]
    ),
    query<PracticeAttendancePlayerRow>(
      `
      select
        player.id,
        player.name,
        player.jersey,
        player.position,
        player.roster_status,
        pa.status as attendance_status,
        pa.notes as attendance_notes,
        rsvp.status as rsvp_status
      from players player
      left join practice_attendance pa
        on pa.player_id = player.id
       and pa.practice_id = $1
      left join event_attendance_rsvps rsvp
        on rsvp.player_id = player.id
       and rsvp.event_type = 'practice'
       and rsvp.event_id = $1
      where player.team_id = $2
        and (player.roster_status = 'active' or pa.id is not null)
      order by
        case player.roster_status when 'active' then 0 else 1 end,
        player.jersey nulls last,
        player.name
      `,
      [practiceId, teamId]
    )
  ]);
  const practice = practiceResult.rows[0];

  return {
    dashboard,
    canRecordAttendance,
    practice: practice
      ? {
          id: practice.id,
          startsAt: practice.starts_at,
          durationMin: practice.duration_min,
          location: practice.location,
          notes: practice.notes,
          lastRecordedAt: practice.last_recorded_at,
          lastRecordedByName: practice.last_recorded_by_name
        }
      : null,
    players: practice
      ? playersResult.rows.map((player) => ({
          id: player.id,
          name: player.name,
          jersey: player.jersey,
          position: player.position,
          rosterStatus: player.roster_status,
          status: player.attendance_status,
          notes: player.attendance_notes,
          rsvpStatus: player.rsvp_status ?? null
        }))
      : []
  };
}

export async function getScheduleAdminData(
  userId: string = MOCK_USER_IDS.admin,
  teamId: string
): Promise<ScheduleAdminData> {
  const [dashboard, canManageSchedule] = await Promise.all([
    getDashboardData(userId, teamId, coachTeamAccessRoles, true),
    userCanManageTeamSchedule(userId, teamId)
  ]);

  if (!dashboard.teams.some((team) => team.id === teamId) || !canManageSchedule) {
    return {
      dashboard,
      opponentTeams: [],
      scorekeepers: [],
      canManageSchedule
    };
  }

  const [opponentsResult, scorekeepersResult] = await Promise.all([
    query<ScheduleAdminTeamOptionRow>(
      `
      select
        t.id,
        t.name,
        t.age_group,
        l.name as league_name,
        d.name as division_name
      from teams active
      join teams t
        on t.id <> active.id
       and (
         t.league_id = active.league_id
         or t.division_id = active.division_id
       )
      left join leagues l on l.id = t.league_id
      left join divisions d on d.id = t.division_id
      where active.id = $1
      order by
        case when t.division_id = active.division_id then 0 else 1 end,
        t.name
      `,
      [teamId]
    ),
    query<ScheduleAdminScorekeeperOptionRow>(
      `
      select
        u.id,
        u.name,
        u.email,
        count(m.id) filter (where m.role = 'game_scorekeeper')::text as assigned_game_count
      from users u
      left join memberships m
        on m.user_id = u.id
       and m.scope_type = 'game'
       and m.role = 'game_scorekeeper'
      where not u.is_minor
        and ${teamRelatedAdultClause("$2")}
      group by u.id
      order by
        case when u.id = $1 then 0 else 1 end,
        assigned_game_count desc,
        u.name
      `,
      [MOCK_USER_IDS.scorekeeper, teamId]
    )
  ]);

  return {
    dashboard,
    opponentTeams: opponentsResult.rows.map((team) => ({
      id: team.id,
      name: team.name,
      ageGroup: team.age_group,
      leagueName: team.league_name,
      divisionName: team.division_name
    })),
    scorekeepers: scorekeepersResult.rows.map((scorekeeper) => ({
      id: scorekeeper.id,
      name: scorekeeper.name,
      email: scorekeeper.email,
      assignedGameCount: Number(scorekeeper.assigned_game_count)
    })),
    canManageSchedule
  };
}

export async function userCanManageTeamSchedule(userId: string, teamId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select t.id
    from teams t
    where t.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships m
          where m.user_id = $2
            and (
              (
                m.scope_type = 'organization'
                and m.scope_id = t.organization_id
                and m.role in ('org_owner', 'org_admin')
              )
              or (
                m.scope_type = 'league'
                and m.scope_id = t.league_id
                and m.role = 'league_admin'
              )
              or (
                m.scope_type = 'team'
                and m.scope_id = t.id
                and m.role = 'team_head_coach'
              )
            )
        )
      )
    `,
    [teamId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

export async function userCanCoachTeam(userId: string, teamId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select team.id
    from teams team
    where team.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships membership
          where membership.user_id = $2
            and membership.scope_type = 'team'
            and membership.scope_id = team.id
            and membership.role in ('team_head_coach', 'team_assistant_coach')
        )
      )
    `,
    [teamId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

export async function teamExists(teamId: string) {
  const result = await query<{ id: string }>(
    "select id from teams where id = $1",
    [teamId]
  );

  return Boolean(result.rows[0]);
}

export async function userCanManageLeague(userId: string, leagueId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select l.id
    from leagues l
    where l.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships m
          where m.user_id = $2
            and (
              (
                m.scope_type = 'organization'
                and m.scope_id = l.organization_id
                and m.role in ('org_owner', 'org_admin')
              )
              or (
                m.scope_type = 'league'
                and m.scope_id = l.id
                and m.role = 'league_admin'
              )
            )
        )
      )
    `,
    [leagueId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

export async function getLeagueRosterReadinessDetailData(
  userId: string,
  leagueId: string,
  teamId: string
): Promise<LeagueRosterReadinessDetailData> {
  const canManageLeague = await userCanManageLeague(userId, leagueId);

  if (!canManageLeague) {
    const leagueResult = await query<{
      id: string;
      name: string;
      organization_name: string;
    }>(
      `
      select league.id, league.name, organization.name as organization_name
      from leagues league
      join organizations organization on organization.id = league.organization_id
      where league.id = $1
      limit 1
      `,
      [leagueId]
    );
    const league = leagueResult.rows[0];

    return {
      canManageLeague,
      league: league
        ? {
            id: league.id,
            name: league.name,
            organizationName: league.organization_name
          }
        : null,
      team: null,
      warnings: [],
      activeRoster: [],
      transferTeams: []
    };
  }

  const [teamResult, warningResult, activeRosterResult, transferTeamsResult] =
    await Promise.all([
    query<LeagueRosterReadinessDetailRow>(
      `
      select
        league.id as league_id,
        league.name as league_name,
        organization.name as organization_name,
        team.id as team_id,
        team.name as team_name,
        team.age_group,
        division.name as division_name,
        season.name as season_name,
        count(player.id) filter (where player.roster_status = 'active')::text as active_players
      from teams team
      join leagues league on league.id = team.league_id
      join organizations organization on organization.id = league.organization_id
      left join divisions division on division.id = team.division_id
      left join seasons season on season.id = team.season_id
      left join players player on player.team_id = team.id
      where league.id = $1
        and team.id = $2
      group by
        league.id,
        league.name,
        organization.name,
        team.id,
        team.name,
        team.age_group,
        division.name,
        season.name
      limit 1
      `,
      [leagueId, teamId]
    ),
    query<LeagueRosterReadinessWarningRow>(
      `
      with team_scope as (
        select team.id
        from teams team
        where team.id = $2
          and team.league_id = $1
          and team.status <> 'archived'
      ),
      active_players as (
        select
          player.id,
          player.name,
          player.jersey,
          player.birthdate,
          player.guardian_user_id,
          player.guardian_consent_at,
          guardian.name as guardian_name,
          guardian.email as guardian_email,
          parent_invite.status as parent_invite_status,
          parent_invite.expires_at::text as parent_invite_expires_at
        from players player
        join team_scope on team_scope.id = player.team_id
        left join users guardian
          on guardian.id = player.guardian_user_id
         and not guardian.is_minor
        left join lateral (
          select invite.status, invite.expires_at
          from parent_invites invite
          where invite.team_id = player.team_id
            and invite.player_id = player.id
            and invite.status <> 'revoked'
          order by invite.created_at desc
          limit 1
        ) parent_invite on true
        where player.roster_status = 'active'
      ),
      player_warnings as (
        select
          id as player_id,
          name as player_name,
          jersey,
          birthdate::text,
          guardian_name,
          guardian_email,
          guardian_consent_at::text,
          parent_invite_status,
          parent_invite_expires_at,
          'missing_guardian'::text as warning_type,
          'Under-13 player is missing a linked guardian.' as description
        from active_players
        where birthdate > current_date - interval '13 years'
          and guardian_user_id is null

        union all

        select
          id as player_id,
          name as player_name,
          jersey,
          birthdate::text,
          guardian_name,
          guardian_email,
          guardian_consent_at::text,
          parent_invite_status,
          parent_invite_expires_at,
          'missing_consent'::text as warning_type,
          'Under-13 player is missing recorded guardian consent.' as description
        from active_players
        where birthdate > current_date - interval '13 years'
          and guardian_user_id is not null
          and guardian_consent_at is null
      ),
      roster_size_warning as (
        select
          null::text as player_id,
          null::text as player_name,
          null::integer as jersey,
          null::text as birthdate,
          null::text as guardian_name,
          null::text as guardian_email,
          null::text as guardian_consent_at,
          null::text as parent_invite_status,
          null::text as parent_invite_expires_at,
          'small_roster'::text as warning_type,
          'Active roster has fewer than 8 players.' as description
        from active_players
        having count(*) < 8
      )
      select *
      from player_warnings

      union all

      select *
      from roster_size_warning
      order by warning_type, jersey nulls last, player_name nulls last
      `,
      [leagueId, teamId]
    ),
    query<LeagueRosterActivePlayerRow>(
      `
      select
        player.id,
        player.name,
        player.jersey,
        player.guardian_user_id,
        guardian.name as guardian_name,
        player.guardian_consent_at::text
      from players player
      join teams team on team.id = player.team_id
      left join users guardian
        on guardian.id = player.guardian_user_id
       and not guardian.is_minor
      where team.league_id = $1
        and team.id = $2
        and player.roster_status = 'active'
      order by player.jersey nulls last, player.name
      `,
      [leagueId, teamId]
    ),
    query<LeagueRosterTransferTeamRow>(
      `
      select dest.id, dest.name
      from teams source
      join teams dest
        on dest.league_id = source.league_id
       and dest.season_id is not distinct from source.season_id
       and (
         source.division_id is null
         or dest.division_id is null
         or dest.division_id = source.division_id
       )
       and dest.id <> source.id
       and dest.status <> 'archived'
      where source.id = $2
        and source.league_id = $1
      order by dest.name
      `,
      [leagueId, teamId]
    )
  ]);
  const team = teamResult.rows[0];

  return {
    canManageLeague,
    league: team
      ? {
          id: team.league_id,
          name: team.league_name,
          organizationName: team.organization_name
        }
      : null,
    team: team
      ? {
          id: team.team_id,
          name: team.team_name,
          ageGroup: team.age_group,
          divisionName: team.division_name,
          seasonName: team.season_name,
          activePlayers: Number(team.active_players)
        }
      : null,
    warnings: warningResult.rows.map((warning) => ({
      playerId: warning.player_id,
      playerName: warning.player_name,
      jersey: warning.jersey,
      birthdate: warning.birthdate,
      guardianName: warning.guardian_name,
      guardianEmail: warning.guardian_email,
      guardianConsentAt: warning.guardian_consent_at,
      parentInviteStatus: warning.parent_invite_status,
      parentInviteExpiresAt: warning.parent_invite_expires_at,
      warningType: warning.warning_type,
      description: warning.description
    })),
    activeRoster: team
      ? activeRosterResult.rows.map((player) => ({
          playerId: player.id,
          name: player.name,
          jersey: player.jersey,
          guardianName: player.guardian_name,
          hasGuardian: Boolean(player.guardian_user_id),
          guardianConsentAt: player.guardian_consent_at
        }))
      : [],
    transferTeams: team
      ? transferTeamsResult.rows.map((destination) => ({
          id: destination.id,
          name: destination.name
        }))
      : []
  };
}

export async function getLeaguePlayerOnboardingData(
  userId: string,
  leagueId: string,
  teamId: string,
  playerId: string
): Promise<LeaguePlayerOnboardingData> {
  const canManageLeague = await userCanManageLeague(userId, leagueId);

  if (!canManageLeague) {
    const leagueResult = await query<{
      id: string;
      name: string;
      organization_name: string;
    }>(
      `
      select league.id, league.name, organization.name as organization_name
      from leagues league
      join organizations organization on organization.id = league.organization_id
      where league.id = $1
      limit 1
      `,
      [leagueId]
    );
    const league = leagueResult.rows[0];

    return {
      canManageLeague,
      league: league
        ? {
            id: league.id,
            name: league.name,
            organizationName: league.organization_name
          }
        : null,
      team: null,
      player: null,
      guardians: [],
      registrationContact: null
    };
  }

  const [playerResult, guardiansResult, registrationContactResult] = await Promise.all([
    query<LeaguePlayerOnboardingRow>(
      `
      select
        league.id as league_id,
        league.name as league_name,
        organization.name as organization_name,
        team.id as team_id,
        team.name as team_name,
        team.age_group,
        division.name as division_name,
        season.name as season_name,
        count(roster_player.id) filter (where roster_player.roster_status = 'active')::text as active_players,
        player.id as player_id,
        player.athlete_id,
        player.name as player_name,
        player.jersey,
        player.birthdate::text,
        player.guardian_user_id,
        guardian.name as guardian_name,
        guardian.email as guardian_email,
        player.guardian_consent_at::text,
        exists (
          select 1
          from memberships parent_membership
          where parent_membership.user_id = player.guardian_user_id
            and parent_membership.scope_type = 'team'
            and parent_membership.scope_id = player.team_id
            and parent_membership.role = 'parent'
        ) as guardian_is_team_parent,
        parent_invite.status as parent_invite_status,
        parent_invite.expires_at::text as parent_invite_expires_at
      from teams team
      join leagues league on league.id = team.league_id
      join organizations organization on organization.id = league.organization_id
      join players player on player.team_id = team.id
      left join players roster_player on roster_player.team_id = team.id
      left join divisions division on division.id = team.division_id
      left join seasons season on season.id = team.season_id
      left join users guardian on guardian.id = player.guardian_user_id and not guardian.is_minor
      left join lateral (
        select invite.status, invite.expires_at
        from parent_invites invite
        where invite.team_id = player.team_id
          and invite.player_id = player.id
          and invite.status <> 'revoked'
        order by invite.created_at desc
        limit 1
      ) parent_invite on true
      where league.id = $1
        and team.id = $2
        and player.id = $3
        and team.status <> 'archived'
      group by
        league.id,
        league.name,
        organization.name,
        team.id,
        team.name,
        team.age_group,
        division.name,
        season.name,
        player.id,
        guardian.name,
        guardian.email,
        parent_invite.status,
        parent_invite.expires_at
      limit 1
      `,
      [leagueId, teamId, playerId]
    ),
    query<GuardianOptionRow>(
      `
      select
        u.id,
        u.name,
        u.email,
        exists (
          select 1
          from memberships m
          where m.user_id = u.id
            and m.scope_type = 'team'
            and m.scope_id = $1
            and m.role = 'parent'
        ) as is_team_parent
      from users u
      where not u.is_minor
        and (
          ${teamRelatedAdultClause("$1")}
          or exists (
            select 1
            from players linked_player
            where linked_player.id = $2
              and linked_player.team_id = $1
              and linked_player.guardian_user_id = u.id
          )
        )
      order by
        is_team_parent desc,
        u.name
      `,
      [teamId, playerId]
    ),
    query<LeagueRosterRegistrationContactRow>(
      `
      select
        registration.guardian_name,
        registration.guardian_email,
        registration.guardian_phone,
        registration.relationship_label,
        registration.requested_teammate,
        registration.balancing_notes,
        matched.id as matched_guardian_user_id
      from player_registrations registration
      left join users matched
        on lower(matched.email) = lower(registration.guardian_email)
        and not matched.is_minor
      where registration.league_id = $1
        and registration.assigned_player_id = $2
      order by registration.updated_at desc
      limit 1
      `,
      [leagueId, playerId]
    )
  ]);
  const player = playerResult.rows[0];
  const registrationContactRow = registrationContactResult.rows[0];

  return {
    canManageLeague,
    league: player
      ? {
          id: player.league_id,
          name: player.league_name,
          organizationName: player.organization_name
        }
      : null,
    team: player
      ? {
          id: player.team_id,
          name: player.team_name,
          ageGroup: player.age_group,
          divisionName: player.division_name,
          seasonName: player.season_name,
          activePlayers: Number(player.active_players)
        }
      : null,
    player: player
      ? {
          id: player.player_id,
          athleteId: player.athlete_id,
          name: player.player_name,
          jersey: player.jersey,
          birthdate: player.birthdate,
          guardianUserId: player.guardian_user_id,
          guardianName: player.guardian_name,
          guardianEmail: player.guardian_email,
          guardianConsentAt: player.guardian_consent_at,
          guardianIsTeamParent: player.guardian_is_team_parent,
          parentInviteStatus: player.parent_invite_status,
          parentInviteExpiresAt: player.parent_invite_expires_at
        }
      : null,
    guardians: player
      ? guardiansResult.rows.map((guardian) => ({
          id: guardian.id,
          name: guardian.name,
          email: guardian.email,
          isTeamParent: guardian.is_team_parent
        }))
      : [],
    registrationContact:
      player && registrationContactRow
        ? {
            guardianName: registrationContactRow.guardian_name,
            guardianEmail: registrationContactRow.guardian_email,
            guardianPhone: registrationContactRow.guardian_phone,
            relationshipLabel: registrationContactRow.relationship_label,
            requestedTeammate: registrationContactRow.requested_teammate,
            balancingNotes: registrationContactRow.balancing_notes,
            matchedGuardianUserId: registrationContactRow.matched_guardian_user_id
          }
        : null
  };
}

export async function userCanViewLeague(userId: string, leagueId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select league.id
    from leagues league
    where league.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships membership
          where membership.user_id = $2
            and (
              (
                membership.scope_type = 'organization'
                and membership.scope_id = league.organization_id
              )
              or (
                membership.scope_type = 'league'
                and membership.scope_id = league.id
              )
              or (
                membership.scope_type = 'team'
                and exists (
                  select 1
                  from teams membership_team
                  where membership_team.id = membership.scope_id
                    and membership_team.league_id = league.id
                )
              )
              or (
                membership.scope_type = 'game'
                and exists (
                  select 1
                  from games membership_game
                  join teams membership_team
                    on membership_team.id = membership_game.team_id
                  where membership_game.id = membership.scope_id
                    and membership_team.league_id = league.id
                )
              )
            )
        )
      )
    `,
    [leagueId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

export async function getLeagueCompetitionData(
  userId: string,
  leagueId: string
): Promise<LeagueCompetitionData> {
  const [canViewLeague, leagueResult] = await Promise.all([
    userCanViewLeague(userId, leagueId),
    query<LeagueOpsLeagueRow>(
      `
      select
        league.id,
        league.name,
        league.rules,
        organization.name as organization_name
      from leagues league
      join organizations organization
        on organization.id = league.organization_id
      where league.id = $1
      `,
      [leagueId]
    )
  ]);
  const league = leagueResult.rows[0] ?? null;

  if (!league || !canViewLeague) {
    return {
      canViewLeague,
      league: league
        ? {
            id: league.id,
            name: league.name,
            organizationName: league.organization_name,
            tieBreakPolicy: normalizeLeagueRules(league.rules).tieBreakPolicy
          }
        : null,
      seasons: [],
      divisions: [],
      teams: [],
      games: []
    };
  }

  const [seasonsResult, divisionsResult, teamsResult, gamesResult] =
    await Promise.all([
      query<LeagueOpsSeasonRow>(
        `
        select
          season.id,
          season.name,
          season.starts_on::text,
          season.ends_on::text,
          season.status,
          count(distinct team.id)::text as team_count,
          count(distinct division.id)::text as division_count
        from seasons season
        left join teams team on team.season_id = season.id
        left join divisions division on division.season_id = season.id
        where season.league_id = $1
        group by season.id
        order by
          case season.status
            when 'open' then 0
            when 'closed' then 1
            else 2
          end,
          season.starts_on desc nulls last,
          season.name
        `,
        [leagueId]
      ),
      query<LeagueOpsDivisionRow>(
        `
        select
          division.id,
          division.season_id,
          season.name as season_name,
          division.name,
          division.status,
          count(team.id)::text as team_count
        from divisions division
        join seasons season on season.id = division.season_id
        left join teams team on team.division_id = division.id
        where division.league_id = $1
        group by division.id, season.name, season.status
        order by season.name, division.name
        `,
        [leagueId]
      ),
      query<LeagueCompetitionTeamRow>(
        `
        select id, name, season_id, division_id, status
        from teams
        where league_id = $1
        order by name
        `,
        [leagueId]
      ),
      query<LeagueCompetitionGameRow>(
        `
        select
          game.id,
          home.season_id,
          home.division_id,
          home.id as home_team_id,
          home.name as home_team_name,
          away.id as away_team_id,
          away.name as away_team_name,
          game.competition_stage,
          game.postseason_label,
          game.home_seed,
          game.away_seed,
          game.starts_at::text,
          game.location,
          game.our_score as home_score,
          game.opponent_score as away_score,
          game.stats_status
        from games game
        join teams home on home.id = game.team_id
        join teams away on away.id = game.opponent_team_id
        where home.league_id = $1
          and away.league_id = $1
          and game.game_type = 'official'
          and game.competition_stage in ('regular_season', 'postseason')
        order by game.starts_at, game.id
        `,
        [leagueId]
      )
    ]);

  return {
    canViewLeague,
    league: {
      id: league.id,
      name: league.name,
      organizationName: league.organization_name,
      tieBreakPolicy: normalizeLeagueRules(league.rules).tieBreakPolicy
    },
    seasons: seasonsResult.rows.map((season) => ({
      id: season.id,
      name: season.name,
      startsOn: season.starts_on,
      endsOn: season.ends_on,
      status: season.status,
      teamCount: Number(season.team_count),
      divisionCount: Number(season.division_count)
    })),
    divisions: divisionsResult.rows.map((division) => ({
      id: division.id,
      seasonId: division.season_id,
      seasonName: division.season_name,
      name: division.name,
      status: division.status,
      teamCount: Number(division.team_count)
    })),
    teams: teamsResult.rows.map((team) => ({
      id: team.id,
      name: team.name,
      seasonId: team.season_id,
      divisionId: team.division_id,
      status: team.status
    })),
    games: gamesResult.rows.map((game) => ({
      id: game.id,
      seasonId: game.season_id,
      divisionId: game.division_id,
      homeTeamId: game.home_team_id,
      homeTeamName: game.home_team_name,
      awayTeamId: game.away_team_id,
      awayTeamName: game.away_team_name,
      competitionStage: game.competition_stage,
      postseasonLabel: game.postseason_label,
      homeSeed: game.home_seed,
      awaySeed: game.away_seed,
      startsAt: game.starts_at,
      location: game.location,
      homeScore: game.home_score,
      awayScore: game.away_score,
      statsStatus: game.stats_status
    }))
  };
}

export async function userCanPostTeamAnnouncement(userId: string, teamId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select t.id
    from teams t
    where t.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships m
          where m.user_id = $2
            and (
              (
                m.scope_type = 'organization'
                and m.scope_id = t.organization_id
                and m.role in ('org_owner', 'org_admin')
              )
              or (
                m.scope_type = 'league'
                and m.scope_id = t.league_id
                and m.role = 'league_admin'
              )
              or (
                m.scope_type = 'team'
                and m.scope_id = t.id
                and m.role in ('team_head_coach', 'team_assistant_coach')
              )
            )
        )
      )
    `,
    [teamId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

export async function userCanRecordPracticeAttendance(userId: string, teamId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select t.id
    from teams t
    where t.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships m
          where m.user_id = $2
            and (
              (
                m.scope_type = 'organization'
                and m.scope_id = t.organization_id
                and m.role in ('org_owner', 'org_admin')
              )
              or (
                m.scope_type = 'league'
                and m.scope_id = t.league_id
                and m.role = 'league_admin'
              )
              or (
                m.scope_type = 'team'
                and m.scope_id = t.id
                and m.role in ('team_head_coach', 'team_assistant_coach')
              )
            )
        )
      )
    `,
    [teamId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

export async function userCanManageGameAvailability(userId: string, teamId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select t.id
    from teams t
    where t.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships m
          where m.user_id = $2
            and m.scope_type = 'team'
            and m.scope_id = t.id
            and m.role in ('team_head_coach', 'team_assistant_coach')
        )
      )
    `,
    [teamId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

export async function userCanManageTeamRoster(userId: string, teamId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select t.id
    from teams t
    where t.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships m
          where m.user_id = $2
            and (
              (
                m.scope_type = 'organization'
                and m.scope_id = t.organization_id
                and m.role in ('org_owner', 'org_admin')
              )
              or (
                m.scope_type = 'league'
                and m.scope_id = t.league_id
                and m.role = 'league_admin'
              )
              or (
                m.scope_type = 'team'
                and m.scope_id = t.id
                and m.role = 'team_head_coach'
              )
            )
        )
      )
    `,
    [teamId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

export async function userCanUseRosterCsv(userId: string, teamId: string) {
  const accessResult = await query<{ id: string }>(
    `
    select t.id
    from teams t
    where t.id = $1
      and (
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = $2
            and platform_role.role = 'platform_super_admin'
        )
        or exists (
          select 1
          from memberships m
          where m.user_id = $2
            and (
              (
                m.scope_type = 'organization'
                and m.scope_id = t.organization_id
                and m.role in ('org_owner', 'org_admin')
              )
              or (
                m.scope_type = 'league'
                and m.scope_id = t.league_id
                and m.role = 'league_admin'
              )
              or (
                m.scope_type = 'team'
                and m.scope_id = t.id
                and m.role in ('team_head_coach', 'team_assistant_coach')
              )
            )
        )
      )
    `,
    [teamId, userId]
  );

  return Boolean(accessResult.rows[0]);
}

type GuardianOptionRow = {
  id: string;
  name: string;
  email: string;
  is_team_parent: boolean;
};

export async function getPlayerEditData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  playerId: string
): Promise<PlayerEditData> {
  const [{ dashboard, players }, canManageRoster] = await Promise.all([
    getTeamRosterData(userId, teamId, true),
    userCanManageTeamRoster(userId, teamId)
  ]);

  if (!dashboard.teams.some((team) => team.id === teamId) || !canManageRoster) {
    return {
      dashboard,
      player: null,
      guardians: [],
      canManageRoster
    };
  }

  const guardiansResult = await query<GuardianOptionRow>(
    `
    select
      u.id,
      u.name,
      u.email,
      exists (
        select 1
        from memberships m
        where m.user_id = u.id
          and m.scope_type = 'team'
          and m.scope_id = $1
          and m.role = 'parent'
      ) as is_team_parent
    from users u
    where not u.is_minor
      and ${teamRelatedAdultClause("$1")}
    order by
      is_team_parent desc,
      u.name
    `,
    [teamId]
  );

  return {
    dashboard,
    player: players.find((candidate) => candidate.id === playerId) ?? null,
    guardians: guardiansResult.rows.map((guardian) => ({
      id: guardian.id,
      name: guardian.name,
      email: guardian.email,
      isTeamParent: guardian.is_team_parent
    })),
    canManageRoster
  };
}

export async function getLeagueAdminOpsData(
  userId: string = MOCK_USER_IDS.admin,
  leagueId: string
): Promise<LeagueAdminOpsData> {
  const [dashboard, canManageLeague, leagueResult] = await Promise.all([
    getDashboardData(userId, undefined, coachTeamAccessRoles, true),
    userCanManageLeague(userId, leagueId),
    query<LeagueOpsLeagueRow>(
      `
      select
        l.id,
        l.name,
        l.rules,
        o.name as organization_name
      from leagues l
      join organizations o on o.id = l.organization_id
      where l.id = $1
      `,
      [leagueId]
    )
  ]);
  const league = leagueResult.rows[0] ?? null;

  if (!league || !canManageLeague) {
    return {
      dashboard,
      canManageLeague,
      league: league
        ? {
            id: league.id,
            name: league.name,
            organizationName: league.organization_name,
            rules: normalizeLeagueRules(league.rules)
          }
        : null,
      seasons: [],
      registrationWindows: [],
      divisions: [],
      staffCandidates: [],
      playerRegistrations: [],
      teams: [],
      upcomingEvents: [],
      resultEntryGames: [],
      openCoverageGames: [],
      submittedGames: [],
      correctionRequests: [],
      importBatches: [],
      rosterWarnings: [],
      parentDataRequests: [],
      competitionGames: [],
      announcements: [],
      scorekeepers: [],
      summary: emptyLeagueAdminOpsSummary()
    };
  }

  const [
    seasonsResult,
    divisionsResult,
    teamStaffResult,
    teamStaffInvitesResult,
    staffCandidatesResult,
    playerRegistrationsResult,
    teamsResult,
    upcomingEventsResult,
    resultEntryGamesResult,
    openCoverageGamesResult,
    submittedGamesResult,
    officialResultAuditEventsResult,
    correctionRequestsResult,
    importBatchesResult,
    rosterWarningsResult,
    parentDataRequestsResult,
    scorekeepersResult,
    competitionGamesResult,
    leagueAnnouncementsResult
  ] = await Promise.all([
    query<LeagueOpsSeasonRow>(
      `
      select
        season.id,
        season.name,
        season.starts_on::text,
        season.ends_on::text,
        season.status,
        count(distinct team.id)::text as team_count,
        count(distinct division.id)::text as division_count,
        (
          select count(*)
          from teams wind_team
          where wind_team.season_id = season.id
            and wind_team.status <> 'archived'
        )::text as unarchived_team_count,
        (
          select count(distinct wind_game.id) filter (where wind_game.starts_at >= now())
            + count(distinct wind_practice.id) filter (where wind_practice.starts_at >= now())
          from teams wind_team
          left join games wind_game
            on wind_game.team_id = wind_team.id
            or wind_game.opponent_team_id = wind_team.id
          left join practices wind_practice on wind_practice.team_id = wind_team.id
          where wind_team.season_id = season.id
        )::text as future_event_count,
        (
          select count(*)
          from player_registrations wind_reg
          where wind_reg.season_id = season.id
            and (
              wind_reg.registration_status in ('pending', 'reviewed', 'waitlisted')
              or (
                wind_reg.registration_status = 'assigned'
                and wind_reg.assigned_player_id is null
              )
            )
        )::text as open_registration_count
      from seasons season
      left join teams team on team.season_id = season.id
      left join divisions division on division.season_id = season.id
      where season.league_id = $1
      group by season.id
      order by
        case season.status
          when 'open' then 0
          when 'closed' then 1
          else 2
        end,
        season.starts_on desc nulls last,
        season.name
      `,
      [leagueId]
    ),
    query<LeagueOpsDivisionRow>(
      `
      select
        division.id,
        division.season_id,
        season.name as season_name,
        division.name,
        division.status,
        count(team.id)::text as team_count
      from divisions division
      join seasons season on season.id = division.season_id
      left join teams team on team.division_id = division.id
      where division.league_id = $1
      group by division.id, season.name, season.status
      order by
        case season.status
          when 'open' then 0
          when 'closed' then 1
          else 2
        end,
        season.name,
        case division.status when 'active' then 0 else 1 end,
        division.name
      `,
      [leagueId]
    ),
    query<LeagueOpsTeamStaffRow>(
      `
      select
        membership.scope_id as team_id,
        staff.id as user_id,
        staff.name,
        staff.email,
        membership.role
      from memberships membership
      join users staff on staff.id = membership.user_id
      join teams team
        on membership.scope_type = 'team'
       and membership.scope_id = team.id
      where team.league_id = $1
        and membership.role in ('team_head_coach', 'team_assistant_coach')
      order by
        team.name,
        case membership.role when 'team_head_coach' then 0 else 1 end,
        staff.name
      `,
      [leagueId]
    ),
    query<LeagueOpsTeamStaffInviteRow>(
      `
      select
        invite.id,
        invite.team_id,
        invite.invitee_name,
        invite.invitee_email,
        invite.role,
        invite.status,
        invite.expires_at::text,
        invite.created_at::text,
        invited_by.name as invited_by_name
      from league_staff_invites invite
      join teams team on team.id = invite.team_id
      left join users invited_by on invited_by.id = invite.invited_by_user_id
      where invite.league_id = $1
        and team.league_id = $1
        and invite.status in ('queued', 'sent')
      order by invite.created_at desc
      `,
      [leagueId]
    ),
    query<LeagueOpsStaffCandidateRow>(
      `
      select distinct candidate.id, candidate.name, candidate.email
      from users candidate
      join memberships membership on membership.user_id = candidate.id
      join leagues league on league.id = $1
      where not candidate.is_minor
        and (
          (
            membership.scope_type = 'organization'
            and membership.scope_id = league.organization_id
          )
          or (
            membership.scope_type = 'league'
            and membership.scope_id = league.id
          )
          or (
            membership.scope_type = 'team'
            and exists (
              select 1
              from teams membership_team
              where membership_team.id = membership.scope_id
                and membership_team.league_id = league.id
            )
          )
        )
      order by candidate.name, candidate.email
      `,
      [leagueId]
    ),
    query<LeagueOpsPlayerRegistrationRow>(
      `
      select
        registration.id,
        registration.season_id,
        season.name as season_name,
        season.status as season_status,
        registration.division_id,
        division.name as division_name,
        registration.player_name,
        registration.birthdate::text,
        registration.grade,
        registration.guardian_name,
        registration.guardian_email,
        registration.guardian_phone,
        registration.relationship_label,
        registration.requested_teammate,
        registration.preferred_coach,
        registration.preferred_team,
        registration.skill_level,
        registration.balancing_notes,
        registration.registration_status,
        registration.payment_status,
        registration.waiver_status,
        registration.source,
        registration.guardian_user_id,
        registration.verified_at::text,
        coalesce(assigned_player.team_id, registration.assigned_team_id) as assigned_team_id,
        coalesce(current_team.name, assigned_team.name) as assigned_team_name,
        registration.assigned_player_id,
        registration.created_at::text
      from player_registrations registration
      join seasons season on season.id = registration.season_id
      left join divisions division on division.id = registration.division_id
      left join players assigned_player on assigned_player.id = registration.assigned_player_id
      left join teams current_team on current_team.id = assigned_player.team_id
      left join teams assigned_team on assigned_team.id = registration.assigned_team_id
      -- Archived seasons are filed away: their remaining (promoted/terminal)
      -- registration rows are provenance, not working-queue items.
      where registration.league_id = $1
        and season.status <> 'archived'
      order by
        case registration.registration_status
          when 'pending' then 0
          when 'reviewed' then 1
          when 'waitlisted' then 2
          when 'assigned' then 3
          else 4
        end,
        season.starts_on desc nulls last,
        season.name,
        division.name nulls last,
        registration.player_name
      `,
      [leagueId]
    ),
    query<LeagueOpsTeamRow>(
      `
      select
        t.id,
        t.name,
        t.age_group,
        d.id as division_id,
        d.name as division_name,
        d.status as division_status,
        s.id as season_id,
        s.name as season_name,
        s.status as season_status,
        t.status,
        t.notes,
        t.games_played,
        count(p.id) filter (where p.roster_status = 'active')::text as active_players,
        (
          count(p.id) filter (
            where p.roster_status = 'active'
              and p.birthdate > current_date - interval '13 years'
              and p.guardian_user_id is null
          )
          + count(p.id) filter (
            where p.roster_status = 'active'
              and p.birthdate > current_date - interval '13 years'
              and p.guardian_user_id is not null
              and p.guardian_consent_at is null
          )
        )::text as roster_warnings
      from teams t
      left join divisions d on d.id = t.division_id
      left join seasons s on s.id = t.season_id
      left join players p on p.team_id = t.id
      where t.league_id = $1
      group by t.id, d.id, s.id
      order by d.name nulls last, t.name
      `,
      [leagueId]
    ),
    query<LeagueOpsEventRow>(
      `
      select *
      from (
        select
          g.id,
          g.team_id,
          t.name as team_name,
          'game'::text as type,
          'vs. ' || g.opponent as title,
          g.starts_at::text,
          g.location,
          g.stats_status as status,
          g.game_type,
          g.opponent_team_id,
          g.competition_stage,
          g.postseason_label,
          g.home_seed,
          g.away_seed,
          g.notes,
          (
            g.game_type = 'official'
            and g.stats_status = 'draft'
            and g.our_score is null
            and g.opponent_score is null
            and g.outcome is null
            and not exists (
              select 1 from stat_events event where event.game_id = g.id
            )
            and not exists (
              select 1 from player_game_stats stat where stat.game_id = g.id
            )
            and not exists (
              select 1 from stat_correction_requests correction
              where correction.game_id = g.id
            )
            and not exists (
              select 1 from official_result_audit_events result_audit
              where result_audit.game_id = g.id
            )
          ) as can_edit_schedule
        from games g
        join teams t on t.id = g.team_id
        where t.league_id = $1
          and g.starts_at >= now()

        union all

        select
          p.id,
          p.team_id,
          t.name as team_name,
          'practice'::text as type,
          'Practice' as title,
          p.starts_at::text,
          p.location,
          null::text as status,
          null::text as game_type,
          null::text as opponent_team_id,
          null::text as competition_stage,
          null::text as postseason_label,
          null::integer as home_seed,
          null::integer as away_seed,
          p.notes,
          false as can_edit_schedule
        from practices p
        join teams t on t.id = p.team_id
        where t.league_id = $1
          and p.starts_at >= now()
      ) events
      order by starts_at
      limit 12
      `,
      [leagueId]
    ),
    query<LeagueOpsResultEntryGameRow>(
      `
      select
        g.id,
        g.team_id,
        t.name as team_name,
        g.opponent,
        g.starts_at::text,
        g.location
      from games g
      join teams t on t.id = g.team_id
      where t.league_id = $1
        and g.game_type = 'official'
        and g.starts_at < now()
        and g.stats_status = 'draft'
      order by g.starts_at desc
      limit 12
      `,
      [leagueId]
    ),
    query<LeagueOpsCoverageGameRow>(
      `
      select
        g.id,
        g.team_id,
        t.name as team_name,
        g.opponent,
        g.starts_at::text,
        g.stats_status,
        exists (
          select 1
          from scorekeeper_access_tokens skat
          where skat.game_id = g.id
            and skat.team_id = g.team_id
            and skat.revoked_at is null
            and skat.claimed_at is null
            and skat.expires_at > now()
        ) as has_active_access_link
      from games g
      join teams t on t.id = g.team_id
      where t.league_id = $1
        and g.stats_status in ('draft', 'capturing')
        and not exists (
          select 1
          from memberships m
          where m.scope_type = 'game'
            and m.scope_id = g.id
            and m.role = 'game_scorekeeper'
        )
        and not exists (
          select 1
          from game_stat_sessions gss
          where gss.game_id = g.id
            and gss.team_id = g.team_id
            and gss.scorekeeper_user_id is not null
        )
      order by g.starts_at
      limit 12
      `,
      [leagueId]
    ),
    query<LeagueOpsSubmittedGameRow>(
      `
      select
        g.id,
        g.team_id,
        t.name as team_name,
        g.opponent,
        g.starts_at::text,
        g.our_score,
        g.opponent_score,
        g.stats_status,
        g.stats_submitted_at::text as submitted_at,
        g.stats_verified_at::text as verified_at,
        count(scr.id) filter (where scr.status = 'pending')::text as pending_correction_count,
        attachment.id as attachment_id,
        attachment.file_name as attachment_file_name,
        attachment.content_type as attachment_content_type,
        attachment.file_size as attachment_file_size,
        attachment_uploader.name as attachment_uploaded_by_name,
        attachment.created_at::text as attachment_created_at
      from games g
      join teams t on t.id = g.team_id
      left join stat_correction_requests scr
        on scr.game_id = g.id
       and scr.team_id = g.team_id
      left join official_result_attachments attachment
        on attachment.game_id = g.id
       and attachment.team_id = g.team_id
       and attachment.league_id = t.league_id
      left join users attachment_uploader
        on attachment_uploader.id = attachment.uploaded_by_user_id
      where t.league_id = $1
        and g.game_type = 'official'
        and g.stats_status in ('submitted', 'verified', 'locked')
      group by
        g.id,
        t.name,
        attachment.id,
        attachment_uploader.name
      order by
        case g.stats_status when 'submitted' then 0 when 'verified' then 1 else 2 end,
        coalesce(g.stats_submitted_at, g.stats_verified_at, g.starts_at) desc
      limit 12
      `,
      [leagueId]
    ),
    query<LeagueOpsOfficialResultAuditEventRow>(
      `
      select
        ora.id::text,
        ora.game_id,
        ora.action_type,
        u.name as changed_by_name,
        ora.source_type,
        ora.source_note,
        ora.our_score,
        ora.opponent_score,
        ora.created_at::text
      from official_result_audit_events ora
      join games g on g.id = ora.game_id and g.team_id = ora.team_id
      join teams t on t.id = g.team_id
      left join users u on u.id = ora.changed_by_user_id
      where t.league_id = $1
        and g.game_type = 'official'
        and g.stats_status in ('submitted', 'verified', 'locked')
      order by ora.created_at desc, ora.id desc
      `,
      [leagueId]
    ),
    query<LeagueOpsCorrectionRequestRow>(
      `
      select
        scr.id,
        scr.game_id,
        scr.team_id,
        t.name as team_name,
        g.opponent,
        p.name as player_name,
        scr.correction_type,
        scr.requested_change,
        scr.rationale,
        requester.name as requested_by_name,
        scr.created_at::text
      from stat_correction_requests scr
      join games g on g.id = scr.game_id and g.team_id = scr.team_id
      join teams t on t.id = scr.team_id
      join users requester on requester.id = scr.requested_by_user_id
      left join players p on p.id = scr.player_id
      where t.league_id = $1
        and g.game_type = 'official'
        and g.stats_status in ('submitted', 'verified')
        and scr.status = 'pending'
      order by scr.created_at desc
      limit 12
      `,
      [leagueId]
    ),
    query<LeagueOpsStatImportBatchRow>(
      `
      select
        sib.id,
        sib.game_id,
        sib.team_id,
        t.name as team_name,
        g.opponent,
        sib.source_type,
        sib.source_file_name,
        sib.status,
        count(sir.id)::text as row_count,
        submitted_by.name as submitted_by_name,
        sib.submitted_at::text
      from stat_import_batches sib
      join games g on g.id = sib.game_id and g.team_id = sib.team_id
      join teams t on t.id = sib.team_id
      left join stat_import_rows sir on sir.batch_id = sib.id
      left join users submitted_by on submitted_by.id = sib.submitted_by_user_id
      where sib.league_id = $1
        and sib.status in ('submitted', 'approved')
      group by sib.id, t.name, g.opponent, submitted_by.name
      order by
        case sib.status when 'submitted' then 0 else 1 end,
        sib.submitted_at desc nulls last
      limit 12
      `,
      [leagueId]
    ),
    query<LeagueOpsRosterWarningRow>(
      `
      with league_teams as (
        select t.id, t.name
        from teams t
        where t.league_id = $1
          and t.status <> 'archived'
      ),
      active_rosters as (
        select
          lt.id as team_id,
          lt.name as team_name,
          p.id as player_id,
          p.birthdate,
          p.guardian_user_id,
          p.guardian_consent_at
        from league_teams lt
        left join players p
          on p.team_id = lt.id
         and p.roster_status = 'active'
      )
      select
        team_id,
        team_name,
        'Missing guardian' as warning_type,
        count(player_id)::text as count
      from active_rosters
      where birthdate > current_date - interval '13 years'
        and guardian_user_id is null
      group by team_id, team_name
      having count(player_id) > 0

      union all

      select
        team_id,
        team_name,
        'Missing consent' as warning_type,
        count(player_id)::text as count
      from active_rosters
      where birthdate > current_date - interval '13 years'
        and guardian_user_id is not null
        and guardian_consent_at is null
      group by team_id, team_name
      having count(player_id) > 0

      union all

      select
        team_id,
        team_name,
        'Small active roster' as warning_type,
        count(player_id)::text as count
      from active_rosters
      group by team_id, team_name
      having count(player_id) < 8

      order by team_name, warning_type
      limit 16
      `,
      [leagueId]
    ),
    query<LeagueOpsParentDataRequestRow>(
      `
      select
        request.id,
        parent.name as parent_name,
        parent.email as parent_email,
        player.name as player_name,
        team.name as team_name,
        request.request_type,
        request.status,
        request.request_note,
        request.resolution_note,
        reviewer.name as reviewed_by_name,
        request.created_at::text,
        request.reviewed_at::text,
        request.completed_at::text
      from parent_data_requests request
      join users parent on parent.id = request.requested_by_user_id
      join players player on player.id = request.player_id
      join teams team on team.id = request.team_id
      left join users reviewer on reviewer.id = request.reviewed_by_user_id
      where request.league_id = $1
      order by
        case request.status
          when 'submitted' then 0
          when 'in_review' then 1
          when 'completed' then 2
          else 3
        end,
        request.created_at desc
      limit 20
      `,
      [leagueId]
    ),
    query<ScheduleAdminScorekeeperOptionRow>(
      `
      select
        u.id,
        u.name,
        u.email,
        count(m.id) filter (where m.role = 'game_scorekeeper')::text as assigned_game_count
      from users u
      left join memberships m
        on m.user_id = u.id
       and m.scope_type = 'game'
       and m.role = 'game_scorekeeper'
      where not u.is_minor
        and ${leagueRelatedAdultClause("$2")}
      group by u.id
      order by
        case when u.id = $1 then 0 else 1 end,
        assigned_game_count desc,
        u.name
      `,
      [MOCK_USER_IDS.scorekeeper, leagueId]
    ),
    query<LeagueCompetitionGameRow>(
      `
      select
        game.id,
        home.season_id,
        home.division_id,
        home.id as home_team_id,
        home.name as home_team_name,
        away.id as away_team_id,
        away.name as away_team_name,
        game.competition_stage,
        game.postseason_label,
        game.home_seed,
        game.away_seed,
        game.starts_at::text,
        game.location,
        game.our_score as home_score,
        game.opponent_score as away_score,
        game.stats_status
      from games game
      join teams home on home.id = game.team_id
      join teams away on away.id = game.opponent_team_id
      where home.league_id = $1
        and away.league_id = $1
        and game.game_type = 'official'
        and game.competition_stage in ('regular_season', 'postseason')
      order by game.starts_at, game.id
      `,
      [leagueId]
    ),
    query<TeamAnnouncementRow>(
      `
      select
        announcement.id,
        announcement.title,
        announcement.body,
        announcement.scope_id,
        announcement.scope_type,
        announcement.created_at::text,
        announcement.author_user_id,
        author.name as author_name,
        count(message.id) filter (where message.status = 'queued')::text as queued_count,
        count(message.id) filter (where message.status in ('sent', 'delivered'))::text as sent_count,
        count(message.id) filter (where message.status <> 'queued')::text as nonqueued_count
      from announcements announcement
      join users author on author.id = announcement.author_user_id
      left join outbound_messages message on message.announcement_id = announcement.id
      where announcement.scope_type = 'league'
        and announcement.scope_id = $1
      group by announcement.id, author.name
      order by announcement.created_at desc
      limit 20
      `,
      [leagueId]
    )
  ]);

  const seasons = seasonsResult.rows.map((season) => ({
    id: season.id,
    name: season.name,
    startsOn: season.starts_on,
    endsOn: season.ends_on,
    status: season.status,
    teamCount: Number(season.team_count),
    divisionCount: Number(season.division_count),
    unarchivedTeamCount: Number(season.unarchived_team_count ?? 0),
    futureEventCount: Number(season.future_event_count ?? 0),
    openRegistrationCount: Number(season.open_registration_count ?? 0)
  }));
  const divisions = divisionsResult.rows.map((division) => ({
    id: division.id,
    seasonId: division.season_id,
    seasonName: division.season_name,
    name: division.name,
    status: division.status,
    teamCount: Number(division.team_count)
  }));
  const staffByTeam = new Map<string, LeagueOpsTeamStaff[]>();
  const staffInvitesByTeam = new Map<string, LeagueOpsTeamStaffInvite[]>();

  for (const staff of teamStaffResult.rows) {
    const teamStaff = staffByTeam.get(staff.team_id) ?? [];
    teamStaff.push({
      userId: staff.user_id,
      name: staff.name,
      email: staff.email,
      role: staff.role
    });
    staffByTeam.set(staff.team_id, teamStaff);
  }

  for (const invite of teamStaffInvitesResult.rows) {
    const teamInvites = staffInvitesByTeam.get(invite.team_id) ?? [];
    teamInvites.push({
      id: invite.id,
      inviteeName: invite.invitee_name,
      inviteeEmail: invite.invitee_email,
      role: invite.role,
      status: invite.status,
      expiresAt: invite.expires_at,
      createdAt: invite.created_at,
      invitedByName: invite.invited_by_name
    });
    staffInvitesByTeam.set(invite.team_id, teamInvites);
  }

  const staffCandidates = staffCandidatesResult.rows.map((candidate) => ({
    id: candidate.id,
    name: candidate.name,
    email: candidate.email
  }));
  const playerRegistrations = playerRegistrationsResult.rows.map((registration) => ({
    id: registration.id,
    seasonId: registration.season_id,
    seasonName: registration.season_name,
    seasonStatus: registration.season_status,
    divisionId: registration.division_id,
    divisionName: registration.division_name,
    playerName: registration.player_name,
    birthdate: registration.birthdate,
    grade: registration.grade,
    guardianName: registration.guardian_name,
    guardianEmail: registration.guardian_email,
    guardianPhone: registration.guardian_phone,
    relationshipLabel: registration.relationship_label,
    requestedTeammate: registration.requested_teammate,
    preferredCoach: registration.preferred_coach,
    preferredTeam: registration.preferred_team,
    skillLevel: registration.skill_level,
    balancingNotes: registration.balancing_notes,
    registrationStatus: registration.registration_status,
    paymentStatus: registration.payment_status,
    waiverStatus: registration.waiver_status,
    source: registration.source,
    guardianUserId: registration.guardian_user_id,
    verifiedAt: registration.verified_at,
    assignedTeamId: registration.assigned_team_id,
    assignedTeamName: registration.assigned_team_name,
    assignedPlayerId: registration.assigned_player_id,
    createdAt: registration.created_at
  }));
  const teams = teamsResult.rows.map((team) => ({
    id: team.id,
    name: team.name,
    ageGroup: team.age_group,
    divisionId: team.division_id,
    divisionName: team.division_name,
    divisionStatus: team.division_status,
    seasonId: team.season_id,
    seasonName: team.season_name,
    seasonStatus: team.season_status,
    status: team.status,
    notes: team.notes,
    gamesPlayed: team.games_played,
    activePlayers: Number(team.active_players),
    rosterWarnings: Number(team.roster_warnings),
    staff: staffByTeam.get(team.id) ?? [],
    staffInvites: staffInvitesByTeam.get(team.id) ?? []
  }));
  const upcomingEvents = upcomingEventsResult.rows.map((event) => ({
    id: event.id,
    teamId: event.team_id,
    teamName: event.team_name,
    type: event.type,
    title: event.title,
    startsAt: event.starts_at,
    location: event.location,
    status: event.status,
    gameType: event.game_type,
    opponentTeamId: event.opponent_team_id,
    competitionStage: event.competition_stage,
    postseasonLabel: event.postseason_label,
    homeSeed: event.home_seed,
    awaySeed: event.away_seed,
    notes: event.notes,
    canEditSchedule: event.can_edit_schedule
  }));
  const resultEntryGames = resultEntryGamesResult.rows.map((game) => ({
    id: game.id,
    teamId: game.team_id,
    teamName: game.team_name,
    opponent: game.opponent,
    startsAt: game.starts_at,
    location: game.location
  }));
  const openCoverageGames = openCoverageGamesResult.rows.map((game) => ({
    id: game.id,
    teamId: game.team_id,
    teamName: game.team_name,
    opponent: game.opponent,
    startsAt: game.starts_at,
    statsStatus: game.stats_status,
    hasActiveAccessLink: game.has_active_access_link
  }));
  const submittedGames = submittedGamesResult.rows.map((game) => ({
    id: game.id,
    teamId: game.team_id,
    teamName: game.team_name,
    opponent: game.opponent,
    startsAt: game.starts_at,
    ourScore: game.our_score,
    opponentScore: game.opponent_score,
    statsStatus: game.stats_status,
    submittedAt: game.submitted_at,
    verifiedAt: game.verified_at,
    pendingCorrectionCount: Number(game.pending_correction_count),
    attachment:
      game.attachment_id &&
      game.attachment_file_name &&
      game.attachment_content_type &&
      game.attachment_file_size !== null &&
      game.attachment_created_at
        ? {
            id: game.attachment_id,
            fileName: game.attachment_file_name,
            contentType: game.attachment_content_type,
            fileSize: game.attachment_file_size,
            uploadedByName: game.attachment_uploaded_by_name,
            createdAt: game.attachment_created_at
          }
        : null,
    auditEvents: officialResultAuditEventsResult.rows
      .filter((event) => event.game_id === game.id)
      .map((event) => ({
        id: event.id,
        actionType: event.action_type,
        changedByName: event.changed_by_name,
        sourceType: event.source_type,
        sourceNote: event.source_note,
        ourScore: event.our_score,
        opponentScore: event.opponent_score,
        createdAt: event.created_at
      }))
  }));
  const correctionRequests = correctionRequestsResult.rows.map((request) => ({
    id: request.id,
    gameId: request.game_id,
    teamId: request.team_id,
    teamName: request.team_name,
    opponent: request.opponent,
    playerName: request.player_name,
    correctionType: request.correction_type,
    requestedChange: request.requested_change,
    rationale: request.rationale,
    requestedByName: request.requested_by_name,
    createdAt: request.created_at
  }));
  const importBatches = importBatchesResult.rows.map((batch) => ({
    id: batch.id,
    gameId: batch.game_id,
    teamId: batch.team_id,
    teamName: batch.team_name,
    opponent: batch.opponent,
    sourceType: batch.source_type,
    sourceFileName: batch.source_file_name,
    status: batch.status,
    rowCount: Number(batch.row_count),
    submittedByName: batch.submitted_by_name,
    submittedAt: batch.submitted_at
  }));
  const rosterWarnings = rosterWarningsResult.rows.map((warning) => ({
    teamId: warning.team_id,
    teamName: warning.team_name,
    warningType: warning.warning_type,
    count: Number(warning.count)
  }));
  const parentDataRequests = parentDataRequestsResult.rows.map((request) => ({
    id: request.id,
    parentName: request.parent_name,
    parentEmail: request.parent_email,
    playerName: request.player_name,
    teamName: request.team_name,
    requestType: request.request_type,
    status: request.status,
    requestNote: request.request_note,
    resolutionNote: request.resolution_note,
    reviewedByName: request.reviewed_by_name,
    createdAt: request.created_at,
    reviewedAt: request.reviewed_at,
    completedAt: request.completed_at
  }));
  const competitionGames = competitionGamesResult.rows.map((game) => ({
    id: game.id,
    seasonId: game.season_id,
    divisionId: game.division_id,
    homeTeamId: game.home_team_id,
    homeTeamName: game.home_team_name,
    awayTeamId: game.away_team_id,
    awayTeamName: game.away_team_name,
    competitionStage: game.competition_stage,
    postseasonLabel: game.postseason_label,
    homeSeed: game.home_seed,
    awaySeed: game.away_seed,
    startsAt: game.starts_at,
    location: game.location,
    homeScore: game.home_score,
    awayScore: game.away_score,
    statsStatus: game.stats_status
  }));
  const announcements = leagueAnnouncementsResult.rows.map((announcement) => ({
    id: announcement.id,
    title: announcement.title,
    body: announcement.body,
    scopeId: announcement.scope_id,
    createdAt: announcement.created_at,
    authorName: announcement.author_name,
    queuedCount: Number(announcement.queued_count),
    sentCount: Number(announcement.sent_count),
    canRemove: Number(announcement.nonqueued_count) === 0,
    canEdit: announcement.author_user_id === userId,
    canDelete: announcement.author_user_id === userId
  }));

  const registrationWindowResult = await query<{
    id: string;
    name: string;
    status: "open" | "closed" | "archived";
    registration_open: boolean;
    registration_embed_key: string | null;
  }>(
    `
    select id, name, status, registration_open, registration_embed_key
    from seasons
    where league_id = $1
    order by starts_on desc nulls last, name
    `,
    [leagueId]
  );
  const registrationWindows = registrationWindowResult.rows.map((season) => ({
    seasonId: season.id,
    seasonName: season.name,
    status: season.status,
    open: season.registration_open,
    embedKey: season.registration_embed_key
  }));

  return {
    dashboard,
    canManageLeague,
    league: {
      id: league.id,
      name: league.name,
      organizationName: league.organization_name,
      rules: normalizeLeagueRules(league.rules)
    },
    seasons,
    registrationWindows,
    divisions,
    staffCandidates,
    playerRegistrations,
    teams,
    upcomingEvents,
    resultEntryGames,
    openCoverageGames,
    submittedGames,
    correctionRequests,
    importBatches,
    rosterWarnings,
    parentDataRequests,
    competitionGames,
    announcements,
    scorekeepers: scorekeepersResult.rows.map((scorekeeper) => ({
      id: scorekeeper.id,
      name: scorekeeper.name,
      email: scorekeeper.email,
      assignedGameCount: Number(scorekeeper.assigned_game_count)
    })),
    summary: {
      teams: teams.length,
      upcomingEvents: upcomingEvents.length,
      openCoverageGames: openCoverageGames.length,
      submittedGames: submittedGames.length,
      importBatches: importBatches.filter((batch) => batch.status === "submitted").length,
      playerRegistrations: playerRegistrations.filter((registration) =>
        ["pending", "reviewed", "waitlisted"].includes(registration.registrationStatus)
      ).length,
      rosterWarnings: rosterWarnings.reduce((total, warning) => total + warning.count, 0),
      parentDataRequests: parentDataRequests.filter((request) =>
        ["submitted", "in_review"].includes(request.status)
      ).length
    }
  };
}

function emptyLeagueAdminOpsSummary(): LeagueAdminOpsData["summary"] {
  return {
    teams: 0,
    upcomingEvents: 0,
    openCoverageGames: 0,
    submittedGames: 0,
    importBatches: 0,
    playerRegistrations: 0,
    rosterWarnings: 0,
    parentDataRequests: 0
  };
}

export function normalizeLeagueRules(rules: Record<string, unknown> | null): LeagueOpsRules {
  const source = rules ?? {};
  const hasHalves = typeof source.halves === "number";
  const periodType = hasHalves ? "halves" : "quarters";
  const equalPlayMinutes =
    typeof source.equal_play_minutes === "number" ? source.equal_play_minutes : null;
  const equalHalves = source.equal_halves === true;

  return {
    periodType,
    periodCount:
      periodType === "halves"
        ? numberOrDefault(source.halves, 2)
        : numberOrDefault(source.quarters, 4),
    periodLengthMin:
      periodType === "halves"
        ? nullableNumber(source.half_length_min)
        : nullableNumber(source.quarter_length_min),
    maxFouls: numberOrDefault(source.max_fouls, 5),
    equalPlayMode: equalHalves ? "halves" : equalPlayMinutes ? "minutes" : "none",
    equalPlayMinutes,
    shotClock: nullableNumber(source.shot_clock),
    notes: typeof source.notes === "string" ? source.notes : "",
    tieBreakPolicy:
      typeof source.tie_break_policy === "string"
        ? source.tie_break_policy
        : "Winning percentage, point differential, points scored, then team name."
  };
}

function numberOrDefault(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function nullableNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function getTeamAdminOpsData(
  userId: string = MOCK_USER_IDS.admin,
  teamId: string
): Promise<TeamAdminOpsData> {
  const [dashboard, canManageSchedule] = await Promise.all([
    getDashboardData(userId, teamId, coachTeamAccessRoles, true),
    userCanManageTeamSchedule(userId, teamId)
  ]);

  if (!dashboard.teams.some((team) => team.id === teamId) || !canManageSchedule) {
    return {
      dashboard,
      canManageSchedule,
      games: [],
      practices: [],
      scorekeepers: [],
      corrections: [],
      summary: emptyAdminOpsSummary()
    };
  }

  const [gamesResult, practicesResult, scorekeepersResult, correctionsResult] = await Promise.all([
    query<AdminOpsGameRow>(
      `
      select
        g.id,
        g.game_type,
        g.opponent,
        g.starts_at::text,
        g.location,
        g.our_score,
        g.opponent_score,
        g.outcome,
        case
          when g.outcome is null then null
          else g.outcome || ' ' || g.our_score || '-' || g.opponent_score
        end as result,
        g.stats_status,
        scorekeeper.id as scorekeeper_user_id,
        scorekeeper.name as scorekeeper_name,
        access_token.expires_at::text as scorekeeper_access_expires_at,
        coalesce(corrections.pending_correction_count, 0)::text as pending_correction_count,
        coalesce(events.stat_event_count, 0)::text as stat_event_count,
        coalesce(player_stats.player_stat_count, 0)::text as player_stat_count,
        coalesce(corrections.correction_count, 0)::text as correction_count
      from games g
      left join lateral (
        select u.id, u.name
        from (
          select m.user_id, 0 as priority
          from memberships m
          where m.scope_type = 'game'
            and m.scope_id = g.id
            and m.role = 'game_scorekeeper'
          union all
          select gss.scorekeeper_user_id as user_id, 1 as priority
          from game_stat_sessions gss
          where gss.game_id = g.id
            and gss.team_id = g.team_id
            and gss.scorekeeper_user_id is not null
        ) coverage
        join users u on u.id = coverage.user_id
        order by coverage.priority, u.name
        limit 1
      ) scorekeeper on true
      left join lateral (
        select skat.expires_at
        from scorekeeper_access_tokens skat
        where skat.game_id = g.id
          and skat.team_id = g.team_id
          and skat.revoked_at is null
          and skat.claimed_at is null
          and skat.expires_at > now()
        order by skat.created_at desc
        limit 1
      ) access_token on true
      left join lateral (
        select count(*)::integer as stat_event_count
        from stat_events se
        where se.game_id = g.id
          and se.team_id = g.team_id
      ) events on true
      left join lateral (
        select count(*)::integer as player_stat_count
        from player_game_stats pgs
        where pgs.game_id = g.id
      ) player_stats on true
      left join lateral (
        select
          count(*)::integer as correction_count,
          count(*) filter (where scr.status = 'pending')::integer as pending_correction_count
        from stat_correction_requests scr
        where scr.game_id = g.id
          and scr.team_id = g.team_id
      ) corrections on true
      where g.team_id = $1
      order by g.starts_at desc
      `,
      [teamId]
    ),
    query<AdminOpsPracticeRow>(
      `
      select
        p.id,
        p.starts_at::text,
        p.duration_min,
        p.location,
        p.notes,
        count(pa.id)::text as attendance_recorded_count,
        (p.starts_at >= now() and count(pa.id) = 0) as can_remove
      from practices p
      left join practice_attendance pa on pa.practice_id = p.id
      where p.team_id = $1
      group by p.id
      order by p.starts_at desc
      `,
      [teamId]
    ),
    query<ScheduleAdminScorekeeperOptionRow>(
      `
      select
        u.id,
        u.name,
        u.email,
        count(m.id) filter (where m.role = 'game_scorekeeper')::text as assigned_game_count
      from users u
      left join memberships m
        on m.user_id = u.id
       and m.scope_type = 'game'
       and m.role = 'game_scorekeeper'
      where not u.is_minor
        and ${teamRelatedAdultClause("$2")}
      group by u.id
      order by
        case when u.id = $1 then 0 else 1 end,
        assigned_game_count desc,
        u.name
      `,
      [MOCK_USER_IDS.scorekeeper, teamId]
    ),
    query<AdminOpsCorrectionRow>(
      `
      select
        scr.id,
        scr.game_id,
        g.opponent,
        scr.status,
        scr.correction_type,
        scr.requested_change,
        scr.created_at::text,
        requester.name as requested_by_name,
        p.name as player_name
      from stat_correction_requests scr
      join games g on g.id = scr.game_id
      join users requester on requester.id = scr.requested_by_user_id
      left join players p on p.id = scr.player_id
      where scr.team_id = $1
      order by
        case scr.status when 'pending' then 0 else 1 end,
        scr.created_at desc
      limit 12
      `,
      [teamId]
    )
  ]);

  const games = gamesResult.rows.map((game) => ({
    id: game.id,
    gameType: game.game_type,
    opponent: game.opponent,
    startsAt: game.starts_at,
    location: game.location,
    result: game.result,
    ourScore: game.our_score,
    opponentScore: game.opponent_score,
    statsStatus: game.stats_status,
    scorekeeperUserId: game.scorekeeper_user_id,
    scorekeeperName: game.scorekeeper_name,
    scorekeeperAccessExpiresAt: game.scorekeeper_access_expires_at,
    pendingCorrectionCount: Number(game.pending_correction_count),
    ...getGameRemovalState(game)
  }));

  const practices = practicesResult.rows.map((practice) => ({
    id: practice.id,
    startsAt: practice.starts_at,
    durationMin: practice.duration_min,
    location: practice.location,
    notes: practice.notes,
    attendanceRecordedCount: Number(practice.attendance_recorded_count),
    canRemove: practice.can_remove,
    removeBlockedReason: practice.can_remove
      ? "Future practice"
      : Number(practice.attendance_recorded_count) > 0
        ? "Attendance recorded"
        : "Past practice"
  }));

  const corrections = correctionsResult.rows.map((correction) => ({
    id: correction.id,
    gameId: correction.game_id,
    opponent: correction.opponent,
    status: correction.status,
    correctionType: correction.correction_type,
    requestedChange: correction.requested_change,
    createdAt: correction.created_at,
    requestedByName: correction.requested_by_name,
    playerName: correction.player_name
  }));

  return {
    dashboard,
    canManageSchedule,
    games,
    practices,
    scorekeepers: scorekeepersResult.rows.map((scorekeeper) => ({
      id: scorekeeper.id,
      name: scorekeeper.name,
      email: scorekeeper.email,
      assignedGameCount: Number(scorekeeper.assigned_game_count)
    })),
    corrections,
    summary: {
      totalGames: games.length,
      upcomingPractices: practices.filter((practice) => practice.canRemove).length,
      unassignedScorekeepers: games.filter((game) => !game.scorekeeperName).length,
      submittedGames: games.filter((game) => game.statsStatus === "submitted").length,
      verifiedOrLockedGames: games.filter((game) =>
        ["verified", "locked"].includes(game.statsStatus)
      ).length,
      pendingCorrections: corrections.filter((correction) => correction.status === "pending").length
    }
  };
}

function emptyAdminOpsSummary(): TeamAdminOpsData["summary"] {
  return {
    totalGames: 0,
    upcomingPractices: 0,
    unassignedScorekeepers: 0,
    submittedGames: 0,
    verifiedOrLockedGames: 0,
    pendingCorrections: 0
  };
}

function getGameRemovalState(game: AdminOpsGameRow) {
  const statEventCount = Number(game.stat_event_count);
  const playerStatCount = Number(game.player_stat_count);
  const correctionCount = Number(game.correction_count);
  const isOfficialGame = game.game_type === "official";

  if (game.stats_status !== "draft") {
    return {
      canRemove: false,
      removeBlockedReason: isOfficialGame ? "Official stat workflow started" : "Score tracking started"
    };
  }

  if (game.our_score !== null || game.opponent_score !== null || game.outcome !== null) {
    return {
      canRemove: false,
      removeBlockedReason: isOfficialGame ? "Result exists" : "Score exists"
    };
  }

  if (statEventCount > 0 || playerStatCount > 0 || correctionCount > 0) {
    return {
      canRemove: false,
      removeBlockedReason: isOfficialGame ? "Official activity exists" : "Game activity exists"
    };
  }

  return {
    canRemove: true,
    removeBlockedReason: isOfficialGame ? "No official activity" : "No game activity"
  };
}

type PlayerGameLogRow = {
  game_id: string;
  opponent: string;
  starts_at: string;
  outcome: string | null;
  our_score: number | null;
  opponent_score: number | null;
  minutes: number;
  points: number;
  free_throws_made: number;
  free_throws_attempted: number;
  two_pointers_made: number;
  two_pointers_attempted: number;
  three_pointers_made: number;
  three_pointers_attempted: number;
  rebounds: number;
  assists: number;
  steals: number;
  turnovers: number;
  fouls: number;
  plus_minus: number | null;
  play_time_violation: boolean;
  notes: string | null;
};

export async function getPlayerDetailData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  playerId: string
): Promise<PlayerDetailData> {
  const { dashboard, players } = await getTeamRosterData(userId, teamId, true);

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    return {
      dashboard,
      player: null,
      gameLogs: [],
      summary: emptyPlayerSummary()
    };
  }

  const player = players.find((candidate) => candidate.id === playerId) ?? null;

  if (!player) {
    return {
      dashboard,
      player: null,
      gameLogs: [],
      summary: emptyPlayerSummary()
    };
  }

  const logsResult = await query<PlayerGameLogRow>(
    `
    select
      g.id as game_id,
      g.opponent,
      g.starts_at::text,
      g.outcome,
      g.our_score,
      g.opponent_score,
      pgs.minutes,
      pgs.points,
      pgs.free_throws_made,
      pgs.free_throws_attempted,
      pgs.two_pointers_made,
      pgs.two_pointers_attempted,
      pgs.three_pointers_made,
      pgs.three_pointers_attempted,
      pgs.rebounds,
      pgs.assists,
      pgs.steals,
      pgs.turnovers,
      pgs.fouls,
      pgs.plus_minus,
      pgs.play_time_violation,
      pgs.notes
    from player_game_stats pgs
    join games g on g.id = pgs.game_id
    where pgs.player_id = $1
      and g.team_id = $2
    order by g.starts_at desc
    `,
    [playerId, teamId]
  );

  const gameLogs = logsResult.rows.map((log) => ({
    gameId: log.game_id,
    opponent: log.opponent,
    startsAt: log.starts_at,
    outcome: log.outcome,
    score:
      log.our_score === null || log.opponent_score === null
        ? null
        : `${log.our_score}-${log.opponent_score}`,
    minutes: log.minutes,
    points: log.points,
    freeThrowsMade: log.free_throws_made,
    freeThrowsAttempted: log.free_throws_attempted,
    twoPointersMade: log.two_pointers_made,
    twoPointersAttempted: log.two_pointers_attempted,
    threePointersMade: log.three_pointers_made,
    threePointersAttempted: log.three_pointers_attempted,
    rebounds: log.rebounds,
    assists: log.assists,
    steals: log.steals,
    turnovers: log.turnovers,
    fouls: log.fouls,
    plusMinus: log.plus_minus,
    playTimeViolation: log.play_time_violation,
    notes: log.notes
  }));

  return {
    dashboard,
    player,
    gameLogs,
    summary: summarizeGameLogs(gameLogs)
  };
}

function summarizeGameLogs(gameLogs: PlayerGameLog[]): PlayerDetailData["summary"] {
  if (!gameLogs.length) {
    return emptyPlayerSummary();
  }

  return {
    gamesLogged: gameLogs.length,
    avgMinutes: roundOne(avg(gameLogs.map((log) => log.minutes))),
    avgPoints: roundOne(avg(gameLogs.map((log) => log.points))),
    avgRebounds: roundOne(avg(gameLogs.map((log) => log.rebounds))),
    totalFouls: gameLogs.reduce((sum, log) => sum + log.fouls, 0),
    playTimeViolations: gameLogs.filter((log) => log.playTimeViolation).length
  };
}

function emptyPlayerSummary(): PlayerDetailData["summary"] {
  return {
    gamesLogged: 0,
    avgMinutes: null,
    avgPoints: null,
    avgRebounds: null,
    totalFouls: 0,
    playTimeViolations: 0
  };
}

function avg(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function roundOne(value: number) {
  return Math.round(value * 10) / 10;
}

type GameDetailRow = {
  id: string;
  game_type: string;
  competition_stage: string;
  postseason_label: string | null;
  home_seed: number | null;
  away_seed: number | null;
  opponent: string;
  opponent_team_id: string | null;
  starts_at: string;
  location: string | null;
  outcome: string | null;
  our_score: number | null;
  opponent_score: number | null;
  stats_status: string;
  official_stat_source: string | null;
  notes: string | null;
  can_use_live_view: boolean;
  can_request_correction: boolean;
  can_edit_non_official_score: boolean;
};

type GameBoxScoreSqlRow = {
  player_id: string;
  player_name: string;
  jersey: number | null;
  position: string | null;
  minutes: number;
  points: number;
  free_throws_made: number;
  free_throws_attempted: number;
  two_pointers_made: number;
  two_pointers_attempted: number;
  three_pointers_made: number;
  three_pointers_attempted: number;
  rebounds: number;
  assists: number;
  steals: number;
  turnovers: number;
  fouls: number;
  plus_minus: number | null;
  play_time_violation: boolean;
  notes: string | null;
};

type StatCorrectionRequestRow = {
  id: string;
  status: string;
  correction_type: string;
  requested_change: string;
  rationale: string | null;
  resolution_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  requested_by_name: string;
  reviewed_by_name: string | null;
  player_name: string | null;
};

type NonOfficialScoreAuditEventRow = {
  id: string;
  previous_our_score: number | null;
  previous_opponent_score: number | null;
  new_our_score: number;
  new_opponent_score: number;
  team_delta: number;
  opponent_delta: number;
  created_at: string;
  changed_by_name: string | null;
};

export type BenchNotesRun = {
  id: string;
  generatedByName: string | null;
  generatedRole: "head_coach" | "assistant_coach" | null;
  createdAt: string;
  provider: string;
  model: string;
  status: "succeeded" | "fallback";
  fallbackReason: string | null;
  output: CoachingRecommendationOutput | null;
};

export type BenchNotesHistoryData = {
  dashboard: DashboardData;
  canView: boolean;
  game: { id: string; opponent: string; startsAt: string | null } | null;
  runs: BenchNotesRun[];
};

type BenchNotesRunRow = {
  id: string;
  generated_by_name: string | null;
  generated_role: "head_coach" | "assistant_coach" | null;
  created_at: string;
  provider: string;
  model: string;
  status: "succeeded" | "fallback";
  fallback_reason: string | null;
  output: unknown;
};

// Append-only Bench Notes generation history for a game. Every generation (head
// coach OR assistant) is preserved as its own run, newest first, so an assistant
// generating never destroys the head coach's notes — it stacks a new stamped card.
// Coaching-layer only: viewers must be a coach of the team (league admins/parents
// do not see Bench Notes).
export async function getBenchNotesHistoryData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  gameId: string
): Promise<BenchNotesHistoryData> {
  const dashboard = await getDashboardData(userId, teamId);
  const canView =
    dashboard.teams.some((team) => team.id === teamId) &&
    dashboard.canAccessCoachingWorkspace;

  if (!canView) {
    return { dashboard, canView: false, game: null, runs: [] };
  }

  const [gameResult, runsResult] = await Promise.all([
    query<{ id: string; opponent: string; starts_at: string | null }>(
      `select id, opponent, starts_at::text as starts_at from games where id = $1 and team_id = $2`,
      [gameId, teamId]
    ),
    query<BenchNotesRunRow>(
      `
      select
        run.id::text as id,
        gen.name as generated_by_name,
        role_pick.role as generated_role,
        run.created_at::text as created_at,
        run.provider,
        run.model,
        run.status,
        run.fallback_reason,
        run.output
      from game_coaching_recommendation_runs run
      left join users gen on gen.id = run.requested_by_user_id
      left join lateral (
        select case rm.role
                 when 'team_head_coach' then 'head_coach'
                 when 'team_assistant_coach' then 'assistant_coach'
               end as role
        from memberships rm
        where rm.scope_type = 'team'
          and rm.scope_id = run.team_id
          and rm.user_id = run.requested_by_user_id
          and rm.role in ('team_head_coach', 'team_assistant_coach')
        order by case rm.role when 'team_head_coach' then 0 else 1 end
        limit 1
      ) role_pick on true
      where run.game_id = $1 and run.team_id = $2
      order by run.created_at desc, run.id desc
      `,
      [gameId, teamId]
    )
  ]);

  const gameRow = gameResult.rows[0];
  const game = gameRow
    ? { id: gameRow.id, opponent: gameRow.opponent, startsAt: gameRow.starts_at }
    : null;

  const runs: BenchNotesRun[] = runsResult.rows.map((row) => {
    const parsed = coachingRecommendationOutputSchema.safeParse(row.output);
    return {
      id: row.id,
      generatedByName: row.generated_by_name,
      generatedRole: row.generated_role,
      createdAt: row.created_at,
      provider: row.provider,
      model: row.model,
      status: row.status,
      fallbackReason: row.fallback_reason,
      output: parsed.success ? parsed.data : null
    };
  });

  return { dashboard, canView: true, game, runs };
}

export async function getGameDetailData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  gameId: string,
  teamAccessRoles = coachTeamAccessRoles,
  includeAdministrativeAccess = false,
  includeLeagueRead = false
): Promise<GameDetailData> {
  // League-read only applies to non-coach viewers; a coach of this team keeps their
  // normal coached-teams dashboard so the team switcher isn't polluted with the
  // entire league.
  const viewerIsCoach = await userCanCoachTeam(userId, teamId);
  const dashboard = await getDashboardData(
    userId,
    teamId,
    teamAccessRoles,
    includeAdministrativeAccess,
    includeLeagueRead && !viewerIsCoach
  );

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    return {
      dashboard,
      game: null,
      boxScore: [],
      correctionRequests: [],
      scoreAuditEvents: [],
      summary: emptyGameSummary()
    };
  }

  const [gameResult, boxScoreResult, correctionRequestsResult, scoreAuditResult] = await Promise.all([
    query<GameDetailRow>(
      `
      select
        id,
        game_type,
        competition_stage,
        postseason_label,
        home_seed,
        away_seed,
        opponent,
        opponent_team_id,
        starts_at::text,
        location,
        outcome,
        our_score,
        opponent_score,
        stats_status,
        official_stat_source,
        notes,
        (game_type = 'official' and (starts_at >= now() or stats_status = 'capturing')) as can_use_live_view,
        (game_type = 'official' and starts_at < now() and stats_status <> 'locked') as can_request_correction,
        (
          game_type in ('scrimmage', 'exhibition')
          and stats_status <> 'locked'
          and starts_at >= now() - interval '1 day'
        ) as can_edit_non_official_score
      from games
      where id = $1
        and team_id = $2
      `,
      [gameId, teamId]
    ),
    query<GameBoxScoreSqlRow>(
      `
      select
        p.id as player_id,
        p.name as player_name,
        p.jersey,
        p.position,
        pgs.minutes,
        pgs.points,
        pgs.free_throws_made,
        pgs.free_throws_attempted,
        pgs.two_pointers_made,
        pgs.two_pointers_attempted,
        pgs.three_pointers_made,
        pgs.three_pointers_attempted,
        pgs.rebounds,
        pgs.assists,
        pgs.steals,
        pgs.turnovers,
        pgs.fouls,
        pgs.plus_minus,
        pgs.play_time_violation,
        pgs.notes
      from player_game_stats pgs
      join players p on p.id = pgs.player_id
      where pgs.game_id = $1
        and p.team_id = $2
      order by pgs.minutes desc, p.jersey nulls last, p.name
      `,
      [gameId, teamId]
    ),
    query<StatCorrectionRequestRow>(
      `
      select
        scr.id,
        scr.status,
        scr.correction_type,
        scr.requested_change,
        scr.rationale,
        scr.resolution_note,
        scr.created_at::text,
        scr.reviewed_at::text,
        requester.name as requested_by_name,
        reviewer.name as reviewed_by_name,
        p.name as player_name
      from stat_correction_requests scr
      join users requester on requester.id = scr.requested_by_user_id
      left join users reviewer on reviewer.id = scr.reviewed_by_user_id
      left join players p on p.id = scr.player_id
      where scr.game_id = $1
        and scr.team_id = $2
      order by scr.created_at desc
      `,
      [gameId, teamId]
    ),
    query<NonOfficialScoreAuditEventRow>(
      `
      select
        audit.id::text,
        audit.previous_our_score,
        audit.previous_opponent_score,
        audit.new_our_score,
        audit.new_opponent_score,
        audit.team_delta,
        audit.opponent_delta,
        audit.created_at::text,
        changed_by.name as changed_by_name
      from non_official_score_audit_events audit
      left join users changed_by on changed_by.id = audit.changed_by_user_id
      where audit.game_id = $1
        and audit.team_id = $2
      order by audit.created_at desc, audit.id desc
      limit 8
      `,
      [gameId, teamId]
    )
  ]);

  const gameRow = gameResult.rows[0];

  if (!gameRow) {
    return {
      dashboard,
      game: null,
      boxScore: [],
      correctionRequests: [],
      scoreAuditEvents: [],
      summary: emptyGameSummary()
    };
  }

  const boxScore = boxScoreResult.rows.map((row) => ({
    playerId: row.player_id,
    playerName: row.player_name,
    jersey: row.jersey,
    position: row.position,
    minutes: row.minutes,
    points: row.points,
    freeThrowsMade: row.free_throws_made,
    freeThrowsAttempted: row.free_throws_attempted,
    twoPointersMade: row.two_pointers_made,
    twoPointersAttempted: row.two_pointers_attempted,
    threePointersMade: row.three_pointers_made,
    threePointersAttempted: row.three_pointers_attempted,
    rebounds: row.rebounds,
    assists: row.assists,
    steals: row.steals,
    turnovers: row.turnovers,
    fouls: row.fouls,
    plusMinus: row.plus_minus,
    playTimeViolation: row.play_time_violation,
    notes: row.notes
  }));

  return {
    dashboard,
    game: {
      id: gameRow.id,
      gameType: gameRow.game_type,
      competitionStage: gameRow.competition_stage,
      postseasonLabel: gameRow.postseason_label,
      homeSeed: gameRow.home_seed,
      awaySeed: gameRow.away_seed,
      opponent: gameRow.opponent,
      opponentTeamId: gameRow.opponent_team_id,
      startsAt: gameRow.starts_at,
      location: gameRow.location,
      outcome: gameRow.outcome,
      ourScore: gameRow.our_score,
      opponentScore: gameRow.opponent_score,
      statsStatus: gameRow.stats_status,
      officialStatSource: gameRow.official_stat_source,
      notes: gameRow.notes,
      canUseLiveView: gameRow.can_use_live_view,
      canRequestCorrection: gameRow.can_request_correction,
      canEditNonOfficialScore: gameRow.can_edit_non_official_score
    },
    boxScore,
    correctionRequests: correctionRequestsResult.rows.map((request) => ({
      id: request.id,
      status: request.status,
      correctionType: request.correction_type,
      requestedChange: request.requested_change,
      rationale: request.rationale,
      resolutionNote: request.resolution_note,
      createdAt: request.created_at,
      reviewedAt: request.reviewed_at,
      requestedByName: request.requested_by_name,
      reviewedByName: request.reviewed_by_name,
      playerName: request.player_name
    })),
    scoreAuditEvents: scoreAuditResult.rows.map((event) => ({
      id: event.id,
      previousOurScore: event.previous_our_score,
      previousOpponentScore: event.previous_opponent_score,
      newOurScore: event.new_our_score,
      newOpponentScore: event.new_opponent_score,
      teamDelta: event.team_delta,
      opponentDelta: event.opponent_delta,
      createdAt: event.created_at,
      changedByName: event.changed_by_name
    })),
    summary: summarizeBoxScore(boxScore)
  };
}

function summarizeBoxScore(boxScore: GameBoxScoreRow[]): GameDetailData["summary"] {
  return {
    playersLogged: boxScore.length,
    totalPoints: boxScore.reduce((sum, row) => sum + row.points, 0),
    totalFreeThrowsMade: boxScore.reduce((sum, row) => sum + row.freeThrowsMade, 0),
    totalFreeThrowsAttempted: boxScore.reduce((sum, row) => sum + row.freeThrowsAttempted, 0),
    totalTwoPointersMade: boxScore.reduce((sum, row) => sum + row.twoPointersMade, 0),
    totalTwoPointersAttempted: boxScore.reduce((sum, row) => sum + row.twoPointersAttempted, 0),
    totalThreePointersMade: boxScore.reduce((sum, row) => sum + row.threePointersMade, 0),
    totalThreePointersAttempted: boxScore.reduce((sum, row) => sum + row.threePointersAttempted, 0),
    totalRebounds: boxScore.reduce((sum, row) => sum + row.rebounds, 0),
    totalAssists: boxScore.reduce((sum, row) => sum + row.assists, 0),
    totalTurnovers: boxScore.reduce((sum, row) => sum + row.turnovers, 0),
    totalFouls: boxScore.reduce((sum, row) => sum + row.fouls, 0),
    playTimeViolations: boxScore.filter((row) => row.playTimeViolation).length
  };
}

function emptyGameSummary(): GameDetailData["summary"] {
  return {
    playersLogged: 0,
    totalPoints: 0,
    totalFreeThrowsMade: 0,
    totalFreeThrowsAttempted: 0,
    totalTwoPointersMade: 0,
    totalTwoPointersAttempted: 0,
    totalThreePointersMade: 0,
    totalThreePointersAttempted: 0,
    totalRebounds: 0,
    totalAssists: 0,
    totalTurnovers: 0,
    totalFouls: 0,
    playTimeViolations: 0
  };
}

type GameStatEntrySqlRow = {
  player_id: string;
  player_name: string;
  jersey: number | null;
  position: string | null;
  minutes: number | null;
  points: number | null;
  free_throws_made: number | null;
  free_throws_attempted: number | null;
  two_pointers_made: number | null;
  two_pointers_attempted: number | null;
  three_pointers_made: number | null;
  three_pointers_attempted: number | null;
  rebounds: number | null;
  assists: number | null;
  steals: number | null;
  fouls: number | null;
  plus_minus: number | null;
};

type EqualPlayRow = {
  equal_play_minutes: number | null;
};

type GamePeriodInfoRow = {
  current_period: number | null;
  period_count: number | null;
  period_length_min: number | null;
  label: string | null;
};

export async function getGameStatEntryData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  gameId: string
): Promise<GameStatEntryData> {
  const [gameDetail, equalPlayResult, rowsResult] = await Promise.all([
    getGameDetailData(userId, teamId, gameId),
    query<EqualPlayRow>(
      `
      select nullif(l.rules->>'equal_play_minutes', '')::integer as equal_play_minutes
      from teams t
      left join leagues l on l.id = t.league_id
      where t.id = $1
      `,
      [teamId]
    ),
    query<GameStatEntrySqlRow>(
      `
      select
        p.id as player_id,
        p.name as player_name,
        p.jersey,
        p.position,
        pgs.minutes,
        pgs.points,
        pgs.free_throws_made,
        pgs.free_throws_attempted,
        pgs.two_pointers_made,
        pgs.two_pointers_attempted,
        pgs.three_pointers_made,
        pgs.three_pointers_attempted,
        pgs.rebounds,
        pgs.assists,
        pgs.steals,
        pgs.fouls,
        pgs.plus_minus
      from players p
      left join player_game_stats pgs
        on pgs.player_id = p.id
       and pgs.game_id = $2
      where p.team_id = $1
        and (
          p.roster_status = 'active'
          or pgs.player_id is not null
        )
      order by p.jersey nulls last, p.name
      `,
      [teamId, gameId]
    )
  ]);

  return {
    dashboard: gameDetail.dashboard,
    game: gameDetail.game,
    equalPlayMinutes: equalPlayResult.rows[0]?.equal_play_minutes ?? null,
    rows: rowsResult.rows.map((row) => ({
      playerId: row.player_id,
      playerName: row.player_name,
      jersey: row.jersey,
      position: row.position,
      minutes: row.minutes ?? 0,
      points: row.points ?? 0,
      freeThrowsMade: row.free_throws_made ?? 0,
      freeThrowsAttempted: row.free_throws_attempted ?? 0,
      twoPointersMade: row.two_pointers_made ?? 0,
      twoPointersAttempted: row.two_pointers_attempted ?? 0,
      threePointersMade: row.three_pointers_made ?? 0,
      threePointersAttempted: row.three_pointers_attempted ?? 0,
      rebounds: row.rebounds ?? 0,
      assists: row.assists ?? 0,
      steals: row.steals ?? 0,
      fouls: row.fouls ?? 0,
      plusMinus: row.plus_minus
    }))
  };
}

type StatCapturePlayerRow = {
  team_id: string;
  player_id: string;
  player_name: string;
  jersey: number | null;
  position: string | null;
  live_seconds: string;
  on_court: boolean;
  points: string;
  free_throws_made: string;
  free_throws_attempted: string;
  two_pointers_made: string;
  two_pointers_attempted: string;
  three_pointers_made: string;
  three_pointers_attempted: string;
  rebounds: string;
  assists: string;
  steals: string;
  turnovers: string;
  fouls: string;
};

type RecentStatEventRow = {
  id: string;
  event_type: string;
  value: number;
  occurred_at: string;
  period_number: number | null;
  player_name: string | null;
  team_id: string;
};

type ScoreRow = {
  team_id: string;
  team_score: string;
  event_count: string;
};

export async function getGameStatCaptureData(
  userId: string = MOCK_USER_IDS.coach,
  teamId: string,
  gameId: string,
  teamAccessRoles = coachTeamAccessRoles
): Promise<GameStatCaptureData> {
  const [
    gameDetail,
    equalPlayResult,
    periodInfoResult,
    playersResult,
    scoreResult,
    recentResult
  ] = await Promise.all([
    getGameDetailData(userId, teamId, gameId, teamAccessRoles),
    query<EqualPlayRow>(
      `
      select nullif(l.rules->>'equal_play_minutes', '')::integer as equal_play_minutes
      from teams t
      left join leagues l on l.id = t.league_id
      where t.id = $1
      `,
      [teamId]
    ),
    query<GamePeriodInfoRow>(
      `
      select
        coalesce(gss.current_period, 1) as current_period,
        coalesce(
          nullif(l.rules->>'quarters', '')::integer,
          nullif(l.rules->>'halves', '')::integer,
          4
        ) as period_count,
        coalesce(
          nullif(l.rules->>'quarter_length_min', '')::integer,
          nullif(l.rules->>'half_length_min', '')::integer
        ) as period_length_min,
        case
          when l.rules ? 'halves' then 'Half'
          else 'Q'
        end as label
      from games g
      join teams t on t.id = g.team_id
      left join leagues l on l.id = t.league_id
      left join game_stat_sessions gss
        on gss.game_id = g.id
       and gss.team_id = g.team_id
      where g.id = $2
        and g.team_id = $1
      `,
      [teamId, gameId]
    ),
    query<StatCapturePlayerRow>(
      `
      with active_events as (
        select event.*
        from stat_events event
        join games game on game.id = event.game_id
        where event.game_id = $2
          and event.team_id in (game.team_id, game.opponent_team_id)
          and undone_at is null
      ),
      court_stints as (
        select
          e.player_id,
          extract(epoch from coalesce(
            (
              select min(out_event.occurred_at)
              from active_events out_event
              where out_event.player_id = e.player_id
                and out_event.event_type = 'player_out'
                and out_event.occurred_at > e.occurred_at
            ),
            now()
          ) - e.occurred_at) as seconds
        from active_events e
        where e.event_type = 'player_in'
      ),
      court_totals as (
        select player_id, sum(greatest(seconds, 0))::text as live_seconds
        from court_stints
        group by player_id
      ),
      latest_court_events as (
        select distinct on (player_id)
          player_id,
          event_type
        from active_events
        where event_type in ('player_in', 'player_out')
        order by player_id, occurred_at desc, id desc
      )
      select
        p.team_id,
        p.id as player_id,
        p.name as player_name,
        p.jersey,
        p.position,
        coalesce(ct.live_seconds, '0') as live_seconds,
        coalesce(lce.event_type = 'player_in', false) as on_court,
        coalesce(sum(case
          when e.event_type = 'point_1' then 1
          when e.event_type = 'point_2' then 2
          when e.event_type = 'point_3' then 3
          when e.event_type = 'free_throw_made' then 1
          else 0
        end), 0)::text as points,
        count(e.id) filter (where e.event_type = 'free_throw_made')::text as free_throws_made,
        count(e.id) filter (where e.event_type in ('free_throw_made', 'free_throw_missed'))::text as free_throws_attempted,
        count(e.id) filter (where e.event_type = 'point_2')::text as two_pointers_made,
        count(e.id) filter (where e.event_type in ('point_2', 'point_2_missed'))::text as two_pointers_attempted,
        count(e.id) filter (where e.event_type = 'point_3')::text as three_pointers_made,
        count(e.id) filter (where e.event_type in ('point_3', 'point_3_missed'))::text as three_pointers_attempted,
        count(e.id) filter (where e.event_type = 'rebound')::text as rebounds,
        count(e.id) filter (where e.event_type = 'assist')::text as assists,
        count(e.id) filter (where e.event_type = 'steal')::text as steals,
        count(e.id) filter (where e.event_type = 'turnover')::text as turnovers,
        count(e.id) filter (where e.event_type = 'foul')::text as fouls
      from players p
      left join active_events e on e.player_id = p.id
      left join court_totals ct on ct.player_id = p.id
      left join latest_court_events lce on lce.player_id = p.id
      where p.team_id in (
          select game.team_id
          from games game
          where game.id = $2
            and game.team_id = $1
          union
          select game.opponent_team_id
          from games game
          where game.id = $2
            and game.team_id = $1
            and game.opponent_team_id is not null
        )
        and (
          p.roster_status = 'active'
          or exists (
            select 1
            from active_events player_events
            where player_events.player_id = p.id
          )
        )
      group by p.id, p.team_id, ct.live_seconds, lce.event_type
      order by p.team_id, p.jersey nulls last, p.name
      `,
      [teamId, gameId]
    ),
    query<ScoreRow>(
      `
      select
        event.team_id,
        coalesce(sum(case
          when event.event_type = 'point_1' then 1
          when event.event_type = 'point_2' then 2
          when event.event_type = 'point_3' then 3
          when event.event_type = 'free_throw_made' then 1
          else 0
        end), 0)::text as team_score,
        count(*)::text as event_count
      from stat_events event
      join games game on game.id = event.game_id
      where event.game_id = $1
        and game.team_id = $2
        and event.team_id in (game.team_id, game.opponent_team_id)
        and event.undone_at is null
      group by event.team_id
      `,
      [gameId, teamId]
    ),
    query<RecentStatEventRow>(
      `
      select
        e.id::text,
        e.event_type,
        e.value,
        e.occurred_at::text,
        e.period_number,
        p.name as player_name,
        e.team_id
      from stat_events e
      join games game on game.id = e.game_id
      left join players p on p.id = e.player_id
      where e.game_id = $1
        and e.team_id in (game.team_id, game.opponent_team_id)
        and game.team_id = $2
        and e.undone_at is null
      order by e.occurred_at desc, e.id desc
      limit 12
      `,
      [gameId, teamId]
    )
  ]);

  const homeScore = scoreResult.rows.find((score) => score.team_id === teamId);
  const awayTeamId = gameDetail.game?.opponentTeamId ?? null;
  const awayScore = awayTeamId
    ? scoreResult.rows.find((score) => score.team_id === awayTeamId)
    : null;
  const periodInfoRow = periodInfoResult.rows[0];
  const periodCount = Math.max(1, periodInfoRow?.period_count ?? 4);
  const currentPeriod = Math.min(Math.max(periodInfoRow?.current_period ?? 1, 1), periodCount);

  return {
    dashboard: gameDetail.dashboard,
    game: gameDetail.game,
    equalPlayMinutes: equalPlayResult.rows[0]?.equal_play_minutes ?? null,
    periodInfo: {
      currentPeriod,
      periodCount,
      periodLengthMin: periodInfoRow?.period_length_min ?? null,
      label: periodInfoRow?.label ?? "Q"
    },
    teamScore:
      Number(homeScore?.event_count ?? 0) > 0
        ? Number(homeScore?.team_score ?? 0)
        : gameDetail.game?.ourScore ?? 0,
    opponentScore:
      Number(awayScore?.event_count ?? 0) > 0
        ? Number(awayScore?.team_score ?? 0)
        : gameDetail.game?.opponentScore ?? 0,
    players: playersResult.rows.filter((row) => row.team_id === teamId).map((row) => ({
      playerId: row.player_id,
      playerName: row.player_name,
      jersey: row.jersey,
      position: row.position,
      liveSeconds: Math.round(Number(row.live_seconds)),
      onCourt: row.on_court,
      points: Number(row.points),
      freeThrowsMade: Number(row.free_throws_made),
      freeThrowsAttempted: Number(row.free_throws_attempted),
      twoPointersMade: Number(row.two_pointers_made),
      twoPointersAttempted: Number(row.two_pointers_attempted),
      threePointersMade: Number(row.three_pointers_made),
      threePointersAttempted: Number(row.three_pointers_attempted),
      rebounds: Number(row.rebounds),
      assists: Number(row.assists),
      steals: Number(row.steals),
      turnovers: Number(row.turnovers),
      fouls: Number(row.fouls)
    })),
    awayPlayers: playersResult.rows
      .filter((row) => row.team_id === awayTeamId)
      .map((row) => ({
        playerId: row.player_id,
        playerName: row.player_name,
        jersey: row.jersey,
        position: row.position,
        liveSeconds: Math.round(Number(row.live_seconds)),
        onCourt: row.on_court,
        points: Number(row.points),
        freeThrowsMade: Number(row.free_throws_made),
        freeThrowsAttempted: Number(row.free_throws_attempted),
        twoPointersMade: Number(row.two_pointers_made),
        twoPointersAttempted: Number(row.two_pointers_attempted),
        threePointersMade: Number(row.three_pointers_made),
        threePointersAttempted: Number(row.three_pointers_attempted),
        rebounds: Number(row.rebounds),
        assists: Number(row.assists),
        steals: Number(row.steals),
        turnovers: Number(row.turnovers),
        fouls: Number(row.fouls)
      })),
    recentEvents: recentResult.rows.map((row) => ({
      id: Number(row.id),
      eventType: row.event_type,
      value: row.value,
      occurredAt: row.occurred_at,
      periodNumber: row.period_number,
      playerName: row.player_name
    })),
    correctionRequests: gameDetail.correctionRequests
  };
}

export async function getGameLiveSpectatorData(
  userId: string = MOCK_USER_IDS.spectator,
  teamId: string,
  gameId: string
): Promise<GameStatCaptureData> {
  return getGameStatCaptureData(userId, teamId, gameId, spectatorTeamAccessRoles);
}

export async function getGameScorekeeperCaptureData(
  userId: string = MOCK_USER_IDS.scorekeeper,
  teamId: string,
  gameId: string
): Promise<GameStatCaptureData> {
  const accessResult = await query<{ id: string }>(
    `
    select g.id
    from games g
    where g.id = $2
      and g.team_id = $1
      and exists (
        select 1
        from memberships m
        where m.user_id = $3
          and m.scope_type = 'game'
          and m.scope_id = g.id
          and m.role = 'game_scorekeeper'
        union all
        select 1
        from game_stat_sessions gss
        where gss.game_id = g.id
          and gss.team_id = g.team_id
          and gss.scorekeeper_user_id = $3
      )
    `,
    [teamId, gameId, userId]
  );

  if (!accessResult.rows[0]) {
    const dashboard = await getDashboardData(userId, teamId, ["game_scorekeeper"]);

    return {
      dashboard,
      game: null,
      teamScore: 0,
      opponentScore: 0,
      equalPlayMinutes: null,
      periodInfo: {
        currentPeriod: 1,
        periodCount: 4,
        periodLengthMin: null,
        label: "Q"
      },
      players: [],
      awayPlayers: [],
      recentEvents: [],
      correctionRequests: []
    };
  }

  return getGameStatCaptureData(userId, teamId, gameId, ["game_scorekeeper"]);
}

export async function getSimpleScoreboardData(
  userId: string = MOCK_USER_IDS.scorekeeper,
  teamId: string,
  gameId: string
): Promise<SimpleScoreboardData> {
  const data = await getGameScorekeeperCaptureData(userId, teamId, gameId);

  if (!data.game) {
    return {
      ...data,
      canUndoScore: false,
      scoreboardEvents: []
    };
  }

  const [events, undoable] = await Promise.all([
    query<{
      id: number;
      side: "home" | "away";
      delta: number;
      period_number: number;
      previous_home_score: number;
      previous_away_score: number;
      new_home_score: number;
      new_away_score: number;
      created_at: string;
    }>(
      `
      select
        id,
        side,
        delta,
        period_number,
        previous_home_score,
        previous_away_score,
        new_home_score,
        new_away_score,
        created_at::text
      from simple_scoreboard_events
      where game_id = $1
        and team_id = $2
      order by created_at desc, id desc
      limit 12
      `,
      [gameId, teamId]
    ),
    query<{ available: boolean }>(
      `
      select exists (
        select 1
        from simple_scoreboard_events event
        where event.game_id = $1
          and event.team_id = $2
          and event.undoes_event_id is null
          and not exists (
            select 1
            from simple_scoreboard_events undo_event
            where undo_event.undoes_event_id = event.id
          )
      ) as available
      `,
      [gameId, teamId]
    )
  ]);

  return {
    ...data,
    canUndoScore: undoable.rows[0]?.available ?? false,
    teamScore: data.game.ourScore ?? 0,
    opponentScore: data.game.opponentScore ?? 0,
    scoreboardEvents: events.rows.map((event) => ({
      id: event.id,
      side: event.side,
      delta: event.delta,
      periodNumber: event.period_number,
      previousHomeScore: event.previous_home_score,
      previousAwayScore: event.previous_away_score,
      newHomeScore: event.new_home_score,
      newAwayScore: event.new_away_score,
      createdAt: event.created_at
    }))
  };
}
