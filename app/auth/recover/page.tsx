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

const emailOtpSchema = z.string().trim().regex(/^\d{6}$/);

const recoveryErrorMessages: Record<string, string> = {
  invalid: "Enter a valid email address and try again.",
  setup: "Password recovery is not configured yet.",
  "rate-limit": "Too many reset-email requests were made. Please wait before trying again, and check your inbox and spam folder.",
  "email-provider": "Supabase has not authorized its email service to send to this address. Enable custom SMTP in Supabase Auth and verify the sender address/domain with your email provider.",
  "email-disabled": "Email sign-in is disabled in Supabase Auth. The project owner needs to enable the email provider.",
  "email-send": "The email provider could not send the reset message. Check the SMTP host, port, username, password/API key, and verified sender in Supabase Auth settings.",
  "otp-invalid": "That code is invalid or expired. Check it and try again, or start over to request a new code.",
  "verify-required": "Verify the recovery code before choosing a new password.",
  send: "We couldn’t send that request. Check the email and try again.",
};

async function requestPasswordReset(formData: FormData) {
  "use server";
  const email = z.string().trim().email().max(254).safeParse(formData.get("email"));
  if (!email.success) redirect("/auth/recover?error=invalid");
  if (!isSupabaseConfigured()) redirect("/auth/recover?error=setup");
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
          : error.status === 500 || error.code === "unexpected_failure"
            ? "email-send"
            : "send";
    redirect(`/auth/recover?error=${recoveryError}`);
  }
  await setPendingEmailOtp("recovery", email.data);
  redirect("/auth/recover?otp=1");
}

async function verifyRecoveryOtp(formData: FormData) {
  "use server";
  if (!isSupabaseConfigured()) redirect("/auth/recover?error=setup");
  const token = emailOtpSchema.safeParse(formData.get("token"));
  const email = z.string().trim().email().max(254).safeParse(
    await getPendingEmailOtp("recovery"),
  );
  if (!token.success || !email.success) {
    redirect("/auth/recover?otp=1&error=otp-invalid");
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
    redirect("/auth/recover?otp=1&error=otp-invalid");
  }
  if (!data.user) redirect("/auth/recover?otp=1&error=otp-invalid");

  await clearPendingEmailOtp("recovery");
  await setRecoveryOtpVerified(data.user.id);
  redirect("/auth/reset?verified=1");
}

export default async function RecoverPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string; otp?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="page-shell max-w-xl py-20">
      <p className="eyebrow">Account access</p>
      <h1 className="mt-3 font-serif text-4xl">A way back in.</h1>
      <p className="mt-4 text-sm leading-6 text-muted">{params.otp ? "Enter the 6-digit code sent to your email to continue resetting your password." : "Enter your account email and we’ll send a password recovery code if it’s registered."}</p>
      {params.error && <p role="alert" className="mt-5 border border-[#d9b4ae] bg-[#f7ece9] p-4 text-sm">{recoveryErrorMessages[params.error] ?? "We couldn’t send that request. Check the email and try again."}</p>}
      {params.sent && <p role="status" className="mt-5 border border-[#d9d4c8] bg-white p-4 text-sm">If an account exists for that address, a recovery code is on its way.</p>}
      {isSupabaseConfigured() ? (
        params.otp ? (
          <form action={verifyRecoveryOtp} className="mt-7 grid gap-4">
            <label className="grid gap-1.5 text-sm">Email code<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="text" name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required /></label>
            <button className="w-fit rounded-full bg-rose px-5 py-3 text-sm text-white">Verify code</button>
            <Link href="/auth/recover" className="soft-link w-fit text-sm">Start over with a different email</Link>
          </form>
        ) : (
          <form action={requestPasswordReset} className="mt-7 grid gap-4">
            <label className="grid gap-1.5 text-sm">Email<input className="border border-[#ded2ca] bg-white px-3 py-2.5" type="email" name="email" required maxLength={254} /></label>
            <button className="w-fit rounded-full bg-rose px-5 py-3 text-sm text-white">Send recovery code</button>
          </form>
        )
      ) : <p className="mt-7 border border-[#e8dcd4] bg-white p-4 text-sm">Password recovery is unavailable until Supabase is configured.</p>}
      <Link href="/auth" className="soft-link mt-6 inline-block text-sm">Back to sign in</Link>
    </div>
  );
}
