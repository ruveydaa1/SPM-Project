"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CircleHelp,
  Inbox,
  Info,
  Layers,
  ShieldAlert,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5245";

type DashboardTopCriticalFinding = {
  id: number;
  title: string;
  severity: string;
  cvssScore: number;
  status: string;
  assetName: string;
  scanner: string;
  createdAt: string;
};

type DashboardScannerDistribution = {
  scanner: string;
  count: number;
};

type DashboardSummary = {
  totalFindings: number;
  criticalFindings: number;
  highFindings: number;
  mediumFindings: number;
  lowFindings: number;
  openFindings: number;
  inProgressFindings: number;
  resolvedFindings: number;
  falsePositiveFindings: number;
  wontFixFindings: number;
  topCriticalFindings: DashboardTopCriticalFinding[];
  scannerDistribution: DashboardScannerDistribution[];
};

const emptySummary: DashboardSummary = {
  totalFindings: 0,
  criticalFindings: 0,
  highFindings: 0,
  mediumFindings: 0,
  lowFindings: 0,
  openFindings: 0,
  inProgressFindings: 0,
  resolvedFindings: 0,
  falsePositiveFindings: 0,
  wontFixFindings: 0,
  topCriticalFindings: [],
  scannerDistribution: [],
};

/* ---------- Design tokens ---------- */

const totalCard = {
  label: "Total",
  Icon: Layers,
  card: "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700",
  iconBox: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
  bar: "bg-zinc-900 dark:bg-zinc-100",
  track: "bg-zinc-100 dark:bg-zinc-800",
  value: "text-zinc-900 dark:text-zinc-100",
};

const severityConfig = [
  {
    key: "criticalFindings",
    query: "CRITICAL",
    label: "Critical",
    Icon: ShieldAlert,
    card: "border-red-200/80 bg-red-50/60 hover:border-red-300 dark:border-red-500/25 dark:bg-red-500/10 dark:hover:border-red-500/40",
    iconBox: "bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400",
    bar: "bg-red-600",
    track: "bg-red-200/50 dark:bg-red-500/20",
    value: "text-red-700 dark:text-red-400",
  },
  {
    key: "highFindings",
    query: "HIGH",
    label: "High",
    Icon: AlertTriangle,
    card: "border-orange-200/80 bg-orange-50/60 hover:border-orange-300 dark:border-orange-500/25 dark:bg-orange-500/10 dark:hover:border-orange-500/40",
    iconBox: "bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400",
    bar: "bg-orange-500",
    track: "bg-orange-200/50 dark:bg-orange-500/20",
    value: "text-orange-700 dark:text-orange-400",
  },
  {
    key: "mediumFindings",
    query: "MEDIUM",
    label: "Medium",
    Icon: AlertCircle,
    card: "border-amber-200/80 bg-amber-50/60 hover:border-amber-300 dark:border-amber-500/25 dark:bg-amber-500/10 dark:hover:border-amber-500/40",
    iconBox: "bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
    bar: "bg-amber-400",
    track: "bg-amber-200/50 dark:bg-amber-500/20",
    value: "text-amber-700 dark:text-amber-400",
  },
  {
    key: "lowFindings",
    query: "LOW",
    label: "Low",
    Icon: Info,
    card: "border-sky-200/80 bg-sky-50/60 hover:border-sky-300 dark:border-sky-500/25 dark:bg-sky-500/10 dark:hover:border-sky-500/40",
    iconBox: "bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400",
    bar: "bg-sky-500",
    track: "bg-sky-200/50 dark:bg-sky-500/20",
    value: "text-sky-700 dark:text-sky-400",
  },
] as const;

const otherSeverityCard = {
  label: "Info / Other",
  Icon: CircleHelp,
  card: "border-zinc-200/90 bg-zinc-50/80 hover:border-zinc-300 dark:border-zinc-700/70 dark:bg-zinc-800/40 dark:hover:border-zinc-600",
  iconBox: "bg-zinc-200/70 text-zinc-600 dark:bg-zinc-700/70 dark:text-zinc-300",
  bar: "bg-zinc-500",
  track: "bg-zinc-200/70 dark:bg-zinc-700/50",
  value: "text-zinc-700 dark:text-zinc-200",
};

const statusConfig = [
  { key: "openFindings", label: "Open", bar: "bg-red-500" },
  { key: "inProgressFindings", label: "In progress", bar: "bg-amber-500" },
  { key: "resolvedFindings", label: "Resolved", bar: "bg-emerald-500" },
  { key: "falsePositiveFindings", label: "False positive", bar: "bg-violet-500" },
  { key: "wontFixFindings", label: "Won't fix", bar: "bg-zinc-400" },
] as const;

const severityDot: Record<string, string> = {
  CRITICAL: "bg-red-600",
  HIGH: "bg-orange-500",
  MEDIUM: "bg-amber-400",
  LOW: "bg-sky-500",
};

// Backend may send "In Progress", "InProgress", "false positive" ... normalise all of them.
const normalizeStatus = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "");

const statusDisplay: Record<string, { label: string; dot: string }> = {
  OPEN: { label: "Open", dot: "bg-blue-500" },
  INPROGRESS: { label: "In progress", dot: "bg-amber-500" },
  RESOLVED: { label: "Resolved", dot: "bg-emerald-500" },
  FALSEPOSITIVE: { label: "False positive", dot: "bg-violet-500" },
  WONTFIX: { label: "Won't fix", dot: "bg-zinc-400" },
};

const panel =
  "rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900";

const pct = (value: number, total: number) => (total > 0 ? (value / total) * 100 : 0);

/* ---------- Small building blocks ---------- */

function StackedBar({
  parts,
}: {
  parts: { key: string; value: number; className: string }[];
}) {
  const total = parts.reduce((s, p) => s + p.value, 0);

  return (
    <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
      {total > 0 &&
        parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <div
              key={p.key}
              className={`h-full first:rounded-l-full last:rounded-r-full ${p.className} transition-[width] duration-500 motion-reduce:transition-none`}
              style={{ width: `${pct(p.value, total)}%` }}
            />
          ))}
    </div>
  );
}

function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <Inbox size={22} className="text-zinc-400" />
      <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-100">{title}</p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{hint}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-6 motion-reduce:animate-none">
      <div className="space-y-3">
        <div className="h-5 w-40 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={`${panel} h-28`} />
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className={`${panel} h-72`} />
        <div className={`${panel} h-72`} />
      </div>
      <div className={`${panel} h-96`} />
    </div>
  );
}

/* ---------- Page ---------- */

export default function Home() {
  const { user, isLoading: authLoading } = useAuth();

  const [summary, setSummary] = useState<DashboardSummary>(emptySummary);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setLoading(false);
      return;
    }

    const fetchDashboardSummary = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          console.error("Dashboard için authentication token bulunamadı.");
          setLoadError(true);
          return;
        }

        const response = await fetch(`${API_URL}/api/findings/dashboard-summary`, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          console.error("Dashboard bulguları alınamadı:", errorData);
          setLoadError(true);
          return;
        }

        const data = await response.json();

        setSummary({
          ...emptySummary,
          ...data,
          topCriticalFindings: data.topCriticalFindings ?? [],
          scannerDistribution: data.scannerDistribution ?? [],
        });
        setLoadError(false);
      } catch (error) {
        console.error("Dashboard bağlantı hatası:", error);
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    };

    void fetchDashboardSummary();
  }, [user, authLoading]);


  /* ---------- Derived values ---------- */

  const total = summary.totalFindings;
  const categorizedTotal = severityConfig.reduce((s, c) => s + summary[c.key], 0);
  const uncategorized = Math.max(0, total - categorizedTotal);

  const totalStatus = statusConfig.reduce((s, c) => s + summary[c.key], 0);
  const totalScanner = summary.scannerDistribution.reduce((s, i) => s + i.count, 0);
  const maxScanner = Math.max(0, ...summary.scannerDistribution.map((i) => i.count));
  const TotalIcon = totalCard.Icon;
  const OtherIcon = otherSeverityCard.Icon;

  return (
    <div className="min-h-screen bg-zinc-50 p-5 text-zinc-900 transition-colors duration-200 dark:bg-zinc-950 dark:text-zinc-100 sm:p-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
            <p className="mt-1 max-w-prose text-sm text-zinc-500 dark:text-zinc-400">
              Security findings across your assets, how far triage has come, and which scanners
              are reporting.
            </p>
          </div>
        </header>

        {loading ? (
          <DashboardSkeleton />
        ) : (
          <div className="space-y-6">
            {loadError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                <p>
                  Dashboard data couldn&apos;t be loaded. Check that the backend is running and
                  that you&apos;re signed in, then refresh the page.
                </p>
              </div>
            )}

            {/* Severity overview (6 KPI cards) */}
            <section aria-labelledby="posture-heading">
              <h2 id="posture-heading" className="mb-3 text-base font-semibold">
                Severity overview
              </h2>

              <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
                {/* Total */}
                <Link
                  href="/vulnerabilities"
                  className={`group rounded-xl border p-4 transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${totalCard.card}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      {totalCard.label}
                    </span>
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${totalCard.iconBox}`}
                    >
                      <TotalIcon size={15} />
                    </span>
                  </div>

                  <div className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${totalCard.value}`}>
                    {total.toLocaleString()}
                  </div>

                  <div className={`mt-3 h-1.5 w-full overflow-hidden rounded-full ${totalCard.track}`}>
                    <div
                      className={`h-full rounded-full ${totalCard.bar} transition-[width] duration-500 motion-reduce:transition-none`}
                      style={{ width: total > 0 ? "100%" : "0%" }}
                    />
                  </div>

                  <p className="mt-2 truncate text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                    All findings
                  </p>
                </Link>

                {/* Critical, High, Medium, Low */}
                {severityConfig.map(({ key, query, label, Icon, card, iconBox, bar, track, value }) => {
                  const count = summary[key];
                  const percent = pct(count, total);

                  return (
                    <Link
                      key={key}
                      href={`/vulnerabilities?severity=${query}`}
                      className={`group rounded-xl border p-4 transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${card}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                          {label}
                        </span>
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${iconBox}`}
                        >
                          <Icon size={15} />
                        </span>
                      </div>

                      <div className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${value}`}>
                        {count.toLocaleString()}
                      </div>

                      <div className={`mt-3 h-1.5 w-full overflow-hidden rounded-full ${track}`}>
                        <div
                          className={`h-full rounded-full ${bar} transition-[width] duration-500 motion-reduce:transition-none`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>

                      <p className="mt-2 truncate text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                        {percent.toFixed(1)}% of total
                      </p>
                    </Link>
                  );
                })}

                {/* Info / Other */}
                <Link
                  href="/vulnerabilities"
                  className={`group rounded-xl border p-4 transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${otherSeverityCard.card}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      {otherSeverityCard.label}
                    </span>
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${otherSeverityCard.iconBox}`}
                    >
                      <OtherIcon size={15} />
                    </span>
                  </div>

                  <div className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${otherSeverityCard.value}`}>
                    {uncategorized.toLocaleString()}
                  </div>

                  <div className={`mt-3 h-1.5 w-full overflow-hidden rounded-full ${otherSeverityCard.track}`}>
                    <div
                      className={`h-full rounded-full ${otherSeverityCard.bar} transition-[width] duration-500 motion-reduce:transition-none`}
                      style={{ width: `${pct(uncategorized, total)}%` }}
                    />
                  </div>

                  <p className="mt-2 truncate text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                    {pct(uncategorized, total).toFixed(1)}% of total
                  </p>
                </Link>
              </div>
            </section>

            {/* Status + scanners */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className={panel} aria-labelledby="status-heading">
                <div className="px-6 pt-6">
                  <h2 id="status-heading" className="text-base font-semibold">
                    Triage status
                  </h2>
                  <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                    Where each finding stands today.
                  </p>
                </div>

                <div className="mt-5 px-6">
                  <StackedBar
                    parts={statusConfig.map((c) => ({
                      key: c.key,
                      value: summary[c.key],
                      className: c.bar,
                    }))}
                  />
                </div>

                <ul className="mt-4 divide-y divide-zinc-100 px-6 pb-3 dark:divide-zinc-800">
                  {statusConfig.map((c) => (
                    <li key={c.key} className="flex items-center justify-between py-3 text-sm">
                      <span className="flex items-center gap-2.5">
                        <span className={`h-2.5 w-2.5 rounded-sm ${c.bar}`} />
                        {c.label}
                      </span>
                      <span className="flex items-baseline gap-3 tabular-nums">
                        <span className="font-semibold">{summary[c.key].toLocaleString()}</span>
                        <span className="w-12 text-right text-xs text-zinc-400">
                          {pct(summary[c.key], totalStatus).toFixed(1)}%
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className={`${panel} flex flex-col`} aria-labelledby="scanner-heading">
                <div className="px-6 pt-6">
                  <h2 id="scanner-heading" className="text-base font-semibold">
                    Findings by scanner
                  </h2>
                  <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                    Which tools are reporting the most.
                  </p>
                </div>

                {summary.scannerDistribution.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center">
                    <EmptyState
                      title="No scanner data yet"
                      hint="Run a scan and the results will show up here."
                    />
                  </div>
                ) : (
                  <ul className="mt-5 flex-1 space-y-5 px-6 pb-6">
                    {summary.scannerDistribution.map((item) => (
                      <li key={item.scanner}>
                        <div className="mb-1.5 flex items-baseline justify-between text-sm">
                          <span className="font-medium">{item.scanner}</span>
                          <span className="flex items-baseline gap-3 tabular-nums">
                            <span className="font-semibold">{item.count.toLocaleString()}</span>
                            <span className="w-12 text-right text-xs text-zinc-400">
                              {pct(item.count, totalScanner).toFixed(1)}%
                            </span>
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-zinc-800 transition-[width] duration-500 motion-reduce:transition-none dark:bg-zinc-200"
                            style={{ width: `${pct(item.count, maxScanner)}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Top 10 Critical Vulnerabilities */}
            <section
              className={`${panel} overflow-hidden`}
              aria-labelledby="critical-heading"
            >
              <div className="flex items-center justify-between gap-4 px-6 py-5">
                <div>
                  <h2 id="critical-heading" className="text-base font-semibold">
                    Top 10 Critical Vulnerabilities
                  </h2>
                  <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                    Critical findings ranked by their CVSS scores.
                  </p>
                </div>

                <Link
                  href="/vulnerabilities?severity=CRITICAL"
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-400 dark:hover:bg-blue-500/10"
                >
                  View all
                  <ArrowUpRight size={15} />
                </Link>
              </div>

              {summary.topCriticalFindings.length === 0 ? (
                <div className="border-t border-zinc-100 dark:border-zinc-800">
                  <EmptyState
                    title="No CVSS-rated critical findings"
                    hint="Critical findings with available CVSS scores will appear here."
                  />
                </div>
              ) : (
                <>
                  <div className="hidden grid-cols-[90px_minmax(0,1fr)_110px_140px_100px] gap-4 border-y border-zinc-100 bg-zinc-50 px-6 py-2 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-400 md:grid">
                    <span>CVSS</span>
                    <span>Finding</span>
                    <span>Scanner</span>
                    <span>Status</span>
                    <span className="text-right">Detected</span>
                  </div>

                  <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {summary.topCriticalFindings.map((finding) => {
                      const status =
                        statusDisplay[normalizeStatus(finding.status ?? "")] ?? {
                          label: finding.status,
                          dot: "bg-zinc-400",
                        };

                      return (
                        <li key={finding.id}>
                          <Link
                            href={`/vulnerabilities/${finding.id}`}
                            className="group grid gap-x-4 gap-y-2 px-6 py-3.5 transition-colors hover:bg-zinc-50 focus-visible:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 dark:hover:bg-zinc-800/50 dark:focus-visible:bg-zinc-800/50 md:grid-cols-[90px_minmax(0,1fr)_110px_140px_100px] md:items-center"
                          >
                            <span className="inline-flex w-fit items-center rounded-md bg-red-50 px-2 py-1 text-sm font-semibold tabular-nums text-red-700 dark:bg-red-500/10 dark:text-red-400">
                              {finding.cvssScore.toFixed(1)}
                            </span>

                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium group-hover:text-blue-700 dark:group-hover:text-blue-400">
                                {finding.title || "Untitled finding"}
                              </span>
                              <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                                {finding.assetName}
                              </span>
                            </span>

                            <span className="truncate text-sm text-zinc-600 dark:text-zinc-300">
                              {finding.scanner}
                            </span>

                            <span className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
                              <span className={`h-2 w-2 rounded-full ${status.dot}`} />
                              {status.label}
                            </span>

                            <span className="text-xs tabular-nums text-zinc-400 md:text-right">
                              {new Date(finding.createdAt).toLocaleDateString()}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}