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
    <div className="page-shell max-w-xl py-20">
      <p className="eyebrow">Account access</p>
      <h1 className="mt-3 font-serif text-4xl">Choose a new password.</h1>
      <p className="mt-4 text-sm leading-6 text-muted">{verified ? "Your recovery code is verified. Choose a new password to finish." : "Verify the recovery code sent to your email before choosing a new password."}</p>
      {params.error && <p role="alert" className="mt-5 border border-[#d9b4ae] bg-[#f7ece9] p-4 text-sm">{params.error === "invalid" ? "Use a password between 8 and 128 characters." : params.error === "setup" ? "Password updates are unavailable until Supabase is configured." : params.error === "signout" ? "Your password was changed, but we couldn’t sign you out. Please sign out before continuing." : "We couldn’t update your password. The recovery session may have expired; request a new code and try again."}</p>}
      {isSupabaseConfigured() && verified ? (
        <form action={updatePassword} className="mt-7 grid gap-4">
          <input type="hidden" name="next" value={next} />
          <label className="grid gap-1.5 text-sm">New password<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="password" name="password" minLength={8} maxLength={128} required autoComplete="new-password" /></label>
          <button className="w-fit rounded-full bg-rose px-5 py-3 text-sm text-white">Save new password</button>
        </form>
      ) : !isSupabaseConfigured() ? <p className="mt-7 border border-[#e8dcd4] bg-white p-4 text-sm">Password recovery is unavailable until Supabase is configured.</p> : null}
      {!verified && <Link href={`/auth/recover${nextQuery}`} className="soft-link mt-6 inline-block text-sm">Return to recovery</Link>}
      <Link href={`/auth${nextQuery}`} className="soft-link mt-6 inline-block text-sm">Back to sign in</Link>
    </div>
  );
}
