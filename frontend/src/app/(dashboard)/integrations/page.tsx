"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
    AlertTriangle,
    CheckCircle2,
    Loader2,
    Pencil,
    Plug,
    Plus,
    Server,
    Trash2,
    XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import {
    Badge,
    Card,
    EmptyState,
    Modal,
    PageContainer,
    PageHeader,
    buttonCls,
    inputCls,
} from "@/components/ui";

const API_URL = "http://localhost:5245/api/integrations";

type Instance = {
    id: number;
    name: string;
    endpoint: string;
    deploymentType: string;
};

type Integration = {
    id: number;
    name: string;
    description: string;
    logo: string;
    isActive: boolean;
    instances: Instance[];
};

type InstanceFormData = {
    name: string;
    endpoint: string;
};

type DeleteTarget = {
    integrationId: number;
    instance: Instance;
};

async function apiRequest(
    path: string,
    token: string,
    options: RequestInit = {}
) {
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`,
            ...(options.body ? { "Content-Type": "application/json" } : {}),
        },
        cache: "no-store",
    });

    if (!response.ok) {
        let message = `Request failed (${response.status}).`;

        try {
            const data = await response.json();
            message = data.message || message;
        } catch {
            // Response body may be empty or non-JSON.
        }

        throw new Error(message);
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

export default function IntegrationsPage() {
    const { token, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    const [integrations, setIntegrations] = useState<Integration[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [selectedIntegrationId, setSelectedIntegrationId] = useState<number | null>(null);
    const [editingInstance, setEditingInstance] = useState<Instance | null>(null);

    const [instanceName, setInstanceName] = useState("");
    const [endpoint, setEndpoint] = useState("");

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [togglingId, setTogglingId] = useState<number | null>(null);

    const activeCount = integrations.filter((i) => i.isActive).length;
    const inactiveCount = integrations.length - activeCount;
    const totalInstances = integrations.reduce((sum, i) => sum + i.instances.length, 0);

    const loadIntegrations = useCallback(async () => {
        if (!token) return;
        const data = await apiRequest("", token);
        setIntegrations(data as Integration[]);
    }, [token]);

    useEffect(() => {
        if (authLoading) return;

        if (!token) {
            setLoading(false);
            setError("You must be logged in to view integrations.");
            return;
        }

        let cancelled = false;

        const fetchIntegrations = async () => {
            setLoading(true);
            setError("");

            try {
                const data = await apiRequest("", token);
                if (!cancelled) {
                    setIntegrations(data as Integration[]);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Could not load integrations."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        void fetchIntegrations();

        return () => {
            cancelled = true;
        };
    }, [token, authLoading]);

    const toggleIntegration = async (integration: Integration) => {
        if (!token || togglingId === integration.id) return;

        const newStatus = !integration.isActive;
        setTogglingId(integration.id);
        setError("");

        try {
            await apiRequest(`/${integration.id}/status`, token, {
                method: "PUT",
                body: JSON.stringify({ isActive: newStatus }),
            });

            setIntegrations((current) =>
                current.map((item) =>
                    item.id === integration.id
                        ? { ...item, isActive: newStatus }
                        : item
                )
            );

            showToast(
                `${integration.name} is now ${newStatus ? "active" : "inactive"}.`,
                "success"
            );
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Could not update integration status.";
            setError(msg);
            showToast(msg, "error");
        } finally {
            setTogglingId(null);
        }
    };

    const openAddModal = (integrationId: number) => {
        setSelectedIntegrationId(integrationId);
        setEditingInstance(null);
        setInstanceName("");
        setEndpoint("");
        setIsModalOpen(true);
    };

    const openEditModal = (integrationId: number, instance: Instance) => {
        setSelectedIntegrationId(integrationId);
        setEditingInstance(instance);
        setInstanceName(instance.name);
        setEndpoint(instance.endpoint);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (saving) return;
        setIsModalOpen(false);
        setEditingInstance(null);
    };

    const saveInstance = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!token || selectedIntegrationId === null) return;

        if (!instanceName.trim() || !endpoint.trim()) {
            showToast("Instance name and endpoint are required.", "error");
            return;
        }

        const requestData: InstanceFormData = {
            name: instanceName.trim(),
            endpoint: endpoint.trim(),
        };

        setSaving(true);
        setError("");

        try {
            if (editingInstance) {
                await apiRequest(
                    `/${selectedIntegrationId}/instances/${editingInstance.id}`,
                    token,
                    {
                        method: "PUT",
                        body: JSON.stringify(requestData),
                    }
                );
                showToast("Instance updated successfully.", "success");
            } else {
                await apiRequest(
                    `/${selectedIntegrationId}/instances`,
                    token,
                    {
                        method: "POST",
                        body: JSON.stringify(requestData),
                    }
                );
                showToast("Instance added successfully.", "success");
            }

            setIsModalOpen(false);
            setEditingInstance(null);
            await loadIntegrations();
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : "Could not save instance.";
            setError(msg);
            showToast(msg, "error");
        } finally {
            setSaving(false);
        }
    };

    const confirmDeleteInstance = async () => {
        if (!token || !deleteTarget) return;

        setDeleting(true);
        setError("");

        try {
            await apiRequest(
                `/${deleteTarget.integrationId}/instances/${deleteTarget.instance.id}`,
                token,
                { method: "DELETE" }
            );

            setDeleteTarget(null);
            showToast("Instance deleted successfully.", "success");
            await loadIntegrations();
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : "Could not delete instance.";
            setError(msg);
            showToast(msg, "error");
        } finally {
            setDeleting(false);
        }
    };

    return (
        <PageContainer>
            <PageHeader
                title="Integrations"
                description="Manage connected security scanning tools and service instances."
            />

            {error && (
                <div
                    role="alert"
                    className="mb-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                    <AlertTriangle size={16} className="shrink-0" />
                    <p>{error}</p>
                </div>
            )}

            {loading ? (
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            ) : integrations.length === 0 ? (
                <Card>
                    <EmptyState
                        icon={Plug}
                        title="No integrations found"
                        text="Configured security scanners will appear here."
                    />
                </Card>
            ) : (
                <>
                    {/* Summary Stats */}
                    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Card className="flex items-center justify-between p-5">
                            <div>
                                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    Total Integrations
                                </p>
                                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                    {integrations.length}
                                </p>
                                <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                                    {totalInstances} configured instance{totalInstances === 1 ? "" : "s"}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                <Plug size={18} />
                            </div>
                        </Card>

                        <Card className="flex items-center justify-between p-5">
                            <div>
                                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    Active Scanners
                                </p>
                                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                                    {activeCount}
                                </p>
                                <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                                    Currently enabled
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                                <CheckCircle2 size={18} />
                            </div>
                        </Card>

                        <Card className="flex items-center justify-between p-5">
                            <div>
                                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                    Inactive Scanners
                                </p>
                                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
                                    {inactiveCount}
                                </p>
                                <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                                    Currently disabled
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
                                <XCircle size={18} />
                            </div>
                        </Card>
                    </div>

                    {/* Integration Cards */}
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                        {integrations.map((integration) => (
                            <Card key={integration.id} className="p-6">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-center gap-3.5">
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-700 dark:bg-zinc-800/80">
                                            <img
                                                src={integration.logo}
                                                alt={`${integration.name} logo`}
                                                className="h-full w-full object-contain"
                                            />
                                        </div>

                                        <div className="min-w-0">
                                            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                                                {integration.name}
                                            </h2>
                                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                {integration.description}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2.5">
                                        <Badge
                                            dot
                                            tone={integration.isActive ? "success" : "neutral"}
                                        >
                                            {integration.isActive ? "Active" : "Inactive"}
                                        </Badge>

                                        <button
                                            type="button"
                                            role="switch"
                                            disabled={togglingId === integration.id}
                                            aria-checked={integration.isActive}
                                            aria-label={`${integration.name} status`}
                                            onClick={() => void toggleIntegration(integration)}
                                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-60 dark:focus:ring-offset-zinc-900 ${integration.isActive
                                                    ? "bg-emerald-600"
                                                    : "bg-zinc-300 dark:bg-zinc-700"
                                                }`}
                                        >
                                            <span
                                                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${integration.isActive
                                                        ? "translate-x-5"
                                                        : "translate-x-0.5"
                                                    }`}
                                            />
                                        </button>
                                    </div>
                                </div>

                                {/* Instances */}
                                <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                                    <div className="mb-3 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Server size={15} className="text-zinc-400 dark:text-zinc-500" />
                                            <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                                Instances ({integration.instances.length})
                                            </h3>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => openAddModal(integration.id)}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                                        >
                                            <Plus size={14} />
                                            Add instance
                                        </button>
                                    </div>

                                    {integration.instances.length === 0 ? (
                                        <div className="rounded-xl border border-dashed border-zinc-200 py-6 text-center dark:border-zinc-700/80">
                                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                                No instances added yet.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-2.5">
                                            {integration.instances.map((instance) => (
                                                <div
                                                    key={instance.id}
                                                    className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                                            {instance.name}
                                                        </p>
                                                        <p className="mt-1 break-all font-mono text-xs text-zinc-500 dark:text-zinc-400">
                                                            {instance.endpoint}
                                                        </p>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                openEditModal(integration.id, instance)
                                                            }
                                                            title="Edit instance"
                                                            aria-label={`Edit ${instance.name}`}
                                                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:text-zinc-400 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-400"
                                                        >
                                                            <Pencil size={15} />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setDeleteTarget({
                                                                    integrationId: integration.id,
                                                                    instance,
                                                                })
                                                            }
                                                            title="Delete instance"
                                                            aria-label={`Delete ${instance.name}`}
                                                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </Card>
                        ))}
                    </div>
                </>
            )}

            {/* Add / Edit Instance Modal */}
            {isModalOpen && (
                <Modal
                    size="sm"
                    title={editingInstance ? "Edit instance" : "Add instance"}
                    description={
                        editingInstance
                            ? "Update the name or endpoint for this scanner instance."
                            : "Configure a new endpoint for this integration."
                    }
                    onClose={closeModal}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={closeModal}
                                disabled={saving}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                form="instance-form"
                                disabled={saving}
                                className={buttonCls("primary")}
                            >
                                {saving ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Saving...
                                    </>
                                ) : editingInstance ? (
                                    "Save changes"
                                ) : (
                                    "Add instance"
                                )}
                            </button>
                        </>
                    }
                >
                    <form
                        id="instance-form"
                        onSubmit={(e) => void saveInstance(e)}
                        className="space-y-4"
                    >
                        <div>
                            <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                Instance name
                            </label>
                            <input
                                type="text"
                                value={instanceName}
                                onChange={(e) => setInstanceName(e.target.value)}
                                placeholder="e.g. Trivy Instance 2"
                                required
                                className={inputCls}
                            />
                        </div>

                        <div>
                            <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                Service endpoint
                            </label>
                            <input
                                type="text"
                                value={endpoint}
                                onChange={(e) => setEndpoint(e.target.value)}
                                placeholder="e.g. localhost:5279"
                                required
                                className={inputCls}
                            />
                        </div>
                    </form>
                </Modal>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <Modal
                    size="sm"
                    title="Delete instance"
                    description={`Are you sure you want to delete "${deleteTarget.instance.name}"?`}
                    onClose={() => {
                        if (deleting) return;
                        setDeleteTarget(null);
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeleteTarget(null)}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => void confirmDeleteInstance()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                            >
                                {deleting ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Deleting...
                                    </>
                                ) : (
                                    "Confirm delete"
                                )}
                            </button>
                        </>
                    }
                >
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        This action will remove{" "}
                        <span className="font-mono text-xs text-zinc-800 dark:text-zinc-200">
                            {deleteTarget.instance.endpoint}
                        </span>{" "}
                        from this integration.
                    </p>
                </Modal>
            )}
        </PageContainer>
    );
}