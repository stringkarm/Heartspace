import { redirect } from "next/navigation";
import { createCheckIn } from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const moods = ["Happy", "Calm", "Sad", "Lonely", "Overwhelmed", "Anxious", "Frustrated", "Confused", "Hopeful", "Exhausted"];
type CheckIn = { id: string; mood: string; note: string | null; created_at: string };

export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  let history: CheckIn[] = [];
  const configured = isSupabaseConfigured();
  let loadError = false;
  if (configured) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/auth?next=check-in");
    const { data, error } = await supabase.from("mood_check_ins")
      .select("id, mood, note, created_at").order("created_at", { ascending: false }).limit(30);
    if (data) history = data as CheckIn[];
    if (error) loadError = true;
  }
  const counts = moods.map((mood) => ({
    mood,
    count: history.filter((item) => item.mood === mood).length,
  })).filter((item) => item.count > 0);
  const maxCount = Math.max(1, ...counts.map((item) => item.count));
  return (
    <div className="page-shell max-w-4xl py-14 sm:py-20">
      <p className="eyebrow">No score, no streaks</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">How are you arriving today?</h1>
      <p className="mt-4 max-w-xl leading-7 text-muted">A check-in is just a small pause. Your mood isn&apos;t a measure of how you&apos;re doing, and you never have to record one.</p>
      {params.error && <p role="alert" className="mt-6 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">Your check-in couldn’t be saved. Please try again.</p>}
      {params.saved && <p role="status" className="mt-6 text-sm text-[#476957]">Your private check-in is saved.</p>}
      {!configured ? <div className="mt-8"><SetupNotice feature="Private mood check-ins" /></div> : (
        <div className="mt-9 grid gap-12 md:grid-cols-[1fr_.85fr]">
          <form action={createCheckIn} className="grid content-start gap-5 border border-[#e8dcd4] bg-white/80 p-6 sm:p-8">
            <fieldset>
              <legend className="mb-3 text-sm font-medium">Choose what feels closest</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {moods.map((mood) => (
                  <label key={mood} className="cursor-pointer">
                    <input className="peer sr-only" type="radio" name="mood" value={mood} required />
                    <span className="block border border-[#e4d8d0] px-3 py-2.5 text-center text-sm transition duration-200 hover:-translate-y-0.5 hover:bg-cream peer-checked:border-rose peer-checked:bg-[#f2e8e4] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-rose">{mood}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="grid gap-1.5 text-sm">Anything you want to note? <span className="text-xs text-muted">Optional, private to you</span><textarea name="note" maxLength={1000} rows={3} className="resize-y border border-[#ded2ca] bg-cream px-3 py-2.5" /></label>
            <button className="w-fit rounded-full bg-rose px-5 py-3 text-sm text-white">Save check-in</button>
          </form>
          <section aria-label="Recent check-ins">
            <h2 className="border-b border-[#e5d9d1] pb-3 font-serif text-2xl">A little look back</h2>
            {loadError ? <p role="alert" className="mt-5 text-sm leading-6 text-[#8f3e43]">Your check-ins couldn’t be loaded. Please try again.</p> : history.length === 0 ? <p className="mt-5 text-sm leading-6 text-muted">Your check-ins will appear here when you choose to make them.</p> : (
              <>
                <p className="mt-4 text-xs leading-5 text-muted">These are simply your own notes over time, not an assessment.</p>
                <ul className="mt-4 space-y-3">
                  {counts.map(({ mood, count }) => (
                    <li key={mood} className="grid grid-cols-[110px_1fr_25px] items-center gap-3 text-xs">
                      <span>{mood}</span>
                      <span className="h-2 bg-[#eee8e2]"><span className="block h-full bg-[#bd8b8b]" style={{ width: `${(count / maxCount) * 100}%` }} /></span>
                      <span className="text-right text-muted">{count}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-7 grid gap-3">
                  {history.slice(0, 8).map((item) => (
                    <article key={item.id} className="glass-surface p-4">
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-sm font-medium">{item.mood}</span>
                        <time className="text-xs text-muted" dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString("en", { month: "short", day: "numeric" })}</time>
                      </div>
                      {item.note && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted">{item.note}</p>}
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
