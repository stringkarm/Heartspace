import Link from "next/link";
import { Heart, Menu } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";

const links = [
  { href: "/companion", label: "Companion" },
  { href: "/community", label: "Community" },
  { href: "/journal", label: "Journal" },
  { href: "/check-in", label: "Check-in" },
];

export async function SiteHeader() {
  const configured = isSupabaseConfigured();
  let signedIn = false;
  if (configured) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    signedIn = Boolean(user);
  }
  return (
    <header className="sticky top-0 z-30 border-b border-[#e9e1d9] bg-cream/95 backdrop-blur-sm">
      <div className="page-shell flex h-[72px] items-center justify-between">
        <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-sm">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#f0e2df] text-rose">
            <Heart size={17} strokeWidth={1.8} />
          </span>
          <span className="font-serif text-[1.4rem] tracking-[-0.04em]">heartspace</span>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="focus-ring rounded-sm text-[0.88rem] text-muted transition-colors hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          {signedIn ? (
            <div className="flex items-center gap-3">
              <Link href="/settings" className="focus-ring rounded-sm text-sm text-muted hover:text-ink">Your space</Link>
              <form action={signOut}><button className="focus-ring rounded-full border border-[#d9c8c3] px-4 py-2 text-sm hover:bg-white">Sign out</button></form>
            </div>
          ) : configured ? (
            <Link
              href="/auth"
              className="focus-ring rounded-full border border-[#d9c8c3] px-4 py-2 text-sm transition-colors hover:bg-white"
            >
              Sign in
            </Link>
          ) : (
            <span className="hidden text-xs text-muted sm:inline">A space at your pace</span>
          )}
          <details className="relative md:hidden">
            <summary aria-label="Open navigation menu" className="focus-ring grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full hover:bg-white">
              <Menu size={20} />
            </summary>
            <nav aria-label="Mobile navigation" className="absolute right-0 top-12 grid w-52 gap-1 border border-[#e9e1d9] bg-paper p-2 shadow-quiet">
              {links.map((link) => (
                <Link key={link.href} href={link.href} className="rounded px-3 py-2.5 text-sm hover:bg-white">
                  {link.label}
                </Link>
              ))}
              {signedIn ? <Link href="/settings" className="rounded px-3 py-2.5 text-sm hover:bg-white">Your space</Link> : configured && <Link href="/auth" className="rounded px-3 py-2.5 text-sm hover:bg-white">Sign in</Link>}
              {signedIn && <form action={signOut} className="p-3"><button className="text-sm text-muted">Sign out</button></form>}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
