import Link from "next/link";
import { ArrowDown, ArrowRight, BookHeart, MessageCircleHeart, Sparkles, Users } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type Highlight = {
  id: string;
  body: string;
  category: string;
  content_warning: string | null;
  anonymous_name: string;
};

const doors = [
  { icon: MessageCircleHeart, title: "I’m not okay", copy: "You can start with one sentence.", href: "/companion?mode=listen" },
  { icon: Users, title: "I want a buddy", copy: "Meet someone anonymously over a shared interest.", href: "/match-buddy" },
  { icon: BookHeart, title: "I have a lot to say", copy: "Let the words out, just for you.", href: "/journal" },
  { icon: Sparkles, title: "I need some clarity", copy: "Make room to untangle a thought.", href: "/companion?mode=understand" },
  { icon: ArrowDown, title: "I just want to read", copy: "Find a little understanding in others.", href: "/community" },
];

export default async function HomePage() {
  let highlights: Highlight[] = [];
  let highlightError = false;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase.from("community_posts")
      .select("id, body, category, content_warning, anonymous_name")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(2);
    if (error) highlightError = true;
    if (data) highlights = data as Highlight[];
  }
  return (
    <>
      <section className="page-shell grid min-h-[620px] items-center gap-12 py-16 md:grid-cols-[1.1fr_.9fr] md:py-20">
        <div className="max-w-[620px]">
          <p className="eyebrow mb-6">A softer place to land</p>
          <h1 className="font-serif text-[clamp(3.5rem,8vw,6.6rem)] leading-[.99] tracking-[-.065em]">
            How are you,<br /><span className="text-rose">really?</span>
          </h1>
          <p className="mt-7 max-w-[470px] text-lg leading-8 text-muted">
            Whatever you&apos;re carrying today, you don&apos;t have to carry it silently.
          </p>
          <p className="mt-3 max-w-[460px] text-sm leading-6 text-muted">
            Some feelings are difficult to explain. You don&apos;t have to explain them perfectly here.
          </p>
          <a href="#find-your-way" className="focus-ring mt-9 inline-flex items-center gap-2 rounded-full bg-rose px-6 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#8f4e57]">
            Find your way in <ArrowRight size={16} />
          </a>
        </div>
        <div className="relative mx-auto w-full max-w-[430px]">
          <div className="absolute -left-7 top-10 h-40 w-40 rounded-full bg-[#f0dfda] blur-2xl" aria-hidden="true" />
          <div className="relative border border-[#e8dcd4] bg-[#fffdfa] p-8 shadow-quiet sm:p-10">
            <p className="eyebrow">A note for today</p>
            <p className="mt-7 font-serif text-[2rem] leading-[1.3] tracking-[-.035em]">
              You don&apos;t need to have the right words to begin.
            </p>
            <div className="mt-8 h-px bg-[#e9e1d9]" />
            <p className="mt-5 text-sm leading-6 text-muted">
              You can talk, write, read, or simply stay for a while.
            </p>
          </div>
          <div className="relative ml-auto mt-4 w-[75%] border border-[#e8dcd4] bg-[#f3e9e5] px-5 py-4">
            <p className="text-xs uppercase tracking-[.13em] text-mauve">No pressure. No perfect words.</p>
          </div>
        </div>
      </section>

      <section id="find-your-way" className="border-y border-[#e9e1d9] bg-[#f5f0e9]">
        <div className="page-shell py-16 sm:py-20">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="eyebrow">Start wherever you are</p>
              <h2 className="mt-3 font-serif text-3xl tracking-[-.04em] sm:text-4xl">There&apos;s no wrong way in.</h2>
            </div>
            <p className="max-w-xs text-sm leading-6 text-muted">Take what feels helpful. Leave the rest for another day.</p>
          </div>
          <div className="grid border-l border-t border-[#e1d6ce] sm:grid-cols-2 lg:grid-cols-5">
            {doors.map(({ icon: Icon, title, copy, href }) => (
              <Link key={title} href={href} className="focus-ring group border-b border-r border-[#e1d6ce] bg-cream p-6 transition-colors hover:bg-white sm:p-7">
                <span className="mb-8 grid h-10 w-10 place-items-center rounded-full bg-[#f0e2df] text-rose"><Icon size={18} /></span>
                <span className="block font-serif text-xl">{title}</span>
                <span className="mt-2 block text-sm leading-6 text-muted">{copy}</span>
                <span className="mt-6 block text-rose transition-transform group-hover:translate-x-1" aria-hidden="true">↗</span>
                <span className="sr-only">Explore {title}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="page-shell grid gap-12 py-20 md:grid-cols-2 md:items-center md:py-28">
        <div>
          <p className="eyebrow">Here, you set the pace</p>
          <h2 className="mt-4 max-w-lg font-serif text-4xl leading-tight tracking-[-.045em] sm:text-5xl">
            A little more room to be human.
          </h2>
          <p className="mt-5 max-w-lg text-base leading-7 text-muted">
            Heartspace brings a thoughtful AI companion, a private journal, anonymous stories, and opt-in peer connections together in one gentle place.
          </p>
        </div>
        <div className="grid gap-0 border-y border-[#e5d9d1]">
          {[
            ["01", "Talk it through", "Choose whether you want listening, advice, or a few questions to help you reflect.", "/companion"],
            ["02", "Put it into words", "Write privately. Your journal is yours alone.", "/journal"],
            ["03", "Feel less alone", "Read and share with care in an anonymous community.", "/community"],
          ].map(([number, title, copy, href]) => (
            <Link key={number} href={href} className="focus-ring grid grid-cols-[44px_1fr_20px] items-start gap-4 border-b border-[#e5d9d1] py-5 last:border-0">
              <span className="pt-1 text-xs text-rose">{number}</span>
              <span><span className="font-medium">{title}</span><span className="mt-1 block text-sm leading-6 text-muted">{copy}</span></span>
              <ArrowRight size={16} className="mt-1 text-rose" />
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y border-[#e9e1d9] bg-[#f5f0e9]">
        <div className="page-shell grid gap-12 py-16 md:grid-cols-2 md:py-20">
          <div>
            <p className="eyebrow">From the community</p>
            <h2 className="mt-3 font-serif text-3xl tracking-[-.04em]">Words shared with care.</h2>
            {highlightError ? (
              <p role="alert" className="mt-4 text-sm leading-6 text-muted">Community highlights couldn’t be loaded right now. You can still visit the <Link className="soft-link" href="/community">community</Link>.</p>
            ) : highlights.length === 0 ? (
              <p className="mt-4 text-sm leading-6 text-muted">When stories are shared, you&apos;ll find a few here. There&apos;s no pressure to write one yourself.</p>
            ) : (
              <div className="mt-5 divide-y divide-[#e1d6ce] border-y border-[#e1d6ce]">
                {highlights.map((post) => (
                  <article key={post.id} className="py-4">
                    <p className="text-xs text-muted">{post.anonymous_name} · {post.category}</p>
                    {post.content_warning ? (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs text-mauve">Content note: {post.content_warning} · reveal story</summary>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{post.body}</p>
                      </details>
                    ) : <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm leading-6">{post.body}</p>}
                  </article>
                ))}
              </div>
            )}
            <Link href="/community" className="soft-link mt-5 inline-block text-sm">Explore anonymous stories</Link>
          </div>
          <div className="flex flex-col justify-between border-l border-[#dfd3cb] pl-7 md:pl-10">
            <div>
              <p className="eyebrow">A Little Reminder</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight tracking-[-.04em]">What have you been carrying silently?</h2>
              <p className="mt-4 max-w-md text-sm leading-6 text-muted">No need to solve it. Sometimes it helps to give a thought a little room.</p>
            </div>
            <Link href="/reflection" className="focus-ring mt-7 inline-flex w-fit items-center gap-2 rounded-full border border-[#c9aaa5] px-5 py-3 text-sm hover:bg-white/70">Sit with a prompt <ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>

      <section className="bg-[#eee2dd]">
        <div className="page-shell flex flex-col gap-6 py-14 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow">Your words belong to you</p>
            <h2 className="mt-3 max-w-xl font-serif text-3xl leading-tight tracking-[-.04em]">Privacy isn&apos;t an extra. It&apos;s where we begin.</h2>
          </div>
          <Link href="/privacy" className="focus-ring inline-flex w-fit items-center gap-2 rounded-full border border-[#c9aaa5] px-5 py-3 text-sm hover:bg-white/50">
            Our privacy promise <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </>
  );
}
