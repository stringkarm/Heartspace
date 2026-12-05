"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, RotateCcw, Trash2 } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
type Mode = "listen" | "advice" | "understand" | "explore";

const modes: { value: Mode; label: string; detail: string }[] = [
  { value: "listen", label: "Just listen", detail: "No advice unless I ask" },
  { value: "advice", label: "Advice", detail: "Think through possible next steps" },
  { value: "understand", label: "Find clarity", detail: "Ask gentle questions" },
  { value: "explore", label: "Find the words", detail: "Help me name what’s here" },
];

const starters = [
  "Something has been weighing on me",
  "I’m not sure how I feel",
  "I could use a different perspective",
];

export function CompanionChat({ initialMode }: { initialMode: string }) {
  const [mode, setMode] = useState<Mode>(modes.find((item) => item.value === initialMode)?.value ?? "listen");
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retryMessages, setRetryMessages] = useState<Message[] | null>(null);
  const [chatNotice, setChatNotice] = useState("");
  const threadEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const selectedEntry = sessionStorage.getItem("heartspace-explicit-reflection");
    if (selectedEntry) {
      sessionStorage.removeItem("heartspace-explicit-reflection");
      setText(selectedEntry);
      setChatNotice("You chose to share this journal excerpt for reflection. It will only be sent when you press Send.");
    }
  }, []);

  useEffect(() => {
    threadEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, error, notice]);

  async function requestReply(conversation: Message[]) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/companion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, messages: conversation.slice(-4) }),
      });
      const result = await response.json();
      if (!response.ok) {
        setNotice(result.notice ?? "");
        setError(result.error ?? "The companion is unavailable right now. Please try again later.");
        setRetryMessages(conversation);
        return;
      }
      if (typeof result.message !== "string" || !result.message.trim()) {
        setError("The companion returned an empty response. Please try again.");
        setRetryMessages(conversation);
        return;
      }
      setMessages([...conversation, { role: "assistant", content: result.message }]);
      setNotice(result.notice ?? "");
      setRetryMessages(null);
    } catch {
      setError("We couldn’t reach the companion. Check your connection and try again.");
      setRetryMessages(conversation);
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setText("");
    setChatNotice("");
    setRetryMessages(null);
    await requestReply(nextMessages);
  }

  function clearConversation() {
    setMessages([]);
    setError("");
    setNotice("");
    setChatNotice("");
    setRetryMessages(null);
    setText("");
  }

  return (
    <section aria-label="AI companion conversation" className="overflow-hidden border border-[#e8dcd4] bg-white/90 shadow-quiet">
      <div className="flex flex-col gap-5 border-b border-[#e9e1d9] bg-[#fffdfa] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#819783]" aria-hidden="true" />
            <p className="text-sm font-semibold">Your conversation</p>
            <span className="border border-[#e5d9d1] px-2 py-0.5 text-[0.65rem] uppercase tracking-[.1em] text-muted">Private to this page</span>
          </div>
          <p className="mt-1 text-xs text-muted">Choose what kind of support feels right. You can change it at any time.</p>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={clearConversation} disabled={busy} className="inline-flex w-fit items-center gap-2 text-xs text-muted underline underline-offset-4 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50">
            <Trash2 size={13} /> Start fresh
          </button>
        )}
      </div>

      <div className="grid gap-2 border-b border-[#e9e1d9] p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
        {modes.map((item) => (
          <button
            type="button"
            key={item.value}
            aria-pressed={mode === item.value}
            onClick={() => setMode(item.value)}
            className={`focus-ring border px-3 py-3 text-left transition duration-200 hover:-translate-y-0.5 ${mode === item.value ? "border-[#b87b7c] bg-[#f4e9e6]" : "border-[#e8dcd4] bg-white hover:bg-cream"}`}
          >
            <span className="block text-sm font-medium">{item.label}</span>
            <span className="mt-1 block text-xs leading-5 text-muted">{item.detail}</span>
          </button>
        ))}
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label="Conversation messages"
        className="max-h-[55vh] min-h-64 space-y-4 overflow-y-auto p-5 sm:p-7"
      >
        {messages.length === 0 ? (
          <div className="py-2">
            <p className="max-w-md font-serif text-2xl leading-relaxed text-mauve">You can start anywhere. What&apos;s been on your mind?</p>
            <p className="mt-2 text-sm text-muted">A few ways to begin, if that helps:</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {starters.map((starter) => (
                <button key={starter} type="button" onClick={() => { setText(starter); setChatNotice(""); }} className="focus-ring border border-[#e4d8d0] px-3 py-2 text-xs text-mauve transition-colors hover:bg-[#f5eeea]">
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : messages.map((message, index) => (
          <div key={`${index}-${message.role}`} className={`max-w-[92%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-7 sm:max-w-[85%] ${message.role === "user" ? "ml-auto border border-white/70 bg-[#f3e9e5]" : "border-l-2 border-[#c99a98] bg-white/70"}`}>
            <p className="mb-1 text-[0.65rem] font-semibold uppercase tracking-[.12em] text-muted">{message.role === "user" ? "You" : "Heartspace companion"}</p>
            {message.content}
          </div>
        ))}
        {chatNotice && <p className="border-l-2 border-[#c99a98] bg-[#f8f2ed] px-3 py-2 text-xs leading-5 text-muted">{chatNotice}</p>}
        {busy && <p className="text-sm text-muted" role="status">{mode === "advice" ? "Thinking through some helpful next steps…" : "Taking a moment to listen…"}</p>}
        {error && (
          <div className="border border-[#e6c6bf] bg-[#fbf1ed] p-4" role="alert">
            <p className="text-sm text-[#78464a]">{error}</p>
            {retryMessages && <button type="button" onClick={() => requestReply(retryMessages)} disabled={busy} className="mt-3 inline-flex items-center gap-2 text-xs text-[#78464a] underline underline-offset-4 disabled:opacity-50"><RotateCcw size={13} /> Try again</button>}
          </div>
        )}
        {notice && <p className="border border-[#e8dcd4] bg-[#faf7f2] p-3 text-sm leading-6 text-muted">{notice}</p>}
        <div ref={threadEnd} />
      </div>

      <form onSubmit={sendMessage} className="border-t border-[#e9e1d9] bg-[#fffdfa] p-4 sm:p-6">
        <label htmlFor="companion-message" className="sr-only">Your message</label>
        <textarea
          id="companion-message"
          value={text}
          onChange={(event) => { setText(event.target.value); setChatNotice(""); }}
          maxLength={4000}
          rows={3}
          placeholder="Take your time. You can say as much or as little as you want."
          className="w-full resize-y border border-[#ded2ca] bg-cream px-4 py-3 text-sm leading-6 placeholder:text-[#9b918c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#a65f68]"
          disabled={busy}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="max-w-md text-xs leading-5 text-muted">Your messages are sent to the configured AI provider to generate replies. They aren&apos;t saved to your Heartspace account.</p>
            <p className="mt-1 text-[0.68rem] text-muted" aria-live="polite">{text.length}/4000 characters</p>
          </div>
          <button type="submit" disabled={busy || !text.trim()} className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8f4e57] disabled:cursor-not-allowed disabled:opacity-50">
            Send <ArrowUp size={15} />
          </button>
        </div>
      </form>
    </section>
  );
}
