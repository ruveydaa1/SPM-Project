"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
    AlertTriangle,
    ArrowLeft,
    Check,
    Copy,
    ExternalLink,
    FileCode2,
    Loader2,
    ScanLine,
    ShieldAlert,
    CheckCircle2,
    ShieldOff,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Badge, Card, EmptyState, PageContainer } from "@/components/ui";

const API_URL = "http://localhost:5245";

const getSeverityTone = (severity?: string): "danger" | "warning" | "info" | "neutral" => {
    switch (severity?.toLowerCase()) {
        case "error":
        case "blocker":
        case "critical":
        case "high":
            return "danger";
        case "major":
        case "warning":
        case "medium":
        case "minor":
            return "warning";
        case "low":
        case "info":
            return "info";
        default:
            return "neutral";
    }
};

const getSeverityLabel = (severity?: string) =>
    severity ? severity.charAt(0).toUpperCase() + severity.slice(1).toLowerCase() : "Unknown";

const getStatusTone = (status?: string): "success" | "warning" | "info" | "neutral" => {
    switch (status?.replace(/\s+/g, "").toLowerCase()) {
        case "inprogress":
            return "info";
        case "resolved":
            return "success";
        case "falsepositive":
        case "wontfix":
        case "won'tfix":
            return "warning";
        default:
            return "neutral";
    }
};

const getStatusLabel = (status?: string) => {
    if (status === "Wont Fix") return "Won't Fix";
    if (status === "FalsePositive") return "False Positive";
    return status || "Open";
};

type PendingStatusChangeRequest = {
    findingId: number;
    currentStatus: string;
    requestedStatus: string;
    requestReason: string;
    approvalStatus: string;
    requestedAt?: string;
};

const getCvssBarClass = (score: number) => {
    if (score >= 9) return "bg-red-500";
    if (score >= 7) return "bg-orange-500";
    if (score >= 4) return "bg-amber-400";
    return "bg-emerald-500";
};

export default function VulnerabilityDetailPage() {
    const { user, hasPermission, isLoading: authLoading } = useAuth();
    const params = useParams();
    const id = params.id;

    const canViewFindings = hasPermission("findings.view");
    const canUpdateFindingStatus =
        hasPermission("findings.update_status") &&
        (user?.roles?.some((r) => r === "Admin" || r === "SuperAdmin") ?? false);

    const [finding, setFinding] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
    const [statusError, setStatusError] = useState("");
    const [copiedField, setCopiedField] = useState<string | null>(null);
    const [showStatusRequestModal, setShowStatusRequestModal] = useState(false);
    const [selectedStatus, setSelectedStatus] = useState("");
    const [requestReason, setRequestReason] = useState("");
    const [pendingRequest, setPendingRequest] =
        useState<PendingStatusChangeRequest | null>(null);
        
    const fetchPendingStatusRequest = useCallback(async (token: string) => {
        try {
            const res = await fetch(`${API_URL}/api/approvals`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                cache: "no-store",
            });

            if (!res.ok) {
                setPendingRequest(null);
                return;
            }

            const data = await res.json();

            const request = Array.isArray(data)
                ? data.find(
                    (item: PendingStatusChangeRequest) =>
                        item.findingId === Number(id) &&
                        item.approvalStatus === "Pending"
                )
                : null;

            setPendingRequest(request || null);
        } catch (err) {
            console.error("Pending status request fetch error:", err);
        }
    }, [id]);

    useEffect(() => {
        if (authLoading) return;
        if (!user || !canViewFindings || !id) {
            setLoading(false);
            return;
        }

        const fetchFinding = async () => {
            try {
                setLoading(true);
                setError("");
                const token = localStorage.getItem("token");
                if (!token) {
                    setError("Authentication token not found.");
                    return;
                }

                const res = await fetch(`${API_URL}/api/findings/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                    cache: "no-store",
                });

                const text = await res.text();
                let data;
                try {
                    data = JSON.parse(text);
                } catch {
                    setError(`Invalid JSON response from backend (HTTP ${res.status}).`);
                    return;
                }

                if (!res.ok) {
                    setError(data?.message || "Vulnerability details could not be retrieved.");
                    return;
                }

                setFinding(data);
                await fetchPendingStatusRequest(token);
            } catch (err) {
                console.error("Error fetching finding detail:", err);
                setError("Unable to connect to the backend.");
            } finally {
                setLoading(false);
            }
        };

        void fetchFinding();
    }, [user, authLoading, canViewFindings, id, fetchPendingStatusRequest]);


    const showToast = (type: "success" | "error", message: string) => {
        setToast({ type, message });
        setTimeout(() => {
            setToast((prev) => (prev?.message === message ? null : prev));
        }, 3000);
    };

    const handleStatusChange = (newStatus: string) => {
        if (!finding || !canUpdateFindingStatus) return;

        setSelectedStatus(newStatus);
        setRequestReason("");
        setStatusError("");
        setShowStatusRequestModal(true);
    };

    const submitStatusChangeRequest = async () => {
        if (!finding || !selectedStatus || !requestReason.trim()) {
            setStatusError("Talep gerekçesi zorunludur.");
            return;
        }

        try {
            setUpdatingStatus(true);
            setStatusError("");

            const token = localStorage.getItem("token");

            if (!token) {
                const msg = "Authentication token not found.";
                setStatusError(msg);
                showToast("error", msg);
                return;
            }

            const res = await fetch(`${API_URL}/api/findings/${id}/status`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    requestedStatus: selectedStatus,
                    requestReason: requestReason.trim(),
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                const msg = data?.message || "Status change request could not be created.";
                setStatusError(msg);
                showToast("error", msg);
                return;
            }

            setShowStatusRequestModal(false);

            await fetchPendingStatusRequest(token);

            setRequestReason("");
            setSelectedStatus("");

            showToast(
                "success",
                `Status change request for "${getStatusLabel(selectedStatus)}" submitted successfully.`
            );
        } catch (err) {
            console.error("Status change request error:", err);

            const msg = "Unable to connect to the backend.";
            setStatusError(msg);
            showToast("error", msg);
        } finally {
            setUpdatingStatus(false);
        }
    };

    const handleCopy = async (key: string, value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedField(key);
            setTimeout(() => setCopiedField(null), 1500);
        } catch {
            // Clipboard API not available
        }
    };

    if (authLoading || loading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            </PageContainer>
        );
    }

    if (!canViewFindings) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldOff}
                        title="Access denied"
                        text="You do not have permission to view vulnerability details."
                    />
                </Card>
            </PageContainer>
        );
    }

    if (error) {
        return (
            <PageContainer>
                <div
                    role="alert"
                    className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                    <AlertTriangle size={16} className="shrink-0" />
                    <p>{error}</p>
                </div>
            </PageContainer>
        );
    }

    if (!finding) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldAlert}
                        title="Vulnerability not found"
                        text="The requested finding could not be found."
                    />
                </Card>
            </PageContainer>
        );
    }

    const title =
        finding.title ||
        finding.message ||
        finding.vulnerabilityClass ||
        finding.checkId ||
        "Unknown vulnerability";

    const references = finding.reference
        ? finding.reference.split(",").map((r: string) => r.trim()).filter(Boolean)
        : [];

    const hasCvss = finding.cvssScore != null;
    const cvssPct = hasCvss ? Math.min(100, Math.max(0, (finding.cvssScore / 10) * 100)) : 0;

    return (
        <PageContainer>
            {/* Breadcrumb & Header */}
            <div className="mb-6">
                <div className="mb-3 flex items-center gap-2 text-sm">
                    <Link
                        href="/vulnerabilities"
                        className="inline-flex items-center gap-1.5 font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                        <ArrowLeft size={15} />
                        Vulnerabilities
                    </Link>
                    <span className="text-zinc-300 dark:text-zinc-700">/</span>
                    <span className="font-mono text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        #{finding.id}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <Badge tone={getSeverityTone(finding.severity)}>
                        {getSeverityLabel(finding.severity)}
                    </Badge>
                    <Badge dot tone={getStatusTone(finding.status)}>
                        {getStatusLabel(finding.status)}
                    </Badge>
                    {finding.category && <Badge tone="neutral">{finding.category}</Badge>}
                    {finding.scanRun?.scanner && (
                        <Badge tone="neutral">{finding.scanRun.scanner}</Badge>
                    )}
                </div>

                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {title}
                </h1>
            </div>

            {/* 2-Column Layout */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Main Column */}
                <div className="space-y-6 lg:col-span-8">
                    {/* Description */}
                    <Card className="p-6">
                        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            Description
                        </h2>
                        <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                            {finding.message || "No description available for this vulnerability."}
                        </p>

                        {finding.checkId && (
                            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <div className="min-w-0">
                                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                                        Check ID
                                    </p>
                                    <p className="truncate font-mono text-xs text-zinc-800 dark:text-zinc-200" title={finding.checkId}>
                                        {finding.checkId}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void handleCopy("checkId", finding.checkId)}
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                    title="Copy Check ID"
                                    aria-label="Copy Check ID"
                                >
                                    {copiedField === "checkId" ? (
                                        <Check size={14} className="text-emerald-500" />
                                    ) : (
                                        <Copy size={14} />
                                    )}
                                </button>
                            </div>
                        )}
                    </Card>

                    {/* Code Location */}
                    <Card className="overflow-hidden">
                        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
                            <div className="flex items-center gap-2">
                                <FileCode2 size={16} className="text-zinc-500 dark:text-zinc-400" />
                                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                    Code Location
                                </h2>
                            </div>
                            {(finding.startLine != null || finding.endLine != null) && (
                                <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                    L{finding.startLine ?? "?"}:{finding.startColumn ?? "?"} – L{finding.endLine ?? "?"}:{finding.endColumn ?? "?"}
                                </span>
                            )}
                        </div>

                        <div className="p-6">
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-950 px-4 py-3 text-zinc-100 dark:border-zinc-800">
                                <p className="break-all font-mono text-xs leading-relaxed text-zinc-200">
                                    {finding.path || "—"}
                                </p>
                                {finding.path && (
                                    <button
                                        type="button"
                                        onClick={() => void handleCopy("path", finding.path)}
                                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
                                        title="Copy file path"
                                        aria-label="Copy file path"
                                    >
                                        {copiedField === "path" ? (
                                            <Check size={14} className="text-emerald-400" />
                                        ) : (
                                            <Copy size={14} />
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    </Card>

                    {/* Security Classification */}
                    <Card className="p-6">
                        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            Security Classification
                        </h2>
                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <MetaRow label="CWE" value={finding.cwe || "—"} />
                            <MetaRow label="OWASP" value={finding.owasp || "—"} />
                            <MetaRow
                                label="Vulnerability Class"
                                value={finding.vulnerabilityClass || "—"}
                            />
                        </div>
                    </Card>

                    {/* References */}
                    <Card className="p-6">
                        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            References
                        </h2>
                        <div className="mt-4">
                            {references.length > 0 ? (
                                <div className="space-y-2">
                                    {references.map((url: string, i: number) => (
                                        <a
                                            key={i}
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/60 px-4 py-2.5 text-sm text-indigo-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-indigo-400 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10"
                                        >
                                            <span className="truncate">{url}</span>
                                            <ExternalLink size={14} className="shrink-0" />
                                        </a>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                    No external references available.
                                </p>
                            )}
                        </div>
                    </Card>
                </div>

                {/* Sticky Metadata Sidebar */}
                <div className="space-y-6 lg:col-span-4">
                    {/* Triage Status */}
                    <Card className="p-5">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                Finding Status
                            </p>
                            {updatingStatus && (
                                <Loader2 size={14} className="animate-spin text-zinc-400" />
                            )}
                        </div>

                        <div className="mt-3">
                            {canUpdateFindingStatus ? (
                                <div className="space-y-2" role="radiogroup" aria-label="Finding status">
                                    {[
                                        { value: "Open", label: "Open" },
                                        { value: "In Progress", label: "In Progress" },
                                        { value: "Resolved", label: "Resolved" },
                                        { value: "FalsePositive", label: "False Positive" },
                                        { value: "Wont Fix", label: "Won't Fix" },
                                    ].map((option) => {
                                        const selected = finding.status === option.value;

                                        return (
                                            <label
                                                key={option.value}
                                                className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${selected
                                                    ? "border-zinc-400 bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-800"
                                                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                                                    } ${updatingStatus ? "cursor-not-allowed opacity-60" : ""}`}
                                            >
                                                <input
                                                    type="radio"
                                                    name="findingStatus"
                                                    value={option.value}
                                                    checked={selected}
                                                    onChange={() => void handleStatusChange(option.value)}
                                                    disabled={updatingStatus}
                                                    className="h-4 w-4 accent-zinc-700 dark:accent-zinc-300"
                                                />

                                                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                                    {option.label}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            ) : (
                                <Badge dot tone={getStatusTone(finding.status)}>
                                    {getStatusLabel(finding.status)}
                                </Badge>
                            )}
                        </div>

                        {statusError && (
                            <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                                {statusError}
                            </p>
                        )}

                        {pendingRequest && (
                            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                                        Pending Status Change
                                    </p>

                                    <Badge tone="warning">Pending</Badge>
                                </div>

                                <div className="mt-3 space-y-2">
                                    <InlineMeta
                                        label="Current Status"
                                        value={getStatusLabel(pendingRequest.currentStatus)}
                                    />

                                    <InlineMeta
                                        label="Requested Status"
                                        value={getStatusLabel(pendingRequest.requestedStatus)}
                                    />
                                </div>

                                <div className="mt-3 border-t border-amber-200 pt-3 dark:border-amber-500/20">
                                    <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                                        Request Reason
                                    </p>

                                    <p className="mt-1 break-words text-sm text-amber-900 dark:text-amber-200">
                                        {pendingRequest.requestReason}
                                    </p>
                                </div>
                            </div>
                        )}
                    </Card>

                    {/* Risk & Metrics */}
                    <Card className="p-5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                            Risk Assessment
                        </p>

                        <div className="mt-4">
                            <div className="flex items-baseline justify-between">
                                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                    CVSS Score
                                </span>
                                <span className="text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                    {hasCvss ? finding.cvssScore.toFixed(1) : "N/A"}
                                    {hasCvss && (
                                        <span className="ml-1 text-xs font-normal text-zinc-400">
                                            / 10
                                        </span>
                                    )}
                                </span>
                            </div>
                            {hasCvss && (
                                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                                    <div
                                        className={`h-full rounded-full transition-all ${getCvssBarClass(finding.cvssScore)}`}
                                        style={{ width: `${cvssPct}%` }}
                                    />
                                </div>
                            )}
                        </div>

                        <div className="mt-5 space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                            <InlineMeta label="Severity" value={getSeverityLabel(finding.severity)} />
                            <InlineMeta label="Confidence" value={finding.confidence || "—"} />
                            <InlineMeta label="Impact" value={finding.impact || "—"} />
                            <InlineMeta label="Category" value={finding.category || "—"} />
                        </div>
                    </Card>

                    {/* Context & Scan Metadata */}
                    <Card className="p-5">
                        <div className="flex items-center gap-2">
                            <ScanLine size={14} className="text-zinc-500 dark:text-zinc-400" />
                            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                Scan Context
                            </p>
                        </div>

                        <div className="mt-4 space-y-3">
                            <InlineMeta
                                label="Asset"
                                value={finding.asset?.name || String(finding.assetId || "—")}
                            />
                            <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="text-zinc-500 dark:text-zinc-400">Scan Run</span>
                                {finding.scanRunId ? (
                                    <Link
                                        href={`/scans/${finding.scanRunId}`}
                                        className="font-mono text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                                    >
                                        #{finding.scanRunId}
                                    </Link>
                                ) : (
                                    <span className="text-zinc-900 dark:text-zinc-100">—</span>
                                )}
                            </div>
                            <InlineMeta
                                label="Scanner"
                                value={finding.scanRun?.scanner || "—"}
                            />
                            <InlineMeta
                                label="Scan Status"
                                value={finding.scanRun?.status || "—"}
                            />
                            <InlineMeta
                                label="Detected"
                                value={
                                    finding.createdAt
                                        ? new Date(finding.createdAt).toLocaleString()
                                        : "—"
                                }
                            />
                            {finding.scanRun?.completedAt && (
                                <InlineMeta
                                    label="Completed"
                                    value={new Date(finding.scanRun.completedAt).toLocaleString()}
                                />
                            )}
                        </div>

                        {finding.scanRun?.source && (
                            <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">Source</p>
                                <p className="mt-1 break-all font-mono text-xs text-zinc-700 dark:text-zinc-300">
                                    {finding.scanRun.source}
                                </p>
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            {showStatusRequestModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
                    <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-950">

                        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                            Request Status Change
                        </h2>

                        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                            You are requesting to change the Finding status.
                            An administrator must approve your request before the status changes.
                        </p>

                        <div className="mt-5 space-y-3">
                            <div>
                                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    Current Status
                                </label>
                                <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                    {getStatusLabel(finding.status)}
                                </p>
                            </div>

                            <div>
                                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    Requested Status
                                </label>
                                <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                    {getStatusLabel(selectedStatus)}
                                </p>
                            </div>

                            <div>
                                <label
                                    htmlFor="requestReason"
                                    className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                >
                                    Request Reason <span className="text-red-500">*</span>
                                </label>

                                <textarea
                                    id="requestReason"
                                    value={requestReason}
                                    onChange={(e) => setRequestReason(e.target.value)}
                                    placeholder="Explain why this status change is needed..."
                                    rows={4}
                                    maxLength={2000}
                                    className="mt-2 w-full resize-y rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500"
                                />

                                <p className="mt-1 text-right text-xs text-zinc-400">
                                    {requestReason.length}/2000
                                </p>
                            </div>

                            {statusError && (
                                <p className="text-xs text-red-600 dark:text-red-400">
                                    {statusError}
                                </p>
                            )}
                        </div>

                        <div className="mt-6 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() => {
                                    setShowStatusRequestModal(false);
                                    setRequestReason("");
                                    setSelectedStatus("");
                                    setStatusError("");
                                }}
                                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={updatingStatus || !requestReason.trim()}
                                onClick={() => void submitStatusChangeRequest()}
                                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                            >
                                {updatingStatus && (
                                    <Loader2 size={14} className="animate-spin" />
                                )}
                                Submit Request
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {toast && (
                <div
                    role="status"
                    aria-live="polite"
                    className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur-sm transition-all ${toast.type === "success"
                        ? "border-emerald-200 bg-emerald-50/95 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/90 dark:text-emerald-200"
                        : "border-red-200 bg-red-50/95 text-red-800 dark:border-red-500/30 dark:bg-red-950/90 dark:text-red-200"
                        }`}
                >
                    {toast.type === "success" ? (
                        <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                        <AlertTriangle size={16} className="shrink-0 text-red-600 dark:text-red-400" />
                    )}
                    <span>{toast.message}</span>
                </div>
            )}
        </PageContainer>
    );
}

function MetaRow({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
            <p className="mt-1 break-all text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {value}
            </p>
        </div>
    );
}

function InlineMeta({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-start justify-between gap-3 text-sm">
            <span className="shrink-0 text-zinc-500 dark:text-zinc-400">{label}</span>
            <span className="break-all text-right font-medium text-zinc-900 dark:text-zinc-100">
                {value}
            </span>
        </div>
    );
}