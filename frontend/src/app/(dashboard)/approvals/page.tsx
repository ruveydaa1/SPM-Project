
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AlertTriangle,
    CheckCircle2,
    ClipboardCheck,
    Loader2,
    ShieldOff,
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
    buttonCls,
    inputCls,
    table,
} from "@/components/ui";
import AdvancedFilter, {
    FilterFieldDef,
    FilterValues,
    matchFilterValues,
} from "@/components/AdvancedFilter";

const API_URL = "http://localhost:5245";

const APPROVAL_FILTER_FIELDS: FilterFieldDef[] = [
    { key: "title", label: "Finding", placeholder: "Title..." },
    { key: "assetName", label: "Asset", placeholder: "Asset name..." },
    { key: "severity", label: "Severity", placeholder: "e.g. Critical, High" },
    { key: "scanner", label: "Scanner", placeholder: "e.g. Semgrep, Trivy" },
    {
        key: "requestedStatus",
        label: "Requested status",
        placeholder: "e.g. Resolved",
    },
    {
        key: "approvalStatus",
        label: "Request status",
        placeholder: "e.g. Pending, Approved",
    },
];

type StatusChangeRequest = {
    id: number;
    findingId: number;
    assetId: number;
    assetName: string | null;

    title: string | null;
    severity: string | null;
    category: string | null;
    path: string | null;
    scanner: string | null;

    currentStatus: string;
    requestedStatus: string;
    requestReason: string;

    requestedByUserId: number;
    requestedByName: string | null;
    requestedAt: string;

    approvalStatus: string;

    reviewedByUserId: number | null;
    reviewedByName: string | null;
    reviewedAt: string | null;

    decisionReason: string | null;
};

const getSeverityTone = (
    severity: string
): "danger" | "warning" | "info" | "neutral" => {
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

export default function ApprovalsPage() {
    const { user, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    const [approvals, setApprovals] = useState<StatusChangeRequest[]>([]);
    const [filterValues, setFilterValues] = useState<FilterValues>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const [reviewingId, setReviewingId] = useState<number | null>(null);
    const [reviewAction, setReviewAction] = useState<"approve" | "reject">(
        "approve"
    );
    const [decisionReason, setDecisionReason] = useState("");

    const isAdmin =
        user?.roles?.some(
            (role) => role === "Admin" || role === "SuperAdmin"
        ) ?? false;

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
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setError(
                    data?.message || "Approval records could not be loaded."
                );
                return;
            }

            setApprovals(Array.isArray(data) ? data : []);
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

    const openReviewModal = (
        requestId: number,
        action: "approve" | "reject"
    ) => {
        setReviewingId(requestId);
        setReviewAction(action);
        setDecisionReason("");
    };

    const submitDecision = async () => {
        if (reviewingId === null || !decisionReason.trim()) return;

        try {
            setActionLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const res = await fetch(
                `${API_URL}/api/approvals/${reviewingId}/${reviewAction}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        decisionReason: decisionReason.trim(),
                    }),
                }
            );

            const data = await res.json().catch(() => null);

            if (!res.ok) {
                const msg =
                    data?.message || "Status change review failed.";

                setError(msg);
                showToast(msg, "error");
                return;
            }

            showToast(
                reviewAction === "approve"
                    ? "Finding status change approved."
                    : "Finding status change rejected.",
                "success"
            );

            setReviewingId(null);
            setDecisionReason("");

            await fetchApprovals();
        } catch (err) {
            console.error("Status change review error:", err);

            const msg = "Unable to connect to the backend.";
            setError(msg);
            showToast(msg, "error");
        } finally {
            setActionLoading(false);
        }
    };

    const filteredApprovals = useMemo(() => {
        return approvals.filter((approval) =>
            matchFilterValues(
                {
                    title: `${approval.title || ""} ${approval.path || ""}`,
                    assetName: approval.assetName || "",
                    severity: approval.severity || "",
                    scanner: approval.scanner || "",
                    requestedStatus: approval.requestedStatus,
                    approvalStatus: approval.approvalStatus,
                },
                filterValues
            )
        );
    }, [approvals, filterValues]);

    const hasActiveFilters = Object.values(filterValues).some(
        (value) => value.trim() !== ""
    );

    const formatDate = (date: string) =>
        new Date(date).toLocaleString("en-GB", {
            dateStyle: "short",
            timeStyle: "short",
        });

    if (authLoading || loading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2
                        size={22}
                        className="animate-spin text-zinc-400"
                    />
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
                description="Review, approve or reject finding status change requests."
            />

            <AdvancedFilter
                fields={APPROVAL_FILTER_FIELDS}
                values={filterValues}
                onChange={setFilterValues}
                className="mb-5"
            />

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

            <Card className="overflow-hidden">
                {filteredApprovals.length === 0 ? (
                    <EmptyState
                        icon={ClipboardCheck}
                        title="No status change requests found"
                        text={
                            hasActiveFilters
                                ? "Try adjusting your filter criteria."
                                : "Finding status change requests will appear here."
                        }
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[1150px] text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={`${table.th} px-3`}>
                                        Finding
                                    </th>
                                    <th className={`${table.th} px-3`}>
                                        Asset
                                    </th>
                                    <th className={`${table.th} px-3`}>
                                        Severity
                                    </th>
                                    <th className={`${table.th} px-3`}>
                                        Status change
                                    </th>
                                    <th className={`${table.th} px-3`}>
                                        Requested by
                                    </th>
                                    <th className={`${table.th} px-3`}>
                                        Request reason
                                    </th>
                                    <th className={`${table.th} px-3`}>
                                        Review
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {filteredApprovals.map((approval) => (
                                    <tr
                                        key={approval.id}
                                        className={table.row}
                                    >
                                        <td className="px-3 py-3 text-sm">
                                            <p
                                                className="font-medium text-zinc-900 dark:text-zinc-100"
                                                title={approval.title || ""}
                                            >
                                                {approval.title ||
                                                    "Untitled finding"}
                                            </p>

                                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                {approval.scanner || "Unknown"}{" "}
                                                · Finding #{approval.findingId}
                                            </p>

                                            {approval.path && (
                                                <p
                                                    className="mt-0.5 max-w-[220px] truncate font-mono text-[11px] text-zinc-400"
                                                    title={approval.path}
                                                >
                                                    {approval.path}
                                                </p>
                                            )}
                                        </td>

                                        <td className="px-3 py-3 text-sm text-zinc-700 dark:text-zinc-300">
                                            {approval.assetName || "Unknown"}
                                        </td>

                                        <td className="px-3 py-3">
                                            <Badge
                                                tone={getSeverityTone(
                                                    approval.severity || ""
                                                )}
                                            >
                                                {approval.severity || "Unknown"}
                                            </Badge>
                                        </td>

                                        <td className="px-3 py-3 text-sm">
                                            <div className="flex flex-col gap-1">
                                                <span className="text-zinc-500 dark:text-zinc-400">
                                                    {approval.currentStatus}
                                                </span>

                                                <span className="text-xs text-zinc-400">
                                                    ↓
                                                </span>

                                                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                                    {approval.requestedStatus}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="px-3 py-3 text-sm">
                                            <p className="text-zinc-800 dark:text-zinc-200">
                                                {approval.requestedByName ||
                                                    "Unknown"}
                                            </p>

                                            <p className="mt-1 text-xs text-zinc-500">
                                                {formatDate(
                                                    approval.requestedAt
                                                )}
                                            </p>
                                        </td>

                                        <td className="max-w-[220px] px-3 py-3 text-sm">
                                            <p
                                                className="whitespace-normal break-words text-zinc-600 dark:text-zinc-400"
                                                title={approval.requestReason}
                                            >
                                                {approval.requestReason}
                                            </p>
                                        </td>

                                        <td className="px-3 py-3">
                                            {approval.approvalStatus ===
                                                "Pending" ? (
                                                <div className="flex flex-col gap-1.5">
                                                    <Badge tone="warning">
                                                        Pending
                                                    </Badge>

                                                    <button
                                                        type="button"
                                                        disabled={actionLoading}
                                                        onClick={() =>
                                                            openReviewModal(
                                                                approval.id,
                                                                "approve"
                                                            )
                                                        }
                                                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                                                    >
                                                        <CheckCircle2 size={13} />
                                                        Approve
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={actionLoading}
                                                        onClick={() =>
                                                            openReviewModal(
                                                                approval.id,
                                                                "reject"
                                                            )
                                                        }
                                                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="space-y-1.5">
                                                    <Badge
                                                        tone={
                                                            approval.approvalStatus ===
                                                                "Approved"
                                                                ? "info"
                                                                : "danger"
                                                        }
                                                    >
                                                        {approval.approvalStatus}
                                                    </Badge>

                                                    {approval.reviewedAt && (
                                                        <p className="text-xs text-zinc-500">
                                                            {approval.reviewedByName ||
                                                                "Unknown"}
                                                            <br />
                                                            {formatDate(
                                                                approval.reviewedAt
                                                            )}
                                                        </p>
                                                    )}

                                                    {approval.decisionReason && (
                                                        <p
                                                            className="max-w-[180px] whitespace-normal break-words text-xs text-zinc-500 dark:text-zinc-400"
                                                            title={
                                                                approval.decisionReason
                                                            }
                                                        >
                                                            {
                                                                approval.decisionReason
                                                            }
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

            {reviewingId !== null && (
                <Modal
                    size="sm"
                    title={
                        reviewAction === "approve"
                            ? "Approve status change"
                            : "Reject status change"
                    }
                    description={
                        reviewAction === "approve"
                            ? "Provide a reason for approving this status change."
                            : "Provide a reason for rejecting this status change."
                    }
                    onClose={() => {
                        if (actionLoading) return;
                        setReviewingId(null);
                        setDecisionReason("");
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                    setReviewingId(null);
                                    setDecisionReason("");
                                }}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={
                                    actionLoading || !decisionReason.trim()
                                }
                                onClick={() => void submitDecision()}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50 ${reviewAction === "approve"
                                        ? "bg-emerald-600 hover:bg-emerald-700"
                                        : "bg-red-600 hover:bg-red-700"
                                    }`}
                            >
                                {actionLoading ? (
                                    <>
                                        <Loader2
                                            size={14}
                                            className="animate-spin"
                                        />
                                        Processing...
                                    </>
                                ) : (
                                    <>
                                        {reviewAction === "approve" && (
                                            <CheckCircle2 size={14} />
                                        )}

                                        {reviewAction === "approve"
                                            ? "Confirm approval"
                                            : "Confirm rejection"}
                                    </>
                                )}
                            </button>
                        </>
                    }
                >
                    <textarea
                        value={decisionReason}
                        onChange={(e) =>
                            setDecisionReason(e.target.value)
                        }
                        rows={4}
                        maxLength={2000}
                        placeholder="Enter your decision reason..."
                        className={`${inputCls} h-auto py-2.5`}
                    />
                </Modal>
            )}
        </PageContainer>
    );
}