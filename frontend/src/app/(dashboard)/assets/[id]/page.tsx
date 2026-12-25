"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
    AlertCircle,
    ArrowLeft,
    Calendar,
    CheckCircle2,
    ExternalLink,
    Loader2,
    Play,
    ShieldOff,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useScanProgress } from "@/hooks/useScanProgress";
import {
    Badge,
    Card,
    EmptyState,
    Field,
    Modal,
    PageContainer,
    buttonCls,
    inputCls,
    type Tone,
} from "@/components/ui";
import { Asset, Finding, ScanRun, ScanResult, User } from "../types";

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

const API = "http://localhost:5245/api";

const statusTone = (status: string): Tone => {
    switch (status.toLowerCase()) {
        case "completed":
            return "success";
        case "failed":
            return "danger";
        case "running":
            return "info";
        default:
            return "warning";
    }
};

export default function AssetDetailsPage() {
    const { user, hasPermission, isLoading: authLoading } = useAuth();
    const canViewAssets = hasPermission("assets.view");
    const canAssignAssets = hasPermission("assets.assign") && hasPermission("users.view");
    const canStartScans = hasPermission("scans.start");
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

    const [scheduledScans, setScheduledScans] = useState<ScheduledScan[]>([]);
    const [selectedScanner, setSelectedScanner] = useState("Semgrep");
    const [scanners, setScanners] = useState<string[]>([]);
    const [isLoadingScanners, setIsLoadingScanners] = useState(true);
    const [scannerError, setScannerError] = useState("");

    const [isLoading, setIsLoading] = useState(true);
    const [isScanning, setIsScanning] = useState(false);
    const [scanRunId, setScanRunId] = useState<number | null>(null);
    const [scanResult, setScanResult] = useState<ScanResult | null>(null);
    const [scanError, setScanError] = useState("");

    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
    const [scheduledAt, setScheduledAt] = useState("");
    const [isScheduling, setIsScheduling] = useState(false);
    const [scheduleMessage, setScheduleMessage] = useState("");
    const [scheduleError, setScheduleError] = useState("");

    const scanProgress = useScanProgress(assetId, scanRunId);
    const getToken = () => localStorage.getItem("token");

    const fetchAsset = async () => {
        try {
            const token = getToken();
            if (!token) return;
            const res = await fetch(`${API}/assets/${assetId}`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            if (!res.ok) return console.error("Failed to fetch asset:", res.status);
            const data: Asset = await res.json();
            setAsset(data);
            setSelectedUserId(data.assignedToUserId != null ? String(data.assignedToUserId) : "");
        } catch (err) {
            console.error("Error fetching asset:", err);
        } finally {
            setIsLoading(false);
        }
    };

    const fetchUsers = async () => {
        try {
            setIsLoadingUsers(true);
            setAssignmentError("");
            const token = getToken();
            if (!token) throw new Error("Authentication token not found.");
            const res = await fetch(`${API}/users`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            if (!res.ok) throw new Error("User list could not be retrieved.");
            const data: User[] = await res.json();
            setUsers(data.filter((item) => item.isActive));
        } catch (err) {
            setAssignmentError(err instanceof Error ? err.message : "User list could not be retrieved.");
        } finally {
            setIsLoadingUsers(false);
        }
    };

    const fetchScanRuns = async (id: number): Promise<ScanRun[] | null> => {
        try {
            const token = getToken();
            if (!token) return null;
            const res = await fetch(`${API}/assets/${id}/scan-runs`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            return res.ok ? await res.json() : null;
        } catch {
            return null;
        }
    };

    const fetchScheduledScans = async (id: number): Promise<ScheduledScan[] | null> => {
        try {
            const token = getToken();
            if (!token) return null;
            const res = await fetch(`${API}/assets/${id}/scheduled-scans`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            return res.ok ? await res.json() : null;
        } catch {
            return null;
        }
    };

    const fetchFindings = async (id: number): Promise<Finding[] | null> => {
        try {
            const token = getToken();
            if (!token) return null;
            const res = await fetch(`${API}/findings/asset/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });
            return res.ok ? await res.json() : null;
        } catch {
            return null;
        }
    };

    useEffect(() => {
        if (!authLoading && user && canAssignAssets) void fetchUsers();
    }, [user, authLoading, canAssignAssets]);

    useEffect(() => {
        if (authLoading) return;
        if (user && canViewAssets) void fetchAsset();
        else setIsLoading(false);
    }, [user, assetId, authLoading, canViewAssets]);

    useEffect(() => {
        if (authLoading || !user || !canStartScans) {
            setIsLoadingScanners(false);
            return;
        }
        (async () => {
            try {
                setIsLoadingScanners(true);
                setScannerError("");
                const token = getToken();
                if (!token) throw new Error("Authentication token not found.");
                const res = await fetch(`${API}/scanners`, {
                    headers: { Authorization: `Bearer ${token}` },
                    cache: "no-store",
                });
                if (!res.ok) throw new Error("Scanner list could not be retrieved.");
                const data: string[] = await res.json();
                setScanners(data);
                setSelectedScanner((cur) => (data.includes(cur) ? cur : data[0] ?? ""));
                if (data.length === 0) setScannerError("No available scanners found.");
            } catch (err) {
                setScanners([]);
                setScannerError(err instanceof Error ? err.message : "Scanner list could not be retrieved.");
            } finally {
                setIsLoadingScanners(false);
            }
        })();
    }, [user, authLoading, canStartScans]);

    useEffect(() => {
        if (authLoading || !user || !canViewScheduledScans) return;
        const load = async () => {
            const scans = await fetchScheduledScans(assetId);
            if (scans !== null) setScheduledScans(scans);
        };
        void load();
        const id = window.setInterval(() => void load(), 5000);
        return () => window.clearInterval(id);
    }, [user, assetId, authLoading, canViewScheduledScans]);

    const handleAssignAsset = async () => {
        if (!asset || !canAssignAssets) return;
        try {
            setIsAssigning(true);
            setAssignmentMessage("");
            setAssignmentError("");
            const token = getToken();
            if (!token) throw new Error("Authentication token not found.");
            const res = await fetch(`${API}/assets/${asset.id}/assign`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ assignedToUserId: selectedUserId ? Number(selectedUserId) : null }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.message || "Asset assignment failed.");
            const assignedUser = users.find((u) => u.id === Number(selectedUserId));
            setAsset((cur) =>
                cur
                    ? {
                        ...cur,
                        assignedToUserId: selectedUserId ? Number(selectedUserId) : null,
                        assignedToUserName: assignedUser
                            ? `${assignedUser.firstName} ${assignedUser.lastName}`
                            : null,
                    }
                    : cur
            );
            setAssignmentMessage(
                selectedUserId ? "Asset successfully assigned." : "Asset assignment successfully removed."
            );
        } catch (err) {
            setAssignmentError(err instanceof Error ? err.message : "Asset assignment failed.");
        } finally {
            setIsAssigning(false);
        }
    };

    const handleScan = async () => {
        if (!asset || !selectedScanner || !canStartScans) return;
        try {
            setIsScanning(true);
            setScanResult(null);
            setScanError("");
            setScanRunId(null);
            const token = getToken();
            if (!token) return setScanError("Authentication token not found.");

            const res = await fetch(`${API}/assets/${asset.id}/scan`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ scanner: selectedScanner }),
            });
            const data = await res.json();
            if (!res.ok) return setScanError(data?.error || data?.message || "Scan could not be completed.");

            const newScanRunId = data.scanRunId;
            if (!newScanRunId) return setScanError("Scan started, but no scan run ID was returned.");
            setScanRunId(newScanRunId);

            const startTime = Date.now();
            let completedScan: ScanRun | null = null;
            while (Date.now() - startTime < 10 * 60 * 1000) {
                const scanRuns = await fetchScanRuns(asset.id);
                const current = scanRuns?.find((s) => s.id === newScanRunId);
                if (current) {
                    const st = current.status.toLowerCase();
                    if (st === "completed") {
                        completedScan = current;
                        break;
                    }
                    if (st === "failed") {
                        setScanError(current.error || "Scan failed.");
                        return;
                    }
                }
                await new Promise((r) => setTimeout(r, 1000));
            }
            if (!completedScan) throw new Error("Scan did not complete within 10 minutes.");

            const findings = await fetchFindings(asset.id);
            if (findings === null) throw new Error("Scan completed, but findings could not be retrieved.");

            setScanResult({
                success: true,
                scanner: completedScan.scanner || selectedScanner,
                source: completedScan.source || asset.url,
                scanTime: completedScan.completedAt || completedScan.startedAt,
                findings: findings.filter((f) => f.scanRunId === newScanRunId),
                error: "",
            });
        } catch (err) {
            setScanError(
                err instanceof Error ? err.message : "Scan service could not be reached."
            );
        } finally {
            setIsScanning(false);
        }
    };

    const handleScheduleScan = async () => {
        if (!asset || !selectedScanner || !canManageScheduledScans) return;
        if (!asset.url?.trim()) return setScheduleError("This asset does not have a repository URL configured.");
        if (!scheduledAt) return setScheduleError("Please select a date and time.");
        if (new Date(scheduledAt) <= new Date()) return setScheduleError("Scheduled time must be in the future.");

        try {
            setIsScheduling(true);
            setScheduleMessage("");
            setScheduleError("");
            const token = getToken();
            if (!token) return setScheduleError("Authentication token not found.");

            const res = await fetch(`${API}/assets/${asset.id}/schedule-scan`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ scanner: selectedScanner, scheduledAt }),
            });
            const data = await res.json();
            if (!res.ok) return setScheduleError(data?.message || data?.error || "Scan could not be scheduled.");

            setScheduleMessage(`Scan successfully scheduled! Job ID: ${data.jobId}`);
            setIsScheduleModalOpen(false);
            setScheduledAt("");
            const scans = await fetchScheduledScans(asset.id);
            if (scans !== null) setScheduledScans(scans);
        } catch {
            setScheduleError("Could not connect to the backend.");
        } finally {
            setIsScheduling(false);
        }
    };

    if (authLoading || isLoading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            </PageContainer>
        );
    }

    if (!user || !canViewAssets) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldOff}
                        title="Access denied"
                        text="You do not have permission to view this asset."
                        action={
                            <button type="button" onClick={() => router.push("/assets")} className={buttonCls("secondary")}>
                                Back to Assets
                            </button>
                        }
                    />
                </Card>
            </PageContainer>
        );
    }

    if (!asset) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={AlertCircle}
                        title="Asset not found"
                        text="The requested asset could not be found."
                        action={
                            <button type="button" onClick={() => router.push("/assets")} className={buttonCls("secondary")}>
                                Back to Assets
                            </button>
                        }
                    />
                </Card>
            </PageContainer>
        );
    }

    const currentProgress = scanProgress.filter((p) => p.scanRunId === scanRunId);

    return (
        <PageContainer>
            <button
                type="button"
                onClick={() => router.push("/assets")}
                className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
                <ArrowLeft size={15} />
                Back to Assets
            </button>

            <div className="mb-6 flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {asset.name}
                </h1>
                <Badge dot tone={asset.isActive ? "success" : "neutral"}>
                    {asset.isActive ? "Active" : "Inactive"}
                </Badge>
            </div>

            {scheduleMessage && !isScheduleModalOpen && (
                <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <CheckCircle2 size={16} />
                    <span>{scheduleMessage}</span>
                </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Left: Asset info */}
                <Card className="h-fit lg:col-span-1">
                    <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
                        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            Asset Information
                        </h2>
                    </div>
                    <div className="space-y-4 px-5 py-4 text-sm">
                        <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">Type</p>
                            <div className="mt-1"><Badge>{asset.type}</Badge></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">Created</p>
                                <p className="mt-0.5 font-medium">{new Date(asset.createdAt).toLocaleDateString()}</p>
                            </div>
                            <div>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">Created by</p>
                                <p className="mt-0.5 font-medium">{asset.createdByUserName || "Unknown"}</p>
                            </div>
                        </div>
                        <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">Assigned to</p>
                            <p className="mt-0.5 font-medium">{asset.assignedToUserName || "Not assigned"}</p>
                        </div>
                        <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">URL</p>
                            <a
                                href={asset.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-0.5 inline-flex max-w-full items-center gap-1 break-all font-mono text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                                <span>{asset.url}</span>
                                <ExternalLink size={12} className="shrink-0" />
                            </a>
                        </div>
                        <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">Description</p>
                            <p className="mt-0.5 leading-6 text-zinc-600 dark:text-zinc-400">
                                {asset.description || "No description provided."}
                            </p>
                        </div>

                        {canAssignAssets && (
                            <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
                                <Field label="Assign to user" htmlFor="assignedUser">
                                    <select
                                        id="assignedUser"
                                        value={selectedUserId}
                                        onChange={(e) => setSelectedUserId(e.target.value)}
                                        disabled={isLoadingUsers || isAssigning}
                                        className={inputCls}
                                    >
                                        <option value="">Not assigned</option>
                                        {users.map((item) => (
                                            <option key={item.id} value={String(item.id)}>
                                                {item.firstName} {item.lastName} ({item.email})
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <button
                                    type="button"
                                    onClick={handleAssignAsset}
                                    disabled={isLoadingUsers || isAssigning}
                                    className={buttonCls("primary", "mt-3 w-full")}
                                >
                                    {isAssigning ? "Saving..." : "Save assignment"}
                                </button>
                                {assignmentMessage && <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">{assignmentMessage}</p>}
                                {assignmentError && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{assignmentError}</p>}
                            </div>
                        )}
                    </div>
                </Card>

                {/* Right: Security scan + Scheduled scans */}
                <div className="space-y-6 lg:col-span-2">
                    <Card>
                        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
                            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                Security Scan
                            </h2>
                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                Select a scanner to analyze this asset for vulnerabilities.
                            </p>
                        </div>

                        <div className="px-5 py-4">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                                <div className="flex-1">
                                    <Field label="Scanner" htmlFor="scanner">
                                        <select
                                            id="scanner"
                                            value={selectedScanner}
                                            onChange={(e) => setSelectedScanner(e.target.value)}
                                            disabled={isScanning || isLoadingScanners || scanners.length === 0}
                                            className={inputCls}
                                        >
                                            {scanners.map((s) => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                        </select>
                                    </Field>
                                </div>

                                {canStartScans && (
                                    <button
                                        type="button"
                                        onClick={handleScan}
                                        disabled={isScanning || isLoadingScanners || scanners.length === 0 || !selectedScanner}
                                        className={buttonCls("primary")}
                                    >
                                        {isScanning ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
                                        {isScanning ? "Scanning..." : "Scan asset"}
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
                                        disabled={isLoadingScanners || scanners.length === 0 || !selectedScanner}
                                        className={buttonCls("secondary")}
                                    >
                                        <Calendar size={15} />
                                        Schedule
                                    </button>
                                )}
                            </div>

                            {scannerError && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{scannerError}</p>}

                            {isScanning && (
                                <div className="mt-5 overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50/50 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                                    <div className="flex items-center gap-2 border-b border-indigo-200/80 px-4 py-3 dark:border-indigo-500/20">
                                        <Loader2 size={15} className="animate-spin text-indigo-600 dark:text-indigo-400" />
                                        <p className="text-sm font-medium text-indigo-900 dark:text-indigo-200">
                                            {selectedScanner} scan in progress...
                                        </p>
                                    </div>
                                    <div className="space-y-2 bg-white px-4 py-3 dark:bg-zinc-900">
                                        {currentProgress.length === 0 ? (
                                            <p className="text-xs text-zinc-500">Waiting for scan progress...</p>
                                        ) : (
                                            currentProgress.map((p, i) => (
                                                <div key={`${p.timestamp}-${i}`} className="flex items-start gap-2.5 text-xs">
                                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                                                    <span className="font-mono text-zinc-400">
                                                        {new Date(p.timestamp).toLocaleTimeString("en-GB")}
                                                    </span>
                                                    <span className="text-zinc-700 dark:text-zinc-300">{p.message}</span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}

                            {scanError && !isScanning && (
                                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                                    <p>{scanError}</p>
                                </div>
                            )}

                            {scanResult && !isScanning && (
                                <div className="mt-6 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-semibold">Latest Scan Results</h3>
                                        <Badge dot tone="success">Completed</Badge>
                                    </div>

                                    <div className="grid grid-cols-3 gap-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900/60">
                                        <div>
                                            <p className="text-xs text-zinc-500">Scanner</p>
                                            <p className="mt-0.5 font-medium">{scanResult.scanner}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-zinc-500">Scan time</p>
                                            <p className="mt-0.5 font-medium">
                                                {scanResult.scanTime ? new Date(scanResult.scanTime).toLocaleString("en-GB") : "-"}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-zinc-500">Findings</p>
                                            <p className="mt-0.5 font-semibold tabular-nums">{scanResult.findings.length}</p>
                                        </div>
                                    </div>

                                    {scanResult.findings.length === 0 ? (
                                        <p className="rounded-xl bg-zinc-50 px-4 py-5 text-center text-sm text-zinc-500 dark:bg-zinc-800/40">
                                            No security findings were detected.
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {scanResult.findings.map((finding, idx) => (
                                                <div
                                                    key={finding.id}
                                                    className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                                <span className="mr-2 font-mono text-xs text-zinc-400">#{idx + 1}</span>
                                                                {finding.title || finding.vulnerabilityClass || "Security Finding"}
                                                            </p>
                                                            {finding.message && finding.message.trim() !== finding.title?.trim() && (
                                                                <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                                                                    {finding.message}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <Badge dot tone="danger">{finding.severity || "Unknown"}</Badge>
                                                    </div>

                                                    {finding.path && (
                                                        <p className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 font-mono text-xs break-all text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
                                                            {finding.path}
                                                            {finding.startLine ? `:${finding.startLine}` : ""}
                                                            {finding.startColumn ? `:${finding.startColumn}` : ""}
                                                        </p>
                                                    )}

                                                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                        {finding.packageName && <span>Package: <b className="text-zinc-700 dark:text-zinc-200">{finding.packageName}</b></span>}
                                                        {finding.installedVersion && <span>Installed: <b>{finding.installedVersion}</b></span>}
                                                        {finding.fixedVersion && <span>Fixed: <b className="text-emerald-600 dark:text-emerald-400">{finding.fixedVersion}</b></span>}
                                                        {finding.identifier && <span className="font-mono">{finding.identifierType || "ID"}: {finding.identifier}</span>}
                                                        {finding.cwe && <span>CWE: {finding.cwe}</span>}
                                                        {finding.owasp && <span>OWASP: {finding.owasp}</span>}
                                                        {finding.confidence && <span>Confidence: {finding.confidence}</span>}
                                                        {finding.checkId && <span className="font-mono">{finding.checkId}</span>}
                                                    </div>

                                                    {finding.reference && (
                                                        <a
                                                            href={finding.reference}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                                                        >
                                                            View reference <ExternalLink size={11} />
                                                        </a>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </Card>

                    {canViewScheduledScans && (
                        <Card>
                            <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
                                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                    Scheduled Scans
                                </h2>
                                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                    View scheduled scans and their current statuses.
                                </p>
                            </div>
                            <div className="divide-y divide-zinc-100 px-5 dark:divide-zinc-800">
                                {scheduledScans.length === 0 ? (
                                    <p className="py-5 text-sm text-zinc-500">No scheduled scans found.</p>
                                ) : (
                                    scheduledScans.map((scan) => (
                                        <div key={scan.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="text-xs text-zinc-500 dark:text-zinc-400">
                                                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                                    {scan.scanner} · {new Date(scan.scheduledAt).toLocaleString("tr-TR", {
                                                        timeZone: "Europe/Istanbul",
                                                    })}
                                                </p>
                                                <p className="mt-0.5">
                                                    By {scan.scheduledByUser || "N/A"}
                                                    {scan.scanRunId != null ? ` · Run #${scan.scanRunId}` : ""}
                                                </p>
                                                {scan.error && <p className="mt-0.5 text-red-600 dark:text-red-400">{scan.error}</p>}
                                            </div>
                                            <Badge dot tone={statusTone(scan.status)}>{scan.status}</Badge>
                                        </div>
                                    ))
                                )}
                            </div>
                        </Card>
                    )}
                </div>
            </div>

            {isScheduleModalOpen && (
                <Modal
                    size="sm"
                    title="Schedule scan"
                    description="Select when the security scan should start."
                    onClose={() => setIsScheduleModalOpen(false)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setIsScheduleModalOpen(false)}
                                disabled={isScheduling}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleScheduleScan}
                                disabled={isScheduling || !scheduledAt}
                                className={buttonCls("primary")}
                            >
                                {isScheduling ? "Scheduling..." : "Confirm schedule"}
                            </button>
                        </>
                    }
                >
                    <Field label="Date and time" htmlFor="scheduledAt">
                        <input
                            id="scheduledAt"
                            type="datetime-local"
                            value={scheduledAt}
                            onChange={(e) => setScheduledAt(e.target.value)}
                            className={inputCls}
                        />
                    </Field>
                    {scheduleError && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{scheduleError}</p>}
                </Modal>
            )}
        </PageContainer>
    );
}