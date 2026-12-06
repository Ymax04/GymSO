import { Dumbbell } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  name: string;
  logoUrl?: string | null;
  primaryColor?: string;
  subtitle?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandLogo({
  name,
  logoUrl,
  primaryColor = "#0F172A",
  subtitle,
  size = "md",
  className,
}: BrandLogoProps) {
  const boxSizes = {
    sm: "h-8 w-8 rounded-lg",
    md: "h-10 w-10 rounded-xl",
    lg: "h-12 w-12 rounded-xl",
  };

  const titleSizes = {
    sm: "text-sm font-semibold",
    md: "text-base font-bold",
    lg: "text-xl font-bold",
  };

  return (
    <div className={cn("flex items-center gap-3", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={`${name} logo`}
          className={cn(
            boxSizes[size],
            "shrink-0 border border-slate-200 bg-white object-cover"
          )}
        />
      ) : (
        <div
          className={cn(
            boxSizes[size],
            "flex shrink-0 items-center justify-center text-white shadow-xs"
          )}
          style={{ backgroundColor: primaryColor }}
        >
          <Dumbbell className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
        </div>
      )}
      <div className="min-w-0">
        <p className={cn(titleSizes[size], "truncate text-slate-900")}>{name}</p>
        {subtitle ? (
          <p className="truncate text-xs text-slate-500">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
