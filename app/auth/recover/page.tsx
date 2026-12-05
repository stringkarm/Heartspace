import Link from "next/link";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  clearPendingEmailOtp,
  clearRecoveryOtpVerified,
  getPendingEmailOtp,
  setPendingEmailOtp,
  setRecoveryOtpVerified,
} from "@/lib/auth-otp";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSafeAuthDestination } from "@/lib/auth-destination";
import { OtpInput } from "@/components/otp-input";

const emailOtpSchema = z.string().trim().regex(/^\d{6,8}$/);

const recoveryErrorMessages: Record<string, string> = {
  invalid: "Enter a valid email address and try again.",
  setup: "Password recovery is not configured yet.",
  "rate-limit": "Too many reset-email requests were made. Please wait before trying again, and check your inbox and spam folder.",
  "email-provider": "Supabase has not authorized its email service to send to this address. Enable custom SMTP in Supabase Auth and verify the sender address/domain with your email provider.",
  "email-disabled": "Email sign-in is disabled in Supabase Auth. The project owner needs to enable the email provider.",
  "email-send": "Supabase couldn’t deliver the recovery code. Check the SMTP host, port, credentials, and sender in Supabase Auth settings.",
  "otp-invalid": "That code is invalid or expired. Check it and try again, or start over to request a new code.",
  "otp-expired": "This recovery step expired. Enter your email again to request a new code.",
  "verify-required": "Verify the recovery code before choosing a new password.",
  send: "We couldn’t send that request. Check the email and try again.",
};

async function requestPasswordReset(formData: FormData) {
  "use server";
  const next = getSafeAuthDestination(formData.get("next"));
  const nextSuffix = next === "/" ? "" : `&next=${encodeURIComponent(next)}`;
  const email = z.string().trim().email().max(254).safeParse(formData.get("email"));
  if (!email.success) redirect(`/auth/recover?error=invalid${nextSuffix}`);
  if (!isSupabaseConfigured()) redirect(`/auth/recover?error=setup${nextSuffix}`);
  await clearRecoveryOtpVerified();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data);
  if (error) {
    console.error("Supabase password recovery request failed", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    const recoveryError = error.status === 429 || error.code === "over_email_send_rate_limit"
      ? "rate-limit"
      : error.code === "email_address_not_authorized"
        ? "email-provider"
        : error.code === "email_provider_disabled"
          ? "email-disabled"
          : error.status === 500 || error.status === 504 || error.code === "unexpected_failure"
            ? "email-send"
            : "send";
    redirect(`/auth/recover?error=${recoveryError}${nextSuffix}`);
  }
  await setPendingEmailOtp("recovery", email.data);
  redirect(`/auth/recover?otp=1${nextSuffix}`);
}

async function verifyRecoveryOtp(formData: FormData) {
  "use server";
  const next = getSafeAuthDestination(formData.get("next"));
  const nextSuffix = next === "/" ? "" : `&next=${encodeURIComponent(next)}`;
  if (!isSupabaseConfigured()) redirect(`/auth/recover?error=setup${nextSuffix}`);
  const token = emailOtpSchema.safeParse(formData.get("token"));
  const email = z.string().trim().email().max(254).safeParse(
    await getPendingEmailOtp("recovery"),
  );
  if (!token.success || !email.success) {
    redirect(`/auth/recover?otp=1&error=otp-invalid${nextSuffix}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.data,
    token: token.data,
    type: "recovery",
  });
  if (error) {
    console.error("Supabase recovery OTP verification failed", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    redirect(`/auth/recover?otp=1&error=otp-invalid${nextSuffix}`);
  }
  if (!data.user) redirect(`/auth/recover?otp=1&error=otp-invalid${nextSuffix}`);

  await clearPendingEmailOtp("recovery");
  await setRecoveryOtpVerified(data.user.id);
  redirect(`/auth/reset?verified=1${nextSuffix}`);
}

export default async function RecoverPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string; otp?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = getSafeAuthDestination(params.next);
  const nextQuery = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  const nextSuffix = next === "/" ? "" : `&next=${encodeURIComponent(next)}`;
  const pendingRecoveryEmail = params.otp ? await getPendingEmailOtp("recovery") : null;
  if (params.otp && !pendingRecoveryEmail) {
    redirect(`/auth/recover?error=otp-expired${nextSuffix}`);
  }

  return (
    <div className="page-shell max-w-xl py-8 sm:py-14">
      <section className="auth-scene relative isolate overflow-hidden rounded-[2rem] px-5 py-9 sm:px-10 sm:py-12">
        <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/35 blur-3xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-[#d8b8b8]/25 blur-3xl" />
        <div className="relative z-10">
      <p className="eyebrow">Account access</p>
      <h1 className="mt-3 font-serif text-4xl">{params.otp ? "Check your email." : "A way back in."}</h1>
      <p className="mt-4 text-sm leading-6 text-muted">{params.otp ? `Enter the recovery code sent to ${pendingRecoveryEmail}.` : "Enter your account email and we’ll send a password recovery code if it’s registered."}</p>
      {params.error && <p role="alert" className="mt-5 rounded-2xl border border-[#d9b4ae]/80 bg-[#f7ece9]/85 p-4 text-sm leading-6">{recoveryErrorMessages[params.error] ?? "We couldn’t send that request. Check the email and try again."}</p>}
      {params.sent && <p role="status" className="mt-5 rounded-2xl border border-white/80 bg-white/60 p-4 text-sm leading-6 backdrop-blur-md">If an account exists for that address, a recovery code is on its way.</p>}
      {isSupabaseConfigured() ? (
        params.otp ? (
          <div className="auth-glass-card mt-7 rounded-[1.5rem] p-5 sm:p-8">
            <form action={verifyRecoveryOtp} className="grid gap-5">
              <input type="hidden" name="next" value={next} />
              <label className="grid gap-3 text-sm font-medium">
                Email code
                <OtpInput />
              </label>
              <p className="text-center text-xs leading-5 text-muted">Enter the code from your latest email. You can paste the full code.</p>
              <button className="auth-button w-full">Verify code</button>
            </form>
            <p className="mt-5 text-sm leading-6 text-muted">Check your inbox and spam folder. If you need a new code, start over and request one again.</p>
            <Link href={`/auth/recover${nextQuery}`} className="soft-link auth-link mt-3 inline-block text-sm">Start over with a different email</Link>
          </div>
        ) : (
          <div className="auth-glass-card mt-7 rounded-[1.5rem] p-5 sm:p-8">
            <form action={requestPasswordReset} className="grid gap-4">
              <input type="hidden" name="next" value={next} />
              <label className="grid gap-1.5 text-sm font-medium">Email<input className="auth-input" type="email" name="email" autoComplete="email" spellCheck={false} required maxLength={254} /></label>
              <button className="auth-button w-full">Send recovery code</button>
            </form>
          </div>
        )
      ) : <p className="auth-glass-card mt-7 rounded-2xl p-4 text-sm leading-6">Password recovery is unavailable until Supabase is configured.</p>}
      <Link href={`/auth${nextQuery}`} className="soft-link auth-link mt-6 inline-block text-sm">Back to sign in</Link>
        </div>
      </section>
    </div>
  );
}
