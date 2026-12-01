"use client";

import { useState } from "react";
import { apiUrl } from "@/lib/api";

const SIZES = {
  xs: "h-8 w-8 text-[0.65rem]",
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl",
};

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

export default function Avatar({ name, photoUrl, size = "md", tone = "ink", className = "" }) {
  const [failed, setFailed] = useState(null);
  const src = apiUrl(photoUrl);
  const showPhoto = src && failed !== src;
  const toneClass = tone === "paper" ? "bg-paper text-ink" : tone === "gold" ? "bg-gold text-navy-deep" : "bg-navy text-gold-light";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display tracking-[0.08em] ${SIZES[size]} ${toneClass} ${className}`}
    >
      {showPhoto ? (
        <img src={src} alt="" className="h-full w-full object-cover" onError={() => setFailed(src)} />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </span>
  );
}
