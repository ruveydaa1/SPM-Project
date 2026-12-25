"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Eye, Loader2, ShieldAlert, ShieldOff } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
    Badge,
    Card,
    EmptyState,
    PageContainer,
    PageHeader,
    table,
} from "@/components/ui";
import AdvancedFilter, {
    FilterFieldDef,
    FilterValues,
    matchFilterValues,
} from "@/components/AdvancedFilter";

const API_URL = "http://localhost:5245";

const BASE_FILTER_FIELDS: FilterFieldDef[] = [
    { key: "severity", label: "Severities", placeholder: "e.g. Critical, High" },
    { key: "scanner", label: "Scanners", placeholder: "e.g. Semgrep, Trivy" },
    { key: "category", label: "Categories", placeholder: "e.g. SAST, SCA, Secret" },
    { key: "status", label: "Status", placeholder: "e.g. Open, Resolved" },
    { key: "assetName", label: "Asset", placeholder: "Asset name..." },
];

const ADMIN_FILTER_FIELDS: FilterFieldDef[] = [
    { key: "severity", label: "Severities", placeholder: "e.g. Critical, High" },
    { key: "scanner", label: "Scanners", placeholder: "e.g. Semgrep, Trivy" },
    { key: "user", label: "Users", placeholder: "User name or email..." },
    { key: "category", label: "Categories", placeholder: "e.g. SAST, SCA, Secret" },
    { key: "status", label: "Status", placeholder: "e.g. Open, Resolved" },
    { key: "assetName", label: "Asset", placeholder: "Asset name..." },
];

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

const getStatusTone = (status?: string): "success" | "danger" | "warning" | "info" | "neutral" => {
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
    switch (status?.replace(/\s+/g, "").toLowerCase()) {
        case "open":
            return "Open";
        case "inprogress":
            return "In Progress";
        case "resolved":
            return "Resolved";
        case "falsepositive":
            return "False Positive";
        case "wontfix":
        case "won'tfix":
            return "Won't Fix";
        default:
            return status || "Open";
    }
};

const getFindingTitle = (finding: any) =>
    finding.title ||
    finding.message ||
    finding.vulnerabilityClass ||
    finding.checkId ||
    "Unknown vulnerability";

export default function VulnerabilitiesPage() {
    const { user, hasPermission, isLoading: authLoading } = useAuth();

    const [findings, setFindings] = useState<any[]>([]);
    const [filterValues, setFilterValues] = useState<FilterValues>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const isAdmin =
        user?.roles?.some((r) => r === "Admin" || r === "SuperAdmin") ?? false;
    const canViewFindings = hasPermission("findings.view");

    const filterFields = isAdmin ? ADMIN_FILTER_FIELDS : BASE_FILTER_FIELDS;

    const fetchFindings = async () => {
        try {
            if (!canViewFindings) {
                setLoading(false);
                return;
            }

            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");
            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const isUser = user?.roles?.includes("User") ?? false;
            let data: any[] = [];

            if (isUser) {
                const assetsRes = await fetch(`${API_URL}/api/assets`, {
                    headers: { Authorization: `Bearer ${token}` },
                    cache: "no-store",
                });
                if (!assetsRes.ok) throw new Error("Assets could not be retrieved.");

                const accessibleAssets = await assetsRes.json();

                const responses = await Promise.all(
                    accessibleAssets.map((asset: any) =>
                        fetch(`${API_URL}/api/findings/asset/${asset.id}`, {
                            headers: { Authorization: `Bearer ${token}` },
                            cache: "no-store",
                        })
                    )
                );

                for (let i = 0; i < responses.length; i++) {
                    if (!responses[i].ok) {
                        console.error(
                            `Asset ${accessibleAssets[i].id} findings error:`,
                            responses[i].status
                        );
                        continue;
                    }
                    const assetFindings = await responses[i].json();
                    data.push(...assetFindings);
                }
            } else {
                const res = await fetch(`${API_URL}/api/findings`, {
                    headers: { Authorization: `Bearer ${token}` },
                    cache: "no-store",
                });

                const responseText = await res.text();
                const responseData = responseText ? JSON.parse(responseText) : null;

                if (!res.ok) {
                    throw new Error(
                        responseData?.message ||
                        responseData?.title ||
                        "Vulnerability records could not be retrieved."
                    );
                }

                if (!Array.isArray(responseData)) {
                    throw new Error("Unexpected findings API response format.");
                }

                data = responseData;
            }

            setFindings(data);
        } catch (err) {
            console.error("Error fetching findings:", err);
            setError(
                err instanceof Error ? err.message : "Unable to connect to the backend."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (authLoading || !user) return;
        if (canViewFindings) {
            void fetchFindings();
        } else {
            setLoading(false);
        }
    }, [user, authLoading, canViewFindings]);

    const filteredFindings = useMemo(() => {
        return findings.filter((finding) =>
            matchFilterValues(
                {
                    severity: finding.severity || "",
                    scanner: finding.scanner || finding.scanRun?.scanner || "",
                    user:
                        finding.asset?.assignedToUserName ||
                        finding.scanRun?.startedByUserName ||
                        String(finding.asset?.assignedToUserId || ""),
                    category: finding.category || "",
                    status: getStatusLabel(finding.status),
                    assetName: finding.asset?.name || String(finding.assetId || ""),
                },
                filterValues
            )
        );
    }, [findings, filterValues]);

    const hasActiveFilters = Object.values(filterValues).some(
        (v) => v.trim() !== ""
    );

    if (authLoading) {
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
                        text="You do not have permission to view vulnerabilities."
                    />
                </Card>
            </PageContainer>
        );
    }

    return (
        <PageContainer>
            <PageHeader
                title="Vulnerabilities"
                description="View all vulnerability findings detected across scans."
            />

            {/* Advanced Filter */}
            <AdvancedFilter
                fields={filterFields}
                values={filterValues}
                onChange={setFilterValues}
                className="mb-5"
            />

            {error && (
                <div
                    role="alert"
                    className="mb-4 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                    <AlertTriangle size={16} className="shrink-0" />
                    <p>{error}</p>
                </div>
            )}

            {/* Table */}
            <Card className="overflow-hidden">
                {loading ? (
                    <div className="flex justify-center py-14">
                        <Loader2 size={22} className="animate-spin text-zinc-400" />
                    </div>
                ) : filteredFindings.length === 0 ? (
                    <EmptyState
                        icon={ShieldAlert}
                        title="No vulnerability records found"
                        text={
                            hasActiveFilters
                                ? "Try adjusting your filter criteria."
                                : "Detected vulnerabilities will appear here."
                        }
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full table-fixed text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={`${table.th} w-[11%] px-3`}>Severity</th>
                                    <th className={`${table.th} w-[12%] px-3`}>Status</th>
                                    <th className={`${table.th} w-[27%] px-3`}>Vulnerability</th>
                                    <th className={`${table.th} w-[14%] px-3`}>Asset</th>
                                    <th className={`${table.th} w-[11%] px-3`}>CWE</th>
                                    <th className={`${table.th} w-[15%] px-3`}>Detected</th>
                                    <th className={`${table.th} w-[10%] px-3 text-right`}>Action</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {filteredFindings.map((finding) => {
                                    const title = getFindingTitle(finding);

                                    return (
                                        <tr key={finding.id} className={table.row}>
                                            <td className="px-3 py-3 text-sm">
                                                <Badge tone={getSeverityTone(finding.severity)}>
                                                    {finding.severity || "Unknown"}
                                                </Badge>
                                            </td>

                                            <td className="whitespace-nowrap px-3 py-3 text-sm">
                                                <Badge dot tone={getStatusTone(finding.status)}>
                                                    {getStatusLabel(finding.status)}
                                                </Badge>
                                            </td>

                                            <td className="px-3 py-3 text-sm">
                                                <p
                                                    className="truncate font-medium text-zinc-900 dark:text-zinc-100"
                                                    title={title}
                                                >
                                                    {title}
                                                </p>
                                                {finding.checkId && (
                                                    <p
                                                        className="mt-0.5 truncate font-mono text-xs text-zinc-400 dark:text-zinc-500"
                                                        title={finding.checkId}
                                                    >
                                                        {finding.checkId}
                                                    </p>
                                                )}
                                            </td>

                                            <td
                                                className="truncate px-3 py-3 text-sm text-zinc-700 dark:text-zinc-300"
                                                title={finding.asset?.name || String(finding.assetId || "")}
                                            >
                                                {finding.asset?.name || finding.assetId || "—"}
                                            </td>

                                            <td
                                                className="truncate px-3 py-3 text-xs text-zinc-600 dark:text-zinc-400"
                                                title={finding.cwe || ""}
                                            >
                                                {finding.cwe || "—"}
                                            </td>

                                            <td className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                                                {finding.createdAt
                                                    ? new Date(finding.createdAt).toLocaleDateString()
                                                    : "—"}
                                            </td>

                                            <td className="whitespace-nowrap px-3 py-3 text-right">
                                                <Link
                                                    href={`/vulnerabilities/${finding.id}`}
                                                    title="View details"
                                                    aria-label={`View vulnerability ${finding.id}`}
                                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-indigo-600 transition-colors hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400 dark:hover:bg-indigo-500/15"
                                                >
                                                    <Eye size={18} />
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {!loading && (
                <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    Showing {filteredFindings.length} of {findings.length} vulnerabilities
                </p>
            )}
        </PageContainer>
    );
}