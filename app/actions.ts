"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSafeAuthDestination } from "@/lib/auth-destination";
import {
  clearPendingEmailOtp,
  clearRecoveryOtpVerified,
  getPendingEmailOtp,
  hasRecoveryOtpVerified,
  setPendingEmailOtp,
} from "@/lib/auth-otp";
import { BUDDY_INTERESTS, BUDDY_REPORT_REASONS } from "@/lib/match-buddy";

const emailSchema = z.string().trim().email().max(254);
const passwordSchema = z.string().min(8).max(128);
const emailOtpSchema = z.string().trim().regex(/^\d{6,8}$/);
const entryIdSchema = z.string().uuid();
const postIdSchema = z.string().uuid();

function authUnavailable() {
  if (!isSupabaseConfigured()) redirect("/auth?error=setup");
}

export async function signIn(formData: FormData) {
  authUnavailable();
  const next = getSafeAuthDestination(formData.get("next"));
  const email = emailSchema.safeParse(formData.get("email"));
  const password = passwordSchema.safeParse(formData.get("password"));
  if (!email.success || !password.success) {
    redirect(`/auth?mode=signup&error=invalid&next=${encodeURIComponent(next)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.data,
    password: password.data,
  });
  if (error) {
    redirect(`/auth?error=${error.status === 429 ? "rate-limit" : "credentials"}&next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function signUp(formData: FormData) {
  authUnavailable();
  const next = getSafeAuthDestination(formData.get("next"));
  const email = emailSchema.safeParse(formData.get("email"));
  const password = passwordSchema.safeParse(formData.get("password"));
  if (!email.success || !password.success) redirect(`/auth?error=invalid&next=${encodeURIComponent(next)}`);

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
  });
  if (error) {
    console.error("Supabase signup request failed", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    const signupError = error.status === 429 || error.code === "over_email_send_rate_limit"
      ? "rate-limit"
      : error.code === "email_address_not_authorized"
        ? "email-provider"
        : error.code === "email_provider_disabled"
          ? "email-disabled"
          : error.status === 500 || error.status === 504 || error.code === "unexpected_failure"
            ? "email-send"
            : error.code === "weak_password"
              ? "weak-password"
              : error.code === "email_exists" || error.code === "user_already_exists"
                ? "existing-account"
                : error.code === "signup_disabled"
                  ? "signup-disabled"
                  : "signup";
    redirect(`/auth?mode=signup&error=${signupError}&next=${encodeURIComponent(next)}`);
  }
  await setPendingEmailOtp("signup", email.data);
  redirect(`/auth?otp=signup&next=${encodeURIComponent(next)}`);
}

export async function verifySignupOtp(formData: FormData) {
  authUnavailable();
  const next = getSafeAuthDestination(formData.get("next"));
  const token = emailOtpSchema.safeParse(formData.get("token"));
  const email = z.string().trim().email().max(254).safeParse(
    await getPendingEmailOtp("signup"),
  );
  if (!token.success || !email.success) {
    redirect(`/auth?otp=signup&error=otp-invalid&next=${encodeURIComponent(next)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: email.data,
    token: token.data,
    type: "signup",
  });
  if (error) {
    console.error("Supabase signup OTP verification failed", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    redirect(`/auth?otp=signup&error=otp-invalid&next=${encodeURIComponent(next)}`);
  }

  await clearPendingEmailOtp("signup");
  const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
  if (signOutError) {
    console.error("Could not clear signup OTP session", {
      status: signOutError.status,
      code: signOutError.code,
    });
    redirect(`/auth?error=signout&next=${encodeURIComponent(next)}`);
  }
  redirect(`/auth?confirmed=1&next=${encodeURIComponent(next)}`);
}

export async function signOut() {
  authUnavailable();
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) redirect("/auth?error=signout");
  redirect("/");
}

export async function deleteAccount(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/settings?error=setup");
  if (formData.get("confirmation") !== "delete my account") {
    redirect("/settings?error=confirm");
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    redirect("/settings?error=delete-unavailable");
  }
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) redirect("/settings?error=delete");
  redirect("/auth?deleted=1");
}

const postSchema = z.object({
  body: z.string().trim().min(1).max(3000),
  category: z.enum(["Heartbreak", "Relationships", "Unspoken Feelings", "Self-Doubt", "Loneliness", "Moving Forward", "Life & Personal Struggles"]),
  contentWarning: z.string().trim().max(80).optional(),
});

export async function createPost(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/community?error=setup");
  const parsed = postSchema.safeParse({
    body: formData.get("body"),
    category: formData.get("category"),
    contentWarning: formData.get("contentWarning") || undefined,
  });
  if (!parsed.success) redirect("/community?error=invalid");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { data: withinLimit, error: limitError } = await supabase.rpc("consume_community_action", { p_action: "post" });
  if (limitError) redirect("/community?error=publish");
  if (!withinLimit) redirect("/community?error=rate");

  const { error } = await supabase.from("community_posts").insert({
    author_id: user.id,
    body: parsed.data.body,
    category: parsed.data.category,
    content_warning: parsed.data.contentWarning ?? null,
  });
  if (error) redirect("/community?error=publish");
  redirect("/community?posted=1");
}

const journalSchema = z.object({
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(1).max(20000),
  tags: z.string().trim().max(160).optional(),
});

export async function createJournalEntry(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/journal?error=setup");
  const parsed = journalSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    tags: formData.get("tags"),
  });
  if (!parsed.success) redirect("/journal?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const tags = parsed.data.tags
    ? parsed.data.tags.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 8)
    : [];
  const { error } = await supabase.from("journal_entries").insert({
    user_id: user.id,
    title: parsed.data.title || null,
    body: parsed.data.body,
    tags,
  });
  if (error) redirect("/journal?error=save");
  redirect("/journal?saved=1");
}

export async function updateJournalEntry(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/journal?error=setup");
  const id = entryIdSchema.safeParse(formData.get("id"));
  const parsed = journalSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    tags: formData.get("tags"),
  });
  if (!id.success || !parsed.success) redirect("/journal?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const tags = parsed.data.tags
    ? parsed.data.tags.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 8)
    : [];
  const { error } = await supabase.from("journal_entries")
    .update({ title: parsed.data.title || null, body: parsed.data.body, tags, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id);
  if (error) redirect("/journal?error=save");
  redirect("/journal?updated=1");
}

export async function deleteJournalEntry(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/journal?error=setup");
  const id = entryIdSchema.safeParse(formData.get("id"));
  if (!id.success) redirect("/journal?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await supabase
    .from("journal_entries")
    .delete()
    .eq("id", id.data)
    .eq("user_id", user.id);
  if (error) redirect("/journal?error=delete");
  redirect("/journal?deleted=1");
}

export async function deleteCommunityPost(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/community?error=setup");
  const id = postIdSchema.safeParse(formData.get("postId"));
  if (!id.success) redirect("/community?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await supabase.from("community_posts").delete().eq("id", id.data);
  if (error) redirect("/community?error=delete");
  redirect("/community?deleted=1");
}

const moodSchema = z.object({
  mood: z.enum(["Happy", "Calm", "Sad", "Lonely", "Overwhelmed", "Anxious", "Frustrated", "Confused", "Hopeful", "Exhausted"]),
  note: z.string().trim().max(1000).optional(),
});

export async function createCheckIn(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/check-in?error=setup");
  const parsed = moodSchema.safeParse({
    mood: formData.get("mood"),
    note: formData.get("note"),
  });
  if (!parsed.success) redirect("/check-in?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await supabase.from("mood_check_ins").insert({
    user_id: user.id,
    mood: parsed.data.mood,
    note: parsed.data.note || null,
  });
  if (error) redirect("/check-in?error=save");
  redirect("/check-in?saved=1");
}

export async function reviewReport(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/admin?error=setup");
  const reportId = entryIdSchema.safeParse(formData.get("reportId"));
  const decision = z.enum(["dismiss", "remove"]).safeParse(formData.get("decision"));
  if (!reportId.success || !decision.success) redirect("/admin?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { data: admin } = await supabase.from("admin_users")
    .select("user_id").eq("user_id", user.id).eq("active", true).maybeSingle();
  if (!admin) redirect("/");

  const { error } = await supabase.rpc("review_community_report", {
    p_report_id: reportId.data,
    p_decision: decision.data,
  });
  if (error) redirect("/admin?error=review");
  redirect("/admin?reviewed=1");
}

export async function reviewPendingContent(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/admin?error=setup");
  const parsed = z.object({
    targetId: postIdSchema,
    targetType: z.enum(["post", "comment"]),
    decision: z.enum(["approve", "remove"]),
  }).safeParse({
    targetId: formData.get("targetId"),
    targetType: formData.get("targetType"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) redirect("/admin?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { data: admin } = await supabase.from("admin_users")
    .select("user_id").eq("user_id", user.id).eq("active", true).maybeSingle();
  if (!admin) redirect("/");
  const { error } = await supabase.rpc("moderate_content", {
    p_content_type: parsed.data.targetType,
    p_content_id: parsed.data.targetId,
    p_status: parsed.data.decision === "approve" ? "published" : "removed",
  });
  if (error) redirect("/admin?error=review");
  redirect("/admin?reviewed=1");
}

const commentSchema = z.object({
  postId: postIdSchema,
  body: z.string().trim().min(1).max(1500),
});

export async function createComment(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/community?error=setup");
  const parsed = commentSchema.safeParse({
    postId: formData.get("postId"),
    body: formData.get("body"),
  });
  if (!parsed.success) redirect("/community?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { data: withinLimit, error: limitError } = await supabase.rpc("consume_community_action", { p_action: "comment" });
  if (limitError) redirect("/community?error=comment");
  if (!withinLimit) redirect("/community?error=rate");
  const { error } = await supabase.from("community_comments").insert({
    post_id: parsed.data.postId,
    author_id: user.id,
    body: parsed.data.body,
  });
  if (error) redirect("/community?error=comment");
  redirect(`/community?commented=1#post-${parsed.data.postId}`);
}

const reactionSchema = z.object({
  postId: postIdSchema,
  reaction: z.enum(["I understand", "Sending warmth", "You are not alone", "I relate", "Thank you for sharing"]),
});

export async function togglePostReaction(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/community?error=setup");
  const parsed = reactionSchema.safeParse({
    postId: formData.get("postId"),
    reaction: formData.get("reaction"),
  });
  if (!parsed.success) redirect("/community?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await supabase.rpc("toggle_post_reaction", {
    p_post_id: parsed.data.postId,
    p_reaction: parsed.data.reaction,
  });
  if (error) redirect("/community?error=reaction");
  redirect(`/community?reacted=1#post-${parsed.data.postId}`);
}

export async function togglePostBookmark(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/community?error=setup");
  const parsed = z.object({
    postId: postIdSchema,
    returnTo: z.enum(["community", "saved"]).default("community"),
  }).safeParse({
    postId: formData.get("postId"),
    returnTo: formData.get("returnTo") || "community",
  });
  if (!parsed.success) redirect("/community?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await supabase.rpc("toggle_post_bookmark", { p_post_id: parsed.data.postId });
  if (error) redirect("/community?error=bookmark");
  redirect(parsed.data.returnTo === "saved" ? "/saved?updated=1" : `/community#post-${parsed.data.postId}`);
}

const reportSchema = z.object({
  targetId: postIdSchema,
  targetType: z.enum(["post", "comment"]),
  reason: z.enum(["Harassment or bullying", "Threat or violence", "Personal information", "Harmful advice", "Spam", "Other"]),
});

export async function reportContent(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/community?error=setup");
  const parsed = reportSchema.safeParse({
    targetId: formData.get("targetId"),
    targetType: formData.get("targetType"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) redirect("/community?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { data: withinLimit, error: limitError } = await supabase.rpc("consume_community_action", { p_action: "report" });
  if (limitError) redirect("/community?error=report");
  if (!withinLimit) redirect("/community?error=rate");
  const { error } = await supabase.from("reports").insert({
    reported_by: user.id,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: parsed.data.reason,
  });
  if (error) redirect("/community?error=report");
  redirect(`/community?reported=1#post-${parsed.data.targetId}`);
}

export async function blockPostAuthor(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/community?error=setup");
  const postId = postIdSchema.safeParse(formData.get("postId"));
  if (!postId.success) redirect("/community?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await supabase.rpc("block_post_author", { p_post_id: postId.data });
  if (error) redirect("/community?error=block");
  redirect("/community?blocked=1");
}

const buddyProfileSchema = z.object({
  interests: z.array(z.enum(BUDDY_INTERESTS)).min(1).max(5),
  available: z.boolean(),
});

export async function saveBuddyProfile(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/match-buddy?error=setup");
  const parsed = buddyProfileSchema.safeParse({
    interests: [...new Set(formData.getAll("interest").filter((value): value is string => typeof value === "string"))],
    available: formData.get("available") === "on",
  });
  if (!parsed.success) redirect("/match-buddy?error=profile");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=%2Fmatch-buddy");
  const { data: existing, error: lookupError } = await supabase.from("buddy_profiles")
    .select("user_id, is_restricted").eq("user_id", user.id).maybeSingle();
  if (lookupError) redirect("/match-buddy?error=setup");
  if (existing?.is_restricted) redirect("/match-buddy?error=restricted");
  if (!existing && formData.get("confirmAdult") !== "on") redirect("/match-buddy?error=age");

  const result = existing
    ? await supabase.from("buddy_profiles").update({
        interests: parsed.data.interests,
        is_available: parsed.data.available,
        updated_at: new Date().toISOString(),
      }).eq("user_id", user.id)
    : await supabase.from("buddy_profiles").insert({
        user_id: user.id,
        interests: parsed.data.interests,
        is_available: parsed.data.available,
        adult_confirmed_at: new Date().toISOString(),
      });
  if (result.error) redirect("/match-buddy?error=profile");
  redirect("/match-buddy?status=profile-saved");
}

export async function requestBuddy(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/match-buddy?error=setup");
  const parsed = z.object({
    recipientId: z.string().uuid(),
    sharedInterest: z.enum(BUDDY_INTERESTS),
  }).safeParse({
    recipientId: formData.get("recipientId"),
    sharedInterest: formData.get("sharedInterest"),
  });
  if (!parsed.success) redirect("/match-buddy?error=request");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=%2Fmatch-buddy");
  const { error } = await supabase.rpc("create_buddy_request", {
    p_recipient_id: parsed.data.recipientId,
    p_shared_interest: parsed.data.sharedInterest,
  });
  if (error) redirect(`/match-buddy?error=${error.code === "23505" ? "duplicate" : "request"}`);
  redirect("/match-buddy?status=request-sent");
}

export async function respondBuddyRequest(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/match-buddy?error=setup");
  const parsed = z.object({
    requestId: z.string().uuid(),
    decision: z.enum(["accept", "decline", "cancel"]),
  }).safeParse({
    requestId: formData.get("requestId"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) redirect("/match-buddy?error=request");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=%2Fmatch-buddy");
  const { error } = await supabase.rpc("respond_buddy_request", {
    p_request_id: parsed.data.requestId,
    p_decision: parsed.data.decision,
  });
  if (error) redirect("/match-buddy?error=request");
  redirect(`/match-buddy?status=${parsed.data.decision === "accept" ? "request-accepted" : "request-closed"}`);
}

export async function sendBuddyMessage(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/match-buddy?error=setup");
  const parsed = z.object({
    requestId: z.string().uuid(),
    body: z.string().trim().min(1).max(2000),
  }).safeParse({
    requestId: formData.get("requestId"),
    body: formData.get("body"),
  });
  if (!parsed.success) redirect("/match-buddy?error=message");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=%2Fmatch-buddy");
  const { error } = await supabase.from("buddy_messages").insert({
    request_id: parsed.data.requestId,
    sender_id: user.id,
    body: parsed.data.body,
  });
  if (error) redirect(`/match-buddy?conversation=${parsed.data.requestId}&error=message#chat`);
  redirect(`/match-buddy?conversation=${parsed.data.requestId}&status=message-sent#chat`);
}

export async function endBuddyConversation(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/match-buddy?error=setup");
  const requestId = z.string().uuid().safeParse(formData.get("requestId"));
  if (!requestId.success) redirect("/match-buddy?error=request");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=%2Fmatch-buddy");
  const { error } = await supabase.rpc("end_buddy_conversation", { p_request_id: requestId.data });
  if (error) redirect("/match-buddy?error=request");
  redirect("/match-buddy?status=conversation-ended");
}

export async function blockBuddy(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/match-buddy?error=setup");
  const requestId = z.string().uuid().safeParse(formData.get("requestId"));
  if (!requestId.success) redirect("/match-buddy?error=request");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=%2Fmatch-buddy");
  const { error } = await supabase.rpc("block_buddy", { p_request_id: requestId.data });
  if (error) redirect("/match-buddy?error=block");
  redirect("/match-buddy?status=buddy-blocked");
}

export async function reportBuddyMessage(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/match-buddy?error=setup");
  const parsed = z.object({
    messageId: z.string().uuid(),
    reason: z.enum(BUDDY_REPORT_REASONS),
    details: z.string().trim().max(500).optional(),
  }).safeParse({
    messageId: formData.get("messageId"),
    reason: formData.get("reason"),
    details: formData.get("details"),
  });
  if (!parsed.success) redirect("/match-buddy?error=report");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=%2Fmatch-buddy");
  const { error } = await supabase.rpc("report_buddy_message", {
    p_message_id: parsed.data.messageId,
    p_reason: parsed.data.reason,
    p_details: parsed.data.details || null,
  });
  if (error) redirect("/match-buddy?error=report");
  redirect("/match-buddy?status=buddy-reported");
}

export async function reviewBuddyReport(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/admin?error=setup");
  const parsed = z.object({
    reportId: z.string().uuid(),
    decision: z.enum(["dismiss", "restrict"]),
  }).safeParse({
    reportId: formData.get("reportId"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) redirect("/admin?error=invalid");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await supabase.rpc("review_buddy_report", {
    p_report_id: parsed.data.reportId,
    p_decision: parsed.data.decision,
  });
  if (error) redirect("/admin?error=review");
  redirect("/admin?reviewed=1");
}

async function updatePassword(formData: FormData) {
  "use server";
  const next = getSafeAuthDestination(formData.get("next"));
  const password = passwordSchema.safeParse(formData.get("password"));
  const nextQuery = next === "/" ? "" : `&next=${encodeURIComponent(next)}`;
  if (!password.success) redirect(`/auth/reset?error=invalid${nextQuery}`);
  if (!isSupabaseConfigured()) redirect(`/auth/reset?error=setup${nextQuery}`);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?error=credentials${nextQuery}`);
  if (!(await hasRecoveryOtpVerified(user.id))) redirect(`/auth/recover?error=verify-required${nextQuery}`);
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) redirect(`/auth/reset?error=update${nextQuery}`);
  await clearRecoveryOtpVerified();
  const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
  if (signOutError) {
    console.error("Could not clear password recovery session", {
      status: signOutError.status,
      code: signOutError.code,
    });
    redirect(`/auth/reset?error=signout${nextQuery}`);
  }
  redirect(`/auth?updated=1${nextQuery}`);
}

export { updatePassword };
