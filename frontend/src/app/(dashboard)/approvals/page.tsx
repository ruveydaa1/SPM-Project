
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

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

export default function ApprovalsPage() {
    const { user, isLoading: authLoading } = useAuth();

    const [approvals, setApprovals] = useState<Approval[]>([]);
    const [search, setSearch] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const [rejectingId, setRejectingId] = useState<number | null>(null);
    const [rejectionReason, setRejectionReason] = useState("");

    const isAdmin =
        user?.roles?.some(
            role => role === "Admin" || role === "SuperAdmin"
        ) ?? false;

    const fetchApprovals = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const response = await fetch(
                "http://localhost:5245/api/approvals",
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setError(
                    data?.message || "Approval records could not be loaded."
                );
                return;
            }

            setApprovals(data);
        } catch (error) {
            console.error("Approvals loading error:", error);
            setError("Backend'e bağlanılamadı.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (authLoading) return;

        if (!user || !isAdmin) {
            setLoading(false);
            return;
        }

        void fetchApprovals();
    }, [user, authLoading, isAdmin]);

    const approveFinding = async (trackingId: number) => {
        const confirmed = window.confirm(
            "Are you sure you want to approve this finding?"
        );

        if (!confirmed) return;

        const success = await submitDecision(trackingId, "approve");

        if (success) {
        }
    };

    const rejectFinding = async () => {
        if (rejectingId === null || !rejectionReason.trim()) return;

        const success = await submitDecision(
            rejectingId,
            "reject",
            rejectionReason.trim()
        );

        if (success) {
            setRejectingId(null);
            setRejectionReason("");
        }
    };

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

            const response = await fetch(
                `http://localhost:5245/api/approvals/${trackingId}/${action}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    ...(action === "reject"
                        ? {
                            body: JSON.stringify({
                                rejectionReason: reason,
                            }),
                        }
                        : {}),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setError(
                    data?.message || "Approval operation failed."
                );
                return false;
            }

            await fetchApprovals();
            return true;

        } catch (error) {
            console.error("Approval operation error:", error);
            setError("Backend'e bağlanılamadı.");
            return false;
        } finally {
            setActionLoading(false);
        }
    };

    const filteredApprovals = approvals.filter((approval) => {
        const searchValue = search.toLowerCase();

        const matchesSearch =
            !search ||
            approval.title.toLowerCase().includes(searchValue) ||
            approval.assetName.toLowerCase().includes(searchValue) ||
            approval.severity.toLowerCase().includes(searchValue) ||
            approval.occurrenceType.toLowerCase().includes(searchValue) ||
            approval.scanner?.toLowerCase().includes(searchValue) ||
            approval.path?.toLowerCase().includes(searchValue) ||
            approval.trackingId.toString().includes(searchValue);

        const matchesStatus =
            !selectedStatus ||
            approval.approvalStatus === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    const formatDate = (date: string) => {
        return new Date(date).toLocaleString("tr-TR", {
            dateStyle: "short",
            timeStyle: "short",
        });
    };

    const getSeverityClass = (severity: string) => {
        switch (severity.toUpperCase()) {
            case "CRITICAL":
                return "bg-red-100 text-red-700";
            case "HIGH":
                return "bg-orange-100 text-orange-700";
            case "MEDIUM":
                return "bg-yellow-100 text-yellow-700";
            case "LOW":
                return "bg-blue-100 text-blue-700";
            default:
                return "bg-gray-100 text-gray-700";
        }
    };

    const getStatusClass = (status: string) => {
        switch (status) {
            case "Approved":
                return "bg-green-100 text-green-700";
            case "Rejected":
                return "bg-red-100 text-red-700";
            default:
                return "bg-yellow-100 text-yellow-700";
        }
    };

    const getOccurrenceClass = (type: string) => {
        return type === "New"
            ? "bg-gray-100 text-gray-600"
            : "bg-gray-200 text-gray-700";
    };

    if (authLoading || loading) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Approvals
                </h1>
                <p className="mt-4 text-sm text-gray-500">
                    Loading approval records...
                </p>
            </div>
        );
    }

    if (!user || !isAdmin) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Approvals
                </h1>
                <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-600">
                        You do not have permission to access this page.
                    </p>
                </div>
            </div>
        );
    }

    if (error && approvals.length === 0) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Approvals
                </h1>
                <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-600">{error}</p>
                    <button
                        onClick={fetchApprovals}
                        className="mt-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="p-8">
            {/* Header */}
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">
                        Approvals
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        Review, approve or reject detected findings.
                    </p>
                </div>

                <button
                    onClick={fetchApprovals}
                    disabled={loading || actionLoading}
                    className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                    Refresh
                </button>
            </div>

            {/* Filters */}
            <div className="mb-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="mb-3">
                    <h2 className="text-base font-semibold text-gray-900">
                        Filters
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                        Search and filter approval records.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Search
                        </label>
                        <input
                            type="text"
                            placeholder="Search findings, assets, scanner..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Approval Status
                        </label>
                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        >
                            <option value="">All Statuses</option>
                            <option value="Pending">Pending</option>
                            <option value="Approved">Approved</option>
                            <option value="Rejected">Rejected</option>
                        </select>
                    </div>
                </div>

                <div className="mt-3 flex justify-end">
                    <button
                        type="button"
                        onClick={() => {
                            setSearch("");
                            setSelectedStatus("");
                        }}
                        className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                    >
                        Clear Filters
                    </button>
                </div>
            </div>

            {error && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3">
                    <p className="text-sm text-red-600">{error}</p>
                </div>
            )}

            {/* Approvals Table */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="border-b border-gray-200 px-6 py-4">
                    <p className="text-sm text-gray-500">
                        Total records:{" "}
                        <span className="font-semibold text-gray-900">
                            {filteredApprovals.length}
                        </span>
                    </p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full table-fixed text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                            <tr>
                                <th className="w-[22%] px-3 py-3 font-semibold">Finding</th>
                                <th className="w-[13%] px-3 py-3 font-semibold">Asset</th>
                                <th className="w-[9%] px-3 py-3 font-semibold">Severity</th>
                                <th className="w-[10%] px-3 py-3 font-semibold">Finding Type</th>
                                <th className="w-[13%] px-3 py-3 font-semibold">Approval</th>
                                <th className="w-[9%] px-3 py-3 font-semibold">Occurrences</th>
                                <th className="w-[12%] px-3 py-3 font-semibold">Last Seen</th>
                                <th className="w-[12%] px-3 py-3 font-semibold">Actions</th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-gray-100">
                            {filteredApprovals.map((approval) => (
                                <tr
                                    key={approval.trackingId}
                                    className="transition hover:bg-gray-50"
                                >
                                    <td className="min-w-64 px-5 py-4">
                                        <div className="font-medium text-gray-900">
                                            {approval.title}
                                        </div>
                                        <div className="mt-1 text-xs text-gray-400">
                                            {approval.scanner || "Unknown"} · Tracking #{approval.trackingId}
                                        </div>
                                        {approval.path && (
                                            <div className="mt-1 max-w-64 truncate text-xs text-gray-500">
                                                {approval.path}
                                            </div>
                                        )}
                                    </td>

                                    <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                                        {approval.assetName}
                                    </td>

                                    <td className="whitespace-nowrap px-5 py-4">
                                        <span className={`rounded-md px-2 py-1 text-xs font-medium ${getSeverityClass(approval.severity)}`}>
                                            {approval.severity}
                                        </span>
                                    </td>

                                    <td className="whitespace-nowrap px-5 py-4">
                                        <span className={`rounded-md px-2 py-1 text-xs font-medium ${getOccurrenceClass(approval.occurrenceType)}`}>
                                            {approval.occurrenceType}
                                        </span>
                                    </td>

                                    <td className="whitespace-nowrap px-5 py-4">
                                        <span className={`rounded-md px-2 py-1 text-xs font-medium ${getStatusClass(approval.approvalStatus)}`}>
                                            {approval.approvalStatus}
                                        </span>

                                        {approval.reviewedAt && (
                                            <div className="mt-1 text-xs text-gray-500">
                                                <div>
                                                    Reviewed by: {approval.reviewedByUserName || "Unknown"}
                                                </div>
                                                <div>
                                                    {formatDate(approval.reviewedAt)}
                                                </div>
                                            </div>
                                        )}

                                        {approval.rejectionReason && (
                                            <p className="mt-1 max-w-48 text-xs text-gray-500">
                                                {approval.rejectionReason}
                                            </p>
                                        )}
                                    </td>

                                    <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                                        {approval.occurrenceCount}
                                    </td>

                                    <td className="whitespace-nowrap px-5 py-4 text-gray-500">
                                        {formatDate(approval.lastSeenAt)}
                                    </td>


                                    <td className="whitespace-nowrap px-5 py-4">
                                        {approval.approvalStatus === "Pending" ? (
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={actionLoading}
                                                    onClick={() => approveFinding(approval.trackingId)}
                                                    className="rounded-md bg-green-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                                                >
                                                    Approve
                                                </button>

                                                <button
                                                    type="button"
                                                    disabled={actionLoading}
                                                    onClick={() => {
                                                        setRejectingId(approval.trackingId);
                                                        setRejectionReason("");
                                                    }}
                                                    className="rounded-md bg-red-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                                                >
                                                    Reject
                                                </button>
                                            </div>
                                        ) : (
                                            <select
                                                defaultValue=""
                                                disabled={actionLoading}
                                                onChange={(e) => {
                                                    const decision = e.target.value;

                                                    if (decision === "approve") {
                                                        approveFinding(approval.trackingId);
                                                    } else if (decision === "reject") {
                                                        setRejectingId(approval.trackingId);
                                                        setRejectionReason("");
                                                    }

                                                    e.target.value = "";
                                                }}
                                                className="w-[115px] rounded-md border border-gray-300 bg-white px-1.5 py-1.5 text-[10.78px] text-gray-700 outline-none focus:border-blue-500"
                                            >
                                                <option value="" disabled>
                                                    Change Decision
                                                </option>
                                                <option value="approve">Approve</option>
                                                <option value="reject">Reject</option>
                                            </select>
                                        )}
                                    </td>
                                </tr>
                            ))}

                            {filteredApprovals.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={8}
                                        className="px-6 py-12 text-center text-sm text-gray-500"
                                    >
                                        No approval records found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Reject Modal */}
            {rejectingId !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
                        <h2 className="text-lg font-semibold text-gray-900">
                            Reject Finding
                        </h2>

                        <p className="mt-2 text-sm text-gray-500">
                            Please provide a reason for rejecting this finding.
                        </p>

                        <textarea
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            rows={4}
                            maxLength={2000}
                            placeholder="Enter rejection reason..."
                            className="mt-4 w-full rounded-lg border border-gray-300 p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />

                        <div className="mt-4 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                    setRejectingId(null);
                                    setRejectionReason("");
                                }}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={actionLoading || !rejectionReason.trim()}
                                onClick={rejectFinding}
                                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                                {actionLoading ? "Processing..." : "Confirm Rejection"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
