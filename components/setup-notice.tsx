import Link from "next/link";
import { Settings2 } from "lucide-react";

export function SetupNotice({ feature }: { feature: string }) {
  return (
    <div className="border border-[#e8dcd4] bg-white/70 p-6 sm:p-8">
      <span className="mb-4 grid h-10 w-10 place-items-center rounded-full bg-[#f4ece6] text-rose">
        <Settings2 size={18} />
      </span>
      <h2 className="font-serif text-2xl">This space is being prepared.</h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
        {feature} needs a secure connection to Heartspace&apos;s database. For local development, copy
        {" "}<code className="rounded bg-[#f4ece6] px-1.5 py-0.5">.env.example</code>
        {" "}to <code className="rounded bg-[#f4ece6] px-1.5 py-0.5">.env.local</code> and add your Supabase project URL and publishable key.
        For a hosted site, configure those variables in your hosting provider and redeploy. Nothing is being saved in this browser.
      </p>
      <p className="mt-3 max-w-xl text-xs leading-5 text-muted">Keep service-role and AI provider keys server-side. Never add them to client code or share them in chat.</p>
      <Link href="/privacy" className="soft-link mt-4 inline-block text-sm">How your privacy is protected</Link>
    </div>
  );
}
