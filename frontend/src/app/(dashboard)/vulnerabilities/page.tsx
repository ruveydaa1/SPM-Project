
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Link from "next/link";

export default function VulnerabilitiesPage() {
    const { user } = useAuth();

    const [findings, setFindings] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    // Filter states
    const [search, setSearch] = useState("");
    const [severity, setSeverity] = useState("");
    const [scanner, setScanner] = useState("");
    const [assetId, setAssetId] = useState("");
    const [status, setStatus] = useState("");
    const [category, setCategory] = useState("");
    const [cwe, setCwe] = useState("");


    const fetchFindings = async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            const params = new URLSearchParams();

            if (search.trim()) params.append("search", search.trim());
            if (severity) params.append("severity", severity);
            if (scanner) params.append("scanner", scanner);
            if (assetId) params.append("assetId", assetId);
            if (status) params.append("status", status);
            if (category) params.append("category", category);
            if (cwe.trim()) params.append("cwe", cwe.trim());

            const query = params.toString();

            if (!token) {
                setError("Authentication token not found.");
                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/findings${query ? `?${query}` : ""}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            const responseText = await response.text();

            let data: any;

            try {
                data = responseText ? JSON.parse(responseText) : null;
            } catch {
                data = responseText;
            }

            if (!response.ok) {
                console.error("Findings API error:", {
                    status: response.status,
                    statusText: response.statusText,
                    response: data,
                });

                setError(
                    data?.message ||
                    data?.title ||
                    "Vulnerability records could not be retrieved."
                );

                return;
            }

            if (!Array.isArray(data)) {
                console.error("Unexpected findings API response:", {
                    status: response.status,
                    response: data,
                });

                setError("Findings API returned an unexpected response format.");
                return;
            }

            console.log(
                "Mevcut severity değerleri:",
                [...new Set(data.map((f: any) => f.severity))]
            );

            setFindings(data);
        } catch (error) {
            console.error(
                "Vulnerability kayıtları alınırken hata:",
                error
            );

            setError("Backend'e bağlanılamadı.");
        } finally {
            setLoading(false);
        }
    };


    const handleFilter = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        void fetchFindings();
    };

    const clearFilters = () => {
        setSearch("");
        setSeverity("");
        setScanner("");
        setAssetId("");
        setStatus("");
        setCategory("");
        setCwe("");

        void fetchFindingsWithEmptyFilters();
    };

    const fetchFindingsWithEmptyFilters = async () => {
        // Filtre parametresi olmadan bütün bulguları getirir.
        const token = localStorage.getItem("token");

        if (!token) {
            setError("Authentication token not found.");
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await fetch(
                "http://localhost:5245/api/findings",
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setError(data?.message || "Vulnerability records could not be retrieved.");
                return;
            }

            setFindings(data);
        } catch (error) {
            console.error(error);
            setError("Backend'e bağlanılamadı.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (user && user.roles?.[0] !== "User") {
            void fetchFindings();
        }
    }, [user]);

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
                    Vulnerabilities
                </h1>

                <p className="mt-4 text-sm text-gray-500">
                    Loading vulnerability records...
                </p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8">
                <h1 className="text-3xl font-bold text-gray-900">
                    Vulnerabilities
                </h1>

                <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-600">{error}</p>
                </div>
            </div>
        );
    }

    const getSeverityClass = (severity: string) => {
        switch (severity?.toLowerCase()) {
            case "error":
            case "blocker":
            case "critical":
                return "bg-red-500 text-white";

            case "major":
                return "bg-orange-500 text-white";

            case "warning":
            case "minor":
                return "bg-yellow-400 text-gray-900";

            case "info":
                return "bg-green-500 text-white";

            default:
                return "bg-gray-400 text-white";
        }
    };

    const getFindingTitle = (finding: any) => {
        return (
            finding.title ||
            finding.message ||
            finding.vulnerabilityClass ||
            finding.checkId ||
            "Unknown vulnerability"
        );
    };

    return (
        <div className="p-8">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">
                    Vulnerabilities
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    View all vulnerability findings detected across scans.
                </p>
            </div>


            {/* Filters */}
            <div className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="mb-5">
                    <h2 className="text-lg font-semibold text-gray-900">
                        Filters
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Filter vulnerability findings by different criteria.
                    </p>
                </div>

                <form onSubmit={handleFilter}>
                    {/* Search */}
                    <div className="mb-4">
                        <label className="mb-2 block text-sm font-medium text-gray-700">
                            Search
                        </label>

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by vulnerability name, message or rule ID..."
                            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {/* Severity */}
                        <div>
                            <label className="mb-2 block text-sm font-medium text-gray-700">
                                Severity
                            </label>

                            <select
                                value={severity}
                                onChange={(e) => setSeverity(e.target.value)}
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                            >
                                <option value="">All Severities</option>
                                <option value="BLOCKER">Blocker</option>
                                <option value="CRITICAL">Critical</option>
                                <option value="HIGH">High</option>
                                <option value="MAJOR">Major</option>
                                <option value="MEDIUM">Medium</option>
                                <option value="MINOR">Minor</option>
                                <option value="LOW">Low</option>
                                <option value="ERROR">Error</option>
                                <option value="WARNING">Warning</option>
                                <option value="INFO">Info</option>
                            </select>
                        </div>

                        {/* Scanner */}
                        <div>
                            <label className="mb-2 block text-sm font-medium text-gray-700">
                                Scanner
                            </label>

                            <select
                                value={scanner}
                                onChange={(e) => setScanner(e.target.value)}
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                            >
                                <option value="">All Scanners</option>
                                <option value="Semgrep">Semgrep</option>
                                <option value="Trivy">Trivy</option>
                                <option value="Gitleaks">Gitleaks</option>
                                <option value="SonarQube">SonarQube</option>
                            </select>
                        </div>


                        {/* Category */}
                        <div>
                            <label className="mb-2 block text-sm font-medium text-gray-700">
                                Category
                            </label>

                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                            >
                                <option value="">All Categories</option>
                                <option value="SAST">SAST</option>
                                <option value="SCA">SCA</option>
                                <option value="Secret">Secret</option>
                            </select>
                        </div>

                    </div>

                    {/* Buttons */}
                    <div className="mt-5 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                            Clear Filters
                        </button>

                        <button
                            type="submit"
                            disabled={loading}
                            className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
                        >
                            Apply Filters
                        </button>
                    </div>
                </form>
            </div>

            {/* Main Card */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                {/* Summary */}
                <div className="border-b border-gray-200 px-6 py-4">
                    <p className="text-sm text-gray-500">
                        Total vulnerabilities:{" "}
                        <span className="font-semibold text-gray-900">
                            {findings.length}
                        </span>
                    </p>
                </div>

                {findings.length === 0 ? (
                    <div className="px-6 py-10 text-center">
                        <p className="text-sm text-gray-500">
                            No vulnerability records found.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-gray-200 bg-gray-50">
                                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Severity
                                    </th>

                                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Vulnerability
                                    </th>

                                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Asset
                                    </th>

                                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        CWE
                                    </th>

                                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Detected At
                                    </th>

                                    <th className="whitespace-nowrap px-6 py-4 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Action
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {findings.map((finding) => {
                                    const findingTitle = getFindingTitle(finding);

                                    return (
                                        <tr
                                            key={finding.id}
                                            className="border-b border-gray-100 last:border-b-0"
                                        >
                                            {/* Severity */}
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getSeverityClass(
                                                        finding.severity
                                                    )}`}
                                                >
                                                    {finding.severity || "Unknown"}
                                                </span>
                                            </td>

                                            {/* Vulnerability */}
                                            <td className="max-w-md px-6 py-4">
                                                <p className="font-medium text-gray-900">
                                                    {findingTitle}
                                                </p>

                                                {finding.message &&
                                                    finding.message !== findingTitle && (
                                                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">
                                                            {finding.message}
                                                        </p>
                                                    )}

                                                {finding.checkId && (
                                                    <p className="mt-1 text-xs text-gray-400">
                                                        {finding.checkId}
                                                    </p>
                                                )}
                                            </td>

                                            {/* Asset */}
                                            <td className="px-6 py-4 text-sm text-gray-700">
                                                {finding.asset?.name ||
                                                    finding.assetId ||
                                                    "-"}
                                            </td>

                                            {/* CWE */}
                                            <td className="px-6 py-4 text-sm text-gray-700">
                                                {finding.cwe || "-"}
                                            </td>

                                            {/* Detected At */}
                                            <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                                                {finding.createdAt
                                                    ? new Date(
                                                        finding.createdAt
                                                    ).toLocaleString()
                                                    : "-"}
                                            </td>

                                            {/* Action */}
                                            <td className="whitespace-nowrap px-6 py-4 text-right">
                                                <Link
                                                    href={`/vulnerabilities/${finding.id}`}
                                                    className="text-sm font-medium text-gray-700 hover:text-gray-900 hover:underline"
                                                >
                                                    View Details
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
