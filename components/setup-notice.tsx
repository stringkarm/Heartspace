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
        {feature} needs a secure connection to Heartspace&apos;s database. Add the
        Supabase settings from <code className="rounded bg-[#f4ece6] px-1.5 py-0.5">.env.example</code>
        {" "}to enable sign-in and private data. Nothing is being saved in this browser.
      </p>
      <Link href="/privacy" className="soft-link mt-4 inline-block text-sm">How your privacy is protected</Link>
    </div>
  );
}
