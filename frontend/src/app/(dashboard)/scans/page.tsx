
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

import { ScanRun } from "./types";
import ScanTable from "./components/ScanTable";

export default function ScansPage() {
    const {
        user,
        hasPermission,
        isLoading: authLoading,
    } = useAuth();

    const canViewScans = hasPermission("scans.view");
    const canViewAssets = hasPermission("assets.view");
    const canViewUsers = hasPermission("users.view");

    const [scanRuns, setScanRuns] = useState<ScanRun[]>([]);
    const [assets, setAssets] = useState<
        {
            id: number;
            name: string;
            assignedToUserId: number | null;
        }[]
    >([]);

    const [users, setUsers] = useState<
        {
            id: number;
            firstName: string;
            lastName: string;
            email: string;
            isActive: boolean;
        }[]
    >([]);

    const [search, setSearch] = useState("");
    const [selectedScanner, setSelectedScanner] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("");
    const [selectedUserId, setSelectedUserId] = useState("");
    const [selectedAssetId, setSelectedAssetId] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const isAdmin =
        user?.roles?.some(
            (role) => role === "Admin" || role === "SuperAdmin"
        ) ?? false;

    const fetchScanRuns = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const response = await fetch(
                "http://localhost:5245/api/scan-runs",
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
                setError(data?.message || "Scan kayıtları alınamadı.");
                return;
            }

            setScanRuns(data);
        } catch (error) {
            console.error("Scan kayıtları alınırken hata:", error);
            setError("Backend'e bağlanılamadı.");
        } finally {
            setLoading(false);
        }
    };

    const fetchUsersAndAssets = async () => {
        try {
            const token = localStorage.getItem("token");

            if (!token) return;

            const headers = {
                Authorization: `Bearer ${token}`,
            };

            if (canViewAssets) {
                const assetsResponse = await fetch(
                    "http://localhost:5245/api/assets",
                    {
                        headers,
                        cache: "no-store",
                    }
                );

                if (assetsResponse.ok) {
                    const assetsData = await assetsResponse.json();
                    setAssets(assetsData);
                }
            }

            if (isAdmin && canViewUsers) {
                const usersResponse = await fetch(
                    "http://localhost:5245/api/users",
                    {
                        headers,
                        cache: "no-store",
                    }
                );

                if (usersResponse.ok) {
                    const usersData = await usersResponse.json();

                    setUsers(
                        usersData.filter(
                            (item: { isActive: boolean }) => item.isActive
                        )
                    );
                }
            }
        } catch (error) {
            console.error(
                "Kullanıcı ve asset listesi alınırken hata:",
                error
            );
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
    }, [
        user,
        authLoading,
        isAdmin,
        canViewAssets,
        canViewUsers,
    ]);

    const assignedAssetIds = new Set(
        assets
            .filter(
                (asset) =>
                    asset.assignedToUserId === Number(selectedUserId)
            )
            .map((asset) => asset.id)
    );

    const userFilteredScanRuns = selectedUserId
        ? scanRuns.filter(
            (scan) => assignedAssetIds.has(scan.assetId)
        )
        : scanRuns;

    const filteredScanRuns = userFilteredScanRuns.filter(
        (scan) =>
            !selectedAssetId ||
            scan.assetId === Number(selectedAssetId)
    );

    const searchedScanRuns = filteredScanRuns.filter((scan) => {
        const searchValue = search.trim().toLowerCase();

        return (
            (!search ||
                scan.id.toString().includes(searchValue) ||
                scan.assetId.toString().includes(searchValue) ||
                scan.source.toLowerCase().includes(searchValue) ||
                scan.scanner.toLowerCase().includes(searchValue)) &&
            (!selectedScanner ||
                scan.scanner.toLowerCase() ===
                selectedScanner.toLowerCase()) &&
            (!selectedStatus ||
                scan.status.toLowerCase() ===
                selectedStatus.toLowerCase())
        );
    });

    const clearFilters = () => {
        setSearch("");
        setSelectedScanner("");
        setSelectedStatus("");
        setSelectedUserId("");
        setSelectedAssetId("");
    };

    if (authLoading) {
        return (
            <div className="p-8">
                <p className="text-sm text-gray-500">
                    Loading...
                </p>
            </div>
        );
    }

    if (!canViewScans) {
        return (
            <div className="p-8">
                <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
                    <h2 className="text-lg font-semibold text-gray-900">
                        Access Denied
                    </h2>
                    <p className="mt-2 text-sm text-gray-500">
                        You do not have permission to view scan records.
                    </p>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Scans
                </h1>
                <p className="mt-4 text-sm text-gray-500">
                    Loading scan records...
                </p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Scans
                </h1>
                <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-600">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-8">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Scans
                </h1>
                <p className="mt-2 text-sm text-gray-500">
                    View scan history and vulnerability findings.
                </p>
            </div>

            {/* Filters */}
            <div className="mb-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="mb-3">
                    <h2 className="text-base font-semibold text-gray-900">
                        Filters
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                        Filter scan records by different criteria.
                    </p>
                </div>

                {/* Search */}
                <div className="mb-3">
                    <label className="mb-1.5 block text-xs font-medium text-gray-700">
                        Search
                    </label>

                    <input
                        type="text"
                        placeholder="Search scans..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Scanner */}
                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Scanner
                        </label>

                        <select
                            value={selectedScanner}
                            onChange={(e) =>
                                setSelectedScanner(e.target.value)
                            }
                            className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        >
                            <option value="">All Scanners</option>
                            <option value="Semgrep">Semgrep</option>
                            <option value="Trivy">Trivy</option>
                            <option value="Gitleaks">Gitleaks</option>
                            <option value="SonarQube">SonarQube</option>
                        </select>
                    </div>

                    {/* Assigned User */}
                    {isAdmin && (
                        <div>
                            <label className="mb-1.5 block text-xs font-medium text-gray-700">
                                Assigned User
                            </label>

                            <select
                                value={selectedUserId}
                                onChange={(e) => {
                                    setSelectedUserId(e.target.value);
                                    setSelectedAssetId("");
                                }}
                                className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            >
                                <option value="">All Users</option>

                                {users.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.firstName} {item.lastName} ({item.email})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Asset */}
                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Asset
                        </label>

                        <select
                            value={selectedAssetId}
                            onChange={(e) =>
                                setSelectedAssetId(e.target.value)
                            }
                            className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        >
                            <option value="">All Assets</option>

                            {assets
                                .filter(
                                    (asset) =>
                                        !selectedUserId ||
                                        asset.assignedToUserId ===
                                        Number(selectedUserId)
                                )
                                .map((asset) => (
                                    <option key={asset.id} value={asset.id}>
                                        {asset.name}
                                    </option>
                                ))}
                        </select>
                    </div>

                    {/* Status */}
                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Status
                        </label>

                        <select
                            value={selectedStatus}
                            onChange={(e) =>
                                setSelectedStatus(e.target.value)
                            }
                            className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        >
                            <option value="">All Statuses</option>
                            <option value="Completed">Completed</option>
                            <option value="Failed">Failed</option>
                            <option value="Running">Running</option>
                            <option value="Pending">Pending</option>
                        </select>
                    </div>
                </div>

                {/* Clear Filters */}
                <div className="mt-3 flex justify-end">
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                    >
                        Clear Filters
                    </button>
                </div>
            </div>

            {/* Scan Table Card */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                {/* Summary */}
                <div className="border-b border-gray-200 px-6 py-4">
                    <p className="text-sm text-gray-500">
                        Total scans:{" "}
                        <span className="font-semibold text-gray-900">
                            {searchedScanRuns.length}
                        </span>
                    </p>
                </div>

                <div className="px-6 py-4">
                    <div className="mb-4 text-sm text-gray-500">
                        Showing{" "}
                        <span className="font-semibold text-gray-900">
                            {searchedScanRuns.length}
                        </span>{" "}
                        of {scanRuns.length} scans
                    </div>

                    <ScanTable scanRuns={searchedScanRuns} />
                </div>
            </div>
        </div>
    );
}
