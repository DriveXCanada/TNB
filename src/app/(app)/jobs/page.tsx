import Link from "next/link";
import type { Prisma, JobStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { can, isStaff, requireUser } from "@/lib/auth";
import { fmtDate, jobNo, STATUS_LABEL } from "@/lib/labels";
import { setJobsArchivedAction } from "@/app/actions";
import JobsList, { type JobRow } from "@/components/JobsList";

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const staff = isStaff(user);
  const sp = await searchParams;
  // Archived jobs live in their own tab ("status=archived" is the old link format).
  const archivedView = sp.view === "archived" || sp.status === "archived";
  const where: Prisma.JobWhereInput = { archived: archivedView };
  if (!staff) where.serverId = user.id;
  if (sp.status === "open") where.status = { in: ["PENDING", "IN_PROGRESS"] };
  else if (sp.status && sp.status in STATUS_LABEL) where.status = sp.status as JobStatus;
  if (staff && sp.server === "none") where.serverId = null;
  else if (staff && sp.server) where.serverId = sp.server;
  if (sp.q) {
    const q = sp.q.trim();
    const n = Number(q.replace(/^J-?/i, ""));
    where.OR = [
      { recipientName: { contains: q, mode: "insensitive" } },
      { address: { contains: q, mode: "insensitive" } },
      { clientReference: { contains: q, mode: "insensitive" } },
      { plaintiff: { contains: q, mode: "insensitive" } },
      { defendant: { contains: q, mode: "insensitive" } },
      { courtFileNumber: { contains: q, mode: "insensitive" } },
      { client: { name: { contains: q, mode: "insensitive" } } },
      ...(Number.isInteger(n) && n > 0 ? [{ number: n }] : []),
    ];
  }
  const [jobs, servers, archivedCount] = await Promise.all([
    prisma.job.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { client: true, server: true, _count: { select: { attempts: true } } },
    }),

    prisma.user.findMany({ where: { active: true, role: { not: "CONTACT" } }, orderBy: { name: "asc" } }),
    prisma.job.count({ where: { archived: true, ...(staff ? {} : { serverId: user.id }) } }),
  ]);
  const now = new Date();
  const rows: JobRow[] = jobs.map((j) => ({
    id: j.id,
    number: jobNo(j.number),
    recipientName: j.recipientName,
    address: j.address,
    courtFileNumber: j.courtFileNumber,
    clientName: j.client?.name ?? null,
    clientReference: j.clientReference,
    serverName: j.server?.name ?? null,
    due: fmtDate(j.dueDate),
    overdue: Boolean(j.dueDate && j.dueDate < now && j.status !== "SERVED"),
    status: j.status,
    priority: j.priority,
    attempts: j._count.attempts,
  }));
  const keep = (extra: Record<string, string>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: sp.q, status: sp.status === "archived" ? undefined : sp.status, server: sp.server, ...extra })) if (v) q.set(k, v);
    return `/jobs?${q}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="h1">{staff ? "Jobs" : "My jobs"}</h1>
        {can(user, "manageJobs") && <Link href="/jobs/new" className="btn-accent">+ New job</Link>}
      </div>
      <div className="flex gap-1 border-b-2 border-slate-200">
        {[
          { label: "Active", href: keep({}), on: !archivedView },
          { label: `Archived (${archivedCount})`, href: keep({ view: "archived" }), on: archivedView },
        ].map((t) => (
          <Link key={t.label} href={t.href} className={`-mb-0.5 border-b-4 px-4 py-2 text-sm font-bold ${t.on ? "border-gold-500 text-navy-900" : "border-transparent text-slate-500 hover:text-navy-800"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      <form className="card grid gap-3 sm:grid-cols-4">
        {archivedView && <input type="hidden" name="view" value="archived" />}
        <input className="input sm:col-span-2" name="q" placeholder="Search name, plaintiff, defendant, address, job #, case #…" defaultValue={sp.q} />
        <select className="input" name="status" defaultValue={sp.status === "archived" ? "" : sp.status ?? ""}>
          <option value="">All statuses</option>
          <option value="open">Open (pending + in progress)</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="flex gap-2">
          <select className={`input ${staff ? "" : "hidden"}`} name="server" defaultValue={sp.server ?? ""}>
            <option value="">All servers</option>
            <option value="none">Unassigned</option>
            {servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button className="btn-secondary">Filter</button>
        </div>
      </form>
      {archivedView && <p className="muted">Archived jobs are hidden from the main list, the dashboard and the field view. Select jobs and press Unarchive to bring them back.</p>}
      <JobsList jobs={rows} showServer={staff} canArchive={can(user, "manageJobs")} archivedView={archivedView} setArchived={setJobsArchivedAction} />
    </div>
  );
}
