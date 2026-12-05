import Link from "next/link";
import { redirect } from "next/navigation";
import { CompanionChat } from "@/components/companion-chat";
import { SetupNotice } from "@/components/setup-notice";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function CompanionPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();
  const aiBaseUrl = process.env.AI_BASE_URL?.trim();
  const localAiEndpointOnHost = Boolean(
    process.env.VERCEL_ENV &&
      aiBaseUrl &&
      /^https?:\/\/(?:localhost|127(?:\.\d{1,3}){3}|\[::1\]|0\.0\.0\.0)(?::|\/|$)/i.test(aiBaseUrl),
  );
  const aiConfigured = Boolean(process.env.AI_API_KEY?.trim() && process.env.AI_MODEL?.trim()) && !localAiEndpointOnHost;
  let signedIn = false;
  if (configured && aiConfigured) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    signedIn = Boolean(user);
    if (!signedIn) redirect("/auth?next=%2Fcompanion");
  }
  return (
    <div className="page-shell max-w-4xl py-14 sm:py-20">
      <p className="eyebrow">A thoughtful conversation</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">You can take your time.</h1>
      <p className="mt-4 max-w-2xl leading-7 text-muted">An AI companion can help you sort through what you&apos;re feeling. Choose what you need from the conversation, and change your mind at any point.</p>
      <div className="mt-8 border-l-2 border-[#c99a98] bg-[#f2e8e4] px-5 py-4 text-sm leading-6">
        <p className="font-medium">A gentle reminder</p>
        <p className="mt-1 text-muted">This AI is not a therapist or a substitute for professional care. It can make mistakes and doesn&apos;t know what another person is thinking.</p>
      </div>
      <div className="mt-8">
        {!configured ? <SetupNotice feature="The AI companion" /> : !aiConfigured ? (
          <div role="status" className="border border-[#e8dcd4] bg-white/70 p-6 sm:p-8">
            <p className="eyebrow">One last setup step</p>
            <h2 className="mt-2 font-serif text-2xl">{localAiEndpointOnHost ? "Your local AI endpoint isn’t reachable from the hosted site." : "The AI companion is ready to connect."}</h2>
            {process.env.VERCEL_ENV ? (
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                {localAiEndpointOnHost ? "Vercel cannot reach Ollama running on your computer through localhost. Use a hosted OpenAI-compatible AI provider instead." : "Add"}{" "}
                {!localAiEndpointOnHost && <><code className="rounded bg-[#f4ece6] px-1.5 py-0.5">AI_API_KEY</code> and <code className="rounded bg-[#f4ece6] px-1.5 py-0.5">AI_MODEL</code> to Vercel Project Settings → Environment Variables. Set <code className="rounded bg-[#f4ece6] px-1.5 py-0.5">AI_BASE_URL</code> too if your provider has a custom endpoint, then redeploy.</>}
              </p>
            ) : (
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                Add <code className="rounded bg-[#f4ece6] px-1.5 py-0.5">AI_API_KEY</code> and{" "}
                <code className="rounded bg-[#f4ece6] px-1.5 py-0.5">AI_MODEL</code> to your server environment or local{" "}
                <code className="rounded bg-[#f4ece6] px-1.5 py-0.5">.env.local</code> to enable real replies, then restart the app.
                The current integration uses an OpenAI-compatible Chat Completions API.
              </p>
            )}
            <p className="mt-3 text-xs leading-5 text-muted">Keep the AI key server-side. Do not paste it into chat or expose it in browser code.</p>
          </div>
        ) : signedIn ? <CompanionChat initialMode={params.mode ?? "listen"} /> : null}
      </div>
      <p className="mt-6 text-xs leading-5 text-muted">
        If you may be in immediate danger, contact your local emergency services or someone you trust. Visit our <Link className="soft-link" href="/safety">safety page</Link> for more information.
      </p>
    </div>
  );
}
