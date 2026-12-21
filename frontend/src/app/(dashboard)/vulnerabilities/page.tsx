"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Eye, Filter, Loader2, ShieldAlert, ShieldOff, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
    Badge,
    Card,
    EmptyState,
    PageContainer,
    PageHeader,
    SearchInput,
    buttonCls,
    inputCls,
    table,
} from "@/components/ui";

const API_URL = "http://localhost:5245";

type UserItem = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    isActive: boolean;
};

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

const formatSeverity = (s: string) =>
    s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export default function VulnerabilitiesPage() {
    const { user, hasPermission, isLoading: authLoading } = useAuth();

    const [findings, setFindings] = useState<any[]>([]);
    const [availableSeverities, setAvailableSeverities] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [users, setUsers] = useState<UserItem[]>([]);
    const [isLoadingUsers, setIsLoadingUsers] = useState(false);

    // Filter states
    const [search, setSearch] = useState("");
    const [severity, setSeverity] = useState("");
    const [scanner, setScanner] = useState("");
    const [category, setCategory] = useState("");
    const [selectedUserId, setSelectedUserId] = useState("");

    const isAdmin =
        user?.roles?.some((r) => r === "Admin" || r === "SuperAdmin") ?? false;
    const canViewFindings = hasPermission("findings.view");
    const canViewUsers = isAdmin && hasPermission("users.view");

    const fetchFindings = async (override?: {
        search?: string;
        severity?: string;
        scanner?: string;
        selectedUserId?: string;
        category?: string;
    }) => {
        const fSearch = override?.search ?? search;
        const fSeverity = override?.severity ?? severity;
        const fScanner = override?.scanner ?? scanner;
        const fUserId = override?.selectedUserId ?? selectedUserId;
        const fCategory = override?.category ?? category;
        const isUnfiltered = !fSearch && !fSeverity && !fScanner && !fUserId && !fCategory;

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

                if (isUnfiltered) {
                    setAvailableSeverities(
                        Array.from(
                            new Set(data.map((f) => f.severity?.toUpperCase()).filter(Boolean))
                        ) as string[]
                    );
                } else {
                    const q = fSearch.trim().toLowerCase();
                    data = data.filter((f: any) => {
                        const title = getFindingTitle(f);
                        return (
                            (!q ||
                                `${title} ${f.message || ""} ${f.checkId || ""}`
                                    .toLowerCase()
                                    .includes(q)) &&
                            (!fSeverity ||
                                f.severity?.toUpperCase() === fSeverity.toUpperCase()) &&
                            (!fScanner ||
                                (f.scanner || f.scanRun?.scanner || "").toLowerCase() ===
                                fScanner.toLowerCase()) &&
                            (!fCategory ||
                                (f.category || "").toLowerCase() === fCategory.toLowerCase())
                        );
                    });
                }
            } else {
                const params = new URLSearchParams();
                if (fSearch.trim()) params.append("search", fSearch.trim());
                if (fSeverity) params.append("severity", fSeverity);
                if (fScanner) params.append("scanner", fScanner);
                if (fUserId) params.append("userId", fUserId);
                if (fCategory) params.append("category", fCategory);

                const query = params.toString();
                const res = await fetch(
                    `${API_URL}/api/findings${query ? `?${query}` : ""}`,
                    {
                        headers: { Authorization: `Bearer ${token}` },
                        cache: "no-store",
                    }
                );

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

                if (isUnfiltered) {
                    setAvailableSeverities(
                        Array.from(
                            new Set(data.map((f) => f.severity?.toUpperCase()).filter(Boolean))
                        ) as string[]
                    );
                }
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

    const fetchUsers = async () => {
        try {
            setIsLoadingUsers(true);
            const token = localStorage.getItem("token");
            const res = await fetch(`${API_URL}/api/users`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            if (!res.ok) throw new Error("Failed to load users.");
            const data: UserItem[] = await res.json();
            setUsers(data.filter((item) => item.isActive));
        } catch (err) {
            console.error("Users fetch error:", err);
        } finally {
            setIsLoadingUsers(false);
        }
    };

    const hasActiveFilters = Boolean(
        search || severity || scanner || selectedUserId || category
    );

    const handleApplyFilters = (e: React.FormEvent) => {
        e.preventDefault();
        void fetchFindings();
    };

    const clearFilters = () => {
        setSearch("");
        setSeverity("");
        setScanner("");
        setSelectedUserId("");
        setCategory("");
        void fetchFindings({
            search: "",
            severity: "",
            scanner: "",
            selectedUserId: "",
            category: "",
        });
    };

    useEffect(() => {
        if (authLoading || !user) return;
        if (canViewUsers) void fetchUsers();
    }, [user, authLoading, canViewUsers]);

    useEffect(() => {
        if (authLoading || !user) return;
        if (canViewFindings) {
            void fetchFindings();
        } else {
            setLoading(false);
        }
    }, [user, authLoading, canViewFindings]);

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

            {/* Filters */}
            <Card className="mb-5 p-4">
                <form onSubmit={handleApplyFilters} className="space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder="Search vulnerabilities..."
                            className="flex-1 sm:max-w-md"
                        />

                        <div className="flex items-center gap-2">
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className={buttonCls("secondary")}
                                >
                                    <X size={14} />
                                    Clear filters
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={loading}
                                className={buttonCls("primary")}
                            >
                                <Filter size={14} />
                                Apply filters
                            </button>
                        </div>
                    </div>

                    <div
                        className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${canViewUsers ? "lg:grid-cols-4" : "lg:grid-cols-3"
                            }`}
                    >
                        <select
                            aria-label="Filter by severity"
                            value={severity}
                            onChange={(e) => setSeverity(e.target.value)}
                            className={inputCls}
                        >
                            <option value="">All severities</option>
                            {availableSeverities.map((sev) => (
                                <option key={sev} value={sev}>
                                    {formatSeverity(sev)}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter by scanner"
                            value={scanner}
                            onChange={(e) => setScanner(e.target.value)}
                            className={inputCls}
                        >
                            <option value="">All scanners</option>
                            <option value="Semgrep">Semgrep</option>
                            <option value="Trivy">Trivy</option>
                            <option value="Gitleaks">Gitleaks</option>
                            <option value="SonarQube">SonarQube</option>
                        </select>

                        {canViewUsers && (
                            <select
                                aria-label="Filter by assigned user"
                                value={selectedUserId}
                                onChange={(e) => setSelectedUserId(e.target.value)}
                                disabled={isLoadingUsers}
                                className={inputCls}
                            >
                                <option value="">All users</option>
                                {users.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.firstName} {item.lastName} ({item.email})
                                    </option>
                                ))}
                            </select>
                        )}

                        <select
                            aria-label="Filter by category"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className={inputCls}
                        >
                            <option value="">All categories</option>
                            <option value="SAST">SAST</option>
                            <option value="SCA">SCA</option>
                            <option value="Secret">Secret</option>
                        </select>
                    </div>
                </form>
            </Card>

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
                ) : findings.length === 0 ? (
                    <EmptyState
                        icon={ShieldAlert}
                        title="No vulnerability records found"
                        text={
                            hasActiveFilters
                                ? "Try adjusting your search or filter criteria."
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
                                {findings.map((finding) => {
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
                    Total vulnerabilities: {findings.length}
                </p>
            )}
        </PageContainer>
    );
}