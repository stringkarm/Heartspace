import Link from "next/link";
import { resendSignupConfirmation, signIn, signUp } from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getSafeAuthDestination } from "@/lib/auth-destination";

const errorMessages: Record<string, string> = {
  invalid: "Check your email and password. Passwords must be at least 8 characters.",
  credentials: "We couldn’t sign you in. Check your email and password. If you haven’t confirmed your email, use Resend confirmation; if you forgot your password, use the recovery link.",
  "rate-limit": "Too many attempts were made. Supabase is temporarily limiting requests. Please wait before trying again.",
  signup: "We couldn’t create your account. If you already signed up, sign in, reset your password, or request a fresh confirmation email below.",
  resend: "We couldn’t send another confirmation email. Check the address and try again later.",
  signout: "We couldn’t sign you out. Please try again.",
  setup: "Account access is not configured yet.",
  verify: "That confirmation link is invalid or has expired. Request a new one and try again.",
  delete: "We couldn’t delete your account. Please contact support if the problem continues.",
};

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string; resent?: string; deleted?: string; updated?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = getSafeAuthDestination(params.next);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const siteHostname = new URL(siteUrl).hostname;
  const isLocalSite = !process.env.VERCEL_ENV && ["localhost", "127.0.0.1", "[::1]", "::1"].includes(siteHostname);
  return (
    <div className="page-shell max-w-3xl py-16 sm:py-24">
      <p className="eyebrow">A private place, at your pace</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">Come as you are.</h1>
      <p className="mt-4 max-w-xl leading-7 text-muted">Create an account to keep your journal and check-ins private, and to take part in the community.</p>
      {!isSupabaseConfigured() ? (
        <div className="mt-10"><SetupNotice feature="Account access" /></div>
      ) : (
        <>
          {isLocalSite && <p role="note" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm leading-6">You’re using the local development site. Confirmation emails requested here open localhost on this computer only. To confirm an account for someone else, use the deployed site at <a className="soft-link" href="https://heartspace-nu.vercel.app/auth">heartspace-nu.vercel.app</a> and resend the confirmation there.</p>}
          {params.error && <p role="alert" className="mt-6 border border-[#d9b4ae] bg-[#f7ece9] p-4 text-sm">{errorMessages[params.error] ?? "Something went wrong. Please try again."}</p>}
          {params.created && <p role="status" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm">Your account was created. Check your inbox for a confirmation email before signing in. If you use Gmail, <a className="soft-link" href="https://mail.google.com/" target="_blank" rel="noopener noreferrer">open Gmail</a>. Check spam too, or request a fresh confirmation below.</p>}
          {params.resent && <p role="status" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm">If this address has an unconfirmed account, a new confirmation email was requested. Check your inbox and spam folder. If you use Gmail, <a className="soft-link" href="https://mail.google.com/" target="_blank" rel="noopener noreferrer">open Gmail</a>.</p>}
          {params.updated && <p role="status" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm">Your password has been updated.</p>}
          {params.deleted && <p role="status" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm">Your account and associated data have been deleted.</p>}
          <div className="mt-10 grid gap-8 border-t border-[#e5d9d1] pt-8 md:grid-cols-2">
            <form action={signIn} className="grid content-start gap-4">
              <input type="hidden" name="next" value={next} />
              <h2 className="font-serif text-2xl">Sign in</h2>
              <label className="grid gap-1.5 text-sm">Email<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="email" name="email" autoComplete="email" required maxLength={254} /></label>
              <label className="grid gap-1.5 text-sm">Password<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="password" name="password" autoComplete="current-password" required minLength={8} maxLength={128} /></label>
              <button className="mt-1 w-fit rounded-full bg-rose px-5 py-3 text-sm text-white hover:bg-[#8f4e57]">Sign in</button>
              <Link className="soft-link w-fit text-sm text-muted" href="/auth/recover">Forgot your password?</Link>
            </form>
            <form action={signUp} className="grid content-start gap-4 border-t border-[#e5d9d1] pt-7 md:border-l md:border-t-0 md:pl-8 md:pt-0">
              <input type="hidden" name="next" value={next} />
              <h2 className="font-serif text-2xl">Create an account</h2>
              <label className="grid gap-1.5 text-sm">Email<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="email" name="email" autoComplete="email" required maxLength={254} /></label>
              <label className="grid gap-1.5 text-sm">Password<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
              <p className="text-xs leading-5 text-muted">Use at least 8 characters. Your email is never shown with anonymous community posts.</p>
              <button className="mt-1 w-fit rounded-full border border-[#c9aaa5] px-5 py-3 text-sm hover:bg-white">Create account</button>
            </form>
          </div>
          <div id="resend-confirmation" className="mt-8 border-t border-[#e5d9d1] pt-7">
            <h2 className="font-serif text-2xl">Already signed up?</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted">If you haven’t confirmed your email yet, request a fresh confirmation link here instead of creating another account.</p>
            <form action={resendSignupConfirmation} className="mt-4 grid max-w-xl gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <input type="hidden" name="next" value={next} />
              <label className="grid gap-1.5 text-sm">Email<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="email" name="email" autoComplete="email" required maxLength={254} /></label>
              <button className="w-fit rounded-full border border-[#c9aaa5] px-5 py-3 text-sm hover:bg-white">Resend confirmation</button>
            </form>
          </div>
        </>
      )}
      <p className="mt-10 text-xs leading-5 text-muted">Heartspace is not a replacement for professional mental health care. Read our <Link className="soft-link" href="/safety">safety information</Link>.</p>
    </div>
  );
}
