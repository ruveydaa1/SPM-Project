"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

import { ScanRun } from "./types";
import ScanTable from "./components/ScanTable";

export default function ScansPage() {
    const { user } = useAuth();

    const [scanRuns, setScanRuns] = useState<ScanRun[]>([]);
    const [search, setSearch] = useState("");
    const [selectedScanner, setSelectedScanner] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("");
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
                setError(
                    data?.message ||
                    "Scan kayıtları alınamadı."
                );

                return;
            }

            setScanRuns(data);
        } catch (error) {
            console.error(
                "Scan kayıtları alınırken hata:",
                error
            );

            setError(
                "Backend'e bağlanılamadı."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (user && user.roles?.[0] !== "User") {
            void fetchScanRuns();
        }
    }, [user]);

    // User rolü Scans sayfasına erişemez
    if (user && user.roles?.[0] === "User") {
        return (
            <div className="flex min-h-screen items-center justify-center p-8">
                <div className="text-center">
                    <h1 className="text-2xl font-semibold text-gray-900">
                        Access Denied
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        You do not have permission to access this page.
                    </p>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="p-8">
                <h1 className="text-3xl font-bold text-gray-900">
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
                <h1 className="text-3xl font-bold text-gray-900">
                    Scans
                </h1>

                <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-600">
                        {error}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">
                    Scans
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    View scan history and vulnerability findings.
                </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-gray-500">
                    Total scans:{" "}
                    <span className="font-semibold text-gray-900">
                        {scanRuns.length}
                    </span>
                </p>

                <div className="mt-6">
                    <div className="mb-6 flex flex-wrap items-center gap-3">
                        <input
                            type="text"
                            placeholder="Search scans..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full max-w-md rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-gray-500 focus:ring-2 focus:ring-gray-100"
                        />

                        <select
                            value={selectedScanner}
                            onChange={(e) => setSelectedScanner(e.target.value)}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-gray-500"
                        >
                            <option value="">All Scanners</option>
                            <option value="Semgrep">Semgrep</option>
                            <option value="Trivy">Trivy</option>
                            <option value="Gitleaks">Gitleaks</option>
                            <option value="SonarQube">SonarQube</option>
                        </select>

                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-gray-500"
                        >
                            <option value="">All Statuses</option>
                            <option value="Completed">Completed</option>
                            <option value="Failed">Failed</option>
                            <option value="Running">Running</option>
                            <option value="Pending">Pending</option>
                        </select>

                        <button
                            type="button"
                            onClick={() => {
                                setSearch("");
                                setSelectedScanner("");
                                setSelectedStatus("");
                            }}
                            className="rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-600 transition hover:bg-gray-100"
                        >
                            Clear Filters
                        </button>
                    </div>

                    <div className="mb-4 text-sm text-gray-500">
                        Showing{" "}
                        <span className="font-semibold text-gray-900">
                            {scanRuns.filter((scan) => {
                                const searchValue = search.toLowerCase();

                                return (
                                    (!search ||
                                        scan.id.toString().includes(searchValue) ||
                                        scan.assetId.toString().includes(searchValue) ||
                                        scan.source.toLowerCase().includes(searchValue) ||
                                        scan.scanner.toLowerCase().includes(searchValue)) &&
                                    (!selectedScanner ||
                                        scan.scanner.toLowerCase() === selectedScanner.toLowerCase()) &&
                                    (!selectedStatus ||
                                        scan.status.toLowerCase() === selectedStatus.toLowerCase())
                                );
                            }).length}
                        </span>{" "}
                        of {scanRuns.length} scans
                    </div>

                    <ScanTable
                        scanRuns={scanRuns}
                        search={search}
                        selectedScanner={selectedScanner}
                        selectedStatus={selectedStatus}
                    />
                </div>
            </div>
        </div>
    );
}