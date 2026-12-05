import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn, signUp, verifySignupOtp } from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { OtpInput } from "@/components/otp-input";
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
    ? `Enter the code sent to ${pendingSignupEmail}.`
    : isSignup
      ? "Create an account to keep your journal and check-ins private."
      : "Sign in to return to your private space.";

  return (
    <div className="page-shell max-w-xl py-8 sm:py-14">
      <section className="auth-scene relative isolate overflow-hidden rounded-[2rem] px-5 py-9 sm:px-10 sm:py-12">
        <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/35 blur-3xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-[#d8b8b8]/25 blur-3xl" />
        <div className="relative z-10">
      <p className="eyebrow">Account access</p>
      <h1 className="mt-3 text-pretty font-serif text-4xl tracking-[-.045em] sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-xl leading-7 text-muted">{description}</p>
      {!isSupabaseConfigured() ? (
        <div className="mt-10"><SetupNotice feature="Account access" /></div>
      ) : (
        <>
          {isLocalSite && <p role="note" className="mt-6 rounded-2xl border border-white/80 bg-white/55 p-4 text-sm leading-6 backdrop-blur-md">You’re using the local development site. To create an account on the live site, use <a className="soft-link auth-link" href="https://heartspace-nu.vercel.app/auth">heartspace-nu.vercel.app</a>.</p>}
          {params.error && <p role="alert" className="mt-6 rounded-2xl border border-[#d9b4ae]/80 bg-[#f7ece9]/85 p-4 text-sm leading-6">{errorMessages[params.error] ?? "Something went wrong. Please try again."}</p>}
          {params.confirmed && <p role="status" className="mt-6 rounded-2xl border border-white/80 bg-white/60 p-4 text-sm leading-6 backdrop-blur-md">Your email is confirmed. Sign in to continue.</p>}
          {params.updated && <p role="status" className="mt-6 rounded-2xl border border-white/80 bg-white/60 p-4 text-sm leading-6 backdrop-blur-md">Your password has been updated. Sign in with your new password.</p>}
          {params.deleted && <p role="status" className="mt-6 rounded-2xl border border-white/80 bg-white/60 p-4 text-sm leading-6 backdrop-blur-md">Your account and associated data have been deleted.</p>}

          <div className="auth-glass-card mt-8 rounded-[1.5rem] p-5 sm:p-8">
            {isSignupOtp ? (
              <>
                <form action={verifySignupOtp} className="grid gap-4">
                  <input type="hidden" name="next" value={next} />
                  <label className="grid gap-1.5 text-sm">
                    Email code
                    <OtpInput />
                  </label>
                  <p className="text-center text-xs leading-5 text-muted">Enter the code from your latest email. You can paste the full code.</p>
                  <button className="auth-button mt-1 w-full">Confirm email</button>
                </form>
                <p className="mt-5 text-sm leading-6 text-muted">Check your inbox and spam folder. After confirmation, you’ll return here to sign in.</p>
                <Link className="soft-link auth-link mt-4 inline-block text-sm" href={signInHref}>Back to sign in</Link>
              </>
            ) : isSignup ? (
              <>
                <form action={signUp} className="grid gap-4">
                  <input type="hidden" name="next" value={next} />
                  <label className="grid gap-1.5 text-sm">Email<input className="auth-input" type="email" name="email" autoComplete="email" spellCheck={false} required maxLength={254} /></label>
                  <label className="grid gap-1.5 text-sm">Password<input className="auth-input" type="password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
                  <p className="text-xs leading-5 text-muted">Use at least 8 characters. Your email is never shown with anonymous community posts.</p>
                  <button className="auth-button mt-1 w-full">Create account</button>
                </form>
                <p className="mt-5 text-sm text-muted">Already have an account? <Link className="soft-link auth-link" href={signInHref}>Sign in</Link></p>
              </>
            ) : (
              <>
                <form action={signIn} className="grid gap-4">
                  <input type="hidden" name="next" value={next} />
                  <label className="grid gap-1.5 text-sm">Email<input className="auth-input" type="email" name="email" autoComplete="email" spellCheck={false} required maxLength={254} /></label>
                  <label className="grid gap-1.5 text-sm">Password<input className="auth-input" type="password" name="password" autoComplete="current-password" minLength={8} maxLength={128} required /></label>
                  <Link className="soft-link auth-link w-fit text-sm" href={recoverHref}>Forgot your password?</Link>
                  <button className="auth-button mt-1 w-full">Sign in</button>
                </form>
                <p className="mt-5 text-sm text-muted">New to Heartspace? <Link className="soft-link auth-link" href={signupHref}>Create an account</Link></p>
              </>
            )}
          </div>
        </>
      )}
      <p className="mt-8 text-xs leading-5 text-muted">Heartspace is not a replacement for professional mental health care. Read our <Link className="soft-link auth-link" href="/safety">safety information</Link>.</p>
        </div>
      </section>
    </div>
  );
}
