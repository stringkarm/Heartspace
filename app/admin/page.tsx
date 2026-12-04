import { redirect } from "next/navigation";
import { reviewReport } from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type Report = { id: string; target_type: "post" | "comment"; target_id: string; reason: string; created_at: string };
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

  const { data: reportData, error } = await supabase.from("reports")
    .select("id, target_type, target_id, reason, created_at")
    .eq("status", "open").order("created_at", { ascending: true }).limit(50);
  const reports = (reportData ?? []) as Report[];
  const items = await Promise.all(reports.map(async (report) => {
    const table = report.target_type === "post" ? "community_posts" : "community_comments";
    const { data } = await supabase.from(table)
      .select("id, body, anonymous_name, status").eq("id", report.target_id).maybeSingle();
    return { report, content: data as { body: string; anonymous_name: string; status: string } | null };
  }));
  return (
    <div className="page-shell py-14 sm:py-20">
      <p className="eyebrow">Restricted access</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em]">Moderation desk</h1>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-muted">Review reported community content. Removing an item hides it from the community; dismissing a report leaves it published. Actions are recorded in the moderation log.</p>
      {params.error && <p role="alert" className="mt-6 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">{messages[params.error] ?? "That action couldn’t be completed."}</p>}
      {params.reviewed && <p role="status" className="mt-6 text-sm text-[#476957]">The report has been reviewed.</p>}
      {error && <p role="alert" className="mt-6 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">The report queue could not be loaded.</p>}
      {!error && items.length === 0 && <p className="mt-8 border border-[#e8dcd4] bg-white/70 p-6 text-sm text-muted">There are no open reports.</p>}
      <div className="mt-8 space-y-5">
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
    </div>
  );
}
