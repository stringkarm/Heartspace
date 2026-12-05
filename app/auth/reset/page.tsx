import Link from "next/link";
import { updatePassword } from "@/app/actions";
import { getSafeAuthDestination } from "@/lib/auth-destination";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; verified?: string; next?: string }>;
}) {
  const params = await searchParams;
  const verified = params.verified === "1";
  const next = getSafeAuthDestination(params.next);
  const nextQuery = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return (
    <div className="page-shell max-w-xl py-8 sm:py-14">
      <section className="auth-scene relative isolate overflow-hidden rounded-[2rem] px-5 py-9 sm:px-10 sm:py-12">
        <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/35 blur-3xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-[#d8b8b8]/25 blur-3xl" />
        <div className="relative z-10">
      <p className="eyebrow">Account access</p>
      <h1 className="mt-3 text-pretty font-serif text-4xl tracking-[-.045em] sm:text-5xl">Choose a new password.</h1>
      <p className="mt-4 text-sm leading-6 text-muted">{verified ? "Your recovery code is verified. Choose a new password to finish." : "Verify the recovery code sent to your email before choosing a new password."}</p>
      {params.error && <p role="alert" className="mt-5 rounded-2xl border border-[#d9b4ae]/80 bg-[#f7ece9]/85 p-4 text-sm leading-6">{params.error === "invalid" ? "Use a password between 8 and 128 characters." : params.error === "setup" ? "Password updates are unavailable until Supabase is configured." : params.error === "signout" ? "Your password was changed, but we couldn’t sign you out. Please sign out before continuing." : "We couldn’t update your password. The recovery session may have expired; request a new code and try again."}</p>}
      {isSupabaseConfigured() && verified ? (
        <form action={updatePassword} className="auth-glass-card mt-7 grid gap-4 rounded-[1.5rem] p-5 sm:p-8">
          <input type="hidden" name="next" value={next} />
          <label className="grid gap-1.5 text-sm font-medium">New password<input className="auth-input" type="password" name="password" minLength={8} maxLength={128} required autoComplete="new-password" /></label>
          <button className="auth-button w-full">Save new password</button>
        </form>
      ) : !isSupabaseConfigured() ? <p className="auth-glass-card mt-7 rounded-2xl p-4 text-sm leading-6">Password recovery is unavailable until Supabase is configured.</p> : null}
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3">
        {!verified && <Link href={`/auth/recover${nextQuery}`} className="soft-link auth-link text-sm">Return to recovery</Link>}
        <Link href={`/auth${nextQuery}`} className="soft-link auth-link text-sm">Back to sign in</Link>
      </div>
        </div>
      </section>
    </div>
  );
}
