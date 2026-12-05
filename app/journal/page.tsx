import { redirect } from "next/navigation";
import { createJournalEntry, deleteJournalEntry, updateJournalEntry } from "@/app/actions";
import { JournalReflection } from "@/components/journal-reflection";
import { SetupNotice } from "@/components/setup-notice";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type Entry = { id: string; title: string | null; body: string; tags: string[]; created_at: string };
const messages: Record<string, string> = {
  invalid: "Add some words to your entry. Entries can be up to 20,000 characters.",
  save: "Your entry couldn’t be saved. Please try again.",
  delete: "That entry couldn’t be deleted. Please try again.",
  setup: "Private journaling is unavailable until the database is configured.",
};

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string; deleted?: string; updated?: string; q?: string }>;
}) {
  const params = await searchParams;
  const search = params.q?.trim().slice(0, 100) ?? "";
  let entries: Entry[] = [];
  let signedIn = false;
  let loadError = false;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    signedIn = Boolean(user);
    if (user) {
      if (search) {
        const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
        const [titleMatches, bodyMatches] = await Promise.all([
          supabase.from("journal_entries").select("id, title, body, tags, created_at").ilike("title", pattern).order("created_at", { ascending: false }).limit(50),
          supabase.from("journal_entries").select("id, title, body, tags, created_at").ilike("body", pattern).order("created_at", { ascending: false }).limit(50),
        ]);
        if (titleMatches.error || bodyMatches.error) loadError = true;
        const merged = new Map<string, Entry>();
        [...(titleMatches.data ?? []), ...(bodyMatches.data ?? [])].forEach((entry) => merged.set(entry.id, entry as Entry));
        entries = [...merged.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50);
      } else {
        const { data, error } = await supabase.from("journal_entries")
          .select("id, title, body, tags, created_at")
          .order("created_at", { ascending: false }).limit(50);
        if (data) entries = data as Entry[];
        if (error) loadError = true;
      }
    }
  }
  if (isSupabaseConfigured() && !signedIn) redirect("/auth?next=journal");
  return (
    <div className="page-shell py-14 sm:py-20">
      <div className="max-w-2xl">
        <p className="eyebrow">Unsent thoughts</p>
        <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">A page that&apos;s only yours.</h1>
        <p className="mt-4 leading-7 text-muted">Write the letter, the memory, or the thing you can&apos;t quite say out loud. Your entries stay private and are never shared automatically.</p>
      </div>
      {params.error && <p role="alert" className="mt-7 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">{messages[params.error] ?? "Something went wrong."}</p>}
      {params.saved && <p role="status" className="mt-7 text-sm text-[#476957]">Your entry is safely saved.</p>}
      {params.updated && <p role="status" className="mt-7 text-sm text-[#476957]">Your entry has been updated.</p>}
      {params.deleted && <p role="status" className="mt-7 text-sm text-[#476957]">Your entry has been deleted.</p>}
      {!isSupabaseConfigured() ? <div className="mt-9"><SetupNotice feature="Your private journal" /></div> : (
        <div className="mt-9 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.8fr)]">
          <form action={createJournalEntry} className="grid content-start gap-4 border border-[#e8dcd4] bg-white/80 p-6 sm:p-8">
            <label className="grid gap-1.5 text-sm">A title, if you want one<input name="title" maxLength={120} className="border border-[#ded2ca] bg-cream px-3 py-2.5" placeholder="Untitled is okay, too" /></label>
            <label className="grid gap-1.5 text-sm">Your thoughts<textarea name="body" required maxLength={20000} rows={11} className="resize-y border border-[#ded2ca] bg-cream px-3 py-3 text-sm leading-6 placeholder:text-[#9b918c]" placeholder="Begin wherever you are…" /></label>
            <label className="grid gap-1.5 text-sm">Optional tags <span className="text-xs text-muted">Separate with commas</span><input name="tags" maxLength={160} className="border border-[#ded2ca] bg-cream px-3 py-2.5" placeholder="memory, letting go" /></label>
            <button className="w-fit rounded-full bg-rose px-5 py-3 text-sm text-white hover:bg-[#8f4e57]">Save privately</button>
          </form>
          <section aria-label="Previous entries">
            <h2 className="border-b border-[#e5d9d1] pb-3 font-serif text-2xl">Your pages</h2>
            <form method="get" className="mt-4 flex gap-2">
              <label className="sr-only" htmlFor="journal-search">Search your entries</label>
              <input id="journal-search" name="q" defaultValue={search} maxLength={100} placeholder="Search your entries" className="min-w-0 flex-1 border border-[#ded2ca] bg-white px-3 py-2 text-sm" />
              <button className="border border-[#c9aaa5] px-3 py-2 text-sm">Search</button>
            </form>
            {loadError ? <p role="alert" className="mt-5 text-sm leading-6 text-[#8f3e43]">Your entries couldn’t be loaded. Please try again.</p> : entries.length === 0 ? <p className="mt-5 text-sm leading-6 text-muted">{search ? "No entries matched your search." : "Your saved entries will appear here. This space is private to your account."}</p> : (
              <div className="grid gap-3">
                {entries.map((entry) => (
                  <article key={entry.id} className="glass-surface p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <time className="text-xs text-muted" dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" })}</time>
                        <h3 className="mt-1 font-serif text-xl">{entry.title || "Untitled entry"}</h3>
                      </div>
                      <form action={deleteJournalEntry}>
                        <input type="hidden" name="id" value={entry.id} />
                        <button className="text-xs text-muted underline underline-offset-4 hover:text-[#8f3e43]" aria-label={`Delete ${entry.title || "untitled entry"}`}>Delete</button>
                      </form>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted">{entry.body}</p>
                    {entry.tags?.length > 0 && <p className="mt-3 text-xs text-mauve">{entry.tags.join(" · ")}</p>}
                    <JournalReflection title={entry.title} body={entry.body} />
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-muted underline underline-offset-4">Edit entry</summary>
                      <form action={updateJournalEntry} className="mt-3 grid gap-3">
                        <input type="hidden" name="id" value={entry.id} />
                        <label className="grid gap-1 text-xs">Title<input name="title" defaultValue={entry.title ?? ""} maxLength={120} className="border border-[#ded2ca] bg-white px-3 py-2 text-sm" /></label>
                        <label className="grid gap-1 text-xs">Entry<textarea name="body" defaultValue={entry.body} required maxLength={20000} rows={7} className="border border-[#ded2ca] bg-white px-3 py-2 text-sm leading-6" /></label>
                        <label className="grid gap-1 text-xs">Tags<input name="tags" defaultValue={entry.tags?.join(", ") ?? ""} maxLength={160} className="border border-[#ded2ca] bg-white px-3 py-2 text-sm" /></label>
                        <button className="w-fit border border-[#c9aaa5] px-3 py-2 text-xs">Save changes</button>
                      </form>
                    </details>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
