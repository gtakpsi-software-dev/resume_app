"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDownIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useAuth } from "@/lib/AuthContext";
import { MAIN_LINKS, accountGroups } from "@/lib/navigation";
import Avatar from "./Avatar";

const navText = "font-display text-sm uppercase tracking-[0.18em] transition-colors";

function AccountMenu({ user, groups, onSignOut }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);
  const pathname = usePathname();
  const name = `${user.firstName} ${user.lastName}`;

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event) => !root.current?.contains(event.target) && setOpen(false);
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "block px-5 py-2.5 text-sm text-ink-soft transition-colors hover:bg-gold-soft hover:text-navy focus-visible:bg-gold-soft focus-visible:outline-none";

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="account-menu"
        aria-label="Account menu"
        className="flex items-center gap-1.5 rounded-full p-0.5 text-paper/85 transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
      >
        <Avatar name={name} photoUrl={user.photoUrl} size="sm" tone="gold" className="ring-2 ring-gold" />
        <ChevronDownIcon className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div id="account-menu" className="absolute right-0 top-full mt-3 w-64 overflow-hidden rounded-3xl border border-line bg-paper py-2 text-ink shadow-xl">
          <div className="flex items-center gap-3 px-5 pb-3 pt-2">
            <Avatar name={name} photoUrl={user.photoUrl} size="md" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm uppercase tracking-[0.08em]">{name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
          </div>
          {groups.map((group) => (
            <div key={group[0].href} className="border-t border-line py-1.5">
              {group.map((link) => (
                <Link key={link.href} href={link.href} className={item}>
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
          <div className="border-t border-line pt-1.5">
            <button type="button" onClick={onSignOut} className={`${item} w-full text-left`}>
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading: loading, isSignedIn: signedIn, isBrother, isAdmin, canEditAlumni, canPledgeEd, signOut } = useAuth();

  const groups = accountGroups({ isAdmin, isBrother, isPledge: user?.role === "pledge", canEditAlumni, canPledgeEd });
  const isPublicForm = pathname.startsWith("/alumni-update");
  const inOneOnOneForm = /^\/one-on-ones\/[^/]+$/.test(pathname);

  const handleSignOut = () => {
    signOut();
    router.push("/");
  };

  const isCurrent = (href) => pathname === href || pathname.startsWith(`${href}/`);
  const linkClass = (href) =>
    `${navText} w-fit border-b-2 pb-1 ${isCurrent(href) ? "border-gold text-paper" : "border-transparent text-paper/85 hover:text-paper"}`;

  const brand = (
    <>
      <span className="font-display text-xl tracking-[0.1em]">ΑΚΨ</span>
      <span className="hidden font-sans text-sm font-semibold uppercase tracking-[0.2em] text-gold-light sm:inline">Georgia Tech</span>
    </>
  );

  if (pathname === "/" && !signedIn) {
    return (
      <header className="absolute inset-x-0 top-0 z-40 pt-safe text-paper">
        <nav className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8 md:h-16" aria-label="Main">
          <Link href="/" className="-ml-2 flex min-h-11 items-center px-2" aria-label="Home">
            <span className="font-display text-xl tracking-[0.1em]">ΑΚΨ</span>
          </Link>
          {!loading && (
            <Link href="/auth/login" className={`${navText} hidden text-paper/85 hover:text-paper md:block`}>
              Sign in
            </Link>
          )}
        </nav>
      </header>
    );
  }

  if (isPublicForm) {
    return (
      <header className="bg-navy pt-safe text-paper">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-5 sm:h-16 sm:px-8">{brand}</div>
      </header>
    );
  }

  const signedOut = (
    <div className="flex items-center gap-2 md:gap-5">
      <Link href="/auth/login" className={`${linkClass("/auth/login")} max-md:flex max-md:min-h-11 max-md:items-center max-md:border-b-0 max-md:px-2 max-md:pb-0`}>
        Sign in
      </Link>
      <Link
        href="/auth/register"
        className={`${navText} flex min-h-11 items-center rounded-full bg-gold px-4 text-navy-deep hover:bg-gold-bright md:min-h-0 md:py-1.5`}
      >
        Join
      </Link>
    </div>
  );

  const phoneAction = () => {
    if (loading) return null;
    if (!signedIn) return signedOut;
    if (inOneOnOneForm) {
      return (
        <Link href="/one-on-ones" className={`${navText} flex min-h-11 items-center px-2 text-paper/85`}>
          Cancel
        </Link>
      );
    }
    if (!isBrother) return null;
    return (
      <Link
        href="/one-on-ones/new"
        className={`${navText} flex min-h-11 items-center gap-1.5 rounded-full bg-gold pl-3 pr-4 text-xs text-navy-deep active:bg-gold-bright`}
      >
        <PlusIcon className="h-4 w-4" aria-hidden strokeWidth={2.2} />
        Log 1:1
      </Link>
    );
  };

  const account = loading ? (
    <div className="h-9 w-9 animate-pulse rounded-full bg-paper/20" />
  ) : signedIn ? (
    <AccountMenu user={user} groups={groups} onSignOut={handleSignOut} />
  ) : (
    signedOut
  );

  return (
    <header className="sticky top-0 z-40 border-b border-gold/40 bg-navy pt-safe text-paper">
      <nav className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8 md:h-16" aria-label="Main">
        <Link href="/" className="-ml-2 flex min-h-11 items-center gap-2 px-2" aria-label="Home">
          {brand}
        </Link>

        <div className="hidden items-center gap-10 md:flex">
          {MAIN_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass(link.href)} aria-current={isCurrent(link.href) ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden md:block">{account}</div>
        <div className="md:hidden">{phoneAction()}</div>
      </nav>
    </header>
  );
}
