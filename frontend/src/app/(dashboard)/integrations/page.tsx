
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, Pencil, Trash2, X, Server } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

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

    const [integrations, setIntegrations] = useState<Integration[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [selectedIntegrationId, setSelectedIntegrationId] = useState<number | null>(null);
    const [editingInstance, setEditingInstance] = useState<Instance | null>(null);

    const [instanceName, setInstanceName] = useState("");
    const [endpoint, setEndpoint] = useState("");

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    const activeCount = integrations.filter(
        (integration) => integration.isActive
    ).length;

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
        if (!token) return;

        const newStatus = !integration.isActive;

        setError("");

        try {
            await apiRequest(`/${integration.id}/status`, token, {
                method: "PUT",
                body: JSON.stringify({
                    isActive: newStatus,
                }),
            });

            setIntegrations((current) =>
                current.map((item) =>
                    item.id === integration.id
                        ? { ...item, isActive: newStatus }
                        : item
                )
            );
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not update integration status."
            );
        }
    };

    const openAddModal = (integrationId: number) => {
        setSelectedIntegrationId(integrationId);
        setEditingInstance(null);
        setInstanceName("");
        setEndpoint("");
        setIsModalOpen(true);
    };

    const openEditModal = (
        integrationId: number,
        instance: Instance
    ) => {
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
            setError("Instance name and endpoint are required.");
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
            } else {
                await apiRequest(
                    `/${selectedIntegrationId}/instances`,
                    token,
                    {
                        method: "POST",
                        body: JSON.stringify(requestData),
                    }
                );
            }

            setIsModalOpen(false);
            setEditingInstance(null);

            await loadIntegrations();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not save instance."
            );
        } finally {
            setSaving(false);
        }
    };

    const deleteInstance = async (
        integrationId: number,
        instanceId: number
    ) => {
        if (!token) return;

        if (!window.confirm("Are you sure you want to delete this instance?")) {
            return;
        }

        setError("");

        try {
            await apiRequest(
                `/${integrationId}/instances/${instanceId}`,
                token,
                {
                    method: "DELETE",
                }
            );

            await loadIntegrations();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not delete instance."
            );
        }
    };

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Integrations
                </h1>
                <p className="mt-2 text-sm text-gray-500">
                    Manage connected security scanning tools and services.
                </p>
            </div>

            {error && (
                <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="py-16 text-center text-sm text-gray-500">
                    Loading integrations...
                </div>
            ) : (
                <>
                    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                            <p className="text-sm text-gray-500">
                                Total Integrations
                            </p>
                            <p className="mt-2 text-2xl font-bold text-gray-900">
                                {integrations.length}
                            </p>
                        </div>

                        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                            <p className="text-sm text-gray-500">
                                Active Integrations
                            </p>
                            <p className="mt-2 text-2xl font-bold text-green-600">
                                {activeCount}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                        {integrations.map((integration) => (
                            <div
                                key={integration.id}
                                className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition hover:shadow-md"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gray-50 p-2">
                                            <img
                                                src={integration.logo}
                                                alt={`${integration.name} logo`}
                                                className="h-full w-full object-contain"
                                            />
                                        </div>

                                        <div>
                                            <h2 className="text-base font-semibold text-gray-900">
                                                {integration.name}
                                            </h2>
                                            <p className="mt-1 text-xs text-gray-500">
                                                {integration.description}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <span
                                            className={`text-xs font-medium ${integration.isActive
                                                ? "text-green-700"
                                                : "text-gray-500"
                                                }`}
                                        >
                                            {integration.isActive ? "Active" : "Inactive"}
                                        </span>

                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={integration.isActive}
                                            aria-label={`${integration.name} status`}
                                            onClick={() =>
                                                void toggleIntegration(integration)
                                            }
                                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${integration.isActive
                                                ? "bg-green-600"
                                                : "bg-gray-300"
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

                                <div className="mt-6 border-t border-gray-100 pt-4">
                                    <div className="mb-4 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Server size={16} className="text-gray-500" />
                                            <h3 className="text-sm font-semibold text-gray-800">
                                                Instances ({integration.instances.length})
                                            </h3>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => openAddModal(integration.id)}
                                            className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                                        >
                                            <Plus size={14} />
                                            Add Instance
                                        </button>
                                    </div>

                                    {integration.instances.length === 0 ? (
                                        <div className="rounded-lg border border-dashed border-gray-300 py-6 text-center">
                                            <p className="text-sm text-gray-500">
                                                No instances added yet.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {integration.instances.map((instance) => (
                                                <div
                                                    key={instance.id}
                                                    className="rounded-lg border border-gray-200 bg-gray-50 p-4"
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-medium text-gray-800">
                                                                {instance.name}
                                                            </p>

                                                            <p className="mt-2 break-all text-xs text-gray-600">
                                                                <span className="font-medium text-gray-500">
                                                                    Endpoint:
                                                                </span>{" "}
                                                                {instance.endpoint}
                                                            </p>
                                                        </div>

                                                        <div className="flex shrink-0 items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openEditModal(
                                                                        integration.id,
                                                                        instance
                                                                    )
                                                                }
                                                                title="Edit instance"
                                                                className="rounded-lg p-2 text-gray-500 transition hover:bg-blue-100 hover:text-blue-700"
                                                            >
                                                                <Pencil size={15} />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    void deleteInstance(
                                                                        integration.id,
                                                                        instance.id
                                                                    )
                                                                }
                                                                title="Delete instance"
                                                                className="rounded-lg p-2 text-gray-500 transition hover:bg-red-100 hover:text-red-600"
                                                            >
                                                                <Trash2 size={15} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="text-lg font-semibold text-gray-900">
                                {editingInstance ? "Edit Instance" : "Add Instance"}
                            </h2>

                            <button
                                type="button"
                                onClick={closeModal}
                                disabled={saving}
                                className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={(e) => void saveInstance(e)} className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                                    Instance Name
                                </label>
                                <input
                                    type="text"
                                    value={instanceName}
                                    onChange={(e) => setInstanceName(e.target.value)}
                                    placeholder="e.g. Trivy Instance 2"
                                    required
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                                    Service Endpoint
                                </label>
                                <input
                                    type="text"
                                    value={endpoint}
                                    onChange={(e) => setEndpoint(e.target.value)}
                                    placeholder="e.g. localhost:5279"
                                    required
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />
                            </div>

                            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={saving}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {saving
                                        ? "Saving..."
                                        : editingInstance
                                            ? "Save Changes"
                                            : "Add Instance"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
