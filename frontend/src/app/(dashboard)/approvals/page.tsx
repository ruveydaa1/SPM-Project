"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AlertTriangle,
    CheckCircle2,
    ClipboardCheck,
    Loader2,
    ShieldOff,
    X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import {
    Badge,
    Card,
    EmptyState,
    Modal,
    PageContainer,
    PageHeader,
    SearchInput,
    buttonCls,
    inputCls,
    table,
} from "@/components/ui";

const API_URL = "http://localhost:5245";

type Approval = {
    trackingId: number;
    assetId: number;
    assetName: string;
    approvalStatus: string;
    reviewedByUserId: number | null;
    reviewedByUserName: string | null;
    reviewedAt: string | null;
    rejectionReason: string | null;
    firstSeenAt: string;
    lastSeenAt: string;
    occurrenceCount: number;
    latestFindingId: number;
    title: string;
    severity: string;
    category: string | null;
    path: string | null;
    scanner: string | null;
    occurrenceType: string;
};

const getSeverityTone = (severity: string): "danger" | "warning" | "info" | "neutral" => {
    switch (severity.toUpperCase()) {
        case "CRITICAL":
        case "HIGH":
            return "danger";
        case "MEDIUM":
            return "warning";
        case "LOW":
            return "info";
        default:
            return "neutral";
    }
};

const getDecisionSelectCls = (status: string) =>
    status === "Approved"
        ? "border-emerald-300 bg-emerald-50 text-emerald-700 focus:border-emerald-500 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300"
        : "border-red-300 bg-red-50 text-red-700 focus:border-red-500 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300";

export default function ApprovalsPage() {
    const { user, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    const [approvals, setApprovals] = useState<Approval[]>([]);
    const [search, setSearch] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const [approvingId, setApprovingId] = useState<number | null>(null);
    const [rejectingId, setRejectingId] = useState<number | null>(null);
    const [rejectionReason, setRejectionReason] = useState("");

    const isAdmin =
        user?.roles?.some((role) => role === "Admin" || role === "SuperAdmin") ?? false;

    const fetchApprovals = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");
            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const res = await fetch(`${API_URL}/api/approvals`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            const data = await res.json();

            if (!res.ok) {
                setError(data?.message || "Approval records could not be loaded.");
                return;
            }

            setApprovals(data);
        } catch (err) {
            console.error("Approvals loading error:", err);
            setError("Unable to connect to the backend.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (authLoading) return;
        if (!user || !isAdmin) {
            setLoading(false);
            return;
        }
        void fetchApprovals();
    }, [user, authLoading, isAdmin, fetchApprovals]);

    const submitDecision = async (
        trackingId: number,
        action: "approve" | "reject",
        reason?: string
    ): Promise<boolean> => {
        try {
            setActionLoading(true);
            setError("");

            const token = localStorage.getItem("token");
            if (!token) {
                setError("Authentication token not found.");
                return false;
            }

            const res = await fetch(`${API_URL}/api/approvals/${trackingId}/${action}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                ...(action === "reject"
                    ? { body: JSON.stringify({ rejectionReason: reason }) }
                    : {}),
            });

            const data = await res.json().catch(() => null);

            if (!res.ok) {
                const msg = data?.message || "Approval operation failed.";
                setError(msg);
                showToast(msg, "error");
                return false;
            }

            showToast(
                action === "approve" ? "Finding approved." : "Finding rejected.",
                "success"
            );
            await fetchApprovals();
            return true;
        } catch (err) {
            console.error("Approval operation error:", err);
            const msg = "Unable to connect to the backend.";
            setError(msg);
            showToast(msg, "error");
            return false;
        } finally {
            setActionLoading(false);
        }
    };

    const approveFinding = (trackingId: number) => {
        setApprovingId(trackingId);
    };

    const confirmApprove = async () => {
        if (approvingId === null) return;
        const ok = await submitDecision(approvingId, "approve");
        if (ok) {
            setApprovingId(null);
        }
    };

    const rejectFinding = async () => {
        if (rejectingId === null || !rejectionReason.trim()) return;
        const ok = await submitDecision(rejectingId, "reject", rejectionReason.trim());
        if (ok) {
            setRejectingId(null);
            setRejectionReason("");
        }
    };

    const filteredApprovals = useMemo(() => {
        const q = search.toLowerCase();
        return approvals.filter((approval) => {
            const matchesSearch =
                !q ||
                approval.title.toLowerCase().includes(q) ||
                approval.assetName.toLowerCase().includes(q) ||
                approval.severity.toLowerCase().includes(q) ||
                approval.occurrenceType.toLowerCase().includes(q) ||
                approval.scanner?.toLowerCase().includes(q) ||
                approval.path?.toLowerCase().includes(q) ||
                approval.trackingId.toString().includes(q);

            const matchesStatus =
                !selectedStatus || approval.approvalStatus === selectedStatus;

            return matchesSearch && matchesStatus;
        });
    }, [approvals, search, selectedStatus]);

    const hasActiveFilters = Boolean(search || selectedStatus);

    const formatDate = (date: string) =>
        new Date(date).toLocaleString("en-GB", {
            dateStyle: "short",
            timeStyle: "short",
        });

    if (authLoading || loading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            </PageContainer>
        );
    }

    if (!user || !isAdmin) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldOff}
                        title="Access denied"
                        text="You do not have permission to access this page."
                    />
                </Card>
            </PageContainer>
        );
    }

    return (
        <PageContainer>
            <PageHeader
                title="Approvals"
                description="Review, approve or reject detected findings."
            />

            {/* Filters */}
            <Card className="mb-5 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        placeholder="Search findings, assets, scanner..."
                        className="flex-1 sm:max-w-md"
                    />

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <select
                            aria-label="Filter by approval status"
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className={`${inputCls} sm:w-44`}
                        >
                            <option value="">All statuses</option>
                            <option value="Pending">Pending</option>
                            <option value="Approved">Approved</option>
                            <option value="Rejected">Rejected</option>
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch("");
                                    setSelectedStatus("");
                                }}
                                className={buttonCls("secondary")}
                            >
                                <X size={14} />
                                Clear
                            </button>
                        )}
                    </div>
                </div>
            </Card>

            {error && (
                <div
                    role="alert"
                    className="mb-4 flex items-center justify-between gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                    <div className="flex items-center gap-2.5">
                        <AlertTriangle size={16} className="shrink-0" />
                        <p>{error}</p>
                    </div>
                    {approvals.length === 0 && (
                        <button
                            type="button"
                            onClick={() => void fetchApprovals()}
                            className={buttonCls("secondary")}
                        >
                            Try again
                        </button>
                    )}
                </div>
            )}

            {/* Table */}
            <Card className="overflow-hidden">
                {filteredApprovals.length === 0 ? (
                    <EmptyState
                        icon={ClipboardCheck}
                        title="No approval records found"
                        text={
                            hasActiveFilters
                                ? "Try adjusting your search or filter criteria."
                                : "Findings awaiting review will appear here."
                        }
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full table-fixed text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={`${table.th} w-[29%] px-3`}>Finding</th>
                                    <th className={`${table.th} w-[14%] px-3`}>Asset</th>
                                    <th className={`${table.th} w-[10%] px-3`}>Severity</th>
                                    <th className={`${table.th} w-[9%] px-3`}>Type</th>
                                    <th className={`${table.th} w-[8%] px-3`}>Count</th>
                                    <th className={`${table.th} w-[12%] px-3`}>Last seen</th>
                                    <th className={`${table.th} w-[18%] px-3`}>Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {filteredApprovals.map((approval) => (
                                    <tr key={approval.trackingId} className={table.row}>
                                        <td className="px-3 py-3 text-sm">
                                            <p
                                                className="truncate font-medium text-zinc-900 dark:text-zinc-100"
                                                title={approval.title}
                                            >
                                                {approval.title}
                                            </p>
                                            <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                                                {approval.scanner || "Unknown"} · #{approval.trackingId}
                                            </p>
                                            {approval.path && (
                                                <p
                                                    className="mt-0.5 truncate font-mono text-[11px] text-zinc-400 dark:text-zinc-500"
                                                    title={approval.path}
                                                >
                                                    {approval.path}
                                                </p>
                                            )}
                                        </td>

                                        <td
                                            className="truncate px-3 py-3 text-sm text-zinc-700 dark:text-zinc-300"
                                            title={approval.assetName}
                                        >
                                            {approval.assetName}
                                        </td>

                                        <td className="px-3 py-3">
                                            <Badge tone={getSeverityTone(approval.severity)}>
                                                {approval.severity}
                                            </Badge>
                                        </td>

                                        <td className="px-3 py-3">
                                            <Badge tone="neutral">{approval.occurrenceType}</Badge>
                                        </td>

                                        <td className="px-3 py-3 text-sm tabular-nums text-zinc-700 dark:text-zinc-300">
                                            {approval.occurrenceCount}
                                        </td>

                                        <td className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                                            {formatDate(approval.lastSeenAt)}
                                        </td>

                                        <td className="px-3 py-3">
                                            {approval.approvalStatus === "Pending" ? (
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={actionLoading}
                                                        onClick={() => void approveFinding(approval.trackingId)}
                                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                                                    >
                                                        <CheckCircle2 size={13} />
                                                        Approve
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={actionLoading}
                                                        onClick={() => {
                                                            setRejectingId(approval.trackingId);
                                                            setRejectionReason("");
                                                        }}
                                                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            ) : (
                                                <div>
                                                    <select
                                                        aria-label={`Decision for tracking ${approval.trackingId}`}
                                                        value={approval.approvalStatus}
                                                        disabled={actionLoading}
                                                        onChange={(e) => {
                                                            const next = e.target.value;
                                                            if (next === approval.approvalStatus) return;
                                                            if (next === "Approved") {
                                                                void approveFinding(approval.trackingId);
                                                            } else if (next === "Rejected") {
                                                                setRejectingId(approval.trackingId);
                                                                setRejectionReason("");
                                                            }
                                                        }}
                                                        className={`h-8 w-full max-w-[130px] rounded-lg border px-2 text-xs font-medium outline-none transition-colors disabled:opacity-50 ${getDecisionSelectCls(
                                                            approval.approvalStatus
                                                        )}`}
                                                    >
                                                        <option value="Approved">Approved</option>
                                                        <option value="Rejected">Rejected</option>
                                                    </select>

                                                    {approval.reviewedAt && (
                                                        <p
                                                            className="mt-1 truncate text-[11px] text-zinc-500 dark:text-zinc-400"
                                                            title={`${approval.reviewedByUserName || "Unknown"} · ${formatDate(
                                                                approval.reviewedAt
                                                            )}`}
                                                        >
                                                            {approval.reviewedByUserName || "Unknown"} ·{" "}
                                                            {formatDate(approval.reviewedAt)}
                                                        </p>
                                                    )}

                                                    {approval.rejectionReason && (
                                                        <p
                                                            className="mt-0.5 truncate text-[11px] text-red-600/80 dark:text-red-400/80"
                                                            title={approval.rejectionReason}
                                                        >
                                                            {approval.rejectionReason}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                Total records: {filteredApprovals.length}
            </p>

            {/* Approve Modal */}
            {approvingId !== null && (
                <Modal
                    size="sm"
                    title="Approve finding"
                    description="Are you sure you want to approve this finding?"
                    onClose={() => {
                        if (actionLoading) return;
                        setApprovingId(null);
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => setApprovingId(null)}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => void confirmApprove()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                            >
                                {actionLoading ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Processing...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 size={14} />
                                        Confirm approval
                                    </>
                                )}
                            </button>
                        </>
                    }
                >
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        This finding will be marked as{" "}
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            Approved
                        </span>{" "}
                        and recorded under your review.
                    </p>
                </Modal>
            )}

            {/* Reject Modal */}
            {rejectingId !== null && (
                <Modal
                    size="sm"
                    title="Reject finding"
                    description="Please provide a reason for rejecting this finding."
                    onClose={() => {
                        if (actionLoading) return;
                        setRejectingId(null);
                        setRejectionReason("");
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                    setRejectingId(null);
                                    setRejectionReason("");
                                }}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={actionLoading || !rejectionReason.trim()}
                                onClick={() => void rejectFinding()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                            >
                                {actionLoading ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Processing...
                                    </>
                                ) : (
                                    "Confirm rejection"
                                )}
                            </button>
                        </>
                    }
                >
                    <textarea
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        rows={4}
                        maxLength={2000}
                        placeholder="Enter rejection reason..."
                        className={`${inputCls} h-auto py-2.5`}
                    />
                </Modal>
            )}
        </PageContainer>
    );
}