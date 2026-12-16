import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "./db.mjs";

const client = createClient();
const sessionIds = [];

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function createSession(userId) {
  const token = randomBytes(32).toString("base64url");
  const sessionId = `role_smoke_${randomUUID()}`;

  await client.query(
    `
    insert into auth_sessions (id, user_id, token_hash, expires_at)
    values ($1, $2, $3, now() + interval '5 minutes')
    `,
    [sessionId, userId, hashToken(token)]
  );
  sessionIds.push(sessionId);

  return { cookie: `athletevault_session=${token}` };
}

async function fetchPage(path, headers) {
  const response = await fetch(`http://127.0.0.1:3000${path}`, {
    headers,
    redirect: "manual"
  });

  return {
    body: await response.text(),
    status: response.status
  };
}

try {
  await client.connect();
  const priyaHeaders = await createSession("u_priya");
  const marcusHeaders = await createSession("u_marcus");
  const kyleHeaders = await createSession("u_kyle");

  const assistantCoach = await fetchPage("/teams/t_phoenix_10u", priyaHeaders);
  if (
    assistantCoach.status !== 200 ||
    !assistantCoach.body.includes("Coach View") ||
    assistantCoach.body.includes("Team Management")
  ) {
    throw new Error("Assistant-coach capability check failed.");
  }

  const assistantManagement = await fetchPage(
    "/teams/t_phoenix_10u/admin",
    priyaHeaders
  );
  if (
    assistantManagement.status !== 200 ||
    !assistantManagement.body.includes("Workspace Unavailable")
  ) {
    throw new Error("Assistant-coach management restriction failed.");
  }

  const headCoachManagement = await fetchPage(
    "/teams/t_phoenix_10u/admin",
    marcusHeaders
  );
  if (
    headCoachManagement.status !== 200 ||
    !headCoachManagement.body.includes("Team Management")
  ) {
    throw new Error("Head-coach management capability check failed.");
  }

  const leagueCoachView = await fetchPage("/teams/t_heat_5g", kyleHeaders);
  if (leagueCoachView.status !== 404) {
    throw new Error("League-only coaching restriction failed.");
  }

  const leagueManagement = await fetchPage("/teams/t_heat_5g/admin", kyleHeaders);
  if (
    leagueManagement.status !== 200 ||
    !leagueManagement.body.includes("Team Management") ||
    leagueManagement.body.includes("Coach View")
  ) {
    throw new Error("League-only management capability check failed.");
  }

  console.log(
    "Assistant, head-coach, and league-only capability smoke test passed."
  );
} finally {
  if (sessionIds.length) {
    await client.query("delete from auth_sessions where id = any($1::text[])", [
      sessionIds
    ]);
  }
  await client.end();
}
