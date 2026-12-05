import { cookies } from "next/headers";

type EmailOtpPurpose = "signup" | "recovery";

const pendingEmailCookie = (purpose: EmailOtpPurpose) =>
  `heartspace_pending_${purpose}_email`;
const recoveryVerifiedCookie = "heartspace_recovery_otp_verified";
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function setPendingEmailOtp(purpose: EmailOtpPurpose, email: string) {
  const cookieStore = await cookies();
  cookieStore.set(pendingEmailCookie(purpose), email, {
    ...cookieOptions,
    maxAge: 30 * 60,
  });
}

export async function getPendingEmailOtp(purpose: EmailOtpPurpose) {
  const cookieStore = await cookies();
  return cookieStore.get(pendingEmailCookie(purpose))?.value ?? null;
}

export async function clearPendingEmailOtp(purpose: EmailOtpPurpose) {
  const cookieStore = await cookies();
  cookieStore.set(pendingEmailCookie(purpose), "", {
    ...cookieOptions,
    maxAge: 0,
  });
}

export async function setRecoveryOtpVerified(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(recoveryVerifiedCookie, userId, {
    ...cookieOptions,
    maxAge: 10 * 60,
  });
}

export async function hasRecoveryOtpVerified(userId: string) {
  const cookieStore = await cookies();
  return cookieStore.get(recoveryVerifiedCookie)?.value === userId;
}

export async function clearRecoveryOtpVerified() {
  const cookieStore = await cookies();
  cookieStore.set(recoveryVerifiedCookie, "", {
    ...cookieOptions,
    maxAge: 0,
  });
}
