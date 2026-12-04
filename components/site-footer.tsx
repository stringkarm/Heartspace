import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-[#e9e1d9]">
      <div className="page-shell flex flex-col gap-6 py-9 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>Somewhere to put things down for a while.</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Link className="soft-link" href="/privacy">Privacy</Link>
          <Link className="soft-link" href="/safety">Safety</Link>
          <Link className="soft-link" href="/reflection">A Little Reminder</Link>
        </div>
      </div>
    </footer>
  );
}
