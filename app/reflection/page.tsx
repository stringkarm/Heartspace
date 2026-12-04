import Link from "next/link";
import { ArrowRight, BookHeart } from "lucide-react";

export const dynamic = "force-dynamic";

const prompts = [
  "What have you been carrying silently?",
  "What would you say if you knew you would be met with care?",
  "What do you need more of today: space, company, rest, or something else?",
  "What is one small thing you wish someone understood about you?",
  "Are you missing the person, or the version of yourself you were when you were with them?",
  "What would it look like to be gentle with yourself for the next hour?",
  "What do you wish you could put down, even for a little while?",
];

export default function ReflectionPage() {
  const day = Math.floor(Date.now() / 86_400_000);
  const prompt = prompts[day % prompts.length];
  return (
    <div className="page-shell max-w-3xl py-16 sm:py-24">
      <p className="eyebrow">A Little Reminder</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">A moment for yourself.</h1>
      <div className="mt-10 border-y border-[#e5d9d1] py-9 sm:py-12">
        <p className="text-xs uppercase tracking-[.15em] text-muted">A question to sit with</p>
        <p className="mt-5 max-w-2xl font-serif text-3xl leading-[1.4] tracking-[-.025em] sm:text-4xl">“{prompt}”</p>
        <p className="mt-6 max-w-lg text-sm leading-6 text-muted">You don&apos;t need to find an answer. You can let the question be here with you, or leave it for another time.</p>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/journal" className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-3 text-sm text-white hover:bg-[#8f4e57]"><BookHeart size={16} /> Write privately</Link>
        <Link href="/companion?mode=understand" className="inline-flex items-center gap-2 rounded-full border border-[#c9aaa5] px-5 py-3 text-sm hover:bg-white">Talk it through <ArrowRight size={15} /></Link>
      </div>
    </div>
  );
}
