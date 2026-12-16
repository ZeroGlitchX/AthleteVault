import { query } from "@/lib/db";

export type UsageEventInput = {
  teamId: string;
  userId: string;
  featureKey: string;
  eventType: string;
  provider?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
  estimatedCostMicros?: number;
  status?: "succeeded" | "failed" | "fallback";
  fallbackReason?: string;
  metadata?: Record<string, unknown>;
};

export async function recordTeamUsageEvent(event: UsageEventInput) {
  try {
    await query(
      `
      insert into usage_events (
        organization_id,
        team_id,
        user_id,
        feature_key,
        event_type,
        provider,
        model,
        input_tokens,
        output_tokens,
        latency_ms,
        estimated_cost_micros,
        status,
        fallback_reason,
        metadata
      )
      select
        team.organization_id,
        team.id,
        $2,
        $3,
        $4,
        $5,
        $6,
        $7,
        $8,
        $9,
        $10,
        $11,
        $12,
        $13::jsonb
      from teams team
      where team.id = $1
      `,
      [
        event.teamId,
        event.userId,
        event.featureKey,
        event.eventType,
        event.provider ?? null,
        event.model ?? null,
        event.inputTokens ?? null,
        event.outputTokens ?? null,
        event.latencyMs ?? null,
        event.estimatedCostMicros ?? null,
        event.status ?? "succeeded",
        event.fallbackReason ?? null,
        JSON.stringify(event.metadata ?? {})
      ]
    );
  } catch (error) {
    console.error("Unable to record usage event", error);
  }
}
