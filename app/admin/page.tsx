import { redirect } from "next/navigation";
import { reviewBuddyReport, reviewPendingContent, reviewReport } from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type Report = { id: string; target_type: "post" | "comment"; target_id: string; reason: string; created_at: string };
type BuddyReport = { id: string; message_id: string | null; reason: string; details: string | null; created_at: string };
type PendingItem = { id: string; target_type: "post" | "comment"; body: string; anonymous_name: string; created_at: string; category?: string; content_warning?: string | null };
const messages: Record<string, string> = {
  setup: "Administration is unavailable until Supabase is configured.",
  invalid: "That moderation action was invalid.",
  review: "We couldn’t complete that review. The item may have already been handled.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reviewed?: string }>;
}) {
  const params = await searchParams;
  if (!isSupabaseConfigured()) {
    return <div className="page-shell max-w-3xl py-16"><SetupNotice feature="The moderation dashboard" /></div>;
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  const { data: admin } = await supabase.from("admin_users")
    .select("user_id").eq("user_id", user.id).eq("active", true).maybeSingle();
  if (!admin) redirect("/");

  const [{ data: reportData, error: reportError }, { data: postData, error: postError }, { data: commentData, error: commentError }, { data: buddyReportData, error: buddyReportError }] = await Promise.all([
    supabase.from("reports")
      .select("id, target_type, target_id, reason, created_at")
      .eq("status", "open").order("created_at", { ascending: true }).limit(50),
    supabase.from("community_posts")
      .select("id, body, anonymous_name, category, content_warning, created_at")
      .eq("status", "pending").order("created_at", { ascending: true }).limit(50),
    supabase.from("community_comments")
      .select("id, body, anonymous_name, created_at")
      .eq("status", "pending").order("created_at", { ascending: true }).limit(50),
    supabase.from("buddy_reports")
      .select("id, message_id, reason, details, created_at")
      .eq("status", "open").order("created_at", { ascending: true }).limit(50),
  ]);
  const error = reportError || postError || commentError || buddyReportError;
  const reports = (reportData ?? []) as Report[];
  const buddyReports = (buddyReportData ?? []) as BuddyReport[];
  const pendingItems: PendingItem[] = [
    ...((postData ?? []) as Omit<PendingItem, "target_type">[]).map((item) => ({ ...item, target_type: "post" as const })),
    ...((commentData ?? []) as Omit<PendingItem, "target_type" | "category" | "content_warning">[]).map((item) => ({ ...item, target_type: "comment" as const })),
  ];
  const items = await Promise.all(reports.map(async (report) => {
    const table = report.target_type === "post" ? "community_posts" : "community_comments";
    const { data } = await supabase.from(table)
      .select("id, body, anonymous_name, status").eq("id", report.target_id).maybeSingle();
    return { report, content: data as { body: string; anonymous_name: string; status: string } | null };
  }));
  const messageIds = [...new Set(buddyReports.flatMap((report) => report.message_id ? [report.message_id] : []))];
  const { data: buddyMessageData, error: buddyMessageError } = messageIds.length
    ? await supabase.from("buddy_messages").select("id, body").in("id", messageIds)
    : { data: [], error: null };
  const buddyMessages = new Map(((buddyMessageData ?? []) as { id: string; body: string }[]).map((message) => [message.id, message.body]));
  return (
    <div className="page-shell py-14 sm:py-20">
      <p className="eyebrow">Restricted access</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em]">Moderation desk</h1>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-muted">Review reported community content and Match Buddy messages. Restricting a buddy profile hides it from discovery and ends its open chats. Actions are recorded in the moderation log.</p>
      {params.error && <p role="alert" className="mt-6 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">{messages[params.error] ?? "That action couldn’t be completed."}</p>}
      {params.reviewed && <p role="status" className="mt-6 text-sm text-[#476957]">The moderation decision has been saved.</p>}
      {error && <p role="alert" className="mt-6 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">The moderation queue could not be loaded.</p>}
      {!error && pendingItems.length === 0 && reports.length === 0 && buddyReports.length === 0 && <p className="mt-8 border border-[#e8dcd4] bg-white/70 p-6 text-sm text-muted">There is nothing waiting for review.</p>}
      {!error && pendingItems.length > 0 && (
        <section className="mt-10">
          <h2 className="border-b border-[#e5d9d1] pb-3 font-serif text-2xl">Awaiting review</h2>
          <div className="mt-5 space-y-4">
            {pendingItems.map((item) => (
              <article key={`${item.target_type}-${item.id}`} className="border border-[#e8dcd4] bg-white/80 p-6">
                <p className="text-xs text-muted">{item.target_type} · {item.anonymous_name} · {new Date(item.created_at).toLocaleString()}</p>
                {item.category && <p className="mt-2 text-xs text-mauve">{item.category}</p>}
                {item.content_warning && <p className="mt-2 text-xs text-mauve">Content note: {item.content_warning}</p>}
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{item.body}</p>
                <div className="mt-5 flex gap-3">
                  <form action={reviewPendingContent}><input type="hidden" name="targetId" value={item.id} /><input type="hidden" name="targetType" value={item.target_type} /><input type="hidden" name="decision" value="approve" /><button className="border border-[#829987] px-4 py-2 text-sm text-[#3d6652] hover:bg-[#eff5f0]">Approve</button></form>
                  <form action={reviewPendingContent}><input type="hidden" name="targetId" value={item.id} /><input type="hidden" name="targetType" value={item.target_type} /><input type="hidden" name="decision" value="remove" /><button className="border border-[#c88e89] px-4 py-2 text-sm text-[#82474a] hover:bg-[#fbf1ed]">Remove</button></form>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      {!error && buddyReports.length > 0 && (
        <section className="mt-12">
          <h2 className="border-b border-[#e5d9d1] pb-3 font-serif text-2xl">Match Buddy reports</h2>
          <p className="mt-3 text-sm leading-6 text-muted">Only messages included in an open report are available here. Do not copy or share their contents outside moderation.</p>
          {buddyMessageError && <p role="alert" className="mt-3 text-sm text-[#82474a]">Some reported message text could not be loaded.</p>}
          <div className="mt-5 space-y-4">
            {buddyReports.map((report) => (
              <article key={report.id} className="border border-[#e8dcd4] bg-white/80 p-6">
                <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
                  <span>Reported for: {report.reason}</span>
                  <time dateTime={report.created_at}>{new Date(report.created_at).toLocaleString()}</time>
                </div>
                <p className="mt-4 whitespace-pre-wrap border-l-2 border-[#c9aaa5] pl-4 text-sm leading-6">
                  {report.message_id && buddyMessages.get(report.message_id) || "The reported message is no longer available."}
                </p>
                {report.details && <p className="mt-4 bg-cream p-3 text-sm leading-6"><span className="font-medium">Reporter’s note: </span>{report.details}</p>}
                <div className="mt-5 flex flex-wrap gap-3">
                  <form action={reviewBuddyReport}><input type="hidden" name="reportId" value={report.id} /><input type="hidden" name="decision" value="dismiss" /><button className="border border-[#ded2ca] px-4 py-2 text-sm hover:bg-cream">Dismiss report</button></form>
                  <form action={reviewBuddyReport}><input type="hidden" name="reportId" value={report.id} /><input type="hidden" name="decision" value="restrict" /><button className="border border-[#c88e89] px-4 py-2 text-sm text-[#82474a] hover:bg-[#fbf1ed]">Restrict profile and end open chats</button></form>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      {!error && reports.length > 0 && (
        <section className="mt-12">
          <h2 className="border-b border-[#e5d9d1] pb-3 font-serif text-2xl">Open reports</h2>
          <div className="mt-5 space-y-4">
          {items.map(({ report, content }) => (
            <article key={report.id} className="border border-[#e8dcd4] bg-white/80 p-6">
              <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
                <span>{report.target_type} · Reported for: {report.reason}</span>
                <time dateTime={report.created_at}>{new Date(report.created_at).toLocaleString()}</time>
              </div>
              {content ? (
                <>
                  <p className="mt-4 text-xs text-mauve">{content.anonymous_name} · {content.status}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{content.body}</p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <form action={reviewReport}><input type="hidden" name="reportId" value={report.id} /><input type="hidden" name="decision" value="dismiss" /><button className="border border-[#ded2ca] px-4 py-2 text-sm hover:bg-cream">Dismiss report</button></form>
                    <form action={reviewReport}><input type="hidden" name="reportId" value={report.id} /><input type="hidden" name="decision" value="remove" /><button className="border border-[#c88e89] px-4 py-2 text-sm text-[#82474a] hover:bg-[#fbf1ed]">Remove content</button></form>
                  </div>
                </>
              ) : <p className="mt-4 text-sm text-muted">The reported content is no longer available.</p>}
            </article>
          ))}
          </div>
        </section>
      )}
    </div>
  );
}
