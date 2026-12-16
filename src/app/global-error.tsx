"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/client-monitoring";

export default function GlobalError({
  error
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    reportClientError({
      source: "global_render",
      digest: error.digest
    });
  }, [error.digest]);

  return (
    <html lang="en">
      <body>
        <main className="grid min-h-screen place-items-center bg-[#eef2f7] px-6">
          <section className="w-full max-w-lg rounded-panel border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-xs font-black uppercase text-vault-red">
              AthleteVault
            </div>
            <h1 className="mt-3 text-3xl font-black">Something went wrong</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              The app hit an unexpected error while rendering. Refresh the page
              and try again.
            </p>
            {error.digest ? (
              <p className="mt-4 rounded-panel bg-slate-100 p-3 text-xs font-bold text-slate-500">
                Error digest: {error.digest}
              </p>
            ) : null}
          </section>
        </main>
      </body>
    </html>
  );
}
