"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bars3Icon, ChevronDownIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useAuth } from "@/lib/AuthContext";
import Avatar from "./Avatar";

const LINKS = [
  { href: "/brothers", label: "Brothers" },
  { href: "/alumni", label: "Alumni" },
  { href: "/pledges", label: "Pledges" },
];

const navText = "font-display text-sm uppercase tracking-[0.18em] transition-colors";

const oneOnOneLinks = ({ isBrother, isPledge }) => {
  if (isBrother) {
    return [
      { href: "/one-on-ones/new", label: "Log a 1:1" },
      { href: "/one-on-ones", label: "My 1:1s" },
    ];
  }
  return isPledge ? [{ href: "/my-one-on-ones", label: "My 1:1s" }] : null;
};

const accountGroups = ({ isAdmin, isBrother, isPledge, canEditAlumni, canPledgeEd }) =>
  [
    [{ href: "/profile", label: "Profile" }],
    oneOnOneLinks({ isBrother, isPledge }),
    canPledgeEd && [{ href: "/pledge-ed", label: "Pledge ed" }],
    isAdmin && [{ href: "/admin/people", label: "People" }],
    canEditAlumni && [
      { href: "/alumni/updates", label: "Alumni updates" },
      { href: "/alumni/verify", label: "LinkedIn check" },
    ],
  ].filter(Boolean);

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
        className="flex items-center gap-1.5 rounded-full p-0.5 text-paper/70 transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
      >
        <Avatar name={name} photoUrl={user.photoUrl} size="sm" tone="gold" className="ring-2 ring-gold" />
        <ChevronDownIcon className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div id="account-menu" className="absolute right-0 top-full mt-3 w-64 overflow-hidden rounded-3xl border border-line border-t-4 border-t-gold bg-paper py-2 text-ink shadow-xl">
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

function MobileAccount({ user, groups, linkClass, onSignOut }) {
  const name = `${user.firstName} ${user.lastName}`;
  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar name={name} photoUrl={user.photoUrl} size="md" tone="gold" className="ring-2 ring-gold" />
        <div className="min-w-0">
          <p className="truncate font-display text-sm uppercase tracking-[0.12em]">{name}</p>
          <p className="truncate text-xs text-paper/60">{user.email}</p>
        </div>
      </div>
      {groups.map((group) => (
        <div key={group[0].href} className="mt-5 flex flex-col gap-4 border-t border-paper/10 pt-5">
          {group.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass(link.href)}>
              {link.label}
            </Link>
          ))}
        </div>
      ))}
      <div className="mt-5 border-t border-paper/10 pt-5">
        <button type="button" onClick={onSignOut} className={`${navText} text-paper/60 hover:text-paper`}>
          Sign out
        </button>
      </div>
    </>
  );
}

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading: loading, isSignedIn: signedIn, isBrother, isAdmin, canEditAlumni, canPledgeEd, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  const groups = accountGroups({ isAdmin, isBrother, isPledge: user?.role === "pledge", canEditAlumni, canPledgeEd });
  const isPublicForm = pathname.startsWith("/alumni-update");

  const handleSignOut = () => {
    signOut();
    router.push("/");
  };

  const isCurrent = (href) => pathname === href || pathname.startsWith(`${href}/`);
  const linkClass = (href) =>
    `${navText} w-fit border-b-2 pb-1 ${isCurrent(href) ? "border-gold text-paper" : "border-transparent text-paper/65 hover:text-paper"}`;

  const brand = (
    <>
      <span className="font-display text-xl tracking-[0.1em]">ΑΚΨ</span>
      <span className="hidden font-display text-xs uppercase tracking-[0.3em] text-gold sm:inline">Georgia Tech</span>
    </>
  );

  if (isPublicForm) {
    return (
      <header className="bg-navy text-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-baseline gap-2 px-5 pt-5 sm:px-8">{brand}</div>
      </header>
    );
  }

  const signedOut = (
    <div className="flex items-center gap-5">
      <Link href="/auth/login" className={linkClass("/auth/login")}>
        Sign in
      </Link>
      <Link
        href="/auth/register"
        className={`${navText} rounded-full bg-gold px-4 py-1.5 text-navy-deep hover:bg-gold-bright`}
      >
        Join
      </Link>
    </div>
  );

  const account = loading ? (
    <div className="h-9 w-9 animate-pulse rounded-full bg-paper/20" />
  ) : signedIn ? (
    <AccountMenu user={user} groups={groups} onSignOut={handleSignOut} />
  ) : (
    signedOut
  );

  return (
    <header className="sticky top-0 z-40 border-b border-gold/40 bg-navy text-paper">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8" aria-label="Main">
        <Link href="/" className="flex items-baseline gap-2">
          {brand}
        </Link>

        <div className="hidden items-center gap-10 md:flex">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass(link.href)} aria-current={isCurrent(link.href) ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden md:block">{account}</div>

        <button
          type="button"
          className="rounded-full p-2 text-paper/80 hover:text-paper md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <XMarkIcon className="h-6 w-6" /> : <Bars3Icon className="h-6 w-6" />}
        </button>
      </nav>

      {menuOpen && (
        <div className="border-t border-paper/10 px-5 pb-6 pt-5 md:hidden">
          <div className="flex flex-col gap-4">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass(link.href)}>
                {link.label}
              </Link>
            ))}
          </div>
          <div className="mt-6 border-t border-paper/10 pt-5">
            {signedIn ? <MobileAccount user={user} groups={groups} linkClass={linkClass} onSignOut={handleSignOut} /> : !loading && signedOut}
          </div>
        </div>
      )}
    </header>
  );
}
