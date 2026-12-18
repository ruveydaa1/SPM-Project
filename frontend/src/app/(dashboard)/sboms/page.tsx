
"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Eye, Download, Search, Package, X, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const API_URL = "http://localhost:5245";

type Asset = {
    id: number;
    name: string;
};

type Sbom = {
    id: number;
    assetId: number;
    scanRunId: number | null;
    format: string;
    fileName: string;
    createdAt: string;
    componentCount: number | null;
};

export default function SbomsPage() {
    const [assets, setAssets] = useState<Asset[]>([]);
    const [sboms, setSboms] = useState<Sbom[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [selectedAsset, setSelectedAsset] = useState("all");
    const [parsedSbom, setParsedSbom] = useState<any>(null);
    const [showRawSbom, setShowRawSbom] = useState(false);
    const [selectedSbomSection, setSelectedSbomSection] =
        useState<"components" | "vulnerabilities">("components");
    const [selectedSbom, setSelectedSbom] = useState<Sbom | null>(null);
    const [sbomContent, setSbomContent] = useState("");
    const [contentLoading, setContentLoading] = useState(false);
    const {
        hasPermission,
        isLoading: authLoading,
    } = useAuth();

    const canViewSboms = hasPermission("sboms.view");
    const getToken = () => localStorage.getItem("token");

    const fetchSboms = async () => {
        setLoading(true);
        setError("");

        try {
            const token = getToken();

            if (!token) {
                throw new Error("Authentication token not found.");
            }

            const assetResponse = await fetch(`${API_URL}/api/assets`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!assetResponse.ok) {
                throw new Error("Failed to load assets.");
            }

            const assetData: Asset[] = await assetResponse.json();
            setAssets(assetData);

            const sbomResults = await Promise.all(
                assetData.map(async (asset) => {
                    const response = await fetch(
                        `${API_URL}/api/sboms/asset/${asset.id}`,
                        {
                            headers: {
                                Authorization: `Bearer ${token}`,
                            },
                        }
                    );

                    if (!response.ok) {
                        if (response.status === 403) {
                            return [];
                        }

                        throw new Error(
                            `Failed to load SBOM records for asset ${asset.name}.`
                        );
                    }

                    const records: Sbom[] = await response.json();

                    const recordsWithCounts = await Promise.all(
                        records.map(async (record) => {
                            try {
                                const contentResponse = await fetch(
                                    `${API_URL}/api/sboms/${record.id}/content`,
                                    {
                                        headers: {
                                            Authorization: `Bearer ${token}`,
                                        },
                                    }
                                );

                                if (!contentResponse.ok) {
                                    return {
                                        ...record,
                                        componentCount: null,
                                    };
                                }

                                const content = await contentResponse.json();

                                return {
                                    ...record,
                                    componentCount: Array.isArray(content.components)
                                        ? content.components.length
                                        : 0,
                                };
                            } catch {
                                return {
                                    ...record,
                                    componentCount: null,
                                };
                            }
                        })
                    );

                    return recordsWithCounts;
                })
            );

            setSboms(
                sbomResults
                    .flat()
                    .sort(
                        (a, b) =>
                            new Date(b.createdAt).getTime() -
                            new Date(a.createdAt).getTime()
                    )
            );
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "An unexpected error occurred."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (authLoading) return;

        if (!canViewSboms) {
            setLoading(false);
            return;
        }

        void fetchSboms();
    }, [authLoading, canViewSboms]);

    const filteredSboms = useMemo(() => {
        return sboms.filter((sbom) => {
            const asset = assets.find((a) => a.id === sbom.assetId);

            const matchesAsset =
                selectedAsset === "all" ||
                sbom.assetId.toString() === selectedAsset;

            const searchText = search.toLowerCase();

            const matchesSearch =
                sbom.fileName.toLowerCase().includes(searchText) ||
                sbom.format.toLowerCase().includes(searchText) ||
                sbom.assetId.toString().includes(searchText) ||
                (asset?.name.toLowerCase().includes(searchText) ?? false) ||
                (sbom.scanRunId?.toString().includes(searchText) ?? false);

            return matchesAsset && matchesSearch;
        });
    }, [sboms, assets, search, selectedAsset]);

    const handleView = async (sbom: Sbom) => {
        setSelectedSbom(sbom);
        setSbomContent("");
        setParsedSbom(null);
        setShowRawSbom(false);
        setSelectedSbomSection("components");
        setContentLoading(true);

        try {
            const response = await fetch(
                `${API_URL}/api/sboms/${sbom.id}/content`,
                {
                    headers: {
                        Authorization: `Bearer ${getToken()}`,
                    },
                }
            );

            if (!response.ok) {
                throw new Error("Failed to load SBOM content.");
            }

            const content = await response.json();

            setParsedSbom(content);
            setSbomContent(JSON.stringify(content, null, 2));
        } catch (err) {
            setSbomContent(
                err instanceof Error
                    ? err.message
                    : "Failed to load SBOM content."
            );
        } finally {
            setContentLoading(false);
        }
    };

    const handleDownload = async (sbom: Sbom) => {
        try {
            const response = await fetch(
                `${API_URL}/api/sboms/${sbom.id}/download`,
                {
                    headers: {
                        Authorization: `Bearer ${getToken()}`,
                    },
                }
            );

            if (!response.ok) {
                throw new Error("Failed to download SBOM.");
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = sbom.fileName;
            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(url);
        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : "Failed to download SBOM."
            );
        }
    };

    const getAssetName = (assetId: number) => {
        return assets.find((asset) => asset.id === assetId)?.name
            ?? `Asset #${assetId}`;
    };

    if (authLoading) {
        return (
            <div className="p-6 text-center text-gray-500">
                Loading...
            </div>
        );
    }

    if (!canViewSboms) {
        return (
            <div className="p-6">
                <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-8 text-center">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                        Access Denied
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                        You do not have permission to view SBOM records.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                        Software Bills of Materials
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        View and manage generated SBOM records.
                    </p>
                </div>

                <button
                    onClick={fetchSboms}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50"
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Total SBOMs
                    </p>
                    <p className="text-2xl font-bold mt-2 text-gray-900 dark:text-white">
                        {sboms.length}
                    </p>
                </div>

                <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Assets with SBOMs
                    </p>
                    <p className="text-2xl font-bold mt-2 text-gray-900 dark:text-white">
                        {new Set(sboms.map((sbom) => sbom.assetId)).size}
                    </p>
                </div>

            </div>

            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search
                        size={18}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by asset, file, format or scan ID..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <select
                    value={selectedAsset}
                    onChange={(e) => setSelectedAsset(e.target.value)}
                    className="sm:w-64 px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                >
                    <option value="all">All Assets</option>
                    {assets.map((asset) => (
                        <option key={asset.id} value={asset.id.toString()}>
                            {asset.name}
                        </option>
                    ))}
                </select>
            </div>

            {error && (
                <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-sm">
                    {error}
                </div>
            )}

            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-500">
                        Loading SBOM records...
                    </div>
                ) : filteredSboms.length === 0 ? (
                    <div className="p-12 text-center">
                        <Package
                            size={36}
                            className="mx-auto text-gray-400 mb-3"
                        />
                        <p className="font-medium text-gray-700 dark:text-gray-300">
                            No SBOM records found.
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                            Generated SBOMs will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300">
                                <tr>
                                    <th className="px-5 py-4 font-medium">Asset</th>
                                    <th className="px-5 py-4 font-medium">File Name</th>
                                    <th className="px-5 py-4 font-medium">Format</th>
                                    <th className="px-5 py-4 font-medium">Scan ID</th>
                                    <th className="px-5 py-4 font-medium">Components</th>
                                    <th className="px-5 py-4 font-medium">Created At</th>
                                    <th className="px-5 py-4 font-medium">Status</th>
                                    <th className="px-5 py-4 font-medium text-right">Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                                {filteredSboms.map((sbom) => (
                                    <tr
                                        key={sbom.id}
                                        className="hover:bg-gray-50 dark:hover:bg-gray-800/40"
                                    >
                                        <td className="px-5 py-4 font-medium text-gray-900 dark:text-white">
                                            {getAssetName(sbom.assetId)}
                                        </td>

                                        <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                                            {sbom.fileName}
                                        </td>

                                        <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                                            {sbom.format}
                                        </td>

                                        <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                                            {sbom.scanRunId ?? "—"}
                                        </td>

                                        <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                                            {sbom.componentCount ?? "—"}
                                        </td>

                                        <td className="px-5 py-4 text-gray-600 dark:text-gray-300 whitespace-nowrap">
                                            {new Date(sbom.createdAt).toLocaleString()}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                                                Generated
                                            </span>
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => handleView(sbom)}
                                                    title="View SBOM"
                                                    className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                                                >
                                                    <Eye size={17} />
                                                </button>

                                                <button
                                                    onClick={() => handleDownload(sbom)}
                                                    title="Download SBOM"
                                                    className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                                                >
                                                    <Download size={17} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>


            {selectedSbom && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col border border-gray-200 dark:border-gray-800">

                        {/* Header */}
                        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-800">
                            <div>
                                <h2 className="font-semibold text-lg text-gray-900 dark:text-white">
                                    SBOM Details
                                </h2>
                                <p className="text-sm text-gray-500 mt-1">
                                    {selectedSbom.fileName}
                                </p>
                            </div>

                            <button
                                onClick={() => {
                                    setSelectedSbom(null);
                                    setShowRawSbom(false);
                                }}
                                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-5 overflow-auto space-y-6">

                            {contentLoading ? (
                                <p className="text-center py-10 text-gray-500">
                                    Loading SBOM content...
                                </p>
                            ) : parsedSbom ? (
                                <>

                                    {/* Summary Cards */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                                        <button
                                            type="button"
                                            onClick={() => setSelectedSbomSection("components")}
                                            aria-pressed={selectedSbomSection === "components"}
                                            className={`text-left border rounded-xl p-5 transition ${selectedSbomSection === "components"
                                                ? "bg-blue-50 dark:bg-blue-900/20 border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800"
                                                : "bg-blue-50/50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-900 hover:border-blue-400"
                                                }`}
                                        >
                                            <p className="text-sm text-blue-700 dark:text-blue-300">
                                                Components
                                            </p>
                                            <p className="text-3xl font-bold text-blue-800 dark:text-blue-200 mt-2">
                                                {Array.isArray(parsedSbom.components)
                                                    ? parsedSbom.components.length
                                                    : 0}
                                            </p>
                                            <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                                                Total dependencies / packages
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setSelectedSbomSection("vulnerabilities")}
                                            aria-pressed={selectedSbomSection === "vulnerabilities"}
                                            className={`text-left border rounded-xl p-5 transition ${selectedSbomSection === "vulnerabilities"
                                                ? "bg-red-50 dark:bg-red-900/20 border-red-500 ring-2 ring-red-200 dark:ring-red-800"
                                                : "bg-red-50/50 dark:bg-red-900/10 border-red-200 dark:border-red-900 hover:border-red-400"
                                                }`}
                                        >
                                            <p className="text-sm text-red-700 dark:text-red-300">
                                                Vulnerabilities
                                            </p>
                                            <p className="text-3xl font-bold text-red-700 dark:text-red-400 mt-2">
                                                {Array.isArray(parsedSbom.vulnerabilities)
                                                    ? parsedSbom.vulnerabilities.length
                                                    : 0}
                                            </p>
                                            <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                                Detected vulnerabilities
                                            </p>
                                        </button>

                                    </div>


                                    {/* Selected Details */}
                                    <div>
                                        {selectedSbomSection === "components" ? (
                                            <>
                                                <h3 className="font-semibold text-gray-900 dark:text-white mb-3">
                                                    Component Details
                                                </h3>

                                                {Array.isArray(parsedSbom.components) &&
                                                    parsedSbom.components.length > 0 ? (
                                                    <div className="space-y-3">
                                                        {parsedSbom.components.map(
                                                            (component: any, index: number) => (
                                                                <div
                                                                    key={component["bom-ref"] || `${component.name}-${index}`}
                                                                    className="border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-900/10 rounded-lg p-4"
                                                                >
                                                                    <p className="font-semibold text-blue-800 dark:text-blue-300">
                                                                        {component.name || `Component #${index + 1}`}
                                                                    </p>

                                                                    <div className="mt-2 space-y-1 text-sm text-gray-700 dark:text-gray-300">
                                                                        {component.version && (
                                                                            <p>
                                                                                <span className="font-medium">Version:</span>{" "}
                                                                                {component.version}
                                                                            </p>
                                                                        )}

                                                                        {component.type && (
                                                                            <p>
                                                                                <span className="font-medium">Type:</span>{" "}
                                                                                {component.type}
                                                                            </p>
                                                                        )}

                                                                        {component.purl && (
                                                                            <p className="break-all">
                                                                                <span className="font-medium">Package URL:</span>{" "}
                                                                                {component.purl}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-5 text-center">
                                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                                            No components found in this SBOM.
                                                        </p>
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <>
                                                <h3 className="font-semibold text-gray-900 dark:text-white mb-3">
                                                    Vulnerability Details
                                                </h3>

                                                {Array.isArray(parsedSbom.vulnerabilities) &&
                                                    parsedSbom.vulnerabilities.length > 0 ? (
                                                    <div className="space-y-3">
                                                        {parsedSbom.vulnerabilities.map(
                                                            (vulnerability: any, index: number) => (
                                                                <div
                                                                    key={vulnerability.id || index}
                                                                    className="border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-900/10 rounded-lg p-4"
                                                                >
                                                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                                                        <p className="font-semibold text-red-700 dark:text-red-400">
                                                                            {vulnerability.id || `Vulnerability #${index + 1}`}
                                                                        </p>

                                                                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                                                                            Vulnerability
                                                                        </span>
                                                                    </div>

                                                                    {vulnerability.description && (
                                                                        <p className="text-sm text-gray-700 dark:text-gray-300 mt-2">
                                                                            {vulnerability.description}
                                                                        </p>
                                                                    )}

                                                                    {vulnerability.source?.name && (
                                                                        <p className="text-xs text-gray-500 mt-2">
                                                                            Source: {vulnerability.source.name}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            )
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-5 text-center">
                                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                                            No vulnerabilities found in this SBOM.
                                                        </p>
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>

                                    {/* Raw JSON Toggle */}
                                    <div className="border-t border-gray-200 dark:border-gray-800 pt-5">
                                        <button
                                            onClick={() => setShowRawSbom(!showRawSbom)}
                                            className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium"
                                        >
                                            {showRawSbom ? "Hide Raw JSON" : "View Raw JSON"}
                                        </button>

                                        {showRawSbom && (
                                            <div className="mt-4 bg-gray-50 dark:bg-gray-950 p-4 rounded-lg max-h-[400px] overflow-auto text-gray-800 dark:text-gray-200">
                                                <JsonViewer data={parsedSbom} />
                                            </div>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <p className="text-center py-10 text-red-500">
                                    {sbomContent || "SBOM content could not be loaded."}
                                </p>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="p-4 border-t border-gray-200 dark:border-gray-800 flex justify-end">
                            <button
                                onClick={() => handleDownload(selectedSbom)}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm"
                            >
                                <Download size={16} />
                                Download JSON
                            </button>
                        </div>

                    </div>
                </div>
            )}

        </div>
    );
}


function JsonViewer({ data }: { data: any }) {
    const renderValue = (
        value: any,
        depth = 0,
        highlight = false
    ): ReactNode => {
        const indent = { paddingLeft: `${depth * 20}px` };

        if (value === null) {
            return <span className="text-gray-500">null</span>;
        }

        if (typeof value === "string") {
            return <span className="text-green-600 dark:text-green-400">
                {JSON.stringify(value)}
            </span>;
        }

        if (typeof value === "number" || typeof value === "boolean") {
            return <span className="text-blue-600 dark:text-blue-400">
                {String(value)}
            </span>;
        }

        if (Array.isArray(value)) {
            return (
                <div>
                    <div>[</div>
                    {value.map((item, index) => (
                        <div
                            key={index}
                            style={indent}
                            className={highlight
                                ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded"
                                : ""}
                        >
                            {renderValue(item, depth + 1, highlight)}
                            {index < value.length - 1 ? "," : ""}
                        </div>
                    ))}
                    <div>]</div>
                </div>
            );
        }

        if (typeof value === "object") {
            const entries = Object.entries(value);

            return (
                <div>
                    <div>{"{"}</div>

                    {entries.map(([key, child], index) => {
                        const isVulnerability =
                            highlight || key === "vulnerabilities";

                        return (
                            <div
                                key={key}
                                style={indent}
                                className={isVulnerability
                                    ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded px-1"
                                    : ""}
                            >
                                <span className="text-purple-600 dark:text-purple-400">
                                    {JSON.stringify(key)}
                                </span>
                                <span>: </span>

                                {renderValue(
                                    child,
                                    depth + 1,
                                    isVulnerability
                                )}

                                {index < entries.length - 1 ? "," : ""}
                            </div>
                        );
                    })}

                    <div>{"}"}</div>
                </div>
            );
        }

        return null;
    };

    return (
        <div className="text-xs sm:text-sm font-mono whitespace-pre-wrap break-words">
            {renderValue(data)}
        </div>
    );
}

