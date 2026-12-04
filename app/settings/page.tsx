import Link from "next/link";
import { redirect } from "next/navigation";
import { deleteAccount, signOut } from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  if (!isSupabaseConfigured()) {
    return <div className="page-shell max-w-2xl py-16"><SetupNotice feature="Account settings" /></div>;
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  return (
    <div className="page-shell max-w-2xl py-14 sm:py-20">
      <p className="eyebrow">Your account</p>
      <h1 className="mt-3 font-serif text-4xl">Settings & privacy</h1>
      <section className="mt-8 border-y border-[#e5d9d1] py-6">
        <h2 className="font-serif text-xl">Sign-in email</h2>
        <p className="mt-2 text-sm text-muted">{user.email}</p>
      </section>
      <section className="border-b border-[#e5d9d1] py-6">
        <h2 className="font-serif text-xl">Your data</h2>
        <p className="mt-2 text-sm leading-6 text-muted">Your journal and check-ins are private to your account. You can export your stored entries, check-ins, community posts, comments, reports, and settings. Account deletion permanently removes your account and its associated data.</p>
        <Link href="/privacy" className="soft-link mt-3 inline-block text-sm">Read the privacy details</Link>
      </section>
      {params.error && <p role="alert" className="mt-6 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">
        {params.error === "confirm" ? "Type the confirmation phrase exactly as shown to delete your account." : params.error === "delete-unavailable" ? "Account deletion needs the server-only Supabase service key. Your account has not been deleted." : "That account action couldn’t be completed."}
      </p>}
      <a href="/api/account/export" className="mt-7 inline-block rounded-full border border-[#c9aaa5] px-5 py-3 text-sm hover:bg-white">Download my data</a>
      <form action={signOut} className="mt-4"><button className="rounded-full border border-[#c9aaa5] px-5 py-3 text-sm hover:bg-white">Sign out</button></form>
      <section className="mt-10 border-t border-[#e5d9d1] pt-7">
        <h2 className="font-serif text-xl text-[#82474a]">Delete your account</h2>
        <p className="mt-2 text-sm leading-6 text-muted">This is permanent. Your account and private data will be removed. This cannot be undone.</p>
        <form action={deleteAccount} className="mt-4 flex flex-col items-start gap-3">
          <label className="grid gap-1.5 text-sm">Type <span className="font-medium">delete my account</span> to confirm<input name="confirmation" autoComplete="off" className="w-full max-w-sm border border-[#ded2ca] bg-white px-3 py-2.5" required /></label>
          <button className="border border-[#b77773] px-4 py-2.5 text-sm text-[#82474a] hover:bg-[#fbf1ed]">Permanently delete account</button>
        </form>
      </section>
    </div>
  );
}
