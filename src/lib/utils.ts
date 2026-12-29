import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type {
  Member,
  PublicGymBranding,
  WorkoutScheduleDay,
  WorkoutWeekday,
} from "@/types/database";

export const WORKOUT_WEEKDAYS: WorkoutWeekday[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugifyGymName(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getLocalWorkoutWeekday(date = new Date()): WorkoutWeekday {
  return WORKOUT_WEEKDAYS[(date.getDay() + 6) % 7];
}

export function normalizeWorkoutSchedule(
  schedule: WorkoutScheduleDay[] | null | undefined
): WorkoutScheduleDay[] {
  const byWeekday = new Map<WorkoutWeekday, WorkoutScheduleDay>();

  for (const [index, day] of (schedule ?? []).entries()) {
    const weekday = WORKOUT_WEEKDAYS.includes(day.day)
      ? day.day
      : WORKOUT_WEEKDAYS[index % WORKOUT_WEEKDAYS.length];
    if (!byWeekday.has(weekday)) {
      byWeekday.set(weekday, { ...day, day: weekday });
    } else {
      const current = byWeekday.get(weekday)!;
      byWeekday.set(weekday, {
        ...current,
        exercises: [...current.exercises, ...day.exercises],
      });
    }
  }

  return WORKOUT_WEEKDAYS.map(
    (day) =>
      byWeekday.get(day) ?? {
        day,
        focus: "Rest day",
        exercises: [],
      }
  );
}

export function getMemberLoginEmail(gymId: string, username: string): string {
  return `member.${gymId}.${username.trim().toLowerCase()}@accounts.gymso.app`;
}

export function getVisitStreak(
  checkInDates: string[],
  referenceDate: string = getTodayIsoDate()
): number {
  const dates = new Set(checkInDates);
  const target = new Date(`${referenceDate}T00:00:00.000Z`);
  if (Number.isNaN(target.getTime())) return 0;
  if (!dates.has(referenceDate)) target.setUTCDate(target.getUTCDate() - 1);

  let streak = 0;
  while (dates.has(target.toISOString().slice(0, 10))) {
    streak += 1;
    target.setUTCDate(target.getUTCDate() - 1);
  }
  return streak;
}

export function computeExpiryDate(joiningDate: string, durationDays: number): string {
  const base = new Date(`${joiningDate}T00:00:00.000Z`);
  if (Number.isNaN(base.getTime()) || durationDays <= 0) {
    return joiningDate;
  }
  base.setUTCDate(base.getUTCDate() + durationDays);
  return base.toISOString().slice(0, 10);
}

export function isMembershipExpired(
  expiryDate: string | null | undefined,
  referenceDate: string = getTodayIsoDate()
): boolean {
  if (!expiryDate) return false;
  return expiryDate < referenceDate;
}

export function getDaysRemaining(
  expiryDate: string | null | undefined,
  referenceDate: string = getTodayIsoDate()
): number | null {
  if (!expiryDate) return null;
  const exp = new Date(`${expiryDate}T00:00:00.000Z`);
  const ref = new Date(`${referenceDate}T00:00:00.000Z`);
  if (Number.isNaN(exp.getTime()) || Number.isNaN(ref.getTime())) return null;
  return Math.round((exp.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

export function getMemberEffectiveStatus(
  member: Pick<Member, "status" | "expiry_date">,
  referenceDate: string = getTodayIsoDate()
): "active" | "expired" | "inactive" {
  if (member.status === "inactive") return "inactive";
  if (isMembershipExpired(member.expiry_date, referenceDate)) return "expired";
  return "active";
}

export function formatCurrency(amount: number | string, currency = "USD"): string {
  const numeric = typeof amount === "string" ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(numeric)) return "$0.00";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${currency.toUpperCase()} ${numeric.toFixed(2)}`;
  }
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parsed = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function formatDateTime(dateTimeStr: string | null | undefined): string {
  if (!dateTimeStr) return "—";
  const parsed = new Date(dateTimeStr);
  if (Number.isNaN(parsed.getTime())) return dateTimeStr;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

export function getSafeContrastText(hexColor: string): "#FFFFFF" | "#0F172A" {
  const clean = hexColor.replace("#", "");
  if (clean.length !== 6) return "#FFFFFF";
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#0F172A" : "#FFFFFF";
}

export function buildBrandStyle(
  branding?: Partial<Pick<PublicGymBranding, "primary_color" | "secondary_color" | "accent_color">> | null
): Record<string, string> {
  const primary = branding?.primary_color || "#0F172A";
  const secondary = branding?.secondary_color || "#2563EB";
  const accent = branding?.accent_color || "#10B981";
  return {
    "--brand-primary": primary,
    "--brand-secondary": secondary,
    "--brand-accent": accent,
    "--brand-primary-text": getSafeContrastText(primary),
    "--brand-secondary-text": getSafeContrastText(secondary),
  };
}
