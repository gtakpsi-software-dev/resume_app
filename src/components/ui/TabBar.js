"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AcademicCapIcon,
  ArrowRightOnRectangleIcon,
  ChatBubbleLeftRightIcon,
  ChevronRightIcon,
  HomeIcon,
  UserGroupIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { useAuth } from "@/lib/AuthContext";
import { accountGroups, isCurrentPath, isFocusedRoute } from "@/lib/navigation";
import Avatar from "./Avatar";

const tabsFor = (isPledge) => [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/brothers", label: "Brothers", Icon: UserGroupIcon },
  isPledge
    ? { href: "/my-one-on-ones", label: "1:1s", Icon: ChatBubbleLeftRightIcon }
    : { href: "/pledges", label: "Pledges", Icon: UsersIcon },
  { href: "/alumni", label: "Alumni", Icon: AcademicCapIcon },
];

function MeSheet({ user, groups, onClose, onSignOut }) {
  const panel = useRef(null);
  const name = `${user.firstName} ${user.lastName}`;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-navy-deep/60 backdrop-blur-sm md:hidden" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Your account"
        className="max-h-[88dvh] w-full overflow-y-auto overscroll-contain rounded-t-[28px] border-t-4 border-gold bg-paper pb-safe focus:outline-none"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line" aria-hidden />
        <div className="flex items-center gap-3 px-5 pb-4 pt-4">
          <Avatar name={name} photoUrl={user.photoUrl} size="md" />
          <div className="min-w-0">
            <p className="truncate font-display text-base uppercase tracking-[0.08em] text-navy">{name}</p>
            <p className="truncate text-sm text-muted">{user.email}</p>
          </div>
        </div>
        {groups.map((group) => (
          <ul key={group[0].href} className="border-t border-line">
            {group.map((link) => (
              <li key={link.href}>
                <Link href={link.href} onClick={onClose} className="flex min-h-12 items-center justify-between px-5 text-base text-ink active:bg-gold-soft">
                  {link.label}
                  <ChevronRightIcon className="h-5 w-5 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ))}
        <div className="border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={onSignOut}
            className="flex min-h-12 w-full items-center gap-3 text-base text-danger active:bg-danger/5"
          >
            <ArrowRightOnRectangleIcon className="h-5 w-5" aria-hidden />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isSignedIn, isLoading, isBrother, isAdmin, canEditAlumni, canPledgeEd, signOut } = useAuth();
  const [meOpen, setMeOpen] = useState(false);

  useEffect(() => setMeOpen(false), [pathname]);

  if (isLoading || !isSignedIn || !user || isFocusedRoute(pathname)) return null;

  const isPledge = user.role === "pledge";
  const groups = accountGroups({ isAdmin, isBrother, isPledge, canEditAlumni, canPledgeEd });
  const meActive = meOpen || groups.flat().some((link) => isCurrentPath(pathname, link.href));
  const name = `${user.firstName} ${user.lastName}`;

  const handleSignOut = () => {
    setMeOpen(false);
    signOut();
    router.push("/");
  };

  const tabClass = (active) =>
    `flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium tracking-[0.04em] transition-colors ${
      active ? "text-gold" : "text-paper/70 active:text-paper"
    }`;

  return (
    <>
      <div aria-hidden className="h-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] md:hidden" />
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/40 bg-navy pb-safe text-paper md:hidden">
        <div className="mx-auto flex h-[var(--tabbar-h)] max-w-lg items-stretch px-1">
          {tabsFor(isPledge).map(({ href, label, Icon }) => {
            const active = !meOpen && isCurrentPath(pathname, href);
            return (
              <Link key={href} href={href} className={tabClass(active)} aria-current={active ? "page" : undefined}>
                <Icon className="h-6 w-6" aria-hidden strokeWidth={active ? 2 : 1.6} />
                {label}
              </Link>
            );
          })}
          <button type="button" onClick={() => setMeOpen(true)} className={tabClass(meActive)} aria-haspopup="dialog" aria-expanded={meOpen}>
            <Avatar name={name} photoUrl={user.photoUrl} size="xs" tone="gold" className={`h-6! w-6! text-[9px]! ${meActive ? "ring-2 ring-gold" : "ring-1 ring-paper/40"}`} />
            Me
          </button>
        </div>
      </nav>
      {meOpen && <MeSheet user={user} groups={groups} onClose={() => setMeOpen(false)} onSignOut={handleSignOut} />}
    </>
  );
}
