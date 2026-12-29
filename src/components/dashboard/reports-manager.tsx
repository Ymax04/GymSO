"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, Loader2 } from "lucide-react";
import { generateCustomStatementAction } from "@/lib/actions/statement-actions";
import { formatDateTime, getTodayIsoDate } from "@/lib/utils";
import type { GymStatement } from "@/types/database";

interface ReportsManagerProps {
  statements: GymStatement[];
}

const EXPORTS = [
  { dataset: "attendance", label: "Attendance" },
  { dataset: "members", label: "Members" },
  { dataset: "payments", label: "Payments" },
] as const;

export function ReportsManager({ statements }: ReportsManagerProps) {
  const router = useRouter();
  const [from, setFrom] = useState(getTodayIsoDate());
  const [to, setTo] = useState(getTodayIsoDate());
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const weeklyStatements = statements.filter((item) => item.report_type === "weekly");

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    setGenerating(true);
    setError("");

    const result = await generateCustomStatementAction({ from, to });
    setGenerating(false);
    if (!result.ok) {
      setError(result.error ?? "Could not generate the custom statement.");
      return;
    }

    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Statements &amp; Exports
        </h1>
        <p className="text-sm text-slate-500">
          Download private gym reports or export business records for your own gym.
        </p>
      </div>

      {weeklyStatements.length > 0 ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
          <p className="font-semibold text-emerald-900">Your weekly statement is ready.</p>
          <p className="mt-1 text-sm text-emerald-800">
            Download and save the PDF below. Statements are reports, not database backups.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm text-blue-900">
          Weekly statements are prepared automatically by a server-side schedule. When ready, this page will prompt you to download and save the PDF.
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-base font-semibold text-slate-900">Generate a custom statement</h2>
        <p className="mt-1 text-sm text-slate-500">
          Attendance timestamps are grouped using your gym&apos;s configured timezone.
        </p>
        <form onSubmit={handleGenerate} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-slate-600">
            From
            <input
              type="date"
              required
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="mt-1 block rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Through
            <input
              type="date"
              required
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="mt-1 block rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Generate PDF
          </button>
        </form>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-base font-semibold text-slate-900">Record exports</h2>
        <p className="mt-1 text-sm text-slate-500">
          Files include only records belonging to your gym. CSV files can be opened in Excel.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {EXPORTS.map((item) => (
            <div key={item.dataset} className="rounded-xl border border-slate-100 p-3">
              <p className="mb-2 text-sm font-semibold text-slate-800">{item.label}</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`/api/owner/export?dataset=${item.dataset}&format=csv`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </a>
                <a
                  href={`/api/owner/export?dataset=${item.dataset}&format=excel`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> Excel
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Previous statements</h2>
          <p className="text-xs text-slate-500">
            Keep downloaded copies for your records; PDFs are stored privately for this gym.
          </p>
        </div>
        {statements.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            No statements have been generated yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {statements.map((statement) => (
              <li
                key={statement.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {statement.report_type === "weekly" ? "Weekly" : "Custom"} statement
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {statement.period_start} through {statement.period_end} · Generated{" "}
                    {formatDateTime(statement.generated_at)}
                  </p>
                </div>
                <a
                  href={`/api/owner/statements/${statement.id}/download`}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
