"use client";

import { useEffect, useRef } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";

export default function Modal({ open, onClose, title, children, size = "md" }) {
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    md: "max-w-md",
    wide: "max-w-2xl",
    lg: "max-w-5xl",
    document: "max-w-5xl lg:max-w-[calc((92vh-11rem)*0.773+21rem)]",
  };
  const width = widths[size] || widths.md;
  const phone = size === "md" ? "max-h-[92dvh] rounded-t-[28px]" : "h-[100dvh] pt-safe sm:h-auto sm:pt-0";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy-deep/70 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
        pressedBackdrop.current = false;
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex w-full ${width} ${phone} flex-col overflow-hidden border-t-4 border-gold bg-paper shadow-2xl sm:max-h-[92vh] sm:rounded-[30px]`}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line py-2 pl-5 pr-2 sm:py-3 sm:pl-6 sm:pr-4">
          <h2 className="min-w-0 truncate font-display text-lg uppercase tracking-[0.08em] text-navy">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-mist hover:text-ink">
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-safe sm:pb-0">{children}</div>
      </div>
    </div>
  );
}
