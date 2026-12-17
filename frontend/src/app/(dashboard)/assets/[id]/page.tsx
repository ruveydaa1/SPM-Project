"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useScanProgress } from "@/hooks/useScanProgress";

import {
    Asset,
    Finding,
    ScanRun,
    ScanResult,
    User,
} from "../types";

type ScheduledScan = {
    id: number;
    assetId: number;
    scanner: string;
    status: string;
    scheduledAt: string;
    createdAt: string;
    startedAt: string | null;
    completedAt: string | null;
    scanRunId: number | null;
    error: string;
    scheduledByUser: string | null;
};

type Sbom = {
    id: number;
    assetId: number;
    scanRunId: number | null;
    format: string;
    fileName: string;
    createdAt: string;
};

type SbomComponent = {
    "bom-ref"?: string;
    name: string;
    version?: string;
    purl?: string;
};

type SbomVulnerability = {
    id: string;
    source?: {
        name?: string;
        url?: string;
    };
    ratings?: {
        severity?: string;
        score?: number;
        method?: string;
    }[];
    description?: string;
    affects?: {
        ref: string;
        versions?: {
            version?: string;
            status?: string;
        }[];
    }[];
    recommendation?: string;
};

type ParsedSbom = {
    components: SbomComponent[];
    vulnerabilities: SbomVulnerability[];
};

export default function AssetDetailsPage() {
    const {
        user,
        hasPermission,
        isLoading: authLoading,
    } = useAuth();

    const canViewAssets = hasPermission("assets.view");
    const canAssignAssets =
        hasPermission("assets.assign") &&
        hasPermission("users.view");

    const canStartScans = hasPermission("scans.start");
    const canViewSboms = hasPermission("sboms.view");
    const canViewScheduledScans = hasPermission("scheduledscans.view");
    const canManageScheduledScans = hasPermission("scheduledscans.manage");
    const params = useParams();
    const router = useRouter();

    const assetId = Number(params.id);

    const [asset, setAsset] = useState<Asset | null>(null);

    const [users, setUsers] = useState<User[]>([]);
    const [selectedUserId, setSelectedUserId] = useState("");

    const [isLoadingUsers, setIsLoadingUsers] = useState(false);
    const [isAssigning, setIsAssigning] = useState(false);

    const [assignmentMessage, setAssignmentMessage] = useState("");
    const [assignmentError, setAssignmentError] = useState("");

    const [scheduledScans, setScheduledScans] =
        useState<ScheduledScan[]>([]);

    const [selectedScanner, setSelectedScanner] =
        useState("Semgrep");

    const [scanners, setScanners] = useState<string[]>([]);

    const [isLoadingScanners, setIsLoadingScanners] =
        useState(true);

    const [scannerError, setScannerError] = useState("");

    const [sboms, setSboms] = useState<Sbom[]>([]);
    const [isLoadingSboms, setIsLoadingSboms] = useState(true);
    const [sbomError, setSbomError] = useState("");
    const [isGeneratingSbom, setIsGeneratingSbom] = useState(false);
    const [sbomGenerationMessage, setSbomGenerationMessage] = useState("");
    const [sbomGenerationError, setSbomGenerationError] = useState("");

    const [selectedSbom, setSelectedSbom] = useState<Sbom | null>(null);
    const [sbomContent, setSbomContent] = useState("");
    const [isLoadingSbomContent, setIsLoadingSbomContent] = useState(false);

    const [parsedSbom, setParsedSbom] = useState<ParsedSbom | null>(null);
    const [showRawSbom, setShowRawSbom] = useState(false);

    const [isLoading, setIsLoading] = useState(true);
    const [isScanning, setIsScanning] = useState(false);

    const [scanRunId, setScanRunId] =
        useState<number | null>(null);

    const [scanResult, setScanResult] =
        useState<ScanResult | null>(null);

    const [scanError, setScanError] = useState("");

    const [isScheduleModalOpen, setIsScheduleModalOpen] =
        useState(false);

    const [scheduledAt, setScheduledAt] = useState("");

    const [isScheduling, setIsScheduling] = useState(false);

    const [scheduleMessage, setScheduleMessage] = useState("");

    const [scheduleError, setScheduleError] = useState("");

    const scanProgress =
        useScanProgress(assetId, scanRunId);

    const fetchAsset = async () => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${assetId}`,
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
                    "Asset alınamadı:",
                    response.status
                );

                return;
            }

            const data: Asset = await response.json();

            setAsset(data);
            setSelectedUserId(
                data.assignedToUserId != null
                    ? String(data.assignedToUserId)
                    : ""
            );
        } catch (error) {
            console.error(
                "Asset alınırken hata:",
                error
            );
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (!authLoading && user && canAssignAssets) {
            void fetchUsers();
        }
    }, [user, authLoading, canAssignAssets]);

    const fetchUsers = async () => {
        try {
            setIsLoadingUsers(true);
            setAssignmentError("");

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Authentication token not found.");
            }

            const response = await fetch(
                "http://localhost:5245/api/users",
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                throw new Error("User list could not be retrieved.");
            }

            const data: User[] = await response.json();

            setUsers(data.filter((item) => item.isActive));
        } catch (error) {
            console.error("User list error:", error);

            setAssignmentError(
                error instanceof Error
                    ? error.message
                    : "User list could not be retrieved."
            );
        } finally {
            setIsLoadingUsers(false);
        }
    };

    const fetchSboms = async (id: number) => {
        try {
            setSbomError("");

            const token = localStorage.getItem("token");

            if (!token) {
                setSbomError("Authentication token not found.");
                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/sboms/asset/${id}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                throw new Error("SBOM history could not be retrieved.");
            }

            const data: Sbom[] = await response.json();
            setSboms(data);
        } catch (error) {
            console.error("SBOM history error:", error);

            setSbomError(
                error instanceof Error
                    ? error.message
                    : "SBOM history could not be retrieved."
            );
        } finally {
            setIsLoadingSboms(false);
        }
    };

    useEffect(() => {
        if (authLoading) return;

        if (user && canViewAssets) {
            void fetchAsset();
        } else {
            setIsLoading(false);
        }
    }, [user, assetId, authLoading, canViewAssets]);

    useEffect(() => {
        if (authLoading || !user || !canViewSboms) {
            setIsLoadingSboms(false);
            return;
        }

        void fetchSboms(assetId);
    }, [user, assetId, authLoading, canViewSboms]);

    useEffect(() => {
        if (authLoading || !user || !canStartScans) {
            setIsLoadingScanners(false);
            return;
        }

        const loadScanners = async () => {
            try {
                setIsLoadingScanners(true);
                setScannerError("");

                const token = localStorage.getItem("token");

                if (!token) {
                    throw new Error("Authentication token not found.");
                }

                const response = await fetch(
                    "http://localhost:5245/api/scanners",
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        cache: "no-store",
                    }
                );

                if (!response.ok) {
                    throw new Error("Scanner list could not be retrieved.");
                }

                const data: string[] = await response.json();

                setScanners(data);

                setSelectedScanner((currentScanner) =>
                    data.includes(currentScanner)
                        ? currentScanner
                        : data[0] ?? ""
                );

                if (data.length === 0) {
                    setScannerError("No available scanners found.");
                }
            } catch (error) {
                console.error("Scanner list error:", error);

                setScanners([]);

                setScannerError(
                    error instanceof Error
                        ? error.message
                        : "Scanner list could not be retrieved."
                );
            } finally {
                setIsLoadingScanners(false);
            }
        };

        void loadScanners();
    }, [user, authLoading, canStartScans]);


    useEffect(() => {
        if (authLoading || !user || !canViewScheduledScans) {
            return;
        }

        const loadScheduledScans = async () => {
            const scans = await fetchScheduledScans(assetId);

            if (scans !== null) {
                setScheduledScans(scans);
            }
        };

        void loadScheduledScans();

        const intervalId = window.setInterval(() => {
            void loadScheduledScans();
        }, 5000);

        return () => {
            window.clearInterval(intervalId);
        };
    }, [user, assetId, authLoading, canViewScheduledScans]);

    const fetchScanRuns = async (
        id: number
    ): Promise<ScanRun[] | null> => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return null;
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${id}/scan-runs`,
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
                    "Scan geçmişi alınamadı:",
                    response.status
                );

                return null;
            }

            return await response.json();
        } catch (error) {
            console.error(
                "Scan geçmişi alınırken hata:",
                error
            );

            return null;
        }
    };


    const fetchScheduledScans = async (
        id: number
    ): Promise<ScheduledScan[] | null> => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return null;
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${id}/scheduled-scans`,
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
                    "Zamanlanmış taramalar alınamadı:",
                    response.status
                );

                return null;
            }

            return await response.json();
        } catch (error) {
            console.error(
                "Zamanlanmış taramalar alınırken hata:",
                error
            );

            return null;
        }
    };


    const fetchFindings = async (
        id: number
    ): Promise<Finding[] | null> => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return null;
            }

            const response = await fetch(
                `http://localhost:5245/api/findings/asset/${id}`,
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
                    "Findings alınamadı:",
                    response.status
                );

                return null;
            }

            return await response.json();
        } catch (error) {
            console.error(
                "Findings alınırken hata:",
                error
            );

            return null;
        }
    };

    const handleAssignAsset = async () => {
        if (!asset || !canAssignAssets) {
            return;
        }

        try {
            setIsAssigning(true);
            setAssignmentMessage("");
            setAssignmentError("");

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Authentication token not found.");
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${asset.id}/assign`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        assignedToUserId: selectedUserId
                            ? Number(selectedUserId)
                            : null,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data?.message || "Asset assignment failed."
                );
            }

            const assignedUser = users.find(
                (item) => item.id === Number(selectedUserId)
            );

            setAsset((currentAsset) => {
                if (!currentAsset) {
                    return currentAsset;
                }

                return {
                    ...currentAsset,
                    assignedToUserId: selectedUserId
                        ? Number(selectedUserId)
                        : null,
                    assignedToUserName: selectedUserId
                        ? assignedUser
                            ? `${assignedUser.firstName} ${assignedUser.lastName}`
                            : null
                        : null,
                };
            });

            setAssignmentMessage(
                selectedUserId
                    ? "Asset successfully assigned."
                    : "Asset assignment successfully removed."
            );
        } catch (error) {
            console.error("Asset assignment error:", error);

            setAssignmentError(
                error instanceof Error
                    ? error.message
                    : "Asset assignment failed."
            );
        } finally {
            setIsAssigning(false);
        }
    };

    const handleGenerateSbom = async () => {
        if (!asset || !canStartScans) {
            return;
        }

        try {
            setIsGeneratingSbom(true);
            setSbomGenerationMessage("");
            setSbomGenerationError("");

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Authentication token not found.");
            }

            const response = await fetch(
                "http://localhost:5245/api/sboms/generate",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        assetId: asset.id,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data?.message ||
                    data?.error ||
                    "SBOM generation request failed."
                );
            }

            setSbomGenerationMessage(
                "SBOM generation request successfully queued. Refresh the history after generation completes."
            );
        } catch (error) {
            console.error("SBOM generation error:", error);

            setSbomGenerationError(
                error instanceof Error
                    ? error.message
                    : "Could not start SBOM generation."
            );
        } finally {
            setIsGeneratingSbom(false);
        }
    };

    const handleViewSbom = async (sbom: Sbom) => {
        try {
            setSelectedSbom(sbom);
            setSbomContent("");
            setParsedSbom(null);
            setShowRawSbom(false);
            setIsLoadingSbomContent(true);

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Authentication token not found.");
            }

            const response = await fetch(
                `http://localhost:5245/api/sboms/${sbom.id}/content`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                throw new Error("SBOM content could not be retrieved.");
            }

            const content = await response.text();
            const parsedContent = JSON.parse(content);

            const formattedContent = JSON.stringify(
                parsedContent,
                null,
                2
            );

            setSbomContent(formattedContent);

            setParsedSbom({
                components: Array.isArray(parsedContent.components)
                    ? parsedContent.components
                    : [],
                vulnerabilities: Array.isArray(parsedContent.vulnerabilities)
                    ? parsedContent.vulnerabilities
                    : [],
            });

        } catch (error) {
            console.error("SBOM content error:", error);

            setParsedSbom(null);

            setSbomContent(
                error instanceof Error
                    ? error.message
                    : "SBOM content could not be retrieved."
            );
        } finally {
            setIsLoadingSbomContent(false);
        }
    };

    const handleDownloadSbom = async (sbom: Sbom) => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Authentication token not found.");
            }

            const response = await fetch(
                `http://localhost:5245/api/sboms/${sbom.id}/download`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                throw new Error("SBOM could not be downloaded.");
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
        } catch (error) {
            console.error("SBOM download error:", error);
            setSbomError(
                error instanceof Error
                    ? error.message
                    : "SBOM could not be downloaded."
            );
        }
    };

    const handleScan = async () => {
        if (!asset || !selectedScanner || !canStartScans) {
            return;
        }

        try {
            setIsScanning(true);
            setScanResult(null);
            setScanError("");
            setScanRunId(null);

            const token = localStorage.getItem("token");

            if (!token) {
                setScanError(
                    "Authentication token not found."
                );

                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${asset.id}/scan`,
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

            const newScanRunId = data.scanRunId;

            if (!newScanRunId) {
                setScanError(
                    "Scan started, but no scan run ID was returned."
                );

                return;
            }

            setScanRunId(newScanRunId);

            const timeout = 10 * 60 * 1000;
            const startTime = Date.now();
            const delay = 1000;

            let completedScan: ScanRun | null = null;

            while (Date.now() - startTime < timeout) {
                const scanRuns =
                    await fetchScanRuns(asset.id);

                if (scanRuns !== null) {
                    const currentScan =
                        scanRuns.find(
                            (scan) =>
                                scan.id ===
                                newScanRunId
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
                await fetchFindings(asset.id);

            if (findings === null) {
                throw new Error(
                    "Scan completed, but findings could not be retrieved."
                );
            }

            const scanFindings =
                findings.filter(
                    (finding) =>
                        finding.scanRunId ===
                        newScanRunId
                );

            if (
                selectedScanner.toLowerCase() === "trivy" &&
                canViewSboms
            ) {
                await fetchSboms(asset.id);
            }

            setScanResult({
                success: true,
                scanner:
                    completedScan.scanner ||
                    selectedScanner,
                source:
                    completedScan.source ||
                    asset.url,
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

    if (authLoading) {
        return (
            <div className="p-8">
                <p className="text-sm text-gray-500">
                    Loading...
                </p>
            </div>
        );
    }

    if (!user || !canViewAssets) {
        return (
            <div className="p-8">
                <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
                    <h1 className="text-xl font-semibold text-gray-900">
                        Access Denied
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        You do not have permission to view this asset.
                    </p>

                    <button
                        type="button"
                        onClick={() => router.push("/assets")}
                        className="mt-4 text-sm font-medium text-gray-700 hover:underline"
                    >
                        Back to Assets
                    </button>
                </div>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="p-8">
                <p className="text-sm text-gray-500">
                    Loading asset...
                </p>
            </div>
        );
    }

    if (!asset) {
        return (
            <div className="p-8">
                <button
                    type="button"
                    onClick={() => router.push("/assets")}
                    className="mb-6 text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                    ← Back to Assets
                </button>

                <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
                    <h1 className="text-xl font-semibold text-gray-900">
                        Asset Not Found
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        The requested asset could not be found.
                    </p>
                </div>
            </div>
        );
    }


    const handleScheduleScan = async () => {
        if (!asset || !selectedScanner || !canManageScheduledScans) {
            return;
        }

        if (!asset.url?.trim()) {
            setScheduleError(
                "This asset does not have a repository URL configured."
            );
            return;
        }

        if (!scheduledAt) {
            setScheduleError("Please select a date and time.");
            return;
        }

        const selectedDate = new Date(scheduledAt);

        if (selectedDate <= new Date()) {
            setScheduleError(
                "Scheduled time must be in the future."
            );
            return;
        }

        try {
            setIsScheduling(true);
            setScheduleMessage("");
            setScheduleError("");

            const token = localStorage.getItem("token");

            if (!token) {
                setScheduleError(
                    "Authentication token not found."
                );
                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/assets/${asset.id}/schedule-scan`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        scanner: selectedScanner,
                        scheduledAt,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setScheduleError(
                    data?.message ||
                    data?.error ||
                    "Scan could not be scheduled."
                );
                return;
            }

            setScheduleMessage(
                `Scan successfully scheduled! The scan will start at the selected time. Job ID: ${data.jobId}`
            );

            setScheduleError("");
            setIsScheduleModalOpen(false);
            setScheduledAt("");

            const scans = await fetchScheduledScans(asset.id);

            if (scans !== null) {
                setScheduledScans(scans);
            }
        } catch (error) {
            console.error("Schedule scan error:", error);

            setScheduleError(
                "Could not connect to the backend."
            );
        } finally {
            setIsScheduling(false);
        }
    };


    return (
        <div className="p-8">
            <div className="mb-6">
                <button
                    type="button"
                    onClick={() => router.push("/assets")}
                    className="mb-5 text-sm font-medium text-gray-500 transition hover:text-gray-900"
                >
                    ← Back to Assets
                </button>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-3xl font-bold text-gray-900">
                                {asset.name}
                            </h1>

                            <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${asset.isActive
                                    ? "bg-green-100 text-green-700"
                                    : "bg-gray-100 text-gray-600"
                                    }`}
                            >
                                {asset.isActive
                                    ? "Active"
                                    : "Inactive"}
                            </span>
                        </div>

                        <p className="mt-2 text-sm text-gray-500">
                            Asset information and security scanning
                        </p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="lg:col-span-1">
                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="border-b border-gray-200 px-6 py-5">
                            <h2 className="text-sm font-semibold text-gray-900">
                                Asset Information
                            </h2>
                        </div>

                        <div className="space-y-4 px-6 py-5">
                            <div>
                                <p className="text-xs font-medium text-gray-400">
                                    Type
                                </p>

                                <p className="mt-1 text-sm font-medium text-gray-900">
                                    {asset.type}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs font-medium text-gray-400">
                                    Created
                                </p>

                                <p className="mt-1 text-sm font-medium text-gray-900">
                                    {new Date(
                                        asset.createdAt
                                    ).toLocaleDateString()}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs font-medium text-gray-400">
                                    Created By
                                </p>

                                <p className="mt-1 text-sm font-medium text-gray-900">
                                    {asset.createdByUserName || "Unknown"}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs font-medium text-gray-400">
                                    Assigned To
                                </p>

                                <p className="mt-1 text-sm font-medium text-gray-900">
                                    {asset.assignedToUserName || "Not assigned"}
                                </p>
                            </div>

                            {canAssignAssets && (
                                <div className="border-t border-gray-200 pt-4">
                                    <p className="mb-3 text-xs font-semibold text-gray-700">
                                        Asset Assignment
                                    </p>

                                    <label
                                        htmlFor="assignedUser"
                                        className="mb-2 block text-xs font-medium text-gray-600"
                                    >
                                        Assign to User
                                    </label>

                                    <select
                                        id="assignedUser"
                                        value={selectedUserId}
                                        onChange={(e) => setSelectedUserId(e.target.value)}
                                        disabled={isLoadingUsers || isAssigning}
                                        className="h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none focus:border-gray-400 disabled:bg-gray-100"
                                    >
                                        <option value="">Not assigned</option>

                                        {users.map((item) => (
                                            <option key={item.id} value={String(item.id)}>
                                                {item.firstName} {item.lastName} ({item.email})
                                            </option>
                                        ))}
                                    </select>

                                    {isLoadingUsers && (
                                        <p className="mt-2 text-xs text-gray-500">
                                            Loading users...
                                        </p>
                                    )}

                                    <button
                                        type="button"
                                        onClick={handleAssignAsset}
                                        disabled={isLoadingUsers || isAssigning}
                                        className="mt-3 w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                                    >
                                        {isAssigning ? "Saving..." : "Save Assignment"}
                                    </button>

                                    {assignmentMessage && (
                                        <p className="mt-3 text-sm text-green-700">
                                            {assignmentMessage}
                                        </p>
                                    )}

                                    {assignmentError && (
                                        <p className="mt-3 text-sm text-red-600">
                                            {assignmentError}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div>
                                <p className="text-xs font-medium text-gray-400">
                                    URL
                                </p>

                                <a
                                    href={asset.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-1 block break-all text-sm font-medium text-gray-700 hover:text-gray-950 hover:underline"
                                >
                                    {asset.url}
                                </a>
                            </div>

                            <div>
                                <p className="text-xs font-medium text-gray-400">
                                    Description
                                </p>

                                <p className="mt-1 text-sm leading-6 text-gray-600">
                                    {asset.description ||
                                        "No description provided."}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-2">
                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="border-b border-gray-200 px-6 py-5">
                            <h2 className="text-sm font-semibold text-gray-900">
                                Security Scan
                            </h2>


                            {canViewScheduledScans && (
                                <div className="mt-6 rounded-xl border border-gray-200 bg-white shadow-sm">
                                    <div className="border-b border-gray-200 px-6 py-5">
                                        <h2 className="text-sm font-semibold text-gray-900">
                                            Scheduled Scans
                                        </h2>
                                        <p className="mt-1 text-sm text-gray-500">
                                            View scheduled scans and their current statuses.
                                        </p>
                                    </div>


                                    <div className="divide-y divide-gray-100 px-6">
                                        {scheduledScans.length === 0 ? (
                                            <p className="py-5 text-sm text-gray-500">
                                                No scheduled scans found.
                                            </p>
                                        ) : (
                                            scheduledScans.map((scan) => (
                                                <div key={scan.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                                                    <div>
                                                        <p className="text-sm font-medium text-gray-900">
                                                            {scan.scanner} · {new Date(scan.scheduledAt).toLocaleString("en-GB")}
                                                        </p>
                                                        <p className="mt-1 text-xs text-gray-500">
                                                            Scheduled by: {scan.scheduledByUser || "N/A"}
                                                        </p>
                                                        {scan.startedAt && (
                                                            <p className="mt-1 text-xs text-gray-500">
                                                                Started: {new Date(scan.startedAt).toLocaleString("en-GB")}
                                                            </p>
                                                        )}

                                                        {scan.completedAt && (
                                                            <p className="mt-1 text-xs text-gray-500">
                                                                Completed: {new Date(scan.completedAt).toLocaleString("en-GB")}
                                                            </p>
                                                        )}

                                                        {scan.scanRunId != null && (
                                                            <p className="mt-1 text-xs text-gray-500">
                                                                Scan Run: #{scan.scanRunId}
                                                            </p>
                                                        )}

                                                        {scan.error && (
                                                            <p className="mt-1 text-xs text-red-600">
                                                                Error: {scan.error}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <span className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${scan.status.toLowerCase() === "completed"
                                                        ? "bg-green-100 text-green-700"
                                                        : scan.status.toLowerCase() === "failed"
                                                            ? "bg-red-100 text-red-700"
                                                            : scan.status.toLowerCase() === "running"
                                                                ? "bg-blue-100 text-blue-700"
                                                                : "bg-yellow-100 text-yellow-700"
                                                        }`}>
                                                        {scan.status}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}


                            <p className="mt-1 text-sm text-gray-500">
                                Select a scanner to analyze this asset for security vulnerabilities.
                            </p>
                        </div>

                        <div className="px-6 py-5">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                                <div className="flex-1">
                                    <label
                                        htmlFor="scanner"
                                        className="mb-2 block text-xs font-medium text-gray-600"
                                    >
                                        Scanner
                                    </label>


                                    <select
                                        id="scanner"
                                        value={selectedScanner}
                                        onChange={(e) =>
                                            setSelectedScanner(e.target.value)
                                        }
                                        disabled={
                                            isScanning ||
                                            isLoadingScanners ||
                                            scanners.length === 0
                                        }
                                        className="h-12 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 shadow-sm outline-none transition-all hover:border-gray-300 focus:border-gray-400 focus:ring-2 focus:ring-gray-100 disabled:bg-gray-100"
                                    >
                                        {scanners.map((scanner) => (
                                            <option key={scanner} value={scanner} className="text-sm">
                                                {scanner}
                                            </option>
                                        ))}
                                    </select>

                                    {isLoadingScanners && (
                                        <p className="mt-2 text-xs text-gray-500">
                                            Loading scanners...
                                        </p>
                                    )}

                                    {scannerError && (
                                        <p className="mt-2 text-xs text-red-600">
                                            {scannerError}
                                        </p>
                                    )}

                                </div>

                                {canStartScans && (
                                    <button
                                        type="button"
                                        onClick={handleScan}
                                        disabled={
                                            isScanning ||
                                            isLoadingScanners ||
                                            scanners.length === 0 ||
                                            !selectedScanner
                                        }
                                        className="h-11 rounded-lg bg-gray-900 px-6 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-400"
                                    >
                                        {isScanning ? "Scanning..." : "Scan Asset"}
                                    </button>
                                )}

                                {canManageScheduledScans && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setScheduleError("");
                                            setScheduleMessage("");
                                            setIsScheduleModalOpen(true);
                                        }}
                                        disabled={
                                            isLoadingScanners ||
                                            scanners.length === 0 ||
                                            !selectedScanner
                                        }
                                        className="h-11 rounded-lg bg-blue-600 px-6 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                                    >
                                        Schedule Scan
                                    </button>
                                )}
                            </div>

                            {isScanning && (
                                <div className="mt-5 overflow-hidden rounded-xl border border-blue-200 bg-blue-50">
                                    <div className="border-b border-blue-200 px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <span className="animate-spin text-sm">
                                                🔄
                                            </span>

                                            <p className="text-sm font-semibold text-blue-800">
                                                Scan in progress
                                            </p>
                                        </div>

                                        <p className="mt-1 text-xs text-blue-600">
                                            {selectedScanner} is currently analyzing the asset repository.
                                        </p>
                                    </div>

                                    <div className="bg-white px-4 py-3">
                                        {scanProgress.length === 0 ? (
                                            <div className="flex items-center gap-2 py-2">
                                                <span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />

                                                <p className="text-xs text-gray-500">
                                                    Waiting for scan progress...
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                {scanProgress
                                                    .filter(
                                                        (progress) =>
                                                            progress.scanRunId ===
                                                            scanRunId
                                                    )
                                                    .map(
                                                        (
                                                            progress,
                                                            index
                                                        ) => (
                                                            <div
                                                                key={`${progress.timestamp}-${index}`}
                                                                className="flex items-start gap-3"
                                                            >
                                                                <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />

                                                                <div className="min-w-0 flex-1">
                                                                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
                                                                        <span className="font-mono text-xs text-gray-400">
                                                                            {new Date(
                                                                                progress.timestamp
                                                                            ).toLocaleTimeString(
                                                                                "en-GB"
                                                                            )}
                                                                        </span>

                                                                        <span className="text-sm font-medium text-gray-800">
                                                                            {
                                                                                progress.message
                                                                            }
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )
                                                    )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {scanError && !isScanning && (
                                <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                                    <p className="text-xs font-semibold text-red-700">
                                        Scan Failed
                                    </p>

                                    <p className="mt-1 text-sm leading-5 text-red-600">
                                        {scanError}
                                    </p>
                                </div>
                            )}

                            {scanResult && !isScanning && (
                                <div className="mt-6">
                                    <div className="mb-4 flex items-center justify-between">
                                        <h3 className="text-sm font-semibold text-gray-900">
                                            Latest Scan Results
                                        </h3>

                                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                                            ✓ Scan Completed
                                        </span>
                                    </div>

                                    {scanProgress.length > 0 && (
                                        <div className="mb-5 overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                                            <div className="border-b border-gray-200 px-5 py-3">
                                                <p className="text-xs font-semibold text-gray-700">
                                                    Scan Process
                                                </p>
                                            </div>

                                            <div className="px-5 py-4">
                                                <div className="space-y-3">
                                                    {scanProgress
                                                        .filter(
                                                            (progress) =>
                                                                progress.scanRunId ===
                                                                scanRunId
                                                        )
                                                        .map(
                                                            (
                                                                progress,
                                                                index
                                                            ) => (
                                                                <div
                                                                    key={`${progress.timestamp}-${index}`}
                                                                    className="flex items-start gap-3"
                                                                >
                                                                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-green-500" />

                                                                    <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
                                                                        <span className="font-mono text-xs text-gray-400">
                                                                            {new Date(
                                                                                progress.timestamp
                                                                            ).toLocaleTimeString(
                                                                                "en-GB"
                                                                            )}
                                                                        </span>

                                                                        <span className="text-sm text-gray-700">
                                                                            {
                                                                                progress.message
                                                                            }
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            )
                                                        )}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <div className="rounded-xl border border-gray-200">
                                        <div className="border-b border-gray-200 px-5 py-5">
                                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                                <div>
                                                    <p className="text-xs font-medium text-gray-400">
                                                        Scanner
                                                    </p>

                                                    <p className="mt-1 text-sm font-medium text-gray-900">
                                                        {scanResult.scanner}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs font-medium text-gray-400">
                                                        Scan Time
                                                    </p>

                                                    <p className="mt-1 text-sm font-medium text-gray-900">
                                                        {scanResult.scanTime
                                                            ? new Date(
                                                                scanResult.scanTime
                                                            ).toLocaleString(
                                                                "en-GB",
                                                                {
                                                                    day: "2-digit",
                                                                    month: "short",
                                                                    year: "numeric",
                                                                    hour: "2-digit",
                                                                    minute: "2-digit",
                                                                }
                                                            )
                                                            : "-"}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs font-medium text-gray-400">
                                                        Findings
                                                    </p>

                                                    <p className="mt-1 text-lg font-semibold text-gray-900">
                                                        {
                                                            scanResult
                                                                .findings
                                                                .length
                                                        }
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="mt-4">
                                                <p className="text-xs font-medium text-gray-400">
                                                    Source
                                                </p>

                                                <p
                                                    className="mt-1 break-all text-sm text-gray-600"
                                                    title={scanResult.source}
                                                >
                                                    {scanResult.source}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="px-5 py-5">
                                            {scanResult.findings.length === 0 ? (
                                                <div className="rounded-lg bg-gray-50 px-4 py-5 text-center">
                                                    <p className="text-sm font-medium text-gray-700">
                                                        No security findings were detected.
                                                    </p>

                                                    <p className="mt-1 text-xs text-gray-500">
                                                        The selected scanner did not identify any security vulnerabilities.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="space-y-4">
                                                    {scanResult.findings.map(
                                                        (
                                                            finding,
                                                            index
                                                        ) => (
                                                            <div
                                                                key={
                                                                    finding.id
                                                                }
                                                                className="overflow-hidden rounded-xl border border-gray-200 bg-white"
                                                            >
                                                                <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4">
                                                                    <div className="min-w-0">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-xs font-medium text-gray-400">
                                                                                #
                                                                                {index +
                                                                                    1}
                                                                            </span>

                                                                            <h4 className="text-sm font-semibold text-gray-900">
                                                                                {finding.title || finding.vulnerabilityClass || "Security Finding"}
                                                                            </h4>
                                                                        </div>

                                                                        {finding.message &&
                                                                            finding.message.trim() !== finding.title?.trim() && (
                                                                                <p className="mt-2 text-sm leading-6 text-gray-700">
                                                                                    {finding.message}
                                                                                </p>
                                                                            )}

                                                                    </div>

                                                                    <span className="shrink-0 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                                                                        {finding.severity ||
                                                                            "Unknown"}
                                                                    </span>
                                                                </div>

                                                                <div className="px-5 py-4">
                                                                    {finding.path && (
                                                                        <div className="mb-4 rounded-lg bg-gray-50 px-4 py-3">
                                                                            <p className="text-xs font-medium text-gray-400">
                                                                                Location
                                                                            </p>

                                                                            <p className="mt-1 break-all font-mono text-xs text-gray-700">
                                                                                {finding.path}
                                                                                {finding.startLine
                                                                                    ? `:${finding.startLine}`
                                                                                    : ""}
                                                                                {finding.startColumn
                                                                                    ? `:${finding.startColumn}`
                                                                                    : ""}
                                                                            </p>
                                                                        </div>
                                                                    )}

                                                                    {(finding.packageName ||
                                                                        finding.installedVersion ||
                                                                        finding.fixedVersion ||
                                                                        finding.identifier) && (
                                                                            <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50/50 px-4 py-4">
                                                                                <p className="mb-3 text-xs font-semibold text-blue-800">
                                                                                    Package Information
                                                                                </p>

                                                                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                                                    {finding.packageName && (
                                                                                        <div>
                                                                                            <p className="text-xs font-medium text-gray-400">
                                                                                                Package
                                                                                            </p>
                                                                                            <p className="mt-1 break-all text-sm font-medium text-gray-800">
                                                                                                {finding.packageName}
                                                                                            </p>
                                                                                        </div>
                                                                                    )}

                                                                                    {finding.installedVersion && (
                                                                                        <div>
                                                                                            <p className="text-xs font-medium text-gray-400">
                                                                                                Installed Version
                                                                                            </p>
                                                                                            <p className="mt-1 text-sm font-medium text-gray-800">
                                                                                                {finding.installedVersion}
                                                                                            </p>
                                                                                        </div>
                                                                                    )}

                                                                                    {finding.fixedVersion && (
                                                                                        <div>
                                                                                            <p className="text-xs font-medium text-gray-400">
                                                                                                Fixed Version
                                                                                            </p>
                                                                                            <p className="mt-1 text-sm font-medium text-green-700">
                                                                                                {finding.fixedVersion}
                                                                                            </p>
                                                                                        </div>
                                                                                    )}

                                                                                    {finding.identifier && (
                                                                                        <div>
                                                                                            <p className="text-xs font-medium text-gray-400">
                                                                                                {finding.identifierType || "Identifier"}
                                                                                            </p>
                                                                                            <p className="mt-1 break-all font-mono text-xs font-medium text-gray-800">
                                                                                                {finding.identifier}
                                                                                            </p>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        )}

                                                                    <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                                                                        {finding.checkId && (
                                                                            <div>
                                                                                <p className="text-xs font-medium text-gray-400">
                                                                                    Check ID
                                                                                </p>
                                                                                <p className="mt-1 break-all font-mono text-xs text-gray-700">
                                                                                    {finding.checkId}
                                                                                </p>
                                                                            </div>
                                                                        )}

                                                                        {finding.confidence && (
                                                                            <div>
                                                                                <p className="text-xs font-medium text-gray-400">
                                                                                    Confidence
                                                                                </p>
                                                                                <p className="mt-1 text-sm font-medium text-gray-700">
                                                                                    {finding.confidence}
                                                                                </p>
                                                                            </div>
                                                                        )}

                                                                        {finding.cwe && (
                                                                            <div>
                                                                                <p className="text-xs font-medium text-gray-400">
                                                                                    CWE
                                                                                </p>
                                                                                <p className="mt-1 text-sm text-gray-700">
                                                                                    {finding.cwe}
                                                                                </p>
                                                                            </div>
                                                                        )}

                                                                        {finding.owasp && (
                                                                            <div>
                                                                                <p className="text-xs font-medium text-gray-400">
                                                                                    OWASP
                                                                                </p>
                                                                                <p className="mt-1 text-sm leading-5 text-gray-700">
                                                                                    {finding.owasp}
                                                                                </p>
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    {finding.reference && (
                                                                        <div className="mt-5 border-t border-gray-100 pt-4">
                                                                            <a
                                                                                href={finding.reference}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="inline-flex items-center text-xs font-medium text-gray-500 transition hover:text-gray-900 hover:underline"
                                                                            >
                                                                                View Reference
                                                                                <span className="ml-1">→</span>
                                                                            </a>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {canViewSboms && (
                <div className="mt-6 rounded-xl border border-gray-200 bg-white shadow-sm">
                    <div className="border-b border-gray-200 px-6 py-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-sm font-semibold text-gray-900">
                                    SBOM History
                                </h2>

                                <p className="mt-1 text-sm text-gray-500">
                                    View and download Software Bill of Materials generated for this asset.
                                </p>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {canStartScans && (
                                    <button
                                        type="button"
                                        onClick={() => void handleGenerateSbom()}
                                        disabled={
                                            isGeneratingSbom ||
                                            !asset.isActive ||
                                            !asset.url?.trim()
                                        }
                                        className="w-fit rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                                    >
                                        {isGeneratingSbom ? "Generating..." : "Generate SBOM"}
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsLoadingSboms(true);
                                        void fetchSboms(assetId);
                                    }}
                                    className="w-fit rounded-lg border border-gray-300 px-4 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                                >
                                    Refresh
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="px-6 py-5">
                        {sbomGenerationMessage && (
                            <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
                                <p className="text-sm text-green-700">
                                    {sbomGenerationMessage}
                                </p>
                            </div>
                        )}

                        {sbomGenerationError && (
                            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                                <p className="text-sm text-red-700">
                                    {sbomGenerationError}
                                </p>
                            </div>
                        )}

                        {isLoadingSboms ? (
                            <p className="text-sm text-gray-500">
                                Loading SBOM history...
                            </p>
                        ) : sbomError ? (
                            <p className="text-sm text-red-600">
                                {sbomError}
                            </p>
                        ) : sboms.length === 0 ? (
                            <div className="rounded-lg bg-gray-50 px-4 py-6 text-center">
                                <p className="text-sm font-medium text-gray-700">
                                    No SBOM records found.
                                </p>

                                <p className="mt-1 text-xs text-gray-500">
                                    Run a Trivy scan to generate an SBOM for this asset.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="border-b border-gray-200 text-xs text-gray-400">
                                            <th className="px-3 py-3 font-medium">Scan Run</th>
                                            <th className="px-3 py-3 font-medium">Format</th>
                                            <th className="px-3 py-3 font-medium">File</th>
                                            <th className="px-3 py-3 font-medium">Created</th>
                                            <th className="px-3 py-3 text-right font-medium">Actions</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {sboms.map((sbom) => (
                                            <tr key={sbom.id}>
                                                <td className="px-3 py-4 text-sm font-medium text-gray-900">
                                                    {sbom.scanRunId != null
                                                        ? `#${sbom.scanRunId}`
                                                        : "Independent"}
                                                </td>

                                                <td className="px-3 py-4 text-sm text-gray-700">
                                                    {sbom.format}
                                                </td>

                                                <td className="px-3 py-4 text-sm text-gray-700">
                                                    {sbom.fileName}
                                                </td>

                                                <td className="px-3 py-4 text-sm text-gray-500">
                                                    {new Date(sbom.createdAt).toLocaleString("en-GB")}
                                                </td>

                                                <td className="px-3 py-4">
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => void handleViewSbom(sbom)}
                                                            className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
                                                        >
                                                            View
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => void handleDownloadSbom(sbom)}
                                                            className="rounded-lg bg-gray-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-gray-800"
                                                        >
                                                            Download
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
                </div>
            )}

            {scheduleMessage && !isScheduleModalOpen && (
                <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3">
                    <p className="text-sm font-medium text-green-800">
                        {scheduleMessage}
                    </p>
                </div>
            )}

            {isScheduleModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
                        <h2 className="mb-2 text-xl font-semibold text-gray-900">
                            Schedule Scan
                        </h2>

                        <p className="mb-5 text-sm text-gray-600">
                            Select when the security scan should start.
                        </p>

                        <label
                            htmlFor="scheduledAt"
                            className="mb-2 block text-sm font-medium text-gray-700"
                        >
                            Date and Time
                        </label>

                        <input
                            id="scheduledAt"
                            type="datetime-local"
                            value={scheduledAt}
                            onChange={(e) => setScheduledAt(e.target.value)}
                            className="mb-4 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
                        />

                        {scheduleError && (
                            <p className="mb-3 text-sm text-red-600">
                                {scheduleError}
                            </p>
                        )}

                        {scheduleMessage && (
                            <p className="mb-3 text-sm text-green-600">
                                {scheduleMessage}
                            </p>
                        )}

                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setIsScheduleModalOpen(false)}
                                disabled={isScheduling}
                                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={handleScheduleScan}
                                disabled={isScheduling || !scheduledAt}
                                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                            >
                                {isScheduling ? "Scheduling..." : "Confirm Schedule"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {selectedSbom && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">

                        {/* Header */}
                        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
                            <div>
                                <h2 className="text-lg font-semibold text-gray-900">
                                    SBOM Details
                                </h2>
                                <p className="mt-1 text-xs text-gray-500">
                                    {selectedSbom.fileName} · {
                                        selectedSbom.scanRunId !== null
                                            ? `Scan Run #${selectedSbom.scanRunId}`
                                            : "Independent"
                                    }
                                </p>
                            </div>

                            <button
                                onClick={() => {
                                    setSelectedSbom(null);
                                    setParsedSbom(null);
                                    setSbomContent("");
                                    setShowRawSbom(false);
                                }}
                                className="rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-100"
                            >
                                Close
                            </button>
                        </div>

                        {/* Content */}
                        <div className="overflow-auto p-6">

                            {isLoadingSbomContent ? (
                                <p className="py-8 text-center text-sm text-gray-500">
                                    Loading SBOM content...
                                </p>
                            ) : parsedSbom ? (
                                <div className="space-y-6">

                                    {/* Summary */}
                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                        <div className="rounded-lg bg-gray-50 p-4">
                                            <p className="text-xs text-gray-500">
                                                Total Components
                                            </p>
                                            <p className="mt-1 text-2xl font-semibold text-gray-900">
                                                {parsedSbom.components.length}
                                            </p>
                                        </div>

                                        <div className="rounded-lg bg-red-50 p-4">
                                            <p className="text-xs text-red-600">
                                                Vulnerabilities
                                            </p>
                                            <p className="mt-1 text-2xl font-semibold text-red-700">
                                                {parsedSbom.vulnerabilities.length}
                                            </p>
                                        </div>

                                        <div className="rounded-lg bg-gray-50 p-4">
                                            <p className="text-xs text-gray-500">
                                                Affected Components
                                            </p>
                                            <p className="mt-1 text-2xl font-semibold text-gray-900">
                                                {new Set(
                                                    parsedSbom.vulnerabilities.flatMap(
                                                        (vulnerability) =>
                                                            vulnerability.affects?.map(
                                                                (affected) => affected.ref
                                                            ) ?? []
                                                    )
                                                ).size}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Components */}
                                    <div>
                                        <h3 className="mb-3 text-base font-semibold text-gray-900">
                                            Components
                                        </h3>

                                        {parsedSbom.components.length === 0 ? (
                                            <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
                                                No components found in this SBOM.
                                            </p>
                                        ) : (
                                            <div className="space-y-3">
                                                {parsedSbom.components.map((component, index) => {
                                                    const componentRef = component["bom-ref"];

                                                    const relatedVulnerabilities =
                                                        parsedSbom.vulnerabilities.filter(
                                                            (vulnerability) =>
                                                                vulnerability.affects?.some(
                                                                    (affected) =>
                                                                        affected.ref === componentRef
                                                                )
                                                        );

                                                    const isVulnerable =
                                                        relatedVulnerabilities.length > 0;

                                                    return (
                                                        <div
                                                            key={componentRef ?? `${component.name}-${index}`}
                                                            className={`rounded-lg border p-4 ${isVulnerable
                                                                ? "border-red-300 bg-red-50"
                                                                : "border-gray-200 bg-white"
                                                                }`}
                                                        >
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <div>
                                                                    <p className={`font-semibold ${isVulnerable
                                                                        ? "text-red-800"
                                                                        : "text-gray-900"
                                                                        }`}>
                                                                        {component.name}
                                                                    </p>

                                                                    <p className="mt-1 text-xs text-gray-500">
                                                                        Version: {component.version ?? "Unknown"}
                                                                    </p>
                                                                </div>

                                                                <span className={`rounded-full px-3 py-1 text-xs font-medium ${isVulnerable
                                                                    ? "bg-red-100 text-red-700"
                                                                    : "bg-green-100 text-green-700"
                                                                    }`}>
                                                                    {isVulnerable
                                                                        ? `${relatedVulnerabilities.length} Vulnerability(s)`
                                                                        : "No vulnerability"}
                                                                </span>
                                                            </div>

                                                            {isVulnerable && (
                                                                <div className="mt-4 space-y-2 border-t border-red-200 pt-3">
                                                                    {relatedVulnerabilities.map(
                                                                        (vulnerability, vulnerabilityIndex) => {
                                                                            const rating =
                                                                                vulnerability.ratings?.[0];

                                                                            return (
                                                                                <div
                                                                                    key={`${vulnerability.id}-${vulnerabilityIndex}`}
                                                                                    className="rounded-md bg-white p-3"
                                                                                >
                                                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                                                        <p className="text-sm font-semibold text-red-700">
                                                                                            {vulnerability.id}
                                                                                        </p>

                                                                                        <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                                                                                            {rating?.severity ?? "Unknown severity"}
                                                                                            {rating?.score !== undefined
                                                                                                ? ` · ${rating.score}`
                                                                                                : ""}
                                                                                        </span>
                                                                                    </div>

                                                                                    {vulnerability.description && (
                                                                                        <p className="mt-2 text-xs leading-5 text-gray-600">
                                                                                            {vulnerability.description}
                                                                                        </p>
                                                                                    )}

                                                                                    {vulnerability.recommendation && (
                                                                                        <p className="mt-2 text-xs text-gray-700">
                                                                                            <strong>Recommendation:</strong>{" "}
                                                                                            {vulnerability.recommendation}
                                                                                        </p>
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        }
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>

                                    {/* Vulnerability List */}
                                    {parsedSbom.vulnerabilities.length === 0 && (
                                        <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                                            <p className="text-sm font-medium text-green-800">
                                                No vulnerabilities found in this SBOM.
                                            </p>
                                            <p className="mt-1 text-xs text-green-700">
                                                This means no dependency vulnerabilities were reported in this SBOM.
                                            </p>
                                        </div>
                                    )}

                                    {/* Raw JSON Toggle */}
                                    <div className="border-t border-gray-200 pt-4">
                                        <button
                                            onClick={() => setShowRawSbom(!showRawSbom)}
                                            className="text-sm font-medium text-blue-600 hover:text-blue-800"
                                        >
                                            {showRawSbom ? "Hide Raw JSON" : "Show Raw JSON"}
                                        </button>

                                        {showRawSbom && (
                                            <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-950 p-5 text-xs leading-6">
                                                {(() => {
                                                    const lines = sbomContent.split("\n");

                                                    const vulnerabilityStart = lines.findIndex(
                                                        (line) => line.trim() === '"vulnerabilities": ['
                                                    );

                                                    const vulnerabilityEnd = vulnerabilityStart === -1
                                                        ? -1
                                                        : lines.findIndex(
                                                            (line, index) =>
                                                                index > vulnerabilityStart &&
                                                                line === "  ]"
                                                        );

                                                    return lines.map((line, index) => {
                                                        const isVulnerabilitySection =
                                                            vulnerabilityStart !== -1 &&
                                                            index >= vulnerabilityStart &&
                                                            (vulnerabilityEnd === -1 || index <= vulnerabilityEnd);

                                                        return (
                                                            <span
                                                                key={index}
                                                                className={
                                                                    isVulnerabilitySection
                                                                        ? "text-red-400"
                                                                        : "text-green-300"
                                                                }
                                                            >
                                                                {line}{"\n"}
                                                            </span>
                                                        );
                                                    });
                                                })()}
                                            </pre>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                                    {sbomContent || "SBOM content could not be loaded."}
                                </p>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="flex justify-end border-t border-gray-200 px-6 py-4">
                            <button
                                onClick={() => handleDownloadSbom(selectedSbom)}
                                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                            >
                                Download JSON
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}