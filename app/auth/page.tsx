import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn, signUp, verifySignupOtp } from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { getSafeAuthDestination } from "@/lib/auth-destination";
import { getPendingEmailOtp } from "@/lib/auth-otp";
import { isSupabaseConfigured } from "@/lib/supabase/server";

const errorMessages: Record<string, string> = {
  invalid: "Check your email and password. Passwords must be at least 8 characters.",
  credentials: "We couldn’t sign you in. Check your email and password. If you haven’t confirmed your email, check your inbox; if you forgot your password, use password recovery.",
  "rate-limit": "Too many attempts were made. Please wait a little while before trying again.",
  signup: "We couldn’t create your account. If an account may already exist, try signing in or recovering its password.",
  "email-provider": "Supabase isn’t authorized to send to this address. Check the custom SMTP sender and its verification in Supabase Auth settings.",
  "email-disabled": "Email signups are disabled in Supabase Auth. The project owner needs to enable the email provider.",
  "email-send": "Supabase couldn’t deliver the confirmation code. Check the SMTP host, port, credentials, and sender in Supabase Auth settings. Check Auth → Users before retrying.",
  "existing-account": "An account with this email may already exist. Try signing in or recovering its password.",
  "signup-disabled": "New account creation is disabled in Supabase Auth. The project owner needs to enable signups.",
  "weak-password": "Choose a stronger password with at least 8 characters.",
  "otp-invalid": "That code is invalid or expired. Check your latest email and try again.",
  "otp-expired": "This verification step expired. Start creating your account again to request a new code.",
  signout: "We couldn’t sign you out. Please try again.",
  setup: "Account access is not configured yet.",
  verify: "That confirmation link is invalid or has expired. Please contact support for help.",
  delete: "We couldn’t delete your account. Please contact support if the problem continues.",
};

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    mode?: string;
    otp?: string;
    confirmed?: string;
    deleted?: string;
    updated?: string;
    next?: string;
  }>;
}) {
  const params = await searchParams;
  const next = getSafeAuthDestination(params.next);
  const isSignupOtp = params.otp === "signup";
  const isSignup = params.mode === "signup" && !isSignupOtp;
  const pendingSignupEmail = isSignupOtp ? await getPendingEmailOtp("signup") : null;
  const nextQuery = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  const nextSuffix = next === "/" ? "" : `&next=${encodeURIComponent(next)}`;
  const signupHref = `/auth?mode=signup${nextSuffix}`;
  const signInHref = `/auth${nextQuery}`;
  const recoverHref = `/auth/recover${nextQuery}`;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const siteHostname = new URL(siteUrl).hostname;
  const isLocalSite = !process.env.VERCEL_ENV && ["localhost", "127.0.0.1", "[::1]", "::1"].includes(siteHostname);

  if (isSignupOtp && !pendingSignupEmail) {
    redirect(`/auth?mode=signup&error=otp-expired${nextSuffix}`);
  }

  const title = isSignupOtp ? "Check your email" : isSignup ? "Create your account" : "Welcome back.";
  const description = isSignupOtp
    ? `Enter the 6-digit code sent to ${pendingSignupEmail}.`
    : isSignup
      ? "Create an account to keep your journal and check-ins private."
      : "Sign in to return to your private space.";

  return (
    <div className="page-shell max-w-xl py-16 sm:py-24">
      <p className="eyebrow">Account access</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-xl leading-7 text-muted">{description}</p>
      {!isSupabaseConfigured() ? (
        <div className="mt-10"><SetupNotice feature="Account access" /></div>
      ) : (
        <>
          {isLocalSite && <p role="note" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm leading-6">You’re using the local development site. To create an account on the live site, use <a className="soft-link" href="https://heartspace-nu.vercel.app/auth">heartspace-nu.vercel.app</a>.</p>}
          {params.error && <p role="alert" className="mt-6 border border-[#d9b4ae] bg-[#f7ece9] p-4 text-sm">{errorMessages[params.error] ?? "Something went wrong. Please try again."}</p>}
          {params.confirmed && <p role="status" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm">Your email is confirmed. Sign in to continue.</p>}
          {params.updated && <p role="status" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm">Your password has been updated. Sign in with your new password.</p>}
          {params.deleted && <p role="status" className="mt-6 border border-[#d9d4c8] bg-white p-4 text-sm">Your account and associated data have been deleted.</p>}

          <div className="mt-8 border border-[#e5d9d1] bg-white p-6 sm:p-8">
            {isSignupOtp ? (
              <>
                <form action={verifySignupOtp} className="grid gap-4">
                  <input type="hidden" name="next" value={next} />
                  <label className="grid gap-1.5 text-sm">
                    6-digit email code
                    <input className="border border-[#ded2ca] bg-white px-3 py-3 tracking-[.2em]" type="text" name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} autoFocus required />
                  </label>
                  <button className="mt-1 w-full rounded-full bg-rose px-5 py-3 text-sm text-white hover:bg-[#8f4e57]">Confirm email</button>
                </form>
                <p className="mt-5 text-sm leading-6 text-muted">Check your inbox and spam folder. After confirmation, you’ll return here to sign in.</p>
                <Link className="soft-link mt-4 inline-block text-sm" href={signInHref}>Back to sign in</Link>
              </>
            ) : isSignup ? (
              <>
                <form action={signUp} className="grid gap-4">
                  <input type="hidden" name="next" value={next} />
                  <label className="grid gap-1.5 text-sm">Email<input className="border border-[#ded2ca] bg-white px-3 py-3" type="email" name="email" autoComplete="email" required maxLength={254} /></label>
                  <label className="grid gap-1.5 text-sm">Password<input className="border border-[#ded2ca] bg-white px-3 py-3" type="password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
                  <p className="text-xs leading-5 text-muted">Use at least 8 characters. Your email is never shown with anonymous community posts.</p>
                  <button className="mt-1 w-full rounded-full bg-rose px-5 py-3 text-sm text-white hover:bg-[#8f4e57]">Create account</button>
                </form>
                <p className="mt-5 text-sm text-muted">Already have an account? <Link className="soft-link" href={signInHref}>Sign in</Link></p>
              </>
            ) : (
              <>
                <form action={signIn} className="grid gap-4">
                  <input type="hidden" name="next" value={next} />
                  <label className="grid gap-1.5 text-sm">Email<input className="border border-[#ded2ca] bg-white px-3 py-3" type="email" name="email" autoComplete="email" required maxLength={254} /></label>
                  <label className="grid gap-1.5 text-sm">Password<input className="border border-[#ded2ca] bg-white px-3 py-3" type="password" name="password" autoComplete="current-password" minLength={8} maxLength={128} required /></label>
                  <Link className="soft-link w-fit text-sm" href={recoverHref}>Forgot your password?</Link>
                  <button className="mt-1 w-full rounded-full bg-rose px-5 py-3 text-sm text-white hover:bg-[#8f4e57]">Sign in</button>
                </form>
                <p className="mt-5 text-sm text-muted">New to Heartspace? <Link className="soft-link" href={signupHref}>Create an account</Link></p>
              </>
            )}
          </div>
        </>
      )}
      <p className="mt-8 text-xs leading-5 text-muted">Heartspace is not a replacement for professional mental health care. Read our <Link className="soft-link" href="/safety">safety information</Link>.</p>
    </div>
  );
}
