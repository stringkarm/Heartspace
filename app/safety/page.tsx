import Link from "next/link";

export default function SafetyPage() {
  return (
    <div className="page-shell max-w-3xl py-14 sm:py-20">
      <p className="eyebrow">Care, with clear boundaries</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">You deserve human support, too.</h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">Heartspace can offer a place to write and reflect, but it is not a crisis service, therapy, or medical care.</p>
      <div className="mt-9 border-l-2 border-[#a65f68] bg-[#f2e8e4] p-6">
        <h2 className="font-serif text-2xl">If you may be in immediate danger</h2>
        <p className="mt-3 text-sm leading-7 text-muted">Contact your local emergency services or go to the nearest emergency department. If you can, reach out to someone you trust and ask them to stay with you. If you need a crisis line, use a verified service in your country or region.</p>
        {process.env.NEXT_PUBLIC_CRISIS_RESOURCES_URL && <a className="soft-link mt-3 inline-block text-sm" href={process.env.NEXT_PUBLIC_CRISIS_RESOURCES_URL} rel="noreferrer">Find local crisis support</a>}
      </div>
      <section className="mt-9 border-y border-[#e5d9d1] py-6">
        <h2 className="font-serif text-2xl">A few things to know</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-7 text-muted">
          <li>The AI can be wrong. It cannot diagnose, provide professional treatment, or know what another person is thinking.</li>
          <li>You do not need to share identifying details. Anonymous posting does not prevent recognition from details in your story.</li>
          <li>Match Buddy is for adults 18 and older and is peer conversation, not therapy or crisis support. Don’t share your full name, address, workplace, school, or contact details.</li>
          <li>Buddy chats are stored and are not end-to-end encrypted. You can report an individual message, block a buddy, or end the conversation. Only messages attached to open reports are shown to moderators for review.</li>
          <li>If something in the community feels unsafe, do not engage. Report the content and contact a trusted person if you need support.</li>
          <li>AI moderation can miss harmful content. Community reports may need review by a human moderator.</li>
        </ul>
      </section>
      <Link href="/companion" className="soft-link mt-6 inline-block text-sm">Return to the companion</Link>
    </div>
  );
}
