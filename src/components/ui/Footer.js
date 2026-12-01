"use client";

import { usePathname } from "next/navigation";
import { isFocusedRoute } from "@/lib/navigation";
import { useAuth } from "@/lib/AuthContext";

const socials = [
  { href: "https://www.instagram.com/gtakpsi/", label: "Instagram" },
  { href: "https://www.linkedin.com/company/gtakpsi/", label: "LinkedIn" },
  { href: "https://gtakpsi.org", label: "gtakpsi.org" },
];

export default function Footer() {
  const pathname = usePathname();
  const { isSignedIn, isLoading } = useAuth();
  if (pathname === "/" && (isLoading || !isSignedIn)) return null;
  const focused = isFocusedRoute(pathname) && !pathname.startsWith("/auth") && !pathname.startsWith("/alumni-update");
  return (
    <footer className={`bg-navy-deep text-paper/85 ${focused ? "max-md:hidden" : ""}`}>
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm sm:flex-row sm:px-8">
        <p>
          <span className="font-display tracking-[0.1em] text-paper">ΑΚΨ</span> Epsilon Sigma Chapter, Georgia Tech
        </p>
        <div className="flex gap-6 max-sm:-my-3">
          {socials.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="py-3.5 text-xs uppercase tracking-[0.15em] hover:text-gold-light sm:py-0">
              {s.label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
