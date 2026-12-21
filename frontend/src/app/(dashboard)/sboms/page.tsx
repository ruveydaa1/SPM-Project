"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
    AlertTriangle,
    Code2,
    Download,
    Eye,
    Loader2,
    Package,
    PackageSearch,
    Plus,
    ShieldOff,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import {
    Badge,
    Card,
    EmptyState,
    Field,
    Modal,
    PageContainer,
    PageHeader,
    SearchInput,
    buttonCls,
    inputCls,
    table,
} from "@/components/ui";

const API_URL = "http://localhost:5245";

type Asset = { id: number; name: string };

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
    const { hasPermission, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    const canViewSboms = hasPermission("sboms.view");
    const canGenerateSbom = hasPermission("scans.start");

    const [assets, setAssets] = useState<Asset[]>([]);
    const [sboms, setSboms] = useState<Sbom[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");

    const [isGenerateOpen, setIsGenerateOpen] = useState(false);
    const [generateAssetId, setGenerateAssetId] = useState("");
    const [generating, setGenerating] = useState(false);
    const [generateError, setGenerateError] = useState("");

    const [selectedSbom, setSelectedSbom] = useState<Sbom | null>(null);
    const [parsedSbom, setParsedSbom] = useState<any>(null);
    const [sbomContent, setSbomContent] = useState("");
    const [contentLoading, setContentLoading] = useState(false);
    const [showRawSbom, setShowRawSbom] = useState(false);
    const [selectedSbomSection, setSelectedSbomSection] =
        useState<"components" | "vulnerabilities">("components");
    const [onlyVulnerable, setOnlyVulnerable] = useState(false);

    const getToken = () => localStorage.getItem("token");

    const fetchSboms = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const token = getToken();
            if (!token) throw new Error("Authentication token not found.");

            const assetRes = await fetch(`${API_URL}/api/assets`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!assetRes.ok) throw new Error("Failed to load assets.");

            const assetData: Asset[] = await assetRes.json();
            setAssets(assetData);

            const results = await Promise.all(
                assetData.map(async (asset) => {
                    const res = await fetch(`${API_URL}/api/sboms/asset/${asset.id}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    });
                    if (!res.ok) {
                        if (res.status === 403) return [];
                        throw new Error(`Failed to load SBOM records for asset ${asset.name}.`);
                    }
                    const records: Sbom[] = await res.json();

                    return Promise.all(
                        records.map(async (record) => {
                            try {
                                const contentRes = await fetch(`${API_URL}/api/sboms/${record.id}/content`, {
                                    headers: { Authorization: `Bearer ${token}` },
                                });
                                if (!contentRes.ok) return { ...record, componentCount: null };
                                const content = await contentRes.json();
                                return {
                                    ...record,
                                    componentCount: Array.isArray(content.components)
                                        ? content.components.length
                                        : 0,
                                };
                            } catch {
                                return { ...record, componentCount: null };
                            }
                        })
                    );
                })
            );

            setSboms(
                results
                    .flat()
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            );
        } catch (err) {
            setError(err instanceof Error ? err.message : "An unexpected error occurred.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (authLoading) return;
        if (!canViewSboms) {
            setLoading(false);
            return;
        }
        void fetchSboms();
    }, [authLoading, canViewSboms, fetchSboms]);

    const filteredSboms = useMemo(() => {
        const q = search.toLowerCase();
        return sboms.filter((sbom) => {
            const asset = assets.find((a) => a.id === sbom.assetId);
            return (
                sbom.fileName.toLowerCase().includes(q) ||
                sbom.format.toLowerCase().includes(q) ||
                sbom.assetId.toString().includes(q) ||
                (asset?.name.toLowerCase().includes(q) ?? false) ||
                (sbom.scanRunId?.toString().includes(q) ?? false)
            );
        });
    }, [sboms, assets, search]);

    const vulnCountByRef = useMemo(() => {
        const counts = new Map<string, number>();
        if (!Array.isArray(parsedSbom?.vulnerabilities)) return counts;

        for (const vuln of parsedSbom.vulnerabilities) {
            if (!Array.isArray(vuln?.affects)) continue;
            const seen = new Set<string>();
            for (const affect of vuln.affects) {
                const ref = affect?.ref;
                if (typeof ref === "string" && ref && !seen.has(ref)) {
                    seen.add(ref);
                    counts.set(ref, (counts.get(ref) ?? 0) + 1);
                }
            }
        }
        return counts;
    }, [parsedSbom]);

    const getComponentVulnCount = (c: any) =>
        (typeof c?.["bom-ref"] === "string" && vulnCountByRef.get(c["bom-ref"])) ||
        (typeof c?.purl === "string" && vulnCountByRef.get(c.purl)) ||
        0;

    const allComponents: any[] = Array.isArray(parsedSbom?.components) ? parsedSbom.components : [];
    const vulnComponentCount = allComponents.filter((c) => getComponentVulnCount(c) > 0).length;
    const visibleComponents = onlyVulnerable
        ? allComponents.filter((c) => getComponentVulnCount(c) > 0)
        : allComponents;

    const openGenerateModal = () => {
        setGenerateError("");
        setGenerateAssetId(assets[0]?.id ? String(assets[0].id) : "");
        setIsGenerateOpen(true);
    };

    const closeGenerateModal = () => {
        if (generating) return;
        setIsGenerateOpen(false);
        setGenerateError("");
    };

    const handleGenerateSbom = async (e: React.FormEvent) => {
        e.preventDefault();
        setGenerateError("");
        const assetId = Number(generateAssetId);
        if (!assetId) {
            setGenerateError("Please select an asset.");
            return;
        }

        try {
            setGenerating(true);
            const token = getToken();
            if (!token) {
                setGenerateError("Session information not found.");
                return;
            }

            const res = await fetch(`${API_URL}/api/sboms/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ assetId }),
            });
            const data = await res.json().catch(() => null);

            if (!res.ok) {
                const msg = data?.message || data?.Message || "Failed to queue SBOM generation.";
                setGenerateError(msg);
                showToast(msg, "error");
                return;
            }

            setIsGenerateOpen(false);
            showToast(data?.message || data?.Message || "SBOM generation request successfully queued.", "success");
            void fetchSboms();
        } catch (err) {
            const msg = err instanceof Error ? err.message : "An error occurred while generating SBOM.";
            setGenerateError(msg);
            showToast(msg, "error");
        } finally {
            setGenerating(false);
        }
    };

    const handleView = async (sbom: Sbom) => {
        setSelectedSbom(sbom);
        setSbomContent("");
        setParsedSbom(null);
        setShowRawSbom(false);
        setSelectedSbomSection("components");
        setOnlyVulnerable(false);
        setContentLoading(true);

        try {
            const res = await fetch(`${API_URL}/api/sboms/${sbom.id}/content`, {
                headers: { Authorization: `Bearer ${getToken()}` },
            });
            if (!res.ok) throw new Error("Failed to load SBOM content.");
            const content = await res.json();
            setParsedSbom(content);
            setSbomContent(JSON.stringify(content, null, 2));
        } catch (err) {
            setSbomContent(err instanceof Error ? err.message : "Failed to load SBOM content.");
        } finally {
            setContentLoading(false);
        }
    };

    const handleDownload = async (sbom: Sbom) => {
        try {
            const res = await fetch(`${API_URL}/api/sboms/${sbom.id}/download`, {
                headers: { Authorization: `Bearer ${getToken()}` },
            });
            if (!res.ok) throw new Error("Failed to download SBOM.");

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = sbom.fileName;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Failed to download SBOM.", "error");
        }
    };

    const getAssetName = (assetId: number) =>
        assets.find((a) => a.id === assetId)?.name ?? `Asset #${assetId}`;

    if (authLoading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            </PageContainer>
        );
    }

    if (!canViewSboms) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldOff}
                        title="Access denied"
                        text="You do not have permission to view SBOM records."
                    />
                </Card>
            </PageContainer>
        );
    }

    return (
        <PageContainer>
            <PageHeader
                title="Software Bills of Materials"
                description="View, download and generate SBOM records across your assets."
                actions={
                    canGenerateSbom ? (
                        <button
                            type="button"
                            onClick={openGenerateModal}
                            disabled={assets.length === 0}
                            className={buttonCls("primary")}
                        >
                            <Plus size={16} />
                            Generate SBOM
                        </button>
                    ) : undefined
                }
            />

            <div className="mb-5">
                <Card className="flex w-full items-center justify-between p-5 sm:w-72">
                    <div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total SBOMs</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">{sboms.length}</p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-500/25">
                        <PackageSearch size={20} />
                    </span>
                </Card>
            </div>

            <div className="mb-4">
                <SearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Search by asset, file or format ..."
                    className="max-w-md"
                />
            </div>

            {error && (
                <div role="alert" className="mb-4 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    <AlertTriangle size={16} className="shrink-0" />
                    <p>{error}</p>
                </div>
            )}

            <Card className="overflow-hidden">
                {loading ? (
                    <div className="flex justify-center py-14">
                        <Loader2 size={22} className="animate-spin text-zinc-400" />
                    </div>
                ) : filteredSboms.length === 0 ? (
                    <EmptyState
                        icon={PackageSearch}
                        title={search ? "No matching SBOM records" : "No SBOM records yet"}
                        text={search ? "Try adjusting your search term." : "Generated SBOMs will appear here."}
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={table.th}>Asset</th>
                                    <th className={table.th}>File name</th>
                                    <th className={table.th}>Format</th>
                                    <th className={table.th}>Scan ID</th>
                                    <th className={table.th}>Components</th>
                                    <th className={table.th}>Created</th>
                                    <th className={table.th}>Status</th>
                                    <th className={`${table.th} text-right`}>Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {filteredSboms.map((sbom) => (
                                    <tr key={sbom.id} className={table.row}>
                                        <td className={`${table.td} font-medium text-zinc-900 dark:text-zinc-100`}>{getAssetName(sbom.assetId)}</td>
                                        <td className={`${table.td} max-w-[240px] truncate font-mono text-xs`}>{sbom.fileName}</td>
                                        <td className={table.td}><Badge tone="neutral">{sbom.format}</Badge></td>
                                        <td className={`${table.td} tabular-nums`}>{sbom.scanRunId ? `#${sbom.scanRunId}` : "—"}</td>
                                        <td className={`${table.td} tabular-nums`}>{sbom.componentCount ?? "—"}</td>
                                        <td className={`${table.td} whitespace-nowrap tabular-nums`}>{new Date(sbom.createdAt).toLocaleString()}</td>
                                        <td className={table.td}><Badge dot tone="success">Generated</Badge></td>
                                        <td className={`${table.td} text-right`}>
                                            <div className="flex justify-end gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleView(sbom)}
                                                    title="View SBOM"
                                                    aria-label="View SBOM"
                                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-indigo-600 transition-colors hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400 dark:hover:bg-indigo-500/15"
                                                >
                                                    <Eye size={18} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownload(sbom)}
                                                    title="Download SBOM"
                                                    aria-label="Download SBOM"
                                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                                                >
                                                    <Download size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                Showing {filteredSboms.length} of {sboms.length} SBOM records
            </p>

            {isGenerateOpen && (
                <Modal
                    size="sm"
                    title="Generate SBOM"
                    description="Select an asset to queue a new SBOM generation job."
                    onClose={closeGenerateModal}
                    footer={
                        <>
                            <button type="button" onClick={closeGenerateModal} disabled={generating} className={buttonCls("secondary")}>
                                Cancel
                            </button>
                            <button type="submit" form="generate-sbom-form" disabled={generating} className={buttonCls("primary")}>
                                {generating ? <><Loader2 size={15} className="animate-spin" />Queueing...</> : "Generate SBOM"}
                            </button>
                        </>
                    }
                >
                    <form id="generate-sbom-form" onSubmit={handleGenerateSbom} className="space-y-4">
                        {generateError && (
                            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                                {generateError}
                            </div>
                        )}
                        <Field label="Asset" htmlFor="generateSbomAsset">
                            <select
                                id="generateSbomAsset"
                                value={generateAssetId}
                                onChange={(e) => setGenerateAssetId(e.target.value)}
                                required
                                className={inputCls}
                            >
                                <option value="">Select an asset</option>
                                {assets.map((asset) => (
                                    <option key={asset.id} value={asset.id.toString()}>{asset.name}</option>
                                ))}
                            </select>
                        </Field>
                    </form>
                </Modal>
            )}

            {selectedSbom && (
                <Modal
                    size="xl"
                    title="SBOM details"
                    description={selectedSbom.fileName}
                    onClose={() => { setSelectedSbom(null); setShowRawSbom(false); }}
                    footer={
                        <button type="button" onClick={() => handleDownload(selectedSbom)} className={buttonCls("primary")}>
                            <Download size={15} />
                            Download JSON
                        </button>
                    }
                >
                    <div className="space-y-5">
                        {contentLoading ? (
                            <div className="flex justify-center py-12">
                                <Loader2 size={22} className="animate-spin text-zinc-400" />
                            </div>
                        ) : parsedSbom ? (
                            <>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedSbomSection("components")}
                                        aria-pressed={selectedSbomSection === "components"}
                                        className={`rounded-xl border p-4 text-left transition-all ${selectedSbomSection === "components"
                                            ? "border-indigo-400 bg-indigo-50/70 ring-1 ring-indigo-300 dark:border-indigo-500/50 dark:bg-indigo-500/15 dark:ring-indigo-500/30"
                                            : "border-zinc-200 bg-zinc-50/50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
                                            }`}
                                    >
                                        <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Components</p>
                                        <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">{allComponents.length}</p>
                                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Total dependencies / packages</p>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setSelectedSbomSection("vulnerabilities")}
                                        aria-pressed={selectedSbomSection === "vulnerabilities"}
                                        className={`rounded-xl border p-4 text-left transition-all ${selectedSbomSection === "vulnerabilities"
                                            ? "border-red-400 bg-red-50/70 ring-1 ring-red-300 dark:border-red-500/50 dark:bg-red-500/15 dark:ring-red-500/30"
                                            : "border-zinc-200 bg-zinc-50/50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
                                            }`}
                                    >
                                        <p className="text-xs font-medium text-red-600 dark:text-red-400">Vulnerabilities</p>
                                        <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                            {Array.isArray(parsedSbom.vulnerabilities) ? parsedSbom.vulnerabilities.length : 0}
                                        </p>
                                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Detected vulnerabilities</p>
                                    </button>
                                </div>

                                <div className="max-h-[42vh] space-y-2.5 overflow-y-auto pr-1">
                                    {selectedSbomSection === "components" ? (
                                        <>
                                            {allComponents.length > 0 && (
                                                <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                                                    <div className="flex items-center gap-2 text-xs">
                                                        <span className="font-medium text-zinc-900 dark:text-zinc-100">Only vulnerable</span>
                                                        <Badge tone={vulnComponentCount > 0 ? "danger" : "neutral"}>{vulnComponentCount}</Badge>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        role="switch"
                                                        aria-checked={onlyVulnerable}
                                                        aria-label="Show only vulnerable components"
                                                        onClick={() => setOnlyVulnerable((v) => !v)}
                                                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${onlyVulnerable ? "bg-red-500" : "bg-zinc-300 dark:bg-zinc-700"}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${onlyVulnerable ? "translate-x-[18px]" : "translate-x-1"}`} />
                                                    </button>
                                                </div>
                                            )}

                                            {visibleComponents.length > 0 ? (
                                                visibleComponents.map((component, index) => {
                                                    const vulnCount = getComponentVulnCount(component);
                                                    const isVulnerable = vulnCount > 0;
                                                    return (
                                                        <div
                                                            key={component["bom-ref"] || `${component.name}-${index}`}
                                                            className={`rounded-xl border p-3.5 transition-colors ${isVulnerable
                                                                ? "border-red-300/80 bg-red-50/60 dark:border-red-500/35 dark:bg-red-500/10"
                                                                : "border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-900/60"
                                                                }`}
                                                        >
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <p className={`text-sm font-semibold ${isVulnerable ? "text-red-700 dark:text-red-400" : "text-zinc-900 dark:text-zinc-100"}`}>
                                                                    {component.name || `Component #${index + 1}`}
                                                                </p>
                                                                {isVulnerable && (
                                                                    <Badge tone="danger">
                                                                        {vulnCount} {vulnCount === 1 ? "vulnerability" : "vulnerabilities"}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            <div className="mt-1.5 space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                                                                {component.version && <p><span className="font-medium text-zinc-700 dark:text-zinc-300">Version:</span> {component.version}</p>}
                                                                {component.type && <p><span className="font-medium text-zinc-700 dark:text-zinc-300">Type:</span> {component.type}</p>}
                                                                {component.purl && <p className="break-all font-mono text-[11px]"><span className="font-sans font-medium text-zinc-700 dark:text-zinc-300">Package URL:</span> {component.purl}</p>}
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            ) : (
                                                <EmptyState
                                                    icon={Package}
                                                    title={onlyVulnerable ? "No vulnerable components" : "No components found"}
                                                    text={onlyVulnerable ? "None of the components matched reported vulnerabilities." : "This SBOM does not list any components."}
                                                />
                                            )}
                                        </>
                                    ) : Array.isArray(parsedSbom.vulnerabilities) && parsedSbom.vulnerabilities.length > 0 ? (
                                        parsedSbom.vulnerabilities.map((v: any, index: number) => (
                                            <div key={v.id || index} className="rounded-xl border border-red-200/80 bg-red-50/50 p-3.5 dark:border-red-500/25 dark:bg-red-500/10">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <p className="text-sm font-semibold text-red-700 dark:text-red-400">{v.id || `Vulnerability #${index + 1}`}</p>
                                                    <Badge tone="danger">Vulnerability</Badge>
                                                </div>
                                                {v.description && <p className="mt-1.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">{v.description}</p>}
                                                {v.source?.name && <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">Source: {v.source.name}</p>}
                                            </div>
                                        ))
                                    ) : (
                                        <EmptyState
                                            icon={AlertTriangle}
                                            title="No vulnerabilities found"
                                            text="No vulnerabilities were reported in this SBOM."
                                        />
                                    )}
                                </div>

                                <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
                                    <button type="button" onClick={() => setShowRawSbom((v) => !v)} className={buttonCls("secondary")}>
                                        <Code2 size={15} />
                                        {showRawSbom ? "Hide Raw JSON" : "View Raw JSON"}
                                    </button>
                                    {showRawSbom && (
                                        <div className="mt-3 max-h-[360px] overflow-auto rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                                            <JsonViewer data={parsedSbom} />
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : (
                            <p className="py-10 text-center text-sm text-red-500">
                                {sbomContent || "SBOM content could not be loaded."}
                            </p>
                        )}
                    </div>
                </Modal>
            )}
        </PageContainer>
    );
}

function JsonViewer({ data }: { data: any }) {
    const renderValue = (value: any, depth = 0, highlight = false): ReactNode => {
        const indent = { paddingLeft: `${depth * 18}px` };
        if (value === null) return <span className="text-zinc-500">null</span>;
        if (typeof value === "string") return <span className="text-emerald-600 dark:text-emerald-400">{JSON.stringify(value)}</span>;
        if (typeof value === "number" || typeof value === "boolean") return <span className="text-sky-600 dark:text-sky-400">{String(value)}</span>;
        if (Array.isArray(value)) {
            return (
                <div>
                    <div>[</div>
                    {value.map((item, i) => (
                        <div key={i} style={indent} className={highlight ? "rounded bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" : ""}>
                            {renderValue(item, depth + 1, highlight)}{i < value.length - 1 ? "," : ""}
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
                    {entries.map(([key, child], i) => {
                        const isVuln = highlight || key === "vulnerabilities";
                        return (
                            <div key={key} style={indent} className={isVuln ? "rounded bg-red-50 px-1 text-red-700 dark:bg-red-950/40 dark:text-red-300" : ""}>
                                <span className="text-violet-600 dark:text-violet-400">{JSON.stringify(key)}</span>
                                <span>: </span>
                                {renderValue(child, depth + 1, isVuln)}{i < entries.length - 1 ? "," : ""}
                            </div>
                        );
                    })}
                    <div>{"}"}</div>
                </div>
            );
        }
        return null;
    };

    return <div className="whitespace-pre-wrap break-words font-mono text-xs sm:text-sm">{renderValue(data)}</div>;
}