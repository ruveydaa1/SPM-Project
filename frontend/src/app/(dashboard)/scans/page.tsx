"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, ShieldOff } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
    Card,
    EmptyState,
    PageContainer,
    PageHeader,
} from "@/components/ui";
import AdvancedFilter, {
    FilterFieldDef,
    FilterValues,
    matchFilterValues,
} from "@/components/AdvancedFilter";
import { ScanRun } from "./types";
import ScanTable from "./components/ScanTable";

const API_URL = "http://localhost:5245";

const BASE_SCAN_FILTER_FIELDS: FilterFieldDef[] = [
    { key: "scanner", label: "Scanner", placeholder: "e.g. Semgrep, Trivy" },
    { key: "status", label: "Status", placeholder: "e.g. Completed, Failed" },
];

const ADMIN_SCAN_FILTER_FIELDS: FilterFieldDef[] = [
    { key: "scanner", label: "Scanner", placeholder: "e.g. Semgrep, Trivy" },
    { key: "startedByUserName", label: "User", placeholder: "e.g. John Doe" },
    { key: "status", label: "Status", placeholder: "e.g. Completed, Failed" },
];

export default function ScansPage() {
    const { user, hasPermission, isLoading: authLoading } = useAuth();

    const canViewScans = hasPermission("scans.view");
    const isAdmin =
        user?.roles?.some((r) => r === "Admin" || r === "SuperAdmin") ?? false;

    const [scanRuns, setScanRuns] = useState<ScanRun[]>([]);
    const [filterValues, setFilterValues] = useState<FilterValues>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const filterFields = isAdmin
        ? ADMIN_SCAN_FILTER_FIELDS
        : BASE_SCAN_FILTER_FIELDS;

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

    useEffect(() => {
        if (authLoading) return;
        if (!user || !canViewScans) {
            setLoading(false);
            return;
        }
        void fetchScanRuns();
    }, [user, authLoading, canViewScans]);

    const filteredScanRuns = useMemo(() => {
        return scanRuns.filter((scan) =>
            matchFilterValues(
                scan as unknown as Record<string, unknown>,
                filterValues
            )
        );
    }, [scanRuns, filterValues]);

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

            {/* Scan Table */}
            <Card className="overflow-hidden">
                {loading ? (
                    <div className="flex justify-center py-14">
                        <Loader2 size={22} className="animate-spin text-zinc-400" />
                    </div>
                ) : (
                    <ScanTable scanRuns={filteredScanRuns} />
                )}
            </Card>

            {!loading && (
                <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    Showing {filteredScanRuns.length} of {scanRuns.length} scans
                </p>
            )}
        </PageContainer>
    );
}