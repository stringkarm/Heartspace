"use client";

import { FormEvent, useEffect, useState } from "react";
import { Send, Trash2 } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
type Mode = "listen" | "advice" | "understand" | "explore";

const modes: { value: Mode; label: string; detail: string }[] = [
  { value: "listen", label: "Just listen", detail: "Stay with what I’m feeling" },
  { value: "advice", label: "Offer advice", detail: "Help me think about next steps" },
  { value: "understand", label: "Help me understand", detail: "Ask me thoughtful questions" },
  { value: "explore", label: "I don’t know yet", detail: "Help me find the words" },
];

export function CompanionChat({ initialMode }: { initialMode: string }) {
  const [mode, setMode] = useState<Mode>(
    modes.some((item) => item.value === initialMode) ? (initialMode as Mode) : "listen",
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const selectedEntry = sessionStorage.getItem("heartspace-explicit-reflection");
    if (selectedEntry) {
      sessionStorage.removeItem("heartspace-explicit-reflection");
      setMessages([{ role: "user", content: selectedEntry }]);
    }
  }, []);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setText("");
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const response = await fetch("/api/companion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, messages: nextMessages.slice(-12) }),
      });
      const result = await response.json();
      if (!response.ok) {
        setNotice(result.notice ?? "");
        setError(result.error ?? "The companion is unavailable right now. Please try again later.");
        return;
      }
      setMessages([...nextMessages, { role: "assistant", content: result.message }]);
      setNotice(result.notice ?? "");
    } catch {
      setError("We couldn’t reach the companion. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border border-[#e8dcd4] bg-white/80">
      <div className="flex flex-col gap-5 border-b border-[#e9e1d9] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div>
          <p className="text-sm font-medium">What would feel helpful?</p>
          <p className="mt-1 text-xs text-muted">You can change this whenever you like.</p>
        </div>
        <select
          aria-label="Conversation style"
          value={mode}
          onChange={(event) => setMode(event.target.value as Mode)}
          className="border border-[#ded2ca] bg-cream px-3 py-2 text-sm"
        >
          {modes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>
      <div aria-live="polite" aria-relevant="additions text" className="min-h-56 space-y-4 p-5 sm:p-7">
        {messages.length === 0 && (
          <p className="max-w-md py-5 font-serif text-2xl leading-relaxed text-mauve">
            You can start anywhere. What&apos;s been on your mind?
          </p>
        )}
        {messages.map((message, index) => (
          <div key={`${index}-${message.role}`} className={`max-w-[90%] whitespace-pre-wrap px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-auto bg-[#f3e9e5]" : "border-l-2 border-[#c99a98] bg-cream"}`}>
            <p className="mb-1 text-[0.65rem] font-semibold uppercase tracking-[.12em] text-muted">{message.role === "user" ? "You" : "Heartspace companion"}</p>
            {message.content}
          </div>
        ))}
        {busy && <p className="text-sm text-muted" role="status">Taking a moment to listen…</p>}
        {error && <p className="border border-[#e6c6bf] bg-[#fbf1ed] p-3 text-sm text-[#78464a]" role="alert">{error}</p>}
        {notice && <p className="border border-[#e8dcd4] bg-[#faf7f2] p-3 text-sm leading-6 text-muted">{notice}</p>}
      </div>
      <form onSubmit={sendMessage} className="border-t border-[#e9e1d9] p-5 sm:p-7">
        <label htmlFor="companion-message" className="sr-only">Your message</label>
        <textarea
          id="companion-message"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={4000}
          rows={3}
          placeholder="Take your time. You can say as much or as little as you want."
          className="w-full resize-y border border-[#ded2ca] bg-cream px-4 py-3 text-sm leading-6 placeholder:text-[#9b918c]"
          disabled={busy}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-xs leading-5 text-muted">This conversation is only held in this page and isn&apos;t saved. Avoid sharing details that identify you.</p>
          <button type="submit" disabled={busy || !text.trim()} className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-3 text-sm text-white transition-colors hover:bg-[#8f4e57] disabled:cursor-not-allowed disabled:opacity-50">
            Send <Send size={14} />
          </button>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={() => { setMessages([]); setError(""); setNotice(""); }} className="mt-4 inline-flex items-center gap-2 text-xs text-muted underline underline-offset-4 hover:text-ink">
            <Trash2 size={13} /> Clear this conversation
          </button>
        )}
      </form>
    </div>
  );
}
