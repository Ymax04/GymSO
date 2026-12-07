"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function AttendanceRealtimeRefresh({ gymId }: { gymId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const attendanceIsVisible =
    pathname === "/dashboard" ||
    pathname === "/dashboard/attendance" ||
    /^\/g\/[^/]+\/portal(?:\/attendance)?$/.test(pathname);

  useEffect(() => {
    if (!attendanceIsVisible) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`attendance-${gymId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "attendance",
          filter: `gym_id=eq.${gymId}`,
        },
        () => router.refresh()
      )
      .subscribe();
    const fallback = window.setInterval(() => router.refresh(), 30000);

    return () => {
      window.clearInterval(fallback);
      void supabase.removeChannel(channel);
    };
  }, [attendanceIsVisible, gymId, router]);

  return null;
}
