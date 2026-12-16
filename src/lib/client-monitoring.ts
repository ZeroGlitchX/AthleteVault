export type ClientErrorSource =
  | "global_render"
  | "service_worker"
  | "client_runtime";

export function reportClientError({
  digest,
  source
}: {
  digest?: string;
  source: ClientErrorSource;
}) {
  const body = JSON.stringify({
    source,
    digest: sanitizeDigest(digest)
  });

  if (typeof navigator !== "undefined" && navigator.sendBeacon) {
    const sent = navigator.sendBeacon(
      "/api/monitoring/client-error",
      new Blob([body], { type: "application/json" })
    );

    if (sent) {
      return;
    }
  }

  fetch("/api/monitoring/client-error", {
    method: "POST",
    body,
    headers: {
      "content-type": "application/json"
    },
    keepalive: true
  }).catch(() => undefined);
}

function sanitizeDigest(value: string | undefined) {
  if (!value) {
    return null;
  }

  return value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 120) || null;
}
