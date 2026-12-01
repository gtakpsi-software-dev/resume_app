export default function LineIcon({ icon: Icon, className = "text-muted" }) {
  return (
    <span aria-hidden="true" className="flex h-5 shrink-0 items-center">
      <Icon className={`h-4 w-4 -translate-y-px ${className}`} />
    </span>
  );
}
