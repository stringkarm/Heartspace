import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="page-shell max-w-3xl py-14 sm:py-20">
      <p className="eyebrow">Your words belong to you</p>
      <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-5xl">Privacy, plainly.</h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">Heartspace is designed to give you control over what you share. Some features require an account and a configured service; we won&apos;t pretend your information is protected by features that aren&apos;t set up.</p>
      <div className="mt-10 divide-y divide-[#e5d9d1] border-y border-[#e5d9d1]">
        {[
          ["Your journal is private", "Journal entries and mood check-ins are stored with your account and are accessible only to you through ownership-based database policies. They are never published automatically."],
          ["Anonymous is not invisible", "Community posts use a generated pseudonym and don’t display your account email. The platform retains an internal ownership link for moderation. Details in your writing may still identify you."],
          ["Match Buddy is opt-in", "Your Buddy card is hidden until you choose to make it available. It contains a generated alias and only the interests you select; no name, photo, location, or bio is requested. The service stores your adult self-attestation, requests, messages, and reports. Chat messages are visible to both participants and are not end-to-end encrypted. A report makes the selected message and your optional note available to moderators."],
          ["Buddy data controls", "Turning off your card prevents new discovery but does not erase existing requests or chats. You can end a conversation or block its other participant. Buddy data is included in your account export and is removed when your account is permanently deleted."],
          ["AI conversations", "The companion sends your current conversation to the configured AI provider to generate replies. By default, this app keeps the conversation only in the open page and does not save it to your account. The provider may process requests under its own terms."],
          ["Use the controls available", "You can edit or delete journal entries, clear an unsaved conversation, export stored account data, and permanently delete your account from settings. AI conversations are not saved by this implementation."],
          ["Minimum required data", "Account email and authentication metadata are handled by Supabase Auth. Private entries, check-ins, and community content are stored in the application database."],
        ].map(([title, copy]) => (
          <section key={title} className="py-6">
            <h2 className="font-serif text-xl">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-muted">{copy}</p>
          </section>
        ))}
      </div>
      <p className="mt-7 text-sm leading-6 text-muted">This page describes the starter implementation. The service operator should publish a complete privacy policy before accepting real users.</p>
      <Link href="/safety" className="soft-link mt-5 inline-block text-sm">Read about safety and support</Link>
    </div>
  );
}
