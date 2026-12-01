import Link from "next/link";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-display uppercase tracking-[0.12em] transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright";

const variants = {
  primary: "bg-navy text-paper hover:bg-navy-deep",
  gold: "bg-gold text-navy-deep hover:bg-gold-bright",
  outline: "border border-navy text-navy hover:bg-navy hover:text-paper",
  light: "border border-paper/80 text-paper hover:bg-paper hover:text-ink",
  inverse: "bg-gold text-navy-deep hover:bg-gold-bright",
  ghost: "text-navy hover:bg-navy/5",
  danger: "bg-danger text-paper hover:bg-danger/90",
};

const sizes = {
  sm: "text-xs px-4 py-2 max-sm:min-h-11",
  md: "text-sm px-6 py-3",
  lg: "text-base px-8 py-4",
};

export function buttonClass({ variant = "primary", size = "md", className = "" } = {}) {
  return `${base} ${variants[variant]} ${sizes[size]} ${className}`;
}

export default function Button({ href, variant, size, className, ...props }) {
  const classes = buttonClass({ variant, size, className });
  if (href) {
    return <Link href={href} className={classes} {...props} />;
  }
  return <button type="button" className={classes} {...props} />;
}
