"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

type AuditLog = {
    id: number;
    userId: number | null;
    userName: string | null;
    action: string;
    entityType: string;
    entityId: number | null;
    entityName: string | null;
    description: string;
    createdAt: string;
};

export default function AuditLogsPage() {
    const { user, hasPermission, isLoading: authLoading } = useAuth();

    const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
    const [search, setSearch] = useState("");
    const [selectedAction, setSelectedAction] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const canViewAuditLogs = hasPermission("auditlogs.view");

    const fetchAuditLogs = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const response = await fetch(
                "http://localhost:5245/api/audit-logs",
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
                    data?.message || "Audit log kayitlari alinamadi."
                );
                return;
            }

            setAuditLogs(data);
        } catch (error) {
            console.error("Audit logs alinirken hata:", error);
            setError("Backend'e bağlanilamadi.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (authLoading) return;

        if (!user || !canViewAuditLogs) {
            setLoading(false);
            return;
        }

        void fetchAuditLogs();
    }, [user, authLoading, canViewAuditLogs]);

    const filteredLogs = auditLogs.filter((log) => {
        const searchValue = search.toLowerCase();

        const matchesSearch =
            !search ||
            log.userName?.toLowerCase().includes(searchValue) ||
            log.action.toLowerCase().includes(searchValue) ||
            log.entityType.toLowerCase().includes(searchValue) ||
            log.entityName?.toLowerCase().includes(searchValue) ||
            log.description.toLowerCase().includes(searchValue) ||
            log.entityId?.toString().includes(searchValue);

        const matchesAction =
            !selectedAction || log.action === selectedAction;

        return matchesSearch && matchesAction;
    });

    const formatDate = (date: string) => {
        return new Date(date).toLocaleString("tr-TR", {
            dateStyle: "short",
            timeStyle: "short",
        });
    };

    if (loading) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Audit Logs
                </h1>
                <p className="mt-4 text-sm text-gray-500">
                    Loading audit records...
                </p>
            </div>
        );
    }

    if (!authLoading && !canViewAuditLogs) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Audit Logs
                </h1>
                <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-600">
                        You do not have permission to access this page.
                    </p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Audit Logs
                </h1>
                <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-600">{error}</p>
                    <button
                        onClick={fetchAuditLogs}
                        className="mt-3 rounded-lg bg-white px-3 py-2 text-xs font-medium text-gray-700 border border-gray-300 hover:bg-gray-50"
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
                        Audit Logs
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        Track important actions performed on the platform.
                    </p>
                </div>

                <button
                    onClick={fetchAuditLogs}
                    className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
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
                        Search and filter audit records.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-1">
                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Search
                        </label>
                        <input
                            type="text"
                            placeholder="Search audit logs..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>
                </div>

                <div className="mt-3 flex justify-end">
                    <button
                        type="button"
                        onClick={() => {
                            setSearch("");
                            setSelectedAction("");
                        }}
                        className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                    >
                        Clear Filters
                    </button>
                </div>
            </div>

            {/* Audit Logs Table */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="border-b border-gray-200 px-6 py-4">
                    <p className="text-sm text-gray-500">
                        Total records:{" "}
                        <span className="font-semibold text-gray-900">
                            {filteredLogs.length}
                        </span>
                    </p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-6 py-3 font-semibold">
                                    User
                                </th>
                                <th className="px-6 py-3 font-semibold">
                                    Action
                                </th>
                                <th className="px-6 py-3 font-semibold">
                                    Target
                                </th>
                                <th className="px-6 py-3 font-semibold">
                                    Description
                                </th>
                                <th className="px-6 py-3 font-semibold">
                                    Date
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-gray-100">
                            {filteredLogs.map((log) => (
                                <tr
                                    key={log.id}
                                    className="transition hover:bg-gray-50"
                                >
                                    <td className="whitespace-nowrap px-6 py-4 font-medium text-gray-900">
                                        {log.userName || "System"}
                                    </td>

                                    <td className="whitespace-nowrap px-6 py-4">
                                        <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                                            {log.action}
                                        </span>
                                    </td>

                                    <td className="whitespace-nowrap px-6 py-4 text-gray-700">
                                        <div className="font-medium text-gray-900">
                                            {log.entityName || log.entityType}
                                        </div>
                                        <div className="mt-0.5 text-xs text-gray-400">
                                            {log.entityType}
                                        </div>
                                    </td>

                                    <td className="min-w-64 px-6 py-4 text-gray-600">
                                        {log.description}
                                    </td>

                                    <td className="whitespace-nowrap px-6 py-4 text-gray-500">
                                        {formatDate(log.createdAt)}
                                    </td>
                                </tr>
                            ))}

                            {filteredLogs.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="px-6 py-12 text-center text-sm text-gray-500"
                                    >
                                        No audit records found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}