import Link from "next/link";
import { redirect } from "next/navigation";
import { togglePostBookmark } from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type Post = {
  id: string;
  body: string;
  category: string;
  content_warning: string | null;
  anonymous_name: string;
  created_at: string;
};

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string; error?: string }>;
}) {
  const params = await searchParams;
  if (!isSupabaseConfigured()) {
    return <div className="page-shell max-w-3xl py-16"><SetupNotice feature="Saved community stories" /></div>;
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=saved");
  const { data: bookmarks, error: bookmarkError } = await supabase.from("bookmarks")
    .select("post_id, created_at").order("created_at", { ascending: false }).limit(100);
  let posts: Post[] = [];
  let postError = false;
  if (bookmarks?.length) {
    const { data, error } = await supabase.from("community_posts")
      .select("id, body, category, content_warning, anonymous_name, created_at")
      .in("id", bookmarks.map((bookmark) => bookmark.post_id))
      .eq("status", "published");
    if (data) {
      const byId = new Map((data as Post[]).map((post) => [post.id, post]));
      posts = bookmarks.map(({ post_id }) => byId.get(post_id)).filter((post): post is Post => Boolean(post));
    }
    if (error) postError = true;
  }
  return (
    <div className="page-shell max-w-3xl py-14 sm:py-20">
      <p className="eyebrow">Kept close</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em]">Saved stories.</h1>
      <p className="mt-4 leading-7 text-muted">A private collection of community posts you chose to keep.</p>
      {params.updated && <p role="status" className="mt-5 text-sm text-[#476957]">Your saved stories have been updated.</p>}
      {(bookmarkError || postError) && <p role="alert" className="mt-5 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">Your saved stories couldn’t be loaded. Please try again.</p>}
      {!bookmarkError && !postError && bookmarks?.length === 0 && <p className="mt-7 border border-[#e8dcd4] bg-white/70 p-6 text-sm text-muted">Nothing saved yet. You can bookmark stories from the <Link className="soft-link" href="/community">community</Link>.</p>}
      {!bookmarkError && !postError && bookmarks && bookmarks.length > 0 && posts.length === 0 && (
        <div className="mt-7 border border-[#e8dcd4] bg-white/70 p-6">
          <p className="text-sm text-muted">Your saved stories are no longer available or are hidden by a block.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {bookmarks.map((bookmark) => (
              <form key={bookmark.post_id} action={togglePostBookmark}>
                <input type="hidden" name="postId" value={bookmark.post_id} />
                <input type="hidden" name="returnTo" value="saved" />
                <button className="text-xs underline underline-offset-4">Remove unavailable story</button>
              </form>
            ))}
          </div>
        </div>
      )}
      <div className="mt-8 divide-y divide-[#e5d9d1] border-y border-[#e5d9d1]">
        {posts.map((post) => (
          <article key={post.id} className="py-6">
            <p className="text-xs text-muted">{post.anonymous_name} · {post.category}</p>
            {post.content_warning ? (
              <details className="mt-3">
                <summary className="inline-block cursor-pointer bg-[#f1e8e2] px-2.5 py-1 text-xs text-mauve">Content note: {post.content_warning} · reveal story</summary>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{post.body}</p>
              </details>
            ) : <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{post.body}</p>}
            <form action={togglePostBookmark} className="mt-4">
              <input type="hidden" name="postId" value={post.id} />
              <input type="hidden" name="returnTo" value="saved" />
              <button className="text-xs text-muted underline underline-offset-4">Remove from saved</button>
            </form>
          </article>
        ))}
      </div>
    </div>
  );
}
