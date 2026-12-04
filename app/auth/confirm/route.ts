import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getSafeAuthDestination } from "@/lib/auth-destination";

const otpTypes: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change"];

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = getSafeAuthDestination(searchParams.get("next"));

  if (!isSupabaseConfigured() || !tokenHash || !type || !otpTypes.includes(type as EmailOtpType)) {
    return NextResponse.redirect(new URL("/auth?error=verify", request.url));
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: type as EmailOtpType,
  });
  if (error) return NextResponse.redirect(new URL("/auth?error=verify", request.url));
  return NextResponse.redirect(new URL(next, request.url));
}
