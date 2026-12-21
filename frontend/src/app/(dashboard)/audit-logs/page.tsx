"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AlertCircle,
    History,
    Loader2,
    RefreshCw,
    RotateCcw,
    ShieldOff,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
    Badge,
    Card,
    EmptyState,
    PageContainer,
    PageHeader,
    SearchInput,
    buttonCls,
    table,
} from "@/components/ui";

const API_URL = "http://localhost:5245";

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

type BadgeTone = "neutral" | "info" | "success" | "danger" | "warning";

const getActionTone = (action: string): BadgeTone => {
    const a = action.toLowerCase();
    if (a.includes("delete") || a.includes("remove") || a.includes("revoke") || a.includes("fail")) {
        return "danger";
    }
    if (a.includes("create") || a.includes("add") || a.includes("approve") || a.includes("enable")) {
        return "success";
    }
    if (a.includes("update") || a.includes("edit") || a.includes("assign") || a.includes("change")) {
        return "info";
    }
    if (a.includes("reject") || a.includes("disable") || a.includes("reset")) {
        return "warning";
    }
    return "neutral";
};

const getInitials = (name: string | null) => {
    if (!name) return "SY";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export default function AuditLogsPage() {
    const { user, hasPermission, isLoading: authLoading } = useAuth();

    const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
    const [search, setSearch] = useState("");
    const [selectedEntity, setSelectedEntity] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const canViewAuditLogs = hasPermission("auditlogs.view");

    const fetchAuditLogs = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const response = await fetch(`${API_URL}/api/audit-logs`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                cache: "no-store",
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                setError(data?.message || "Audit log records could not be loaded.");
                return;
            }

            setAuditLogs(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Audit logs fetch error:", err);
            setError("Could not connect to the backend.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (authLoading) return;

        if (!user || !canViewAuditLogs) {
            setLoading(false);
            return;
        }

        void fetchAuditLogs();
    }, [user, authLoading, canViewAuditLogs, fetchAuditLogs]);

    const availableEntities = useMemo(
        () =>
            Array.from(new Set(auditLogs.map((log) => log.entityType).filter(Boolean))).sort(
                (a, b) => a.localeCompare(b)
            ),
        [auditLogs]
    );

    const filteredLogs = useMemo(() => {
        const searchValue = search.trim().toLowerCase();

        return auditLogs.filter((log) => {
            const matchesSearch =
                !searchValue ||
                log.userName?.toLowerCase().includes(searchValue) ||
                log.action.toLowerCase().includes(searchValue) ||
                log.entityType.toLowerCase().includes(searchValue) ||
                log.entityName?.toLowerCase().includes(searchValue) ||
                log.description.toLowerCase().includes(searchValue) ||
                log.entityId?.toString().includes(searchValue);

            const matchesEntity = !selectedEntity || log.entityType === selectedEntity;

            return matchesSearch && matchesEntity;
        });
    }, [auditLogs, search, selectedEntity]);

    const hasActiveFilters = Boolean(search.trim() || selectedEntity);

    const clearFilters = () => {
        setSearch("");
        setSelectedEntity("");
    };

    const formatDate = (date: string) =>
        new Date(date).toLocaleString("tr-TR", {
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

    if (!canViewAuditLogs) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldOff}
                        title="Access denied"
                        text="You do not have permission to view Audit Logs."
                    />
                </Card>
            </PageContainer>
        );
    }

    if (error) {
        return (
            <PageContainer>
                <PageHeader
                    title="Audit Logs"
                    description="Track important actions performed on the platform."
                />
                <Card className="p-8">
                    <EmptyState
                        icon={AlertCircle}
                        title="Could not load audit logs"
                        text={error}
                        action={
                            <button
                                type="button"
                                onClick={() => void fetchAuditLogs()}
                                className={buttonCls("secondary")}
                            >
                                <RefreshCw size={14} />
                                Try again
                            </button>
                        }
                    />
                </Card>
            </PageContainer>
        );
    }

    const selectCls =
        "h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 sm:w-44";

    return (
        <PageContainer>
            <PageHeader
                title="Audit Logs"
                description="Track important actions performed on the platform."
            />

            {/* Filter Toolbar */}
            <Card className="mb-5 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        placeholder="Search user, action, target, or description..."
                        className="flex-1"
                    />

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <select
                            aria-label="Filter by entity"
                            value={selectedEntity}
                            onChange={(e) => setSelectedEntity(e.target.value)}
                            className={selectCls}
                        >
                            <option value="">All entities</option>
                            {availableEntities.map((entity) => (
                                <option key={entity} value={entity}>
                                    {entity}
                                </option>
                            ))}
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className={buttonCls("secondary", "h-9 shrink-0 px-3 text-xs")}
                            >
                                <RotateCcw size={13} />
                                Clear
                            </button>
                        )}
                    </div>
                </div>
            </Card>

            {/* Audit Logs Table */}
            <Card className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Showing{" "}
                        <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {filteredLogs.length}
                        </span>{" "}
                        {hasActiveFilters ? `of ${auditLogs.length}` : ""} records
                    </p>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="text-xs font-medium text-indigo-600 transition-colors hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
                        >
                            Reset filters
                        </button>
                    )}
                </div>

                {filteredLogs.length === 0 ? (
                    <div className="py-10">
                        <EmptyState
                            icon={History}
                            title="No audit records found"
                            text={
                                hasActiveFilters
                                    ? "Try adjusting your search or filter selections."
                                    : "Platform activity will appear here once actions are recorded."
                            }
                        />
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={table.th}>User</th>
                                    <th className={table.th}>Action</th>
                                    <th className={table.th}>Target</th>
                                    <th className={table.th}>Description</th>
                                    <th className={`${table.th} text-right`}>Date</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {filteredLogs.map((log) => (
                                    <tr key={log.id} className={table.row}>
                                        <td className={`${table.td} whitespace-nowrap`}>
                                            <div className="flex items-center gap-2.5">
                                                <span
                                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${log.userName
                                                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                                                            : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                                                        }`}
                                                >
                                                    {getInitials(log.userName)}
                                                </span>
                                                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                                    {log.userName || "System"}
                                                </span>
                                            </div>
                                        </td>

                                        <td className={`${table.td} whitespace-nowrap`}>
                                            <Badge tone={getActionTone(log.action)}>
                                                {log.action}
                                            </Badge>
                                        </td>

                                        <td className={`${table.td} whitespace-nowrap`}>
                                            <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                                {log.entityName || log.entityType}
                                            </div>
                                            <div className="mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500">
                                                {log.entityType}
                                                {log.entityId != null ? ` #${log.entityId}` : ""}
                                            </div>
                                        </td>

                                        <td className={`${table.td} min-w-64 text-zinc-600 dark:text-zinc-400`}>
                                            {log.description}
                                        </td>

                                        <td
                                            className={`${table.td} whitespace-nowrap text-right text-xs tabular-nums text-zinc-500 dark:text-zinc-400`}
                                        >
                                            {formatDate(log.createdAt)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </PageContainer>
    );
}