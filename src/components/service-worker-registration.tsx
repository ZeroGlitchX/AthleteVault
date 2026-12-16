"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/client-monitoring";

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
      console.error("AthleteVault service worker registration failed", error);
      reportClientError({
        source: "service_worker",
        digest: error instanceof Error ? error.name : "registration"
      });
    });
  }, []);

  return null;
}
