"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { PageContainer, PageHeader, buttonCls } from "@/components/ui";

import {
    Asset,
    ScanResult,
    Finding,
    ScanRun,
} from "./types";

type Organization = {
    id: number;
    name: string;
    isActive: boolean;
};

import AssetTable from "./components/AssetTable";
import AssetFormModal from "./components/AssetFormModal";
import DeleteAssetModal from "./components/DeleteAssetModal";

export default function AssetsPage() {
    const {
        user,
        hasPermission,
        isLoading: authLoading,
    } = useAuth();

    const canManageAssets =
        user?.roles?.some((role) =>
            ["SuperAdmin", "Admin", "Developer"].includes(role)
        ) ?? false;

    const canDeleteAssets =
        user?.roles?.some((role) =>
            ["SuperAdmin", "Admin"].includes(role)
        ) ?? false;

    const [assets, setAssets] = useState<Asset[]>([]);
    const [search, setSearch] = useState("");

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingAsset, setEditingAsset] =
        useState<Asset | null>(null);
    const [deletingAsset, setDeletingAsset] =
        useState<Asset | null>(null);
    const [selectedAsset, setSelectedAsset] =
        useState<Asset | null>(null);

    const isSuperAdmin =
        user?.roles?.includes("SuperAdmin") ?? false;

    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [selectedOrganizationId, setSelectedOrganizationId] = useState("");

    const [name, setName] = useState("");
    const [type, setType] = useState("");
    const [url, setUrl] = useState("");
    const [description, setDescription] = useState("");
    const [isActive, setIsActive] = useState(true);

    const [selectedScanner, setSelectedScanner] =
        useState("Semgrep");

    const [isScanning, setIsScanning] = useState(false);
    const [scanResult, setScanResult] =
        useState<ScanResult | null>(null);
    const [scanError, setScanError] = useState("");

    const fetchAssets = async () => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                console.error("Authentication token not found.");
                return;
            }

            const response = await fetch(
                "http://localhost:5245/api/assets",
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
                console.error("Assets API error:", {
                    status: response.status,
                    statusText: response.statusText,
                    response: data,
                });

                return;
            }

            if (!Array.isArray(data)) {
                console.error("Unexpected assets API response:", {
                    status: response.status,
                    response: data,
                });

                return;
            }

            setAssets(data);
        } catch (error) {
            console.error("Assets connection error:", error);
        }
    };

    const fetchOrganizations = async () => {
        try {
            const token = localStorage.getItem("token");

            if (!token || !isSuperAdmin) return;

            const response = await fetch(
                "http://localhost:5245/api/organizations",
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                console.error("Organizations could not be loaded.");
                return;
            }

            const data: Organization[] = await response.json();

            setOrganizations(data.filter((org) => org.isActive));
        } catch (error) {
            console.error("Organizations connection error:", error);
        }
    };

    useEffect(() => {
        if (authLoading) return;

        if (user) {
            void fetchAssets();

            if (isSuperAdmin) {
                void fetchOrganizations();
            }
        }
    }, [user, authLoading, isSuperAdmin]);

    const handleSaveAsset = async (
        e: React.FormEvent
    ) => {
        e.preventDefault();

        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return;
            }

            if (editingAsset) {
                const response = await fetch(
                    `http://localhost:5245/api/assets/${editingAsset.id}`,
                    {
                        method: "PUT",
                        headers: {
                            "Content-Type":
                                "application/json",
                            Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({
                            name,
                            type,
                            url,
                            description,
                            organizationId: isSuperAdmin
                                ? Number(selectedOrganizationId)
                                : null,
                            isActive,
                        }),
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    console.error(
                        "Asset could not be updated:",
                        data
                    );

                    return;
                }

                await fetchAssets();
                closeAssetModal();

                return;
            }

            const response = await fetch(
                "http://localhost:5245/api/assets",
                {
                    method: "POST",
                    headers: {
                        "Content-Type":
                            "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        name,
                        type,
                        url,
                        description,
                        organizationId: isSuperAdmin
                            ? Number(selectedOrganizationId)
                            : null,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                console.error(
                    "Asset could not be created:",
                    data
                );

                return;
            }

            await fetchAssets();
            closeAssetModal();
        } catch (error) {
            console.error(
                "Error saving asset:",
                error
            );
        }
    };

    const handleEditAsset = (asset: Asset) => {
        setEditingAsset(asset);

        setName(asset.name);
        setType(asset.type);
        setUrl(asset.url);
        setDescription(asset.description);
        setIsActive(asset.isActive);

        setIsModalOpen(true);
    };

    const handleDeleteAsset = async () => {
        if (!deletingAsset) {
            return;
        }

        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${deletingAsset.id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                console.error(
                    "Asset could not be deleted:",
                    data
                );

                return;
            }

            await fetchAssets();
            setDeletingAsset(null);
        } catch (error) {
            console.error(
                "Error deleting asset:",
                error
            );
        }
    };

    const closeAssetModal = () => {
        setIsModalOpen(false);
        setEditingAsset(null);
        setSelectedOrganizationId("");
        setName("");
        setType("");
        setUrl("");
        setDescription("");
        setIsActive(true);
    };

    const openAddModal = () => {
        setEditingAsset(null);
        setSelectedOrganizationId("");
        setName("");
        setType("");
        setUrl("");
        setDescription("");
        setIsActive(true);

        setIsModalOpen(true);
    };

    const openDetailsModal = (asset: Asset) => {
        setSelectedAsset(asset);
        setSelectedScanner("Semgrep");

        setScanResult(null);
        setScanError("");
        setIsScanning(false);
    };

    const closeDetailsModal = () => {
        setSelectedAsset(null);
        setScanResult(null);
        setScanError("");
        setIsScanning(false);
    };

    const fetchScanRuns = async (
        assetId: number
    ): Promise<ScanRun[] | null> => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return null;
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${assetId}/scan-runs`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                console.error(
                    "Scan history could not be loaded:",
                    response.status
                );

                return null;
            }

            const scanRuns: ScanRun[] =
                await response.json();

            return scanRuns;
        } catch (error) {
            console.error(
                "Error loading scan history:",
                error
            );

            return null;
        }
    };

    const fetchFindings = async (
        assetId: number
    ): Promise<Finding[] | null> => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return null;
            }

            const response = await fetch(
                `http://localhost:5245/api/findings/asset/${assetId}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                console.error(
                    "Findings could not be loaded:",
                    response.status
                );

                return null;
            }

            const findings: Finding[] =
                await response.json();

            return findings;
        } catch (error) {
            console.error(
                "Error loading findings:",
                error
            );

            return null;
        }
    };

    const handleScan = async () => {
        if (!selectedAsset) {
            return;
        }

        if (!selectedAsset.url?.trim()) {
            setScanError(
                "This asset does not have a repository URL configured."
            );

            return;
        }

        try {
            setIsScanning(true);
            setScanResult(null);
            setScanError("");

            const token = localStorage.getItem("token");

            if (!token) {
                setScanError(
                    "Authentication token not found."
                );

                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${selectedAsset.id}/scan`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        scanner: selectedScanner,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setScanError(
                    data?.error ||
                    data?.message ||
                    "Scan could not be completed."
                );

                return;
            }

            const scanRunId = data.scanRunId;

            if (!scanRunId) {
                setScanError(
                    "Scan started, but no scan run ID was returned."
                );

                return;
            }

            const timeout = 10 * 60 * 1000;
            const startTime = Date.now();
            const delay = 1000;

            let completedScan: ScanRun | null = null;

            while (Date.now() - startTime < timeout) {
                const scanRuns =
                    await fetchScanRuns(
                        selectedAsset.id
                    );

                if (scanRuns !== null) {
                    const currentScan =
                        scanRuns.find(
                            (scan) =>
                                scan.id === scanRunId
                        );

                    if (currentScan) {
                        const status =
                            currentScan.status.toLowerCase();

                        if (status === "completed") {
                            completedScan =
                                currentScan;

                            break;
                        }

                        if (status === "failed") {
                            setScanError(
                                currentScan.error ||
                                "Scan failed."
                            );

                            return;
                        }
                    }
                }

                await new Promise(
                    (resolve) =>
                        setTimeout(
                            resolve,
                            delay
                        )
                );
            }

            if (!completedScan) {
                throw new Error(
                    "Scan did not complete within 10 minutes."
                );
            }

            const findings =
                await fetchFindings(
                    selectedAsset.id
                );

            if (findings === null) {
                throw new Error(
                    "Scan completed, but findings could not be retrieved."
                );
            }

            const scanFindings =
                findings.filter(
                    (finding) =>
                        finding.scanRunId ===
                        scanRunId
                );

            setScanResult({
                success: true,
                scanner:
                    completedScan.scanner ||
                    selectedScanner,
                source:
                    completedScan.source ||
                    selectedAsset.url,
                scanTime:
                    completedScan.completedAt ||
                    completedScan.startedAt,
                findings: scanFindings,
                error: "",
            });
        } catch (error) {
            console.error(
                "Scan error:",
                error
            );

            setScanError(
                error instanceof Error
                    ? error.message
                    : "Scan service could not be reached. Please make sure the backend is running."
            );
        } finally {
            setIsScanning(false);
        }
    };

    const activeCount = assets.filter((a) => a.isActive).length;
    const inactiveCount = assets.length - activeCount;

    return (
        <PageContainer>
            <PageHeader
                title="Assets"
                description="Repositories and systems you scan for vulnerabilities."
                actions={
                    canManageAssets ? (
                        <button
                            type="button"
                            onClick={openAddModal}
                            className={buttonCls("primary")}
                        >
                            <Plus size={16} />
                            Add asset
                        </button>
                    ) : undefined
                }
            />

            {/* Summary strip */}
            <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400">Total</span>
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {assets.length}
                    </span>
                </div>
                <span className="hidden h-4 w-px bg-zinc-200 dark:bg-zinc-800 sm:inline" />
                <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="text-zinc-500 dark:text-zinc-400">Active</span>
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {activeCount}
                    </span>
                </div>
                <span className="hidden h-4 w-px bg-zinc-200 dark:bg-zinc-800 sm:inline" />
                <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-zinc-400" />
                    <span className="text-zinc-500 dark:text-zinc-400">Inactive</span>
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {inactiveCount}
                    </span>
                </div>
            </div>

            <AssetTable
                assets={assets}
                search={search}
                onSearchChange={setSearch}
                onAdd={openAddModal}
                onEdit={handleEditAsset}
                onDelete={setDeletingAsset}
                canManageAssets={canManageAssets}
                canDeleteAssets={canDeleteAssets}
            />

            <AssetFormModal
                isOpen={isModalOpen}
                editingAsset={editingAsset}
                name={name}
                type={type}
                url={url}
                description={description}
                isSuperAdmin={isSuperAdmin}
                organizations={organizations}
                selectedOrganizationId={selectedOrganizationId}
                onOrganizationChange={setSelectedOrganizationId}
                isActive={isActive}
                onNameChange={setName}
                onTypeChange={setType}
                onUrlChange={setUrl}
                onDescriptionChange={
                    setDescription
                }
                onIsActiveChange={
                    setIsActive
                }
                onSubmit={handleSaveAsset}
                onClose={closeAssetModal}
            />

            <DeleteAssetModal
                asset={deletingAsset}
                onCancel={() =>
                    setDeletingAsset(null)
                }
                onConfirm={handleDeleteAsset}
            />
        </PageContainer>
    );
}