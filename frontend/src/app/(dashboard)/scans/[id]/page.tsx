"use client";

import { Fragment, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
    AlertTriangle,
    ArrowLeft,
    ChevronDown,
    ChevronUp,
    Download,
    ExternalLink,
    Loader2,
    ShieldAlert,
    ShieldOff,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
    Badge,
    Card,
    EmptyState,
    PageContainer,
    PageHeader,
    buttonCls,
    table,
} from "@/components/ui";
import { ScanRun } from "../types";

const API_URL = "http://localhost:5245";

const getStatusTone = (status: string): "success" | "danger" | "warning" | "info" => {
    const s = status.toLowerCase();
    if (s === "completed") return "success";
    if (s === "failed") return "danger";
    if (s === "running") return "info";
    return "warning";
};

const getSeverityTone = (severity?: string): "danger" | "warning" | "info" | "neutral" => {
    const s = severity?.toLowerCase();
    if (s === "critical" || s === "high") return "danger";
    if (s === "medium") return "warning";
    if (s === "low") return "info";
    return "neutral";
};

export default function ScanDetailPage() {
    const router = useRouter();
    const params = useParams();
    const { user, hasPermission, isLoading: authLoading } = useAuth();

    const canViewScans = hasPermission("scans.view");
    const [scan, setScan] = useState<ScanRun | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [downloadingSarif, setDownloadingSarif] = useState(false);
    const [sarifError, setSarifError] = useState("");
    const [expandedFinding, setExpandedFinding] = useState<number | null>(null);

    const formatDate = (date: string | null | undefined) => {
        if (!date) return "—";
        const parsed = new Date(date);
        if (Number.isNaN(parsed.getTime())) return date;

        return new Intl.DateTimeFormat("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
            timeZone: "Europe/Istanbul",
        }).format(parsed);
    };

    const fetchScan = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");
            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const res = await fetch(`${API_URL}/api/scan-runs/${params.id}`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            const data = await res.json();

            if (!res.ok) {
                setError(data?.message || "Scan details could not be retrieved.");
                return;
            }

            setScan(data);
        } catch (err) {
            console.error("Error fetching scan detail:", err);
            setError("Unable to connect to the backend.");
        } finally {
            setLoading(false);
        }
    };

    const downloadSarif = async () => {
        try {
            setDownloadingSarif(true);
            setSarifError("");

            const token = localStorage.getItem("token");
            if (!token) {
                setSarifError("Authentication token not found.");
                return;
            }

            const res = await fetch(`${API_URL}/api/scan-runs/${params.id}/sarif`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });

            if (!res.ok) {
                const data = await res.json().catch(() => null);
                setSarifError(data?.message || "SARIF report could not be downloaded.");
                return;
            }

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `scan-${params.id}.sarif`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error("SARIF download error:", err);
            setSarifError("An error occurred while downloading the SARIF report.");
        } finally {
            setDownloadingSarif(false);
        }
    };

    useEffect(() => {
        if (authLoading) return;
        if (!user || !canViewScans || !params.id) {
            setLoading(false);
            return;
        }
        void fetchScan();
    }, [user, authLoading, canViewScans, params.id]);

    if (authLoading || loading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            </PageContainer>
        );
    }

    if (!canViewScans) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldOff}
                        title="Access denied"
                        text="You do not have permission to view scan details."
                    />
                </Card>
            </PageContainer>
        );
    }

    if (error) {
        return (
            <PageContainer>
                <PageHeader title="Scan details" description="Could not load this scan." />
                <div role="alert" className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    <AlertTriangle size={16} className="shrink-0" />
                    <p>{error}</p>
                </div>
            </PageContainer>
        );
    }

    if (!scan) return null;

    const meta = [
        { label: "Asset", value: `#${scan.assetId}` },
        { label: "Started by", value: scan.startedByUserName || "N/A" },
        { label: "Role", value: scan.startedByUserRole || "N/A" },
        { label: "Scanner", value: scan.scanner },
        { label: "Findings", value: String(scan.findings?.length ?? 0) },
        { label: "Started at", value: formatDate(scan.startedAt) },
        { label: "Completed at", value: formatDate(scan.completedAt) },
    ];

    return (
        <PageContainer>
            <button
                type="button"
                onClick={() => router.push("/scans")}
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
                <ArrowLeft size={16} />
                Back to Scans
            </button>

            <PageHeader
                title={`Scan #${scan.id}`}
                description="Detailed information and findings for this scan run."
                actions={
                    scan.status.toLowerCase() === "completed" ? (
                        <button
                            type="button"
                            onClick={downloadSarif}
                            disabled={downloadingSarif}
                            className={buttonCls("primary")}
                        >
                            {downloadingSarif ? (
                                <>
                                    <Loader2 size={15} className="animate-spin" />
                                    Downloading...
                                </>
                            ) : (
                                <>
                                    <Download size={15} />
                                    Download SARIF
                                </>
                            )}
                        </button>
                    ) : undefined
                }
            />

            {sarifError && (
                <div role="alert" className="mb-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    <AlertTriangle size={16} className="shrink-0" />
                    <p>{sarifError}</p>
                </div>
            )}

            {/* Metadata Card */}
            <Card className="mb-6 p-6">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Status</p>
                        <div className="mt-1.5">
                            <Badge dot tone={getStatusTone(scan.status)}>
                                {scan.status}
                            </Badge>
                        </div>
                    </div>

                    {meta.map((item) => (
                        <div key={item.label}>
                            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                {item.label}
                            </p>
                            <p className="mt-1 text-sm font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                                {item.value}
                            </p>
                        </div>
                    ))}

                    <div className="sm:col-span-2 lg:col-span-4">
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Source</p>
                        <p className="mt-1 break-all font-mono text-xs text-zinc-800 dark:text-zinc-200">
                            {scan.source}
                        </p>
                    </div>
                </div>
            </Card>

            {/* Findings Table */}
            <Card className="overflow-hidden">
                <div className="border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
                    <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        Vulnerability Findings
                    </h2>
                    <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                        Click a row to inspect full finding details.
                    </p>
                </div>

                {!scan.findings || scan.findings.length === 0 ? (
                    <EmptyState
                        icon={ShieldAlert}
                        title="No vulnerabilities found"
                        text="No security findings were detected during this scan."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={table.th}>Severity</th>
                                    <th className={table.th}>Finding</th>
                                    <th className={table.th}>File</th>
                                    <th className={table.th}>Line</th>
                                    <th className={table.th}>CWE</th>
                                    <th className={table.th}>OWASP</th>
                                    <th className={`${table.th} w-10`} />
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {scan.findings.map((finding, index) => {
                                    const isExpanded = expandedFinding === index;
                                    const cweValue = Array.isArray(finding.cwe)
                                        ? finding.cwe.join(", ")
                                        : finding.cwe || "—";
                                    const owaspValue = Array.isArray(finding.owasp)
                                        ? finding.owasp.join(", ")
                                        : finding.owasp || "—";

                                    return (
                                        <Fragment key={`${finding.checkId}-${index}`}>
                                            <tr
                                                onClick={() => setExpandedFinding(isExpanded ? null : index)}
                                                className={`${table.row} cursor-pointer`}
                                            >
                                                <td className={table.td}>
                                                    <Badge tone={getSeverityTone(finding.severity)}>
                                                        {finding.severity}
                                                    </Badge>
                                                </td>
                                                <td className={`${table.td} max-w-md`}>
                                                    <p className="font-medium text-zinc-900 dark:text-zinc-100">
                                                        {finding.message}
                                                    </p>
                                                    <p className="mt-0.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                                                        {finding.checkId}
                                                    </p>
                                                </td>
                                                <td className={`${table.td} max-w-[200px]`}>
                                                    <p className="truncate font-mono text-xs" title={finding.path}>
                                                        {finding.path}
                                                    </p>
                                                </td>
                                                <td className={`${table.td} tabular-nums`}>
                                                    {finding.startLine}
                                                </td>
                                                <td className={`${table.td} text-xs`}>
                                                    {cweValue || "—"}
                                                </td>
                                                <td className={`${table.td} text-xs`}>
                                                    {owaspValue || "—"}
                                                </td>
                                                <td className={`${table.td} text-right text-zinc-400`}>
                                                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                </td>
                                            </tr>

                                            {isExpanded && (
                                                <tr className="bg-zinc-50/70 dark:bg-zinc-900/50">
                                                    <td colSpan={7} className="px-6 py-5">
                                                        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
                                                            <h3 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                                Finding Details
                                                            </h3>

                                                            <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
                                                                <DetailItem label="Check ID" value={finding.checkId} mono />
                                                                <DetailItem label="Category" value={finding.category || "—"} />
                                                                <DetailItem label="Severity" value={finding.severity || "—"} />
                                                                <DetailItem
                                                                    label="CVSS Score"
                                                                    value={
                                                                        finding.cvssScore != null
                                                                            ? `${finding.cvssScore.toFixed(1)} / 10.0`
                                                                            : "N/A"
                                                                    }
                                                                />
                                                                <DetailItem label="Confidence" value={finding.confidence || "—"} />
                                                                <DetailItem label="Impact" value={finding.impact || "—"} />
                                                                <DetailItem
                                                                    label="Location"
                                                                    value={`Line ${finding.startLine}:${finding.startColumn} – ${finding.endLine}:${finding.endColumn}`}
                                                                />
                                                                <DetailItem label="CWE" value={cweValue || "—"} />
                                                                <DetailItem label="OWASP" value={owaspValue || "—"} />
                                                                <DetailItem
                                                                    label="Vulnerability Class"
                                                                    value={finding.vulnerabilityClass || "—"}
                                                                    className="md:col-span-3"
                                                                />
                                                                <DetailItem
                                                                    label="File / Path"
                                                                    value={finding.path}
                                                                    mono
                                                                    className="md:col-span-3"
                                                                />
                                                                <DetailItem
                                                                    label="Message"
                                                                    value={finding.message}
                                                                    className="md:col-span-3"
                                                                />

                                                                <div className="md:col-span-3">
                                                                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                                                        Reference
                                                                    </p>
                                                                    {finding.reference ? (
                                                                        <a
                                                                            href={finding.reference}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            onClick={(e) => e.stopPropagation()}
                                                                            className="mt-1 inline-flex items-center gap-1.5 break-all text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                                                                        >
                                                                            {finding.reference}
                                                                            <ExternalLink size={13} className="shrink-0" />
                                                                        </a>
                                                                    ) : (
                                                                        <p className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">—</p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </PageContainer>
    );
}

function DetailItem({
    label,
    value,
    mono = false,
    className = "",
}: {
    label: string;
    value: string;
    mono?: boolean;
    className?: string;
}) {
    return (
        <div className={className}>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
            <p
                className={`mt-1 break-all text-zinc-900 dark:text-zinc-100 ${mono ? "font-mono text-xs" : "text-sm"
                    }`}
            >
                {value}
            </p>
        </div>
    );
}