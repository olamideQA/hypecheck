import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheck, User } from "lucide-react";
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
        className="btn-editorial-sm inline-flex min-h-[40px] items-center gap-2 bg-[#141414] px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414]"
      >
        <User className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Sign in</span>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      {ctx.profile.role === "admin" && (
        <Link
          href="/admin"
          className="btn-editorial-sm inline-flex min-h-[40px] items-center gap-1.5 bg-[#FEF3C7] px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#92400E] hover:bg-[#FDE68A]"
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Admin</span>
        </Link>
      )}
      <Link
        href="/account"
        className="btn-editorial-sm inline-flex min-h-[40px] items-center gap-2 bg-[#FFFDF8] px-3 py-1.5 text-xs font-bold text-[#141414] hover:bg-[#EBE4D5]"
      >
        <User className="h-3.5 w-3.5 text-[#0369A1]" aria-hidden="true" />
        <span className="max-w-[120px] truncate">{ctx.profile.displayName}</span>
      </Link>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="pt-safe sticky top-0 z-40 border-b-2 border-[#141414] bg-[#F4EFE4]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="group inline-flex items-center gap-3 text-[#141414] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141414]"
        >
          <span className="border-2 border-[#141414] bg-[#141414] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F4EFE4] transition-colors group-hover:bg-[#0369A1]">
            NO.01
          </span>
          <span className="font-editorial text-2xl font-black tracking-tight">
            {brandConfig.appName}
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-4">
          <Link
            href="/rules"
            className="hidden min-h-[40px] items-center px-1 font-mono text-xs font-bold uppercase tracking-wider text-[#141414] underline decoration-2 underline-offset-4 hover:text-[#0369A1] sm:inline-flex"
          >
            Rules
          </Link>
          <Suspense
            fallback={
              <span className="inline-flex h-10 w-24 animate-pulse border-2 border-[#141414] bg-[#EBE4D5]" />
            }
          >
            <AuthNavContent />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
