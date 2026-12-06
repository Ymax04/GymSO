import { cn } from "@/lib/utils";

const TONE_MAP: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  accepted: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  beginner: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  trial: "bg-sky-50 text-sky-700 ring-sky-600/20",
  intermediate: "bg-sky-50 text-sky-700 ring-sky-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  past_due: "bg-amber-50 text-amber-700 ring-amber-600/20",
  expired: "bg-rose-50 text-rose-700 ring-rose-600/20",
  overdue: "bg-rose-50 text-rose-700 ring-rose-600/20",
  suspended: "bg-rose-50 text-rose-700 ring-rose-600/20",
  revoked: "bg-rose-50 text-rose-700 ring-rose-600/20",
  advanced: "bg-violet-50 text-violet-700 ring-violet-600/20",
  inactive: "bg-slate-100 text-slate-600 ring-slate-500/20",
  archived: "bg-slate-100 text-slate-600 ring-slate-500/20",
  refunded: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

interface StatusBadgeProps {
  value: string;
  label?: string;
  className?: string;
}

export function StatusBadge({ value, label, className }: StatusBadgeProps) {
  const normalized = value.toLowerCase();
  const tone = TONE_MAP[normalized] ?? "bg-slate-100 text-slate-700 ring-slate-500/20";
  const display =
    label ??
    value
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        tone,
        className
      )}
    >
      {display}
    </span>
  );
}
