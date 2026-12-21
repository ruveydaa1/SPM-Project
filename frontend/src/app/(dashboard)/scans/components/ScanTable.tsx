"use client";

import { useRouter } from "next/navigation";
import { Eye, ScanLine } from "lucide-react";
import { Badge, EmptyState, table } from "@/components/ui";
import { ScanRun } from "../types";

interface ScanTableProps {
    scanRuns: ScanRun[];
}

const getStatusTone = (status: string): "success" | "danger" | "warning" | "info" => {
    const s = status.toLowerCase();
    if (s === "completed") return "success";
    if (s === "failed") return "danger";
    if (s === "running") return "info";
    return "warning";
};

export default function ScanTable({ scanRuns }: ScanTableProps) {
    const router = useRouter();

    if (scanRuns.length === 0) {
        return (
            <EmptyState
                icon={ScanLine}
                title="No scan records found"
                text="Try adjusting your search or filter criteria."
            />
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left">
                <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <tr>
                        <th className={table.th}>Scan</th>
                        <th className={table.th}>Asset</th>
                        <th className={table.th}>Scanner</th>
                        <th className={table.th}>Started by</th>
                        <th className={table.th}>Status</th>
                        <th className={table.th}>Findings</th>
                        <th className={table.th}>Source</th>
                        <th className={`${table.th} text-right`}>Action</th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {scanRuns.map((scan) => (
                        <tr key={scan.id} className={table.row}>
                            <td className={`${table.td} font-semibold tabular-nums text-zinc-900 dark:text-zinc-100`}>
                                #{scan.id}
                            </td>
                            <td className={`${table.td} tabular-nums`}>
                                #{scan.assetId}
                            </td>
                            <td className={table.td}>
                                <Badge tone="neutral">{scan.scanner}</Badge>
                            </td>
                            <td className={table.td}>
                                {scan.startedByUserName || "N/A"}
                            </td>
                            <td className={table.td}>
                                <Badge dot tone={getStatusTone(scan.status)}>
                                    {scan.status}
                                </Badge>
                            </td>
                            <td className={`${table.td} font-medium tabular-nums text-zinc-900 dark:text-zinc-100`}>
                                {scan.findings?.length ?? 0}
                            </td>
                            <td className={`${table.td} max-w-[240px]`}>
                                <p className="truncate font-mono text-xs" title={scan.source}>
                                    {scan.source}
                                </p>
                            </td>
                            <td className={`${table.td} text-right`}>
                                <button
                                    type="button"
                                    onClick={() => router.push(`/scans/${scan.id}`)}
                                    title="View scan details"
                                    aria-label={`View scan ${scan.id}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-indigo-600 transition-colors hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400 dark:hover:bg-indigo-500/15"
                                >
                                    <Eye size={18} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}