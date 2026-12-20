
"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Link from "next/link";

export default function VulnerabilitiesPage() {
    const {
        user,
        hasPermission,
        isLoading: authLoading,
    } = useAuth();

    const [findings, setFindings] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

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

    // Filter states
    const [search, setSearch] = useState("");
    const [severity, setSeverity] = useState("");
    const [scanner, setScanner] = useState("");
    const [assetId, setAssetId] = useState("");
    const [status, setStatus] = useState("");
    const [category, setCategory] = useState("");
    const [cwe, setCwe] = useState("");
    const [selectedUserId, setSelectedUserId] = useState("");
    const [isLoadingUsers, setIsLoadingUsers] = useState(false);

    const isAdmin =
        user?.roles?.some(
            (role) => role === "Admin" || role === "SuperAdmin"
        ) ?? false;

    const canViewFindings = hasPermission("findings.view");
    const canViewAssets = hasPermission("assets.view");

    const canViewUsers =
        isAdmin && hasPermission("users.view");

    // İlk yüklemede filtre değişikliği isteği göndermemek için.
    const isFirstFilterRender = useRef(true);

    const fetchFindings = async (ignoreFilters = false) => {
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
                // User yalnızca erişebildiği asset'leri alır.
                const assetsResponse = await fetch(
                    "http://localhost:5245/api/assets",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        cache: "no-store",
                    }
                );

                if (!assetsResponse.ok) {
                    throw new Error("Assets could not be retrieved.");
                }

                const accessibleAssets = await assetsResponse.json();
                setAssets(accessibleAssets);

                // Her asset'in bulgularını getir.
                const findingsResponses = await Promise.all(
                    accessibleAssets.map((asset: any) =>
                        fetch(
                            `http://localhost:5245/api/findings/asset/${asset.id}`,
                            {
                                headers: {
                                    Authorization: `Bearer ${token}`,
                                },
                                cache: "no-store",
                            }
                        )
                    )
                );

                for (let i = 0; i < findingsResponses.length; i++) {
                    const response = findingsResponses[i];

                    if (!response.ok) {
                        console.error(
                            `Asset ${accessibleAssets[i].id} findings error:`,
                            response.status
                        );
                        continue;
                    }

                    const assetFindings = await response.json();
                    data.push(...assetFindings);
                }

                // User için filtreleri frontend üzerinde uygula.
                if (!ignoreFilters) {
                    data = data.filter((finding: any) => {
                        const title =
                            finding.title ||
                            finding.message ||
                            finding.vulnerabilityClass ||
                            finding.checkId ||
                            "";

                        const searchMatch =
                            !search.trim() ||
                            `${title} ${finding.message || ""} ${finding.checkId || ""}`
                                .toLowerCase()
                                .includes(search.trim().toLowerCase());

                        const severityMatch =
                            !severity ||
                            finding.severity?.toLowerCase() ===
                            severity.toLowerCase();

                        const scannerMatch =
                            !scanner ||
                            (finding.scanner ||
                                finding.scanRun?.scanner ||
                                "").toLowerCase() === scanner.toLowerCase();

                        const assetMatch =
                            !assetId || String(finding.assetId) === assetId;

                        const statusMatch =
                            !status ||
                            (finding.status || "").toLowerCase() ===
                            status.toLowerCase();

                        const categoryMatch =
                            !category ||
                            (finding.category || "").toLowerCase() ===
                            category.toLowerCase();

                        const cweMatch =
                            !cwe.trim() ||
                            (finding.cwe || "")
                                .toLowerCase()
                                .includes(cwe.trim().toLowerCase());

                        return (
                            searchMatch &&
                            severityMatch &&
                            scannerMatch &&
                            assetMatch &&
                            statusMatch &&
                            categoryMatch &&
                            cweMatch
                        );
                    });
                }
            } else {
                // Diğer roller mevcut endpoint ve filtrelerini kullanır.
                const params = new URLSearchParams();

                if (!ignoreFilters) {
                    if (search.trim()) params.append("search", search.trim());
                    if (severity) params.append("severity", severity);
                    if (scanner) params.append("scanner", scanner);
                    if (assetId) params.append("assetId", assetId);
                    if (selectedUserId) {
                        params.append("userId", selectedUserId);
                    }
                    if (status) params.append("status", status);
                    if (category) params.append("category", category);
                    if (cwe.trim()) params.append("cwe", cwe.trim());
                }

                const query = params.toString();

                const response = await fetch(
                    `http://localhost:5245/api/findings${query ? `?${query}` : ""}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        cache: "no-store",
                    }
                );

                const responseText = await response.text();
                const responseData = responseText
                    ? JSON.parse(responseText)
                    : null;

                if (!response.ok) {
                    throw new Error(
                        responseData?.message ||
                        responseData?.title ||
                        "Vulnerability records could not be retrieved."
                    );
                }

                if (!Array.isArray(responseData)) {
                    throw new Error(
                        "Unexpected findings API response format."
                    );
                }

                data = responseData;
            }

            setFindings(data);
        } catch (error) {
            console.error("Findings alınırken hata:", error);

            setError(
                error instanceof Error
                    ? error.message
                    : "Backend'e bağlanılamadı."
            );
        } finally {
            setLoading(false);
        }
    };

    const fetchUsers = async () => {
        try {
            setIsLoadingUsers(true);

            const token = localStorage.getItem("token");

            const response = await fetch("http://localhost:5245/api/users", {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                cache: "no-store",
            });

            if (!response.ok) {
                throw new Error("Kullanıcılar yüklenemedi.");
            }

            const data = await response.json();

            setUsers(
                data.filter((item: { isActive: boolean }) => item.isActive)
            );
        } catch (error) {
            console.error("Users fetch error:", error);
        } finally {
            setIsLoadingUsers(false);
        }
    };

    const fetchAssets = async () => {
        try {
            const token = localStorage.getItem("token");

            if (!token) return;

            const response = await fetch(
                "http://localhost:5245/api/assets",
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                throw new Error("Asset listesi alınamadı.");
            }

            const data = await response.json();
            setAssets(data);
        } catch (error) {
            console.error("Assets fetch error:", error);
        }
    };

    const clearFilters = () => {
        setSearch("");
        setSeverity("");
        setScanner("");
        setAssetId("");
        setSelectedUserId("");
        setStatus("");
        setCategory("");
        setCwe("");
    };

    useEffect(() => {
        if (authLoading || !user) return;

        if (canViewUsers) {
            void fetchUsers();
        }
    }, [user, authLoading, canViewUsers]);

    // Sayfa ilk açıldığında verileri getir.
    useEffect(() => {
        if (authLoading || !user) return;

        if (canViewAssets) {
            void fetchAssets();
        }

        if (canViewFindings) {
            void fetchFindings();
        } else {
            setLoading(false);
        }
    }, [user, authLoading, canViewAssets, canViewFindings]);

    // Filtrelerden biri değiştiğinde otomatik olarak sonuçları güncelle.
    useEffect(() => {
        if (isFirstFilterRender.current) {
            isFirstFilterRender.current = false;
            return;
        }

        if (!user) return;

        const timeoutId = setTimeout(() => {
            void fetchFindings();
        }, 300);

        return () => clearTimeout(timeoutId);
    }, [
        search,
        severity,
        scanner,
        assetId,
        selectedUserId,
        status,
        category,
        cwe,
    ]);

    if (authLoading) {
        return (
            <div className="p-8 text-sm text-gray-500">
                Loading...
            </div>
        );
    }

    if (!canViewFindings) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Access Denied
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    You do not have permission to view vulnerabilities.
                </p>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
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
                <h1 className="text-2xl font-bold text-gray-900">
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

    const getStatusClass = (status: string) => {
        switch (status?.replace(/\s+/g, "").toLowerCase()) {
            case "open":
                return "bg-gray-100 text-gray-700";

            case "inprogress":
                return "bg-blue-100 text-blue-700";

            case "resolved":
                return "bg-green-100 text-green-700";

            case "falsepositive":
                return "bg-purple-100 text-purple-700";

            case "wontfix":
            case "won'tfix":
                return "bg-orange-100 text-orange-700";

            default:
                return "bg-gray-100 text-gray-700";
        }
    };

    const getStatusLabel = (status: string) => {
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
                <h1 className="text-2xl font-bold text-gray-900">
                    Vulnerabilities
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    View all vulnerability findings detected across scans.
                </p>
            </div>

            {/* Filters */}
            <div className="mb-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="mb-3">
                    <h2 className="text-base font-semibold text-gray-900">
                        Filters
                    </h2>

                    <p className="mt-0.5 text-xs text-gray-500">
                        Filter vulnerability findings by different criteria.
                    </p>
                </div>

                {/* Search */}
                <div className="mb-3">
                    <label className="mb-1.5 block text-xs font-medium text-gray-700">
                        Search
                    </label>

                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search vulnerabilities..."
                        className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {/* Severity */}
                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Severity
                        </label>

                        <select
                            value={severity}
                            onChange={(e) => setSeverity(e.target.value)}
                            className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Scanner
                        </label>

                        <select
                            value={scanner}
                            onChange={(e) => setScanner(e.target.value)}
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
                    {canViewUsers && (
                        <div>
                            <label className="mb-1.5 block text-xs font-medium text-gray-700">
                                Assigned User
                            </label>

                            <select
                                value={selectedUserId}
                                onChange={(e) => {
                                    setSelectedUserId(e.target.value);
                                    setAssetId("");
                                }}
                                disabled={isLoadingUsers}
                                className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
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
                            value={assetId}
                            onChange={(e) => setAssetId(e.target.value)}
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

                    {/* Category */}
                    <div>
                        <label className="mb-1.5 block text-xs font-medium text-gray-700">
                            Category
                        </label>

                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        >
                            <option value="">All Categories</option>
                            <option value="SAST">SAST</option>
                            <option value="SCA">SCA</option>
                            <option value="Secret">Secret</option>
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
                        <table className="w-full table-fixed text-left">
                            <thead>
                                <tr className="border-b border-gray-200 bg-gray-50">
                                    <th className="w-[10%] px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Severity
                                    </th>

                                    <th className=" w-[13%] whitespace-nowrap px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Status
                                    </th>

                                    <th className=" w-[30%] px-5 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Vulnerability
                                    </th>

                                    <th className="w-[15%] px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Asset
                                    </th>

                                    <th className="w-[10%] px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        CWE
                                    </th>

                                    <th className="w-[15%] whitespace-nowrap px-3 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Detected At
                                    </th>

                                    <th className="w-[12%] whitespace-nowrap px-3 py-4 text-center text-xs font-semibold uppercase tracking-wide text-gray-500">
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

                                            {/* Status */}
                                            <td className="whitespace-nowrap px-6 py-4">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(
                                                        finding.status
                                                    )}`}
                                                >
                                                    {getStatusLabel(finding.status)}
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
                                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                                {finding.createdAt
                                                    ? new Date(finding.createdAt).toLocaleString()
                                                    : "-"}
                                            </td>

                                            {/* Action */}
                                            <td className="whitespace-nowrap py-4 pl-6 pr-3 text-right">
                                                <Link
                                                    href={`/vulnerabilities/${finding.id}`}
                                                    className="inline-block text-sm font-medium text-gray-700 hover:text-gray-900 hover:underline"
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
