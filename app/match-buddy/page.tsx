import Link from "next/link";
import { redirect } from "next/navigation";
import {
  blockBuddy,
  endBuddyConversation,
  reportBuddyMessage,
  requestBuddy,
  respondBuddyRequest,
  saveBuddyProfile,
  sendBuddyMessage,
} from "@/app/actions";
import { SetupNotice } from "@/components/setup-notice";
import { BUDDY_INTERESTS, BUDDY_REPORT_REASONS } from "@/lib/match-buddy";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type BuddyProfile = {
  user_id: string;
  alias: string;
  interests: string[];
  is_available: boolean;
  is_restricted?: boolean;
};
type BuddyRequest = {
  id: string;
  requester_id: string;
  recipient_id: string;
  shared_interest: string;
  status: "pending" | "accepted" | "declined" | "cancelled" | "ended";
  created_at: string;
};
type BuddyMessage = {
  id: string;
  request_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

const statusMessages: Record<string, string> = {
  "profile-saved": "Your anonymous card was updated.",
  "request-sent": "Your request was sent. You can message only if they accept.",
  "request-accepted": "Connection accepted. You can start chatting.",
  "request-closed": "The request was closed.",
  "message-sent": "Your message was sent.",
  "conversation-ended": "The conversation has ended. You can still review its history.",
  "buddy-blocked": "The account was blocked and the conversation ended.",
  "buddy-reported": "Your report was sent to the moderation team.",
};
const errorMessages: Record<string, string> = {
  setup: "The Match Buddy database tables are not available yet. Apply the migration listed below.",
  profile: "Choose between 1 and 5 interests, then try saving your card again.",
  age: "Match Buddy is for adults. Confirm that you are 18 or older to create a card.",
  request: "We couldn’t send or update that request. It may have already changed.",
  duplicate: "There is already an open or active request between these accounts.",
  message: "We couldn’t send that message. The conversation may have ended or reached its short-term limit.",
  block: "We couldn’t block that account. Please refresh and try again.",
  report: "We couldn’t submit the report. Please try again.",
  restricted: "Your Match Buddy card has been restricted after a report. It is hidden from discovery and open chats have ended. Contact the service operator through their published support channel if you believe this was a mistake.",
};

export default async function MatchBuddyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; status?: string; conversation?: string }>;
}) {
  const params = await searchParams;
  if (!isSupabaseConfigured()) {
    return <div className="page-shell max-w-3xl py-16"><SetupNotice feature="Match Buddy" /></div>;
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=%2Fmatch-buddy");

  const { data: profileData, error: profileError } = await supabase.from("buddy_profiles")
    .select("user_id, alias, interests, is_available, is_restricted")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    const buddyTablesMissing = profileError.code === "PGRST205" || profileError.code === "42P01";
    return (
      <div className="page-shell max-w-3xl py-16">
        <p className="eyebrow">Match Buddy setup</p>
        <h1 className="mt-3 font-serif text-4xl">{buddyTablesMissing ? "One database step remains." : "We couldn’t load your Buddy card."}</h1>
        {buddyTablesMissing ? (
          <p className="mt-4 text-sm leading-7 text-muted">
            In your Supabase project&apos;s SQL Editor, apply
            {" "}<code className="bg-white px-1.5 py-0.5">supabase/migrations/202612050002_match_buddy.sql</code>.
            {" "}For a new database, apply <code className="bg-white px-1.5 py-0.5">202612050001_heartspace_core.sql</code> first.
            {" "}Do not rerun the core migration if it has already been applied. No database password belongs in this app or in chat.
          </p>
        ) : (
          <p className="mt-4 text-sm leading-7 text-muted">Check that the Supabase project URL and publishable key are configured correctly, then refresh. Your existing Buddy data has not been changed.</p>
        )}
      </div>
    );
  }
  const profile = profileData as BuddyProfile | null;

  const [{ data: requestData, error: requestError }, { data: candidatesData, error: candidatesError }] = await Promise.all([
    supabase.from("buddy_requests")
      .select("id, requester_id, recipient_id, shared_interest, status, created_at")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(60),
    profile?.is_available
      ? supabase.from("buddy_profiles")
          .select("user_id, alias, interests, is_available")
          .eq("is_available", true)
          .neq("user_id", user.id)
          .overlaps("interests", profile.interests)
          .order("created_at", { ascending: false })
          .limit(24)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const requests = (requestData ?? []) as BuddyRequest[];
  const candidates = (candidatesData ?? []) as BuddyProfile[];
  const loadError = Boolean(requestError || candidatesError);
  const otherIds = [...new Set([
    ...candidates.map((candidate) => candidate.user_id),
    ...requests.map((request) => request.requester_id === user.id ? request.recipient_id : request.requester_id),
  ])];
  const { data: otherProfiles } = otherIds.length
    ? await supabase.from("buddy_profiles").select("user_id, alias, interests, is_available").in("user_id", otherIds)
    : { data: [] };
  const aliases = new Map(((otherProfiles ?? []) as BuddyProfile[]).map((other) => [other.user_id, other.alias]));
  const incoming = requests.filter((request) => request.recipient_id === user.id && request.status === "pending");
  const outgoing = requests.filter((request) => request.requester_id === user.id && request.status === "pending");
  const conversations = requests.filter((request) => request.status === "accepted" || request.status === "ended");
  const selectedConversation = conversations.find((request) => request.id === params.conversation);
  let messages: BuddyMessage[] = [];
  let messageLoadError = false;
  if (selectedConversation) {
    const { data, error } = await supabase.from("buddy_messages")
      .select("id, request_id, sender_id, body, created_at")
      .eq("request_id", selectedConversation.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) messageLoadError = true;
    if (data) messages = (data as BuddyMessage[]).reverse();
  }

  return (
    <div className="page-shell max-w-5xl py-14 sm:py-20">
      <p className="eyebrow">A real person, when you feel ready</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">Find a Match Buddy.</h1>
      <p className="mt-4 max-w-2xl leading-7 text-muted">
        Browse adults who share an interest. Your card uses a generated alias, not your name or email. You choose whether to appear, and the other person must accept before either of you can message.
      </p>
      <div className="mt-6 border-l-2 border-[#c99a98] bg-[#f2e8e4] px-5 py-4 text-sm leading-6">
        <p className="font-medium">A few boundaries for your safety</p>
        <p className="mt-1 text-muted">Match Buddy is peer conversation, not professional or crisis support. Don&apos;t share your full name, address, workplace, school, or contact details. Chats are stored in Supabase for participants; they aren&apos;t end-to-end encrypted. You can report a message, block someone, or end a chat.</p>
        <Link href="/safety" className="soft-link mt-2 inline-block text-xs">Read safety information</Link>
      </div>

      {params.status && statusMessages[params.status] && <p role="status" className="mt-5 text-sm text-[#476957]">{statusMessages[params.status]}</p>}
      {params.error && <p role="alert" className="mt-5 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm text-[#78464a]">{errorMessages[params.error] ?? "That action couldn’t be completed."}</p>}
      {loadError && <p role="alert" className="mt-5 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm">Some buddy information couldn’t be loaded. Refresh and try again.</p>}

      <section className="mt-10 border border-[#e8dcd4] bg-white/80 p-6 sm:p-8">
        <p className="eyebrow">Your anonymous card</p>
        <h2 className="mt-2 font-serif text-2xl">{profile ? profile.alias : "Choose what you’d like to connect over."}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">Pick 1–5 interests. No photo, bio, location, or contact details are collected for this feature.</p>
        {profile?.is_restricted ? (
          <p className="mt-5 border border-[#e6c6bf] bg-[#fbf1ed] p-4 text-sm leading-6 text-[#78464a]">
            Your card is unavailable following a report. Open chats have ended and the card cannot be re-enabled from this page.
          </p>
        ) : <form action={saveBuddyProfile} className="mt-5">
          <fieldset>
            <legend className="sr-only">Choose your interests</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {BUDDY_INTERESTS.map((interest) => (
                <label key={interest} className="flex items-center gap-2 border border-[#e8dcd4] bg-cream px-3 py-2.5 text-sm">
                  <input type="checkbox" name="interest" value={interest} defaultChecked={profile?.interests.includes(interest)} />
                  {interest}
                </label>
              ))}
            </div>
          </fieldset>
          {!profile && (
            <label className="mt-5 flex items-start gap-2 text-sm leading-6">
              <input type="checkbox" name="confirmAdult" required className="mt-1" />
              I confirm I am 18 or older. No birth date is collected.
            </label>
          )}
          <label className="mt-5 flex items-start gap-2 text-sm leading-6">
            <input type="checkbox" name="available" defaultChecked={profile?.is_available} className="mt-1" />
            Show my anonymous card to adults who share my interests.
          </label>
          <p className="mt-3 text-xs leading-5 text-muted">You can turn this off at any time. Turning it off hides your card from new searches; existing requests and chats remain in your inbox.</p>
          <button className="mt-5 rounded-full bg-rose px-5 py-3 text-sm text-white hover:bg-[#8f4e57]">Save my card</button>
        </form>}
      </section>

      {profile?.is_available && !profile.is_restricted && (
        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#e5d9d1] pb-3">
            <div>
              <p className="eyebrow">Shared interests</p>
              <h2 className="mt-2 font-serif text-2xl">People open to a conversation.</h2>
            </div>
            <span className="text-xs text-muted">Only active adult cards appear</span>
          </div>
          {candidates.length === 0 ? (
            <p className="mt-5 border border-[#e8dcd4] bg-white/70 p-5 text-sm leading-6 text-muted">No one is available with these interests right now. You can change your interests or check back later.</p>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {candidates.map((candidate) => {
                const common = profile.interests.filter((interest) => candidate.interests.includes(interest));
                const alreadyRequested = requests.some((request) =>
                  (request.requester_id === user.id && request.recipient_id === candidate.user_id
                    || request.requester_id === candidate.user_id && request.recipient_id === user.id)
                  && ["pending", "accepted"].includes(request.status),
                );
                return (
                  <article key={candidate.user_id} className="border border-[#e8dcd4] bg-white/80 p-5">
                    <p className="text-xs uppercase tracking-[.12em] text-muted">Anonymous adult</p>
                    <h3 className="mt-2 font-serif text-xl">{candidate.alias}</h3>
                    <p className="mt-3 text-xs text-muted">You both enjoy</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {common.map((interest) => <li key={interest} className="bg-[#f3e9e5] px-2.5 py-1 text-xs text-mauve">{interest}</li>)}
                    </ul>
                    {alreadyRequested ? (
                      <p className="mt-4 text-xs text-muted">You already have an open or active connection.</p>
                    ) : (
                      <form action={requestBuddy} className="mt-5">
                        <input type="hidden" name="recipientId" value={candidate.user_id} />
                        <input type="hidden" name="sharedInterest" value={common[0]} />
                        <button className="rounded-full border border-[#c9aaa5] px-4 py-2 text-sm hover:bg-[#f8f2ed]">Request to talk</button>
                      </form>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="border-b border-[#e5d9d1] pb-3 font-serif text-2xl">Requests for you</h2>
          {incoming.length === 0 ? <p className="mt-4 text-sm text-muted">No new requests yet.</p> : (
            <div className="mt-4 space-y-3">
              {incoming.map((request) => (
                <article key={request.id} className="border border-[#e8dcd4] bg-white/80 p-4">
                  <p className="font-medium">{aliases.get(request.requester_id) ?? "Anonymous buddy"}</p>
                  <p className="mt-1 text-sm text-muted">You both enjoy {request.shared_interest}.</p>
                  <div className="mt-4 flex gap-2">
                    {(["accept", "decline"] as const).map((decision) => (
                      <form key={decision} action={respondBuddyRequest}>
                        <input type="hidden" name="requestId" value={request.id} />
                        <input type="hidden" name="decision" value={decision} />
                        <button className={decision === "accept" ? "rounded-full bg-rose px-4 py-2 text-xs text-white" : "rounded-full border border-[#ded2ca] px-4 py-2 text-xs"}>{decision === "accept" ? "Accept" : "Decline"}</button>
                      </form>
                    ))}
                  </div>
                  <details className="mt-4">
                    <summary className="cursor-pointer text-xs text-[#82474a] underline underline-offset-4">Block this account instead</summary>
                    <form action={blockBuddy} className="mt-2">
                      <input type="hidden" name="requestId" value={request.id} />
                      <button className="rounded-full border border-[#c88e89] px-3 py-1.5 text-xs text-[#82474a]">Confirm block</button>
                    </form>
                  </details>
                </article>
              ))}
            </div>
          )}
        </section>
        <section>
          <h2 className="border-b border-[#e5d9d1] pb-3 font-serif text-2xl">Your open requests</h2>
          {outgoing.length === 0 ? <p className="mt-4 text-sm text-muted">You haven’t sent any open requests.</p> : (
            <div className="mt-4 space-y-3">
              {outgoing.map((request) => (
                <article key={request.id} className="flex flex-wrap items-center justify-between gap-3 border border-[#e8dcd4] bg-white/80 p-4">
                  <p className="text-sm">{aliases.get(request.recipient_id) ?? "Anonymous buddy"} · {request.shared_interest}</p>
                  <form action={respondBuddyRequest}>
                    <input type="hidden" name="requestId" value={request.id} />
                    <input type="hidden" name="decision" value="cancel" />
                    <button className="text-xs text-muted underline underline-offset-4">Cancel request</button>
                  </form>
                  <details>
                    <summary className="cursor-pointer text-xs text-[#82474a] underline underline-offset-4">Block</summary>
                    <form action={blockBuddy} className="mt-2">
                      <input type="hidden" name="requestId" value={request.id} />
                      <button className="rounded-full border border-[#c88e89] px-3 py-1.5 text-xs text-[#82474a]">Confirm block</button>
                    </form>
                  </details>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="mt-12">
        <h2 className="border-b border-[#e5d9d1] pb-3 font-serif text-2xl">Your conversations</h2>
        {conversations.length === 0 ? <p className="mt-4 text-sm text-muted">When a request is accepted, your private conversation will appear here.</p> : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {conversations.map((request) => {
              const otherId = request.requester_id === user.id ? request.recipient_id : request.requester_id;
              return (
                <Link key={request.id} href={`/match-buddy?conversation=${request.id}#chat`} className="focus-ring border border-[#e8dcd4] bg-white/80 p-4 hover:bg-[#fffdfa]">
                  <span className="block font-medium">{aliases.get(otherId) ?? "Anonymous buddy"}</span>
                  <span className="mt-1 block text-xs text-muted">{request.shared_interest} · {request.status === "accepted" ? "Active" : "Ended"}</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {selectedConversation && (
        <section id="chat" className="mt-8 scroll-mt-24 border border-[#e8dcd4] bg-white/90 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e9e1d9] pb-4">
            <div>
              <p className="eyebrow">{selectedConversation.status === "accepted" ? "Private conversation" : "Conversation ended"}</p>
              <h2 className="mt-1 font-serif text-2xl">{aliases.get(selectedConversation.requester_id === user.id ? selectedConversation.recipient_id : selectedConversation.requester_id) ?? "Anonymous buddy"}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedConversation.status === "accepted" && (
                <form action={endBuddyConversation}>
                  <input type="hidden" name="requestId" value={selectedConversation.id} />
                  <button className="rounded-full border border-[#ded2ca] px-3 py-2 text-xs">End conversation</button>
                </form>
              )}
              <form action={blockBuddy}>
                <input type="hidden" name="requestId" value={selectedConversation.id} />
                <button className="rounded-full border border-[#c88e89] px-3 py-2 text-xs text-[#82474a]">Block buddy</button>
              </form>
            </div>
          </div>
          {messageLoadError ? (
            <p role="alert" className="mt-4 text-sm text-[#82474a]">Messages couldn’t be loaded. Refresh and try again.</p>
          ) : messages.length === 0 ? (
            <p className="py-7 text-sm text-muted">Say hello when you’re ready. Keep identifying details private.</p>
          ) : (
            <div className="my-5 max-h-[50vh] space-y-4 overflow-y-auto">
              {messages.map((message) => (
                <article key={message.id} className={`max-w-[90%] border px-4 py-3 ${message.sender_id === user.id ? "ml-auto border-[#e8dcd4] bg-[#f3e9e5]" : "border-[#e8dcd4] bg-cream"}`}>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[.1em] text-muted">{message.sender_id === user.id ? "You" : aliases.get(message.sender_id) ?? "Anonymous buddy"}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{message.body}</p>
                  {message.sender_id !== user.id && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs text-muted underline underline-offset-4">Report this message</summary>
                      <form action={reportBuddyMessage} className="mt-2 grid gap-2">
                        <input type="hidden" name="messageId" value={message.id} />
                        <label className="text-xs">Reason
                          <select name="reason" className="ml-2 border border-[#ded2ca] bg-white px-2 py-1">
                            {BUDDY_REPORT_REASONS.map((reason) => <option key={reason}>{reason}</option>)}
                          </select>
                        </label>
                        <label className="grid gap-1 text-xs">Optional note for moderators
                          <textarea name="details" maxLength={500} rows={2} className="border border-[#ded2ca] bg-white px-2 py-1.5" />
                        </label>
                        <button className="w-fit rounded-full border border-[#c88e89] px-3 py-1.5 text-xs text-[#82474a]">Send private report</button>
                      </form>
                    </details>
                  )}
                </article>
              ))}
            </div>
          )}
          {selectedConversation.status === "accepted" && (
            <form action={sendBuddyMessage} className="mt-5 grid gap-3 border-t border-[#e9e1d9] pt-5">
              <input type="hidden" name="requestId" value={selectedConversation.id} />
              <label htmlFor="buddy-message" className="text-sm font-medium">Your message</label>
              <textarea id="buddy-message" name="body" maxLength={2000} rows={3} required className="border border-[#ded2ca] bg-cream px-3 py-2.5 text-sm leading-6" placeholder="Say hello, or start with what you both enjoy…" />
              <p className="text-xs leading-5 text-muted">Messages are stored for both participants. Don’t include contact details or anything you wouldn’t want saved.</p>
              <button className="w-fit rounded-full bg-rose px-5 py-2.5 text-sm text-white hover:bg-[#8f4e57]">Send message</button>
            </form>
          )}
        </section>
      )}

      <p className="mt-8 text-xs leading-5 text-muted">If someone may be in immediate danger, encourage them to contact local emergency services or a trusted person. Match Buddies are peers, not crisis responders.</p>
    </div>
  );
}
