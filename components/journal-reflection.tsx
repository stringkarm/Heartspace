"use client";

import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

export function JournalReflection({
  title,
  body,
}: {
  title: string | null;
  body: string;
}) {
  const router = useRouter();
  function shareEntry() {
    const excerpt = body.slice(0, 3500);
    const heading = title ? `I chose to share this journal entry, “${title}”, for reflection:\n\n` : "I chose to share part of my journal for reflection:\n\n";
    sessionStorage.setItem("heartspace-explicit-reflection", `${heading}${excerpt}${body.length > excerpt.length ? "\n\n[The rest of this entry was not shared.]" : ""}`);
    router.push("/companion?mode=understand&reflection=1");
  }
  return (
    <button type="button" onClick={shareEntry} className="soft-link mt-3 inline-flex items-center gap-1 text-xs">
      Choose this entry for AI reflection <ArrowRight size={13} />
    </button>
  );
}
