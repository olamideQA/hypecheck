import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheck, Trophy, User } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { getCurrentAuthUser } from "@/lib/auth";

async function AuthNavContent() {
  let ctx = null;
  try {
    ctx = await getCurrentAuthUser();
  } catch {
    ctx = null;
  }

  if (!ctx) {
    return (
      <Link
        href="/auth"
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-sky-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
      >
        <User className="h-4 w-4" aria-hidden="true" />
        <span>Sign in</span>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {ctx.profile.role === "admin" && (
        <Link
          href="/admin"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20"
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Admin</span>
        </Link>
      )}
      <Link
        href="/account"
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10"
      >
        <User className="h-4 w-4 text-sky-400" aria-hidden="true" />
        <span className="max-w-[120px] truncate">{ctx.profile.displayName}</span>
      </Link>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="pt-safe sticky top-0 z-40 border-b border-white/10 bg-[#090c12]/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-bold tracking-tight text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-400/30">
            <Trophy className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base">{brandConfig.appName}</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-3">
          <Link
            href="/rules"
            className="hidden min-h-[40px] items-center px-2 text-sm font-medium text-slate-300 hover:text-white sm:inline-flex"
          >
            Rules
          </Link>
          <Suspense
            fallback={
              <span className="inline-flex h-10 w-20 animate-pulse rounded-lg bg-white/10" />
            }
          >
            <AuthNavContent />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
