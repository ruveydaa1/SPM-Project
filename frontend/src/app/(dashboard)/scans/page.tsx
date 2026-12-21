"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, ShieldOff, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
    Card,
    EmptyState,
    PageContainer,
    PageHeader,
    SearchInput,
    buttonCls,
    inputCls,
} from "@/components/ui";
import { ScanRun } from "./types";
import ScanTable from "./components/ScanTable";

const API_URL = "http://localhost:5245";

type AssetItem = {
    id: number;
    name: string;
    assignedToUserId: number | null;
};

type UserItem = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    isActive: boolean;
};

export default function ScansPage() {
    const { user, hasPermission, isLoading: authLoading } = useAuth();

    const canViewScans = hasPermission("scans.view");
    const canViewAssets = hasPermission("assets.view");
    const canViewUsers = hasPermission("users.view");
    const isAdmin =
        user?.roles?.some((r) => r === "Admin" || r === "SuperAdmin") ?? false;
    const showUserFilter = isAdmin && canViewUsers;

    const [scanRuns, setScanRuns] = useState<ScanRun[]>([]);
    const [assets, setAssets] = useState<AssetItem[]>([]);
    const [users, setUsers] = useState<UserItem[]>([]);

    const [search, setSearch] = useState("");
    const [selectedScanner, setSelectedScanner] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("");
    const [selectedUserId, setSelectedUserId] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchScanRuns = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");
            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const res = await fetch(`${API_URL}/api/scan-runs`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            const data = await res.json();

            if (!res.ok) {
                setError(data?.message || "Failed to load scan records.");
                return;
            }

            setScanRuns(data);
        } catch (err) {
            console.error("Error fetching scan runs:", err);
            setError("Unable to connect to the backend.");
        } finally {
            setLoading(false);
        }
    };

    const fetchUsersAndAssets = async () => {
        try {
            const token = localStorage.getItem("token");
            if (!token) return;
            const headers = { Authorization: `Bearer ${token}` };

            if (canViewAssets) {
                const res = await fetch(`${API_URL}/api/assets`, {
                    headers,
                    cache: "no-store",
                });
                if (res.ok) setAssets(await res.json());
            }

            if (showUserFilter) {
                const res = await fetch(`${API_URL}/api/users`, {
                    headers,
                    cache: "no-store",
                });
                if (res.ok) {
                    const data: UserItem[] = await res.json();
                    setUsers(data.filter((item) => item.isActive));
                }
            }
        } catch (err) {
            console.error("Error fetching users and assets:", err);
        }
    };

    useEffect(() => {
        if (authLoading) return;
        if (!user || !canViewScans) {
            setLoading(false);
            return;
        }
        void fetchScanRuns();
    }, [user, authLoading, canViewScans]);

    useEffect(() => {
        if (authLoading || !user) return;
        void fetchUsersAndAssets();
    }, [user, authLoading, canViewAssets, showUserFilter]);

    const searchedScanRuns = useMemo(() => {
        const assignedAssetIds = new Set(
            assets
                .filter((a) => a.assignedToUserId === Number(selectedUserId))
                .map((a) => a.id)
        );
        const q = search.trim().toLowerCase();

        return scanRuns.filter((scan) => {
            if (selectedUserId && !assignedAssetIds.has(scan.assetId)) return false;
            if (
                selectedScanner &&
                scan.scanner.toLowerCase() !== selectedScanner.toLowerCase()
            )
                return false;
            if (
                selectedStatus &&
                scan.status.toLowerCase() !== selectedStatus.toLowerCase()
            )
                return false;
            if (
                q &&
                !scan.id.toString().includes(q) &&
                !scan.assetId.toString().includes(q) &&
                !scan.source.toLowerCase().includes(q) &&
                !scan.scanner.toLowerCase().includes(q)
            )
                return false;

            return true;
        });
    }, [scanRuns, assets, selectedUserId, selectedScanner, selectedStatus, search]);

    const hasActiveFilters = Boolean(
        search || selectedScanner || selectedStatus || selectedUserId
    );

    const clearFilters = () => {
        setSearch("");
        setSelectedScanner("");
        setSelectedStatus("");
        setSelectedUserId("");
    };

    if (authLoading) {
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
                        text="You do not have permission to view scan records."
                    />
                </Card>
            </PageContainer>
        );
    }

    return (
        <PageContainer>
            <PageHeader
                title="Scans"
                description="View scan history and vulnerability findings."
            />

            {/* Filters */}
            <Card className="mb-5 p-4">
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        placeholder="Search by scan ID, asset ID, source or scanner..."
                        className="flex-1 sm:max-w-md"
                    />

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
                </div>

                <div
                    className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${showUserFilter ? "lg:grid-cols-3" : "lg:grid-cols-2"
                        }`}
                >
                    <select
                        aria-label="Filter by scanner"
                        value={selectedScanner}
                        onChange={(e) => setSelectedScanner(e.target.value)}
                        className={inputCls}
                    >
                        <option value="">All scanners</option>
                        <option value="Semgrep">Semgrep</option>
                        <option value="Trivy">Trivy</option>
                        <option value="Gitleaks">Gitleaks</option>
                        <option value="SonarQube">SonarQube</option>
                    </select>

                    {showUserFilter && (
                        <select
                            aria-label="Filter by assigned user"
                            value={selectedUserId}
                            onChange={(e) => setSelectedUserId(e.target.value)}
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
                        aria-label="Filter by status"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className={inputCls}
                    >
                        <option value="">All statuses</option>
                        <option value="Completed">Completed</option>
                        <option value="Failed">Failed</option>
                        <option value="Running">Running</option>
                        <option value="Pending">Pending</option>
                    </select>
                </div>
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

            {/* Scan Table */}
            <Card className="overflow-hidden">
                {loading ? (
                    <div className="flex justify-center py-14">
                        <Loader2 size={22} className="animate-spin text-zinc-400" />
                    </div>
                ) : (
                    <ScanTable scanRuns={searchedScanRuns} />
                )}
            </Card>

            {!loading && (
                <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    Showing {searchedScanRuns.length} of {scanRuns.length} scans
                </p>
            )}
        </PageContainer>
    );
}