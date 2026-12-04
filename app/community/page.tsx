import Link from "next/link";
import {
  blockPostAuthor,
  createComment,
  createPost,
  deleteCommunityPost,
  reportContent,
  togglePostBookmark,
  togglePostReaction,
} from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const categories = ["Heartbreak", "Relationships", "Unspoken Feelings", "Self-Doubt", "Loneliness", "Moving Forward", "Life & Personal Struggles"];
const errorMessages: Record<string, string> = {
  invalid: "Please add a post and choose a topic. Posts can be up to 3,000 characters.",
  publish: "Your post couldn’t be published. Please try again.",
  setup: "Community posting is unavailable until the database is configured.",
  comment: "Your reply couldn’t be posted. Please try again.",
  reaction: "Your reaction couldn’t be saved.",
  bookmark: "That post couldn’t be bookmarked.",
  report: "Your report couldn’t be submitted.",
  block: "That author couldn’t be blocked.",
  rate: "You’ve reached the short-term limit for that action. Please try again later.",
  delete: "That post couldn’t be deleted.",
};

type Post = {
  id: string;
  body: string;
  category: string;
  content_warning: string | null;
  anonymous_name: string;
  created_at: string;
};
type Comment = { id: string; post_id: string; body: string; anonymous_name: string; created_at: string };
const reactions = ["I understand", "Sending warmth", "You are not alone", "I relate", "Thank you for sharing"];
const reportReasons = ["Harassment or bullying", "Threat or violence", "Personal information", "Harmful advice", "Spam", "Other"];
type Reaction = { post_id: string; reaction: string };

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; posted?: string; commented?: string; reported?: string; blocked?: string; deleted?: string; q?: string; topic?: string }>;
}) {
  const params = await searchParams;
  let posts: Post[] = [];
  let comments: Comment[] = [];
  let signedIn = false;
  let myPostIds = new Set<string>();
  let bookmarkedIds = new Set<string>();
  let reactionCounts = new Map<string, number>();
  let loadError = false;
  const search = params.q?.trim().slice(0, 100) ?? "";
  const topic = categories.includes(params.topic ?? "") ? params.topic : "";
  const searchPattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    let postQuery = supabase.from("community_posts")
      .select("id, body, category, content_warning, anonymous_name, created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(30);
    if (topic) postQuery = postQuery.eq("category", topic);
    if (search) postQuery = postQuery.ilike("body", searchPattern);
    const [{ data: postData, error }, { data: { user } }] = await Promise.all([
      postQuery,
      supabase.auth.getUser(),
    ]);
    if (!error && postData) posts = postData as Post[];
    if (error) loadError = true;
    signedIn = Boolean(user);
    if (posts.length && !loadError) {
      const { data: commentData, error: commentError } = await supabase.from("community_comments")
        .select("id, post_id, body, anonymous_name, created_at")
        .in("post_id", posts.map((post) => post.id))
        .eq("status", "published")
        .order("created_at", { ascending: true })
        .limit(150);
      if (commentData) comments = commentData as Comment[];
      if (commentError) loadError = true;
      const { data: reactionData, error: reactionError } = await supabase.from("post_reactions")
        .select("post_id, reaction")
        .in("post_id", posts.map((post) => post.id))
        .limit(1000);
      if (reactionError) loadError = true;
      if (reactionData) {
        reactionCounts = (reactionData as Reaction[]).reduce((counts, reaction) => {
          const key = `${reaction.post_id}:${reaction.reaction}`;
          counts.set(key, (counts.get(key) ?? 0) + 1);
          return counts;
        }, new Map<string, number>());
      }
    }
    if (user && posts.length) {
      const [{ data: ownPosts, error: ownPostsError }, { data: bookmarks, error: bookmarksError }] = await Promise.all([
        supabase.rpc("my_authored_post_ids"),
        supabase.from("bookmarks").select("post_id").in("post_id", posts.map((post) => post.id)),
      ]);
      if (ownPosts) myPostIds = new Set((ownPosts as { post_id: string }[]).map((row) => row.post_id));
      if (bookmarks) bookmarkedIds = new Set(bookmarks.map((row) => row.post_id));
      if (ownPostsError || bookmarksError) loadError = true;
    }
  }
  return (
    <div className="page-shell py-14 sm:py-20">
      <div className="max-w-2xl">
        <p className="eyebrow">A community of real feelings</p>
        <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">You&apos;re not the only one.</h1>
        <p className="mt-4 leading-7 text-muted">Read gently. Share only what feels right. Community posts use a pseudonym; anonymity can’t prevent someone from recognizing details you choose to share.</p>
      </div>
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="Community stories" className="order-2 lg:order-1">
          <div className="mb-5 flex items-center justify-between border-b border-[#e5d9d1] pb-3">
            <h2 className="font-serif text-2xl">Recent stories</h2>
            <span className="text-xs text-muted">Shared anonymously</span>
          </div>
          <form method="get" className="mb-6 grid gap-2 sm:grid-cols-[1fr_220px_auto]">
            <label className="sr-only" htmlFor="community-search">Search stories</label>
            <input id="community-search" name="q" defaultValue={search} maxLength={100} placeholder="Search stories" className="border border-[#ded2ca] bg-white px-3 py-2.5 text-sm" />
            <label className="sr-only" htmlFor="community-topic">Filter by topic</label>
            <select id="community-topic" name="topic" defaultValue={topic} className="border border-[#ded2ca] bg-white px-3 py-2.5 text-sm">
              <option value="">All topics</option>{categories.map((category) => <option key={category}>{category}</option>)}
            </select>
            <button className="border border-[#c9aaa5] px-4 py-2 text-sm hover:bg-white">Find stories</button>
          </form>
          {params.commented && <p role="status" className="mb-4 text-sm text-[#476957]">Your reply has been shared anonymously.</p>}
          {params.reported && <p role="status" className="mb-4 text-sm text-[#476957]">Thank you. The report has been sent to moderators.</p>}
          {params.blocked && <p role="status" className="mb-4 text-sm text-[#476957]">You won’t see stories from that author again.</p>}
          {params.deleted && <p role="status" className="mb-4 text-sm text-[#476957]">Your post has been deleted.</p>}
          {params.error && <p role="alert" className="mb-4 text-sm text-[#8f3e43]">{errorMessages[params.error] ?? "That action couldn’t be completed."}</p>}
          {!isSupabaseConfigured() ? <SetupNotice feature="Community stories" /> : loadError ? (
            <p role="alert" className="border border-[#e6c6bf] bg-[#fbf1ed] p-5 text-sm">The community couldn’t be loaded just now. Please refresh and try again.</p>
          ) : posts.length === 0 ? (
            <div className="border border-[#e8dcd4] bg-white/70 p-7">
              <h3 className="font-serif text-xl">A quiet beginning.</h3>
              <p className="mt-2 text-sm leading-6 text-muted">There aren&apos;t any shared stories yet. If you feel ready, you can be the first.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#e5d9d1] border-y border-[#e5d9d1]">
              {posts.map((post) => (
                <article id={`post-${post.id}`} key={post.id} className="scroll-mt-24 py-6">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="font-medium text-mauve">{post.anonymous_name}</span>
                    <span aria-hidden="true">·</span><span>{post.category}</span>
                    <time dateTime={post.created_at}>{new Date(post.created_at).toLocaleDateString("en", { month: "short", day: "numeric" })}</time>
                  </div>
                  {post.content_warning ? (
                    <details className="mt-3">
                      <summary className="inline-block cursor-pointer bg-[#f1e8e2] px-2.5 py-1 text-xs text-mauve">Content note: {post.content_warning} · reveal story</summary>
                      <p className="mt-3 whitespace-pre-wrap text-[0.96rem] leading-7">{post.body}</p>
                    </details>
                  ) : <p className="mt-3 whitespace-pre-wrap text-[0.96rem] leading-7">{post.body}</p>}
                  {signedIn && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {reactions.map((reaction) => (
                        <form key={reaction} action={togglePostReaction}>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="reaction" value={reaction} />
                          <button className="border border-[#e4d8d0] px-2.5 py-1.5 text-xs text-mauve hover:bg-[#f3e9e5]">{reaction} <span aria-label={`${reactionCounts.get(`${post.id}:${reaction}`) ?? 0} reactions`}>{reactionCounts.get(`${post.id}:${reaction}`) ?? 0}</span></button>
                        </form>
                      ))}
                      <form action={togglePostBookmark}>
                        <input type="hidden" name="postId" value={post.id} />
                        <button className="px-2 py-1.5 text-xs text-muted underline underline-offset-4">{bookmarkedIds.has(post.id) ? "Saved" : "Save"}</button>
                      </form>
                      {myPostIds.has(post.id) && <form action={deleteCommunityPost}><input type="hidden" name="postId" value={post.id} /><button className="px-2 py-1.5 text-xs text-muted underline underline-offset-4">Delete your post</button></form>}
                    </div>
                  )}
                  {comments.filter((comment) => comment.post_id === post.id).length > 0 && (
                    <div className="mt-5 space-y-3 border-l border-[#dfd0c8] pl-4">
                      {comments.filter((comment) => comment.post_id === post.id).map((comment) => (
                        <div key={comment.id} className="text-sm leading-6">
                          <span className="text-xs text-mauve">{comment.anonymous_name}</span>
                          <p className="whitespace-pre-wrap">{comment.body}</p>
                          {signedIn && (
                            <details className="mt-1">
                              <summary className="w-fit cursor-pointer text-xs text-muted underline underline-offset-4">Report reply</summary>
                              <form action={reportContent} className="mt-2 flex flex-wrap gap-2">
                                <input type="hidden" name="targetId" value={comment.id} />
                                <input type="hidden" name="targetType" value="comment" />
                                <label className="sr-only" htmlFor={`report-comment-${comment.id}`}>Reason for report</label>
                                <select id={`report-comment-${comment.id}`} name="reason" className="border border-[#ded2ca] bg-white px-2 py-1 text-xs">{reportReasons.map((reason) => <option key={reason}>{reason}</option>)}</select>
                                <button className="border border-[#c9aaa5] px-3 py-1 text-xs">Send report</button>
                              </form>
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {signedIn && (
                    <div className="mt-4 flex flex-wrap gap-4">
                      <details>
                        <summary className="cursor-pointer text-xs text-muted underline underline-offset-4">Reply</summary>
                        <form action={createComment} className="mt-3 grid gap-2">
                          <input type="hidden" name="postId" value={post.id} />
                          <label className="sr-only" htmlFor={`reply-${post.id}`}>Write a supportive reply</label>
                          <textarea id={`reply-${post.id}`} name="body" maxLength={1500} rows={2} required placeholder="Offer care, not judgment…" className="w-full border border-[#ded2ca] bg-white px-3 py-2 text-sm" />
                          <button className="w-fit border border-[#c9aaa5] px-3 py-1.5 text-xs hover:bg-white">Share reply</button>
                        </form>
                      </details>
                      {!myPostIds.has(post.id) && (
                        <details>
                          <summary className="cursor-pointer text-xs text-muted underline underline-offset-4">Report or block</summary>
                          <div className="mt-3 flex flex-wrap gap-3">
                            <form action={reportContent} className="flex flex-wrap gap-2">
                              <input type="hidden" name="targetId" value={post.id} />
                              <input type="hidden" name="targetType" value="post" />
                              <label className="sr-only" htmlFor={`report-${post.id}`}>Reason for report</label>
                              <select id={`report-${post.id}`} name="reason" className="border border-[#ded2ca] bg-white px-2 py-1 text-xs">{reportReasons.map((reason) => <option key={reason}>{reason}</option>)}</select>
                              <button className="border border-[#c9aaa5] px-3 py-1 text-xs">Send report</button>
                            </form>
                            <form action={blockPostAuthor}>
                              <input type="hidden" name="postId" value={post.id} />
                              <button className="border border-[#ded2ca] px-3 py-1 text-xs text-muted">Block author</button>
                            </form>
                          </div>
                        </details>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
        <aside className="order-1 lg:order-2">
          <div className="border border-[#e8dcd4] bg-white/80 p-6">
            <p className="eyebrow">When you&apos;re ready</p>
            <h2 className="mt-2 font-serif text-2xl">Leave a little note.</h2>
            {params.error && <p role="alert" className="mt-3 text-sm text-[#8f3e43]">{errorMessages[params.error] ?? "We couldn’t publish that post."}</p>}
            {params.posted && <p role="status" className="mt-3 text-sm text-[#476957]">Your post is published anonymously.</p>}
            {!isSupabaseConfigured() ? <p className="mt-3 text-sm leading-6 text-muted">Posting will be available when community services are configured.</p> : signedIn ? (
              <form action={createPost} className="mt-5 grid gap-4">
                <label className="grid gap-1.5 text-sm">Your story<textarea name="body" rows={6} maxLength={3000} required placeholder="Write what feels true for you…" className="resize-y border border-[#ded2ca] bg-cream px-3 py-2.5 text-sm leading-6 placeholder:text-[#9b918c]" /></label>
                <label className="grid gap-1.5 text-sm">Topic<select name="category" required className="border border-[#ded2ca] bg-cream px-3 py-2.5">{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
                <label className="grid gap-1.5 text-sm">Optional content note<input name="contentWarning" maxLength={80} placeholder="For example: grief" className="border border-[#ded2ca] bg-cream px-3 py-2.5" /></label>
                <p className="text-xs leading-5 text-muted">Your post will show a pseudonym, not your account details. Please don&apos;t include identifying information.</p>
                <button className="rounded-full bg-rose px-5 py-3 text-sm text-white hover:bg-[#8f4e57]">Publish anonymously</button>
              </form>
            ) : (
              <div className="mt-4">
                <p className="text-sm leading-6 text-muted">Sign in to share a story. Your account identity stays separate from your public pseudonym.</p>
                <Link href="/auth" className="mt-4 inline-block rounded-full bg-rose px-5 py-3 text-sm text-white">Sign in to share</Link>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
