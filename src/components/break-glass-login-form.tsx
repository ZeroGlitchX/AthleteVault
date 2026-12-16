"use client";

import { useActionState, useState } from "react";
import {
  loginWithBreakGlass,
  type BreakGlassLoginState
} from "@/lib/actions/break-glass-auth";

const initialState: BreakGlassLoginState = {
  status: "idle",
  message: ""
};

export function BreakGlassLoginForm({ totpRequired }: { totpRequired: boolean }) {
  const [state, action, pending] = useActionState(loginWithBreakGlass, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={action} className="mt-5 grid gap-4">
      <label className="grid gap-1.5 text-sm font-black text-slate-700">
        Emergency username
        <input
          autoComplete="username"
          className="min-h-11 rounded-md border border-slate-300 px-3 font-bold outline-none focus:border-vault-red"
          name="username"
          required
        />
      </label>
      <label className="grid gap-1.5 text-sm font-black text-slate-700">
        Emergency password
        <input
          autoCapitalize="none"
          autoComplete="new-password"
          className="min-h-11 rounded-md border border-slate-300 px-3 font-bold outline-none focus:border-vault-red"
          name="password"
          required
          spellCheck={false}
          type={showPassword ? "text" : "password"}
        />
      </label>
      <label className="flex items-center gap-2 text-xs font-black text-slate-600">
        <input
          checked={showPassword}
          onChange={(event) => setShowPassword(event.target.checked)}
          type="checkbox"
        />
        Show emergency password
      </label>
      {totpRequired ? (
        <label className="grid gap-1.5 text-sm font-black text-slate-700">
          Authenticator code
          <input
            autoComplete="one-time-code"
            className="min-h-11 rounded-md border border-slate-300 px-3 font-bold tracking-[0.25em] outline-none focus:border-vault-red"
            inputMode="numeric"
            maxLength={6}
            name="totp"
            pattern="[0-9]{6}"
            required
          />
        </label>
      ) : null}
      {state.status === "error" ? (
        <div className="rounded-md border border-red-100 bg-red-50 p-3 text-sm font-black text-vault-red">
          {state.message}
        </div>
      ) : null}
      <button
        className="min-h-11 rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Verifying…" : "Open Emergency Console"}
      </button>
    </form>
  );
}
