import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getSafeAuthDestination } from "@/lib/auth-destination";

const otpTypes: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change"];

async function redirectAfterConfirmation(
  supabase: Awaited<ReturnType<typeof createClient>>,
  request: NextRequest,
  next: string,
) {
  if (next !== "/auth") return NextResponse.redirect(new URL(next, request.url));

  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    console.error("Could not clear signup confirmation session", {
      status: error.status,
      code: error.code,
    });
    return NextResponse.redirect(new URL("/auth?error=signout", request.url));
  }
  return NextResponse.redirect(new URL("/auth?confirmed=1", request.url));
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");
  const type = searchParams.get("type");
  const next = getSafeAuthDestination(searchParams.get("next"));

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(new URL("/auth?error=verify", request.url));
  }
  const supabase = await createClient();
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/auth?error=verify", request.url));
    return redirectAfterConfirmation(supabase, request, next);
  }
  if (!tokenHash || !type || !otpTypes.includes(type as EmailOtpType)) {
    return NextResponse.redirect(new URL("/auth?error=verify", request.url));
  }
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: type as EmailOtpType,
  });
  if (error) return NextResponse.redirect(new URL("/auth?error=verify", request.url));
  return redirectAfterConfirmation(supabase, request, next);
}
