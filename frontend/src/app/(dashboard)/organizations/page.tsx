"use client";

import { useCallback, useEffect, useState } from "react";
import {
    Building2,
    FolderGit2,
    LayoutGrid,
    List,
    Loader2,
    Pencil,
    Plus,
    Power,
    ShieldOff,
    Users,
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

type OrganizationIntegrationInstance = {
    integrationId: number;
    integrationName: string;
    integrationIsActive: boolean;
    integrationInstanceId: number;
    instanceName: string;
    endpoint: string;
};

type Organization = {
    id: number;
    name: string;
    description: string | null;
    isActive: boolean;
    createdAt: string;
    userCount: number;
    assetCount: number;
    integrationInstances: OrganizationIntegrationInstance[];
};

type IntegrationInstance = {
    id: number;
    name: string;
    endpoint: string;
};

type Integration = {
    id: number;
    name: string;
    isActive: boolean;
    instances: IntegrationInstance[];
};

type StatusFilter = "all" | "active" | "inactive";
type ViewMode = "grid" | "list";

const API = "http://localhost:5245/api/organizations";

const AVATAR_STYLES = [
    "from-indigo-500 to-violet-500",
    "from-sky-500 to-cyan-500",
    "from-emerald-500 to-teal-500",
    "from-amber-500 to-orange-500",
    "from-rose-500 to-pink-500",
];

function getInitials(name: string) {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join("");
}

export default function OrganizationsPage() {
    const { user, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    const isSuperAdmin = user?.roles?.includes("SuperAdmin") ?? false;
    const isAdmin = user?.roles?.includes("Admin") ?? false;
    const canViewOrganizations = isSuperAdmin || isAdmin;

    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [semgrepIntegration, setSemgrepIntegration] = useState<Integration | null>(null);
    const [selectedSemgrepInstanceId, setSelectedSemgrepInstanceId] = useState<number | null>(null);

    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
    const [viewMode, setViewMode] = useState<ViewMode>("grid");

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingOrganization, setEditingOrganization] = useState<Organization | null>(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);
    const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);
    const [statusTarget, setStatusTarget] = useState<Organization | null>(null);

    const fetchOrganizations = useCallback(async () => {
        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            if (!token) {
                setOrganizations([]);
                return;
            }

            const response = await fetch(API, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!response.ok) {
                const data = await response.json().catch(() => null);
                showToast(data?.message || "Organizations could not be loaded.", "error");
                return;
            }

            setOrganizations(await response.json());
        } catch (error) {
            console.error("Organizations connection error:", error);
            showToast("Organizations connection failed.", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    const fetchSemgrepIntegration = useCallback(async () => {
        try {
            const token = localStorage.getItem("token");

            if (!token) return;

            const response = await fetch("http://localhost:5245/api/integrations", {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!response.ok) {
                showToast("Integration information could not be loaded.", "error");
                return;
            }

            const integrations: Integration[] = await response.json();

            const semgrep = integrations.find(
                (integration) => integration.name.toLowerCase() === "semgrep"
            );

            setSemgrepIntegration(semgrep ?? null);
        } catch (error) {
            console.error("Integration loading error:", error);
            showToast("Integration information could not be loaded.", "error");
        }
    }, [showToast]);

    useEffect(() => {
        if (authLoading) return;

        if (canViewOrganizations) {
            void fetchOrganizations();

            if (isSuperAdmin) {
                void fetchSemgrepIntegration();
            }
        } else {
            setLoading(false);
        }
    }, [
        authLoading,
        canViewOrganizations,
        isSuperAdmin,
        fetchOrganizations,
        fetchSemgrepIntegration,
    ]);

    if (authLoading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            </PageContainer>
        );
    }

    if (!user) return null;

    if (!canViewOrganizations) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldOff}
                        title="Access denied"
                        text="You do not have permission to access this page."
                    />
                </Card>
            </PageContainer>
        );
    }

    const activeCount = organizations.filter((o) => o.isActive).length;
    const totalUsers = organizations.reduce((sum, o) => sum + o.userCount, 0);
    const totalAssets = organizations.reduce((sum, o) => sum + o.assetCount, 0);

    const filteredOrganizations = organizations.filter((org) => {
        const q = search.toLowerCase();

        const matchesSearch =
            org.name.toLowerCase().includes(q) ||
            (org.description || "").toLowerCase().includes(q);

        const matchesStatus =
            statusFilter === "all" ||
            (statusFilter === "active" && org.isActive) ||
            (statusFilter === "inactive" && !org.isActive);

        return matchesSearch && matchesStatus;
    });

    const closeModal = () => {
        if (saving) return;

        setIsModalOpen(false);
        setEditingOrganization(null);
        setName("");
        setDescription("");
        setFormError("");
        setSelectedSemgrepInstanceId(null);
    };

    const openCreateModal = () => {
        if (!isSuperAdmin) return;

        setEditingOrganization(null);
        setName("");
        setDescription("");
        setFormError("");

        const firstInstance = semgrepIntegration?.isActive
            ? semgrepIntegration.instances[0]
            : undefined;

        setSelectedSemgrepInstanceId(firstInstance?.id ?? null);
        setIsModalOpen(true);
    };

    const openEditModal = (org: Organization) => {
        if (!isSuperAdmin) return;

        setEditingOrganization(org);
        setName(org.name);
        setDescription(org.description || "");
        setFormError("");

        const currentAssignment = org.integrationInstances?.find(
            (assignment) =>
                assignment.integrationId === semgrepIntegration?.id
        );

        setSelectedSemgrepInstanceId(
            currentAssignment?.integrationInstanceId ?? null
        );

        setIsModalOpen(true);
    };

    const handleSaveOrganization = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!isSuperAdmin) return;

        setFormError("");

        const trimmedName = name.trim();

        if (!trimmedName) {
            return setFormError("Organization name is required.");
        }

        try {
            setSaving(true);

            const token = localStorage.getItem("token");

            if (!token) {
                return showToast("Session information not found.", "error");
            }

            const isEditing = editingOrganization !== null;

            // Mevcut organizasyonun diğer entegrasyon atamalarını koru.
            const existingAssignments =
                editingOrganization?.integrationInstances ?? [];

            // Semgrep aktifse yalnızca seçilen Semgrep instance'ını güncelle.
            // Diğer entegrasyonların atamaları korunur.
            const integrationAssignments = semgrepIntegration?.isActive
                ? [
                    ...existingAssignments
                        .filter(
                            (assignment) =>
                                assignment.integrationId !== semgrepIntegration.id
                        )
                        .map((assignment) => ({
                            integrationId: assignment.integrationId,
                            integrationInstanceId: assignment.integrationInstanceId,
                        })),

                    ...(selectedSemgrepInstanceId !== null
                        ? [
                            {
                                integrationId: semgrepIntegration.id,
                                integrationInstanceId: selectedSemgrepInstanceId,
                            },
                        ]
                        : []),
                ]
                : undefined;

            const requestBody = {
                name: trimmedName,
                description: description.trim() || null,

                // Semgrep pasifse integrationInstances gönderilmez.
                // Böylece mevcut atamalar korunur.
                ...(integrationAssignments !== undefined
                    ? { integrationInstances: integrationAssignments }
                    : {}),
            };

            const response = await fetch(
                isEditing ? `${API}/${editingOrganization.id}` : API,
                {
                    method: isEditing ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(requestBody),
                }
            );

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                const msg =
                    data?.message ||
                    data?.title ||
                    "Organization could not be saved.";

                setFormError(msg);
                showToast(msg, "error");
                return;
            }

            await fetchOrganizations();
            closeModal();

            showToast(
                isEditing
                    ? "Organization successfully updated."
                    : "Organization successfully created.",
                "success"
            );
        } catch (error) {
            console.error("Organization save error:", error);
            setFormError("An error occurred during the operation.");
            showToast("Organization operation failed.", "error");
        } finally {
            setSaving(false);
        }
    };

    const handleStatusChange = (org: Organization) => {
        if (!isSuperAdmin) return;
        setStatusTarget(org);
    };

    const confirmStatusChange = async () => {
        if (!statusTarget || !isSuperAdmin) return;

        const newStatus = !statusTarget.isActive;

        try {
            setUpdatingStatusId(statusTarget.id);

            const token = localStorage.getItem("token");

            if (!token) {
                return showToast("Session information not found.", "error");
            }

            const response = await fetch(`${API}/${statusTarget.id}/status`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ isActive: newStatus }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                showToast(
                    data?.message ||
                    data?.title ||
                    "Organization status could not be updated.",
                    "error"
                );
                return;
            }

            await fetchOrganizations();
            setStatusTarget(null);

            showToast(
                newStatus
                    ? "Organization activated successfully."
                    : "Organization deactivated successfully.",
                "success"
            );
        } catch (error) {
            console.error("Organization status error:", error);
            showToast("Organization status could not be updated.", "error");
        } finally {
            setUpdatingStatusId(null);
        }
    };

    return (
        <PageContainer>
            <PageHeader
                title="Organizations"
                description={
                    isSuperAdmin
                        ? "Manage tenants, team members and linked assets across the platform."
                        : "View your organization details, members and linked assets."
                }
                actions={
                    isSuperAdmin ? (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className={buttonCls("primary")}
                        >
                            <Plus size={16} />
                            Add organization
                        </button>
                    ) : undefined
                }
            />

            {/* KPI cards */}
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card className="flex items-center justify-between p-5">
                    <div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            Organizations
                        </p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">
                            {organizations.length}
                        </p>
                        <p className="mt-0.5 text-xs text-emerald-600 dark:text-emerald-400">
                            {activeCount} active
                        </p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-500/25">
                        <Building2 size={20} />
                    </span>
                </Card>

                <Card className="flex items-center justify-between p-5">
                    <div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            Total users
                        </p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">
                            {totalUsers}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            {isSuperAdmin ? "Across all tenants" : "In your organization"}
                        </p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-200/70 dark:bg-sky-500/15 dark:text-sky-400 dark:ring-sky-500/25">
                        <Users size={20} />
                    </span>
                </Card>

                <Card className="flex items-center justify-between p-5">
                    <div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            Total assets
                        </p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">
                            {totalAssets}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            Monitored repositories
                        </p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/25">
                        <FolderGit2 size={20} />
                    </span>
                </Card>
            </div>

            {/* Toolbar */}
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <SearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Search organizations..."
                    className="sm:max-w-xs sm:flex-1"
                />

                <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                    {(["all", "active", "inactive"] as StatusFilter[]).map((key) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setStatusFilter(key)}
                            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${statusFilter === key
                                    ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                                    : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                                }`}
                        >
                            {key}
                        </button>
                    ))}
                </div>

                <div className="inline-flex self-start rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900 sm:ml-auto sm:self-auto">
                    <button
                        type="button"
                        onClick={() => setViewMode("grid")}
                        aria-label="Grid view"
                        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${viewMode === "grid"
                                ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                                : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                            }`}
                    >
                        <LayoutGrid size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode("list")}
                        aria-label="List view"
                        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${viewMode === "list"
                                ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                                : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                            }`}
                    >
                        <List size={16} />
                    </button>
                </div>
            </div>

            {/* Content */}
            {loading ? (
                <div className="flex justify-center py-16">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            ) : filteredOrganizations.length === 0 ? (
                <Card>
                    <EmptyState
                        icon={Building2}
                        title={
                            search || statusFilter !== "all"
                                ? "No matching organizations"
                                : "No organizations yet"
                        }
                        text={
                            search || statusFilter !== "all"
                                ? "Try adjusting your search or status filter."
                                : isSuperAdmin
                                    ? "Create your first organization to get started."
                                    : "No organization is assigned to your account."
                        }
                    />
                </Card>
            ) : viewMode === "grid" ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredOrganizations.map((org) => {
                        const gradient = AVATAR_STYLES[org.id % AVATAR_STYLES.length];

                        return (
                            <Card
                                key={org.id}
                                className="flex flex-col p-5 transition-all hover:border-indigo-300/80 hover:shadow-sm dark:hover:border-indigo-500/40"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span
                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xs font-semibold text-white shadow-sm ${gradient}`}
                                        >
                                            {getInitials(org.name)}
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                                                {org.name}
                                            </h3>
                                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                                Since {new Date(org.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                    </div>
                                    <Badge dot tone={org.isActive ? "success" : "neutral"}>
                                        {org.isActive ? "Active" : "Inactive"}
                                    </Badge>
                                </div>

                                <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-zinc-500 dark:text-zinc-400">
                                    {org.description || "No description provided."}
                                </p>

                                <div className="mt-4 grid grid-cols-2 gap-2.5">
                                    <div className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800/50">
                                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                            Users
                                        </p>
                                        <p className="text-sm font-semibold tabular-nums">
                                            {org.userCount}
                                        </p>
                                    </div>
                                    <div className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800/50">
                                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                            Assets
                                        </p>
                                        <p className="text-sm font-semibold tabular-nums">
                                            {org.assetCount}
                                        </p>
                                    </div>
                                </div>

                                {isSuperAdmin && (
                                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(org)}
                                            className={buttonCls("ghost", "px-2.5 py-1.5 text-xs")}
                                        >
                                            <Pencil size={13} />
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            disabled={updatingStatusId === org.id}
                                            onClick={() => handleStatusChange(org)}
                                            className={buttonCls(
                                                org.isActive ? "danger" : "ghost",
                                                org.isActive
                                                    ? "px-2.5 py-1.5 text-xs"
                                                    : "px-2.5 py-1.5 text-xs text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
                                            )}
                                        >
                                            <Power size={13} />
                                            {updatingStatusId === org.id
                                                ? "Updating..."
                                                : org.isActive
                                                    ? "Deactivate"
                                                    : "Activate"}
                                        </button>
                                    </div>
                                )}
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={table.th}>Organization</th>
                                    <th className={table.th}>Users</th>
                                    <th className={table.th}>Assets</th>
                                    <th className={table.th}>Created</th>
                                    <th className={table.th}>Status</th>
                                    {isSuperAdmin && (
                                        <th className={`${table.th} text-right`}>Actions</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {filteredOrganizations.map((org) => {
                                    const gradient = AVATAR_STYLES[org.id % AVATAR_STYLES.length];

                                    return (
                                        <tr key={org.id} className={table.row}>
                                            <td className={table.td}>
                                                <div className="flex items-center gap-3">
                                                    <span
                                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-[11px] font-semibold text-white ${gradient}`}
                                                    >
                                                        {getInitials(org.name)}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                                                            {org.name}
                                                        </p>
                                                        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                                            {org.description || "No description"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className={`${table.td} tabular-nums`}>
                                                {org.userCount}
                                            </td>
                                            <td className={`${table.td} tabular-nums`}>
                                                {org.assetCount}
                                            </td>
                                            <td className={table.td}>
                                                {new Date(org.createdAt).toLocaleDateString()}
                                            </td>
                                            <td className={table.td}>
                                                <Badge dot tone={org.isActive ? "success" : "neutral"}>
                                                    {org.isActive ? "Active" : "Inactive"}
                                                </Badge>
                                            </td>
                                            {isSuperAdmin && (
                                                <td className={`${table.td} text-right`}>
                                                    <div className="flex justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(org)}
                                                            className={buttonCls("ghost", "px-2.5 py-1.5 text-xs")}
                                                        >
                                                            <Pencil size={13} />
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={updatingStatusId === org.id}
                                                            onClick={() => handleStatusChange(org)}
                                                            className={buttonCls(
                                                                org.isActive ? "danger" : "ghost",
                                                                org.isActive
                                                                    ? "px-2.5 py-1.5 text-xs"
                                                                    : "px-2.5 py-1.5 text-xs text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
                                                            )}
                                                        >
                                                            {updatingStatusId === org.id
                                                                ? "Updating..."
                                                                : org.isActive
                                                                    ? "Deactivate"
                                                                    : "Activate"}
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                Showing {filteredOrganizations.length} of {organizations.length} organizations
            </p>

            {/* Create / Edit Organization Modal */}
            {isSuperAdmin && isModalOpen && (
                <Modal
                    size="sm"
                    title={editingOrganization ? "Edit organization" : "Add organization"}
                    description={
                        editingOrganization
                            ? "Update organization information."
                            : "Create a new organization."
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
                                form="organization-form"
                                disabled={saving}
                                className={buttonCls("primary")}
                            >
                                {saving
                                    ? "Saving..."
                                    : editingOrganization
                                        ? "Save changes"
                                        : "Add organization"}
                            </button>
                        </>
                    }
                >
                    <form
                        id="organization-form"
                        onSubmit={handleSaveOrganization}
                        className="space-y-4"
                    >
                        {formError && (
                            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                                {formError}
                            </div>
                        )}

                        <Field label="Organization name" htmlFor="organizationName">
                            <input
                                id="organizationName"
                                type="text"
                                maxLength={200}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                                className={inputCls}
                            />
                        </Field>

                        <Field label="Description" htmlFor="organizationDescription">
                            <textarea
                                id="organizationDescription"
                                rows={4}
                                maxLength={1000}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className={`${inputCls} resize-none`}
                            />
                        </Field>

                        {/* Semgrep Instance Assignment */}
                        {semgrepIntegration && (
                            <Field label="Semgrep instance" htmlFor="semgrepInstance">
                                {semgrepIntegration.isActive ? (
                                    <>
                                        <select
                                            id="semgrepInstance"
                                            value={selectedSemgrepInstanceId ?? ""}
                                            onChange={(e) =>
                                                setSelectedSemgrepInstanceId(
                                                    e.target.value
                                                        ? Number(e.target.value)
                                                        : null
                                                )
                                            }
                                            className={inputCls}
                                        >
                                            <option value="">No instance assigned</option>

                                            {semgrepIntegration.instances.map((instance) => (
                                                <option key={instance.id} value={instance.id}>
                                                    {instance.name} ({instance.endpoint})
                                                </option>
                                            ))}
                                        </select>

                                        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                            Scans for this organization will use the selected Semgrep instance.
                                        </p>
                                    </>
                                ) : (
                                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-zinc-400">
                                        Semgrep is inactive. The existing organization assignment will be preserved.
                                    </div>
                                )}
                            </Field>
                        )}
                    </form>
                </Modal>
            )}

            {/* Organization Status Modal */}
            {isSuperAdmin && statusTarget && (
                <Modal
                    size="sm"
                    title={
                        statusTarget.isActive
                            ? "Deactivate organization"
                            : "Activate organization"
                    }
                    description={`Are you sure you want to ${statusTarget.isActive ? "deactivate" : "activate"
                        } "${statusTarget.name}"?`}
                    onClose={() => {
                        if (updatingStatusId !== null) return;
                        setStatusTarget(null);
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={updatingStatusId !== null}
                                onClick={() => setStatusTarget(null)}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={updatingStatusId !== null}
                                onClick={() => void confirmStatusChange()}
                                className={
                                    statusTarget.isActive
                                        ? "inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                                        : "inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                                }
                            >
                                {updatingStatusId !== null ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Updating...
                                    </>
                                ) : statusTarget.isActive ? (
                                    "Confirm deactivate"
                                ) : (
                                    "Confirm activate"
                                )}
                            </button>
                        </>
                    }
                >
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        {statusTarget.isActive
                            ? "Users in this organization may lose access until it is reactivated."
                            : "Users in this organization will be able to access the platform again."}
                    </p>
                </Modal>
            )}
        </PageContainer>
    );
}