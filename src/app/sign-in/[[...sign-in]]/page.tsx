import { redirect } from "next/navigation";
import { ClerkAuthPanel } from "@/components/clerk-auth-panel";
import { isClerkAuthEnabled } from "@/lib/auth-config";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams
}: {
  searchParams: Promise<{ redirect_url?: string }>;
}) {
  if (!isClerkAuthEnabled()) {
    redirect("/login");
  }
  const { redirect_url: requestedRedirect } = await searchParams;
  const redirectUrl = safeRedirect(requestedRedirect);

  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-10 text-vault-ink">
      <section className="mx-auto w-full max-w-md rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
        <ClerkAuthPanel
          mode="sign-in"
          redirectUrl={redirectUrl}
          routing="path"
        />
      </section>
    </main>
  );
}

function safeRedirect(value: string | undefined) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/login";
}
