import Link from "next/link";
import { updatePassword } from "@/app/actions";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="page-shell max-w-xl py-20">
      <p className="eyebrow">Account access</p>
      <h1 className="mt-3 font-serif text-4xl">Choose a new password.</h1>
      <p className="mt-4 text-sm leading-6 text-muted">Open this page using the link in your password reset email.</p>
      {params.error && <p role="alert" className="mt-5 border border-[#d9b4ae] bg-[#f7ece9] p-4 text-sm">{params.error === "invalid" ? "Use a password between 8 and 128 characters." : params.error === "setup" ? "Password updates are unavailable until Supabase is configured." : "We couldn’t update your password. The reset link may have expired; request a new one and try again."}</p>}
      {isSupabaseConfigured() ? (
        <form action={updatePassword} className="mt-7 grid gap-4">
          <label className="grid gap-1.5 text-sm">New password<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="password" name="password" minLength={8} maxLength={128} required autoComplete="new-password" /></label>
          <button className="w-fit rounded-full bg-rose px-5 py-3 text-sm text-white">Update password</button>
        </form>
      ) : <p className="mt-7 border border-[#e8dcd4] bg-white p-4 text-sm">Password recovery is unavailable until Supabase is configured.</p>}
      <Link href="/auth" className="soft-link mt-6 inline-block text-sm">Back to sign in</Link>
    </div>
  );
}
