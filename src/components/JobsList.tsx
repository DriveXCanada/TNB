"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import type { JobStatus, Priority } from "@prisma/client";
import { PriorityBadge, StatusBadge } from "./StatusBadge";

export type JobRow = {
  id: string;
  number: string;
  recipientName: string;
  address: string;
  courtFileNumber: string | null;
  clientName: string | null;
  clientReference: string | null;
  serverName: string | null;
  due: string;
  overdue: boolean;
  status: JobStatus;
  priority: Priority;
  attempts: number;
};

export default function JobsList({
  jobs,
  showServer,
  canArchive,
  archivedView,
  setArchived,
}: {
  jobs: JobRow[];
  showServer: boolean;
  canArchive: boolean;
  archivedView: boolean;
  setArchived: (ids: string[], archived: boolean) => Promise<void>;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showCopy, setShowCopy] = useState(false);
  const [format, setFormat] = useState<"lines" | "commas">("lines");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  const chosen = jobs.filter((j) => selected.has(j.id));
  const allOn = jobs.length > 0 && chosen.length === jobs.length;
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAll = () => setSelected(allOn ? new Set() : new Set(jobs.map((j) => j.id)));

  const caseNumbers = useMemo(() => chosen.map((j) => j.courtFileNumber?.trim()).filter((c): c is string => Boolean(c)), [chosen]);
  const missing = chosen.filter((j) => !j.courtFileNumber?.trim());
  const copyText = format === "lines" ? caseNumbers.join("\n") : caseNumbers.join(", ");

  const archive = () =>
    start(async () => {
      await setArchived([...selected], !archivedView);
      setSelected(new Set());
      setShowCopy(false);
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyText);
    } catch {
      (document.getElementById("case-numbers") as HTMLTextAreaElement | null)?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const box = (j: JobRow) => (
    <input
      type="checkbox"
      aria-label={`Select ${j.number}`}
      checked={selected.has(j.id)}
      onChange={() => toggle(j.id)}
      className="h-5 w-5 cursor-pointer"
    />
  );

  return (
    <div className="space-y-3">
      {/* Selection bar */}
      {chosen.length > 0 && (
        <div className="sticky top-14 z-20 rounded-xl border-2 border-gold-500 bg-navy-800 p-3 text-white shadow-lg lg:top-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto font-bold">{chosen.length} selected</span>
            <button type="button" className="btn-accent py-1.5" onClick={() => setShowCopy((x) => !x)}>
              Copy case numbers
            </button>
            {canArchive && (
              <button type="button" className="btn-secondary border-white bg-transparent py-1.5 text-white hover:bg-navy-700" onClick={archive} disabled={pending}>
                {pending ? "Working…" : archivedView ? "Unarchive" : "Archive"}
              </button>
            )}
            <button type="button" className="px-2 text-sm font-semibold text-navy-200 hover:text-white" onClick={() => { setSelected(new Set()); setShowCopy(false); }}>
              Clear
            </button>
          </div>
          {showCopy && (
            <div className="mt-3 space-y-2 rounded-lg bg-white p-3 text-navy-950">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="font-bold">{caseNumbers.length} court case number{caseNumbers.length === 1 ? "" : "s"}</span>
                <label className="flex items-center gap-1"><input type="radio" checked={format === "lines"} onChange={() => setFormat("lines")} /> One per line</label>
                <label className="flex items-center gap-1"><input type="radio" checked={format === "commas"} onChange={() => setFormat("commas")} /> Comma-separated</label>
                <button type="button" className="btn-primary ml-auto py-1.5" onClick={copy} disabled={!caseNumbers.length}>
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
              <textarea id="case-numbers" readOnly value={copyText} rows={Math.min(8, Math.max(2, format === "lines" ? caseNumbers.length : 2))} className="input font-mono text-sm" onFocus={(e) => e.target.select()} />
              {missing.length > 0 && (
                <p className="text-xs text-amber-700">
                  No court case number on: {missing.map((j) => `${j.number} (${j.recipientName})`).join(", ")}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Phones: cards */}
      <div className="flex items-center gap-2 px-1 md:hidden">
        <label className="flex items-center gap-2 text-sm font-semibold text-navy-800">
          <input type="checkbox" checked={allOn} onChange={toggleAll} className="h-5 w-5" /> Select all
        </label>
      </div>
      <ul className="space-y-3 md:hidden">
        {jobs.map((j) => (
          <li key={j.id} className={`card flex gap-3 border-l-4 ${selected.has(j.id) ? "border-l-gold-500 bg-gold-50" : "border-l-navy-800"}`}>
            <div className="pt-1">{box(j)}</div>
            <Link href={`/jobs/${j.id}`} className="block min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-lg font-bold text-navy-900">{j.recipientName}</div>
                  <div className="text-sm font-semibold text-navy-600">{j.number}{j.courtFileNumber && ` · ${j.courtFileNumber}`}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1"><StatusBadge status={j.status} attempts={j.attempts} /><PriorityBadge priority={j.priority} /></div>
              </div>
              <div className="mt-1 text-sm text-slate-600">{j.address}</div>
              <div className="muted mt-1">
                {j.due ? <span className={j.overdue ? "font-bold text-rose-600" : ""}>Attempt due {j.due}</span> : "No due date"}
                {showServer && ` · ${j.serverName ?? "Unassigned"}`}
              </div>
            </Link>
          </li>
        ))}
        {jobs.length === 0 && <li className="card muted">No jobs found.</li>}
      </ul>

      {/* Desktop: table */}
      <div className="card hidden overflow-x-auto p-0 sm:p-0 md:block">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-navy-800">
            <tr>
              <th className="th w-10"><input type="checkbox" aria-label="Select all" checked={allOn} onChange={toggleAll} className="h-4 w-4" /></th>
              <th className="th">Job</th><th className="th">Recipient</th><th className="th">Case no.</th><th className="th">Client</th>
              {showServer && <th className="th">Server</th>}<th className="th">Due</th><th className="th">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobs.map((j) => (
              <tr key={j.id} className={selected.has(j.id) ? "bg-gold-50" : "hover:bg-slate-50"}>
                <td className="td">{box(j)}</td>
                <td className="td whitespace-nowrap"><Link href={`/jobs/${j.id}`} className="font-semibold text-navy-600">{j.number}</Link></td>
                <td className="td">
                  <Link href={`/jobs/${j.id}`} className="font-semibold text-navy-600">{j.recipientName}</Link>
                  <div className="muted max-w-xs truncate">{j.address}</div>
                </td>
                <td className="td whitespace-nowrap">{j.courtFileNumber ?? <span className="text-slate-400">—</span>}</td>
                <td className="td">{j.clientName ?? "—"}{j.clientReference && <div className="muted">{j.clientReference}</div>}</td>
                {showServer && <td className="td">{j.serverName ?? <span className="text-amber-700">Unassigned</span>}</td>}
                <td className="td whitespace-nowrap"><span className={j.overdue ? "font-bold text-rose-600" : ""}>{j.due || "—"}</span> <PriorityBadge priority={j.priority} /></td>
                <td className="td"><StatusBadge status={j.status} attempts={j.attempts} /></td>
              </tr>
            ))}
            {jobs.length === 0 && <tr><td className="td muted" colSpan={8}>No jobs found.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
