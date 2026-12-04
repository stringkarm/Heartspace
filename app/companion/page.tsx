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
  let signedIn = false;
  if (configured) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    signedIn = Boolean(user);
    if (!signedIn) redirect("/auth?next=companion");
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
        {!configured ? <SetupNotice feature="The AI companion" /> : signedIn ? <CompanionChat initialMode={params.mode ?? "listen"} /> : null}
      </div>
      <p className="mt-6 text-xs leading-5 text-muted">
        If you may be in immediate danger, contact your local emergency services or someone you trust. Visit our <Link className="soft-link" href="/safety">safety page</Link> for more information.
      </p>
    </div>
  );
}
