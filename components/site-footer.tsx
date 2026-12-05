import Link from "next/link";

export function SiteFooter() {
  const commitSha = process.env.VERCEL_GIT_COMMIT_SHA;
  const version = commitSha ? commitSha.slice(0, 7) : "local";

  return (
    <footer className="mt-24 border-t border-white/70 bg-white/25 backdrop-blur-md">
      <div className="page-shell flex flex-col gap-6 py-9 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p>Somewhere to put things down for a while.</p>
          <p className="mt-1 text-xs">Developed by Kareum.</p>
          <p className="mt-1 text-xs">Version: {version}</p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Link className="soft-link" href="/privacy">Privacy</Link>
          <Link className="soft-link" href="/safety">Safety</Link>
          <Link className="soft-link" href="/reflection">A Little Reminder</Link>
        </div>
      </div>
    </footer>
  );
}
