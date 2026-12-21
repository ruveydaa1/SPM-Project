"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
    ChevronDown,
    KeyRound,
    Loader2,
    Lock,
    Pencil,
    Plus,
    RotateCcw,
    Save,
    Shield,
    ShieldOff,
    Trash2,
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

const API_URL = "http://localhost:5245";

type SettingsTab = "roles" | "permissions";

type Permission = {
    id: number;
    name: string;
    description: string;
    module: string;
};

type Role = {
    id: number;
    name: string;
    isSystemRole: boolean;
    permissions: Permission[];
};

type UserItem = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    roles: string[];
    isActive: boolean;
};

export default function SettingsPage() {
    const {
        user,
        hasPermission,
        isLoading: authLoading,
    } = useAuth();
    const { showToast } = useToast();

    const canManageSettings =
        (user?.roles?.some(
            (role) => role === "SuperAdmin" || role === "Admin"
        ) ?? false) && hasPermission("roles.manage");

    const [activeTab, setActiveTab] = useState<SettingsTab>("roles");

    const [roles, setRoles] = useState<Role[]>([]);
    const [users, setUsers] = useState<UserItem[]>([]);
    const [permissions, setPermissions] = useState<Permission[]>([]);
    const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
    const [selectedPermissionIds, setSelectedPermissionIds] = useState<number[]>([]);
    const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Modals
    const [showNewRoleModal, setShowNewRoleModal] = useState(false);
    const [newRoleName, setNewRoleName] = useState("");
    const [renamingRole, setRenamingRole] = useState<Role | null>(null);
    const [renameValue, setRenameValue] = useState("");
    const [deletingRole, setDeletingRole] = useState<Role | null>(null);

    const [roleSearch, setRoleSearch] = useState("");
    const [permissionSearch, setPermissionSearch] = useState("");

    const getToken = () => localStorage.getItem("token");

    const selectedRole = useMemo(
        () => roles.find((role) => role.id === selectedRoleId) ?? null,
        [roles, selectedRoleId]
    );

    const isSystemRole = selectedRole?.isSystemRole ?? false;

    const groupedPermissions = useMemo(
        () =>
            permissions.reduce<Record<string, Permission[]>>((groups, permission) => {
                if (!groups[permission.module]) {
                    groups[permission.module] = [];
                }
                groups[permission.module].push(permission);
                return groups;
            }, {}),
        [permissions]
    );

    const filteredRoles = useMemo(
        () =>
            roles.filter((role) =>
                role.name.toLowerCase().includes(roleSearch.trim().toLowerCase())
            ),
        [roles, roleSearch]
    );

    const systemRoles = useMemo(
        () => filteredRoles.filter((role) => role.isSystemRole),
        [filteredRoles]
    );

    const customRoles = useMemo(
        () => filteredRoles.filter((role) => !role.isSystemRole),
        [filteredRoles]
    );

    const filteredGroupedPermissions = useMemo(() => {
        const q = permissionSearch.trim().toLowerCase();
        return Object.entries(groupedPermissions)
            .map(
                ([module, modulePermissions]) =>
                    [
                        module,
                        modulePermissions.filter((permission) =>
                            `${permission.description} ${permission.name} ${permission.module}`
                                .toLowerCase()
                                .includes(q)
                        ),
                    ] as [string, Permission[]]
            )
            .filter(([, modulePermissions]) => modulePermissions.length > 0);
    }, [groupedPermissions, permissionSearch]);

    const getRoleUsers = useCallback(
        (targetRoleName: string) =>
            users.filter((u) =>
                u.roles?.some((r) => r.toLowerCase() === targetRoleName.toLowerCase())
            ),
        [users]
    );

    const hasUnsavedPermissions = useMemo(() => {
        if (!selectedRole || isSystemRole) return false;
        const original = selectedRole.permissions.map((p) => p.id).sort((a, b) => a - b);
        const current = [...selectedPermissionIds].sort((a, b) => a - b);
        if (original.length !== current.length) return true;
        return original.some((id, idx) => id !== current[idx]);
    }, [selectedRole, isSystemRole, selectedPermissionIds]);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const authToken = getToken();

            if (!authToken) {
                showToast("Authentication token not found.", "error");
                return;
            }

            const headers = { Authorization: `Bearer ${authToken}` };

            const [rolesResponse, permissionsResponse, usersResponse] = await Promise.all([
                fetch(`${API_URL}/api/roles`, { headers, cache: "no-store" }),
                fetch(`${API_URL}/api/roles/permissions`, { headers, cache: "no-store" }),
                fetch(`${API_URL}/api/users`, { headers, cache: "no-store" }),
            ]);

            if (!rolesResponse.ok || !permissionsResponse.ok || !usersResponse.ok) {
                throw new Error("Settings data could not be loaded.");
            }

            const rolesData: Role[] = await rolesResponse.json();
            const permissionsData: Permission[] = await permissionsResponse.json();
            const usersData: UserItem[] = await usersResponse.json();

            setRoles(rolesData);
            setPermissions(permissionsData);
            setUsers(usersData);

            // İlk modülü varsayılan olarak açık bırak
            const modules = Array.from(new Set(permissionsData.map((p) => p.module)));
            setExpandedModules((prev) => {
                if (Object.keys(prev).length > 0) return prev;
                const initial: Record<string, boolean> = {};
                modules.forEach((mod, idx) => {
                    initial[mod] = idx === 0;
                });
                return initial;
            });

            if (rolesData.length > 0) {
                setSelectedRoleId((currentId) =>
                    currentId && rolesData.some((r) => r.id === currentId)
                        ? currentId
                        : rolesData[0].id
                );
            }
        } catch (error) {
            console.error("Settings loading error:", error);
            showToast("Could not load roles and permissions.", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        if (authLoading) return;
        if (!canManageSettings) {
            setLoading(false);
            return;
        }
        void fetchData();
    }, [authLoading, canManageSettings, fetchData]);

    useEffect(() => {
        if (selectedRole) {
            setSelectedPermissionIds(selectedRole.permissions.map((p) => p.id));
        }
    }, [selectedRole]);

    const handleCreateRole = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const name = newRoleName.trim();

        if (!name) {
            showToast("Please enter a role name.", "error");
            return;
        }

        try {
            setSaving(true);
            const response = await fetch(`${API_URL}/api/roles`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${getToken()}`,
                },
                body: JSON.stringify({ name, permissionIds: [] }),
            });

            const data = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(data?.message || "Role could not be created.");
            }

            setNewRoleName("");
            setShowNewRoleModal(false);
            await fetchData();
            if (data?.id) setSelectedRoleId(data.id);

            showToast("Role created successfully.", "success");
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : "Role creation failed.",
                "error"
            );
        } finally {
            setSaving(false);
        }
    };

    const handleRenameRole = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!renamingRole || renamingRole.isSystemRole) return;
        const name = renameValue.trim();

        if (!name) {
            showToast("Role name cannot be empty.", "error");
            return;
        }

        try {
            setSaving(true);
            const response = await fetch(`${API_URL}/api/roles/${renamingRole.id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${getToken()}`,
                },
                body: JSON.stringify({ name }),
            });

            const data = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(data?.message || "Role could not be updated.");
            }

            setRenamingRole(null);
            setRenameValue("");
            await fetchData();
            showToast("Role name updated successfully.", "success");
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : "Role update failed.",
                "error"
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteRole = async () => {
        if (!deletingRole || deletingRole.isSystemRole) return;

        try {
            setSaving(true);
            const response = await fetch(`${API_URL}/api/roles/${deletingRole.id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${getToken()}` },
            });

            const data = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(data?.message || "Role could not be deleted.");
            }

            if (selectedRoleId === deletingRole.id) {
                setSelectedRoleId(null);
            }
            setDeletingRole(null);
            await fetchData();
            showToast("Role deleted successfully.", "success");
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : "Role deletion failed.",
                "error"
            );
        } finally {
            setSaving(false);
        }
    };

    const handleSavePermissions = async () => {
        if (!selectedRole || isSystemRole) return;

        try {
            setSaving(true);
            const response = await fetch(
                `${API_URL}/api/roles/${selectedRole.id}/permissions`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${getToken()}`,
                    },
                    body: JSON.stringify({ permissionIds: selectedPermissionIds }),
                }
            );

            const data = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(data?.message || "Permissions could not be saved.");
            }

            await fetchData();
            showToast("Permissions updated successfully.", "success");
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : "Permission update failed.",
                "error"
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDiscardPermissions = () => {
        if (!selectedRole) return;
        setSelectedPermissionIds(selectedRole.permissions.map((p) => p.id));
    };

    const togglePermission = (permissionId: number) => {
        setSelectedPermissionIds((current) =>
            current.includes(permissionId)
                ? current.filter((id) => id !== permissionId)
                : [...current, permissionId]
        );
    };

    const toggleModulePermissions = (modulePermissions: Permission[]) => {
        const moduleIds = modulePermissions.map((p) => p.id);
        const allSelected = moduleIds.every((id) => selectedPermissionIds.includes(id));

        setSelectedPermissionIds((current) =>
            allSelected
                ? current.filter((id) => !moduleIds.includes(id))
                : [...new Set([...current, ...moduleIds])]
        );
    };

    const toggleAccordion = (moduleName: string) => {
        setExpandedModules((prev) => ({
            ...prev,
            [moduleName]: !prev[moduleName],
        }));
    };

    const setAllAccordions = (expanded: boolean) => {
        const next: Record<string, boolean> = {};
        Object.keys(groupedPermissions).forEach((mod) => {
            next[mod] = expanded;
        });
        setExpandedModules(next);
    };

    const renderRoleTable = (roleList: Role[], isSystemSection: boolean) => (
        <div className="overflow-x-auto">
            <table className="w-full text-left">
                <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <tr>
                        <th className={table.th}>Role</th>
                        <th className={table.th}>Users</th>
                        <th className={table.th}>Permissions</th>
                        <th className={`${table.th} text-right`}>Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {roleList.map((role) => {
                        const assignedUsers = getRoleUsers(role.name);
                        const permCount = role.permissions.length;
                        const totalPerms = permissions.length || 1;
                        const pct = Math.min(100, Math.round((permCount / totalPerms) * 100));

                        return (
                            <tr key={role.id} className={table.row}>
                                <td className={table.td}>
                                    <div className="flex items-center gap-3">
                                        <span
                                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ${isSystemSection
                                                    ? "bg-zinc-100 text-zinc-600 ring-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
                                                    : "bg-indigo-50 text-indigo-600 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-500/25"
                                                }`}
                                        >
                                            {isSystemSection ? <Lock size={14} /> : <Shield size={14} />}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                                                {role.name}
                                            </p>
                                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                                {isSystemSection ? "Protected system role" : "Custom editable role"}
                                            </p>
                                        </div>
                                    </div>
                                </td>

                                <td className={table.td}>
                                    <div className="flex items-center gap-2">
                                        <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                            <Users size={12} />
                                            {assignedUsers.length}
                                        </span>
                                        {assignedUsers.length > 0 && (
                                            <span
                                                title={assignedUsers
                                                    .map((u) => `${u.firstName} ${u.lastName}`)
                                                    .join(", ")}
                                                className="hidden max-w-[160px] truncate text-xs text-zinc-400 dark:text-zinc-500 sm:inline"
                                            >
                                                {assignedUsers
                                                    .slice(0, 2)
                                                    .map((u) => `${u.firstName} ${u.lastName}`)
                                                    .join(", ")}
                                                {assignedUsers.length > 2
                                                    ? ` +${assignedUsers.length - 2}`
                                                    : ""}
                                            </span>
                                        )}
                                    </div>
                                </td>

                                <td className={table.td}>
                                    <div className="flex items-center gap-3">
                                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                                            <div
                                                className={`h-full rounded-full ${isSystemSection
                                                        ? "bg-zinc-400 dark:bg-zinc-500"
                                                        : "bg-indigo-600 dark:bg-indigo-500"
                                                    }`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                        <span className="text-xs font-medium tabular-nums text-zinc-600 dark:text-zinc-400">
                                            {permCount} / {permissions.length}
                                        </span>
                                    </div>
                                </td>

                                <td className={`${table.td} text-right`}>
                                    <div className="inline-flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedRoleId(role.id);
                                                setActiveTab("permissions");
                                            }}
                                            className={buttonCls("secondary", "px-2.5 py-1.5 text-xs")}
                                        >
                                            <KeyRound size={13} />
                                            Permissions
                                        </button>

                                        {!isSystemSection && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setRenamingRole(role);
                                                        setRenameValue(role.name);
                                                    }}
                                                    title="Rename role"
                                                    aria-label={`Rename ${role.name}`}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:text-zinc-400 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-400"
                                                >
                                                    <Pencil size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeletingRole(role)}
                                                    title="Delete role"
                                                    aria-label={`Delete ${role.name}`}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );

    if (authLoading || loading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            </PageContainer>
        );
    }

    if (!canManageSettings) {
        return (
            <PageContainer>
                <Card>
                    <EmptyState
                        icon={ShieldOff}
                        title="Access denied"
                        text="You do not have permission to access Settings."
                    />
                </Card>
            </PageContainer>
        );
    }

    const tabs: {
        id: SettingsTab;
        label: string;
        description: string;
        icon: typeof Shield;
        count: number;
    }[] = [
            {
                id: "roles",
                label: "Roles",
                description: "Create & manage roles",
                icon: Shield,
                count: roles.length,
            },
            {
                id: "permissions",
                label: "Permissions",
                description: "Module accordions",
                icon: KeyRound,
                count: permissions.length,
            },
        ];

    const allModulesExpanded =
        filteredGroupedPermissions.length > 0 &&
        filteredGroupedPermissions.every(([mod]) => expandedModules[mod]);

    return (
        <PageContainer>
            <PageHeader
                title="Settings"
                description="Manage application roles and module-level permissions."
                actions={
                    <button
                        type="button"
                        onClick={() => {
                            setNewRoleName("");
                            setShowNewRoleModal(true);
                        }}
                        className={buttonCls("primary")}
                    >
                        <Plus size={15} />
                        New role
                    </button>
                }
            />

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                {/* Left Vertical Navigation Tabs */}
                <Card className="p-2 lg:col-span-3">
                    <nav role="tablist" aria-label="Settings sections" className="flex flex-row gap-1 lg:flex-col">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex flex-1 items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors lg:flex-none ${isActive
                                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                                            : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
                                        }`}
                                >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        <span
                                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${isActive
                                                    ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
                                                    : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                                                }`}
                                        >
                                            <Icon size={16} />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium">{tab.label}</p>
                                            <p className="hidden truncate text-[11px] text-zinc-500 dark:text-zinc-400 lg:block">
                                                {tab.description}
                                            </p>
                                        </div>
                                    </div>
                                    <span
                                        className={`hidden rounded-md px-2 py-0.5 text-xs font-medium tabular-nums sm:inline-block ${isActive
                                                ? "bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200"
                                                : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                                            }`}
                                    >
                                        {tab.count}
                                    </span>
                                </button>
                            );
                        })}
                    </nav>
                </Card>

                {/* Right Content Area */}
                <div className="space-y-5 lg:col-span-9">
                    {activeTab === "roles" ? (
                        <div className="space-y-5">
                            {/* Search Bar */}
                            <Card className="p-4">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <SearchInput
                                        value={roleSearch}
                                        onChange={setRoleSearch}
                                        placeholder="Search roles..."
                                        className="flex-1 sm:max-w-sm"
                                    />
                                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                        {systemRoles.length} system · {customRoles.length} custom
                                    </p>
                                </div>
                            </Card>

                            {filteredRoles.length === 0 ? (
                                <Card>
                                    <EmptyState
                                        icon={Shield}
                                        title="No roles found"
                                        text="Try adjusting your search or create a new custom role."
                                    />
                                </Card>
                            ) : (
                                <>
                                    {/* Custom Roles */}
                                    <Card className="overflow-hidden">
                                        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
                                            <div>
                                                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                    Custom Roles
                                                </h2>
                                                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                    Editable roles tailored for your teams.
                                                </p>
                                            </div>
                                            <Badge tone="info">{customRoles.length}</Badge>
                                        </div>
                                        {customRoles.length === 0 ? (
                                            <div className="px-5 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                                                No custom roles yet. Click <strong>New role</strong> to create one.
                                            </div>
                                        ) : (
                                            renderRoleTable(customRoles, false)
                                        )}
                                    </Card>

                                    {/* System Roles */}
                                    <Card className="overflow-hidden">
                                        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
                                            <div>
                                                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                    System Roles
                                                </h2>
                                                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                    Built-in roles protected from renaming or deletion.
                                                </p>
                                            </div>
                                            <Badge tone="neutral">{systemRoles.length}</Badge>
                                        </div>
                                        {systemRoles.length === 0 ? (
                                            <div className="px-5 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                                                No matching system roles.
                                            </div>
                                        ) : (
                                            renderRoleTable(systemRoles, true)
                                        )}
                                    </Card>
                                </>
                            )}
                        </div>
                    ) : (
                        /* Permissions Collapsible Accordion View */
                        <div className="space-y-4">
                            <Card className="p-5">
                                {/* Horizontal Role Pills */}
                                <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 pb-4 dark:border-zinc-800">
                                    {roles.map((r) => {
                                        const isSelected = selectedRoleId === r.id;
                                        return (
                                            <button
                                                key={r.id}
                                                type="button"
                                                onClick={() => setSelectedRoleId(r.id)}
                                                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${isSelected
                                                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                                                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                                    }`}
                                            >
                                                {r.name}
                                                {r.isSystemRole && (
                                                    <Lock
                                                        size={11}
                                                        className={
                                                            isSelected
                                                                ? "text-indigo-100"
                                                                : "text-zinc-400"
                                                        }
                                                    />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Search & Accordion Controls */}
                                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <SearchInput
                                        value={permissionSearch}
                                        onChange={setPermissionSearch}
                                        placeholder="Search permissions or modules..."
                                        className="flex-1 sm:max-w-sm"
                                    />

                                    <div className="flex items-center gap-3">
                                        {selectedRole && (
                                            <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                                <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                                    {selectedPermissionIds.length}
                                                </span>{" "}
                                                / {permissions.length} enabled
                                            </span>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => setAllAccordions(!allModulesExpanded)}
                                            className="text-xs font-medium text-indigo-600 transition-colors hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
                                        >
                                            {allModulesExpanded ? "Collapse all" : "Expand all"}
                                        </button>
                                    </div>
                                </div>

                                {isSystemRole && (
                                    <div className="mt-4 flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                                        <Lock size={14} className="shrink-0 text-zinc-400" />
                                        <span>
                                            <strong>{selectedRole?.name}</strong> is a protected system role. Its permissions are read-only.
                                        </span>
                                    </div>
                                )}
                            </Card>

                            {/* Accordion Module List */}
                            {filteredGroupedPermissions.length === 0 ? (
                                <Card className="py-12 text-center">
                                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                        No permissions found matching your search.
                                    </p>
                                </Card>
                            ) : (
                                <div className="space-y-3">
                                    {filteredGroupedPermissions.map(
                                        ([module, modulePermissions]) => {
                                            const selectedCount = modulePermissions.filter((p) =>
                                                selectedPermissionIds.includes(p.id)
                                            ).length;
                                            const totalCount = modulePermissions.length;
                                            const pct = totalCount > 0 ? (selectedCount / totalCount) * 100 : 0;
                                            const allSelected = selectedCount === totalCount;
                                            const isExpanded =
                                                permissionSearch.trim().length > 0 ||
                                                Boolean(expandedModules[module]);

                                            return (
                                                <Card key={module} className="overflow-hidden">
                                                    <div className="flex items-center justify-between gap-4 px-5 py-4">
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleAccordion(module)}
                                                            aria-expanded={isExpanded}
                                                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                                                        >
                                                            <span
                                                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 transition-transform dark:bg-zinc-800 dark:text-zinc-400 ${isExpanded ? "rotate-180" : ""
                                                                    }`}
                                                            >
                                                                <ChevronDown size={15} />
                                                            </span>

                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center gap-2.5">
                                                                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                                        {module}
                                                                    </h3>
                                                                    <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                                                                        {selectedCount} / {totalCount} enabled
                                                                    </span>
                                                                </div>

                                                                <div className="mt-1.5 h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                                                                    <div
                                                                        className="h-full rounded-full bg-indigo-600 transition-all duration-300 dark:bg-indigo-500"
                                                                        style={{ width: `${pct}%` }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </button>

                                                        {!isSystemRole && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    toggleModulePermissions(modulePermissions)
                                                                }
                                                                className="shrink-0 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                                            >
                                                                {allSelected ? "Clear all" : "Select all"}
                                                            </button>
                                                        )}
                                                    </div>

                                                    {isExpanded && (
                                                        <div className="divide-y divide-zinc-100 border-t border-zinc-100 px-5 dark:divide-zinc-800 dark:border-zinc-800">
                                                            {modulePermissions.map((permission) => {
                                                                const enabled = selectedPermissionIds.includes(
                                                                    permission.id
                                                                );

                                                                return (
                                                                    <div
                                                                        key={permission.id}
                                                                        className="flex items-center justify-between gap-4 py-3.5"
                                                                    >
                                                                        <div className="min-w-0">
                                                                            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                                                                                {permission.description}
                                                                            </p>
                                                                            <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                                                                                {permission.name}
                                                                            </p>
                                                                        </div>

                                                                        <button
                                                                            type="button"
                                                                            role="switch"
                                                                            aria-checked={enabled}
                                                                            aria-label={permission.description}
                                                                            disabled={isSystemRole}
                                                                            onClick={() =>
                                                                                togglePermission(permission.id)
                                                                            }
                                                                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 dark:focus:ring-offset-zinc-900 ${enabled
                                                                                    ? "bg-indigo-600"
                                                                                    : "bg-zinc-300 dark:bg-zinc-700"
                                                                                }`}
                                                                        >
                                                                            <span
                                                                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${enabled
                                                                                        ? "translate-x-6"
                                                                                        : "translate-x-1"
                                                                                    }`}
                                                                            />
                                                                        </button>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </Card>
                                            );
                                        }
                                    )}
                                </div>
                            )}

                            {/* Floating Save Bar */}
                            {hasUnsavedPermissions && !isSystemRole && selectedRole && (
                                <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-white/95 px-5 py-3.5 shadow-lg backdrop-blur dark:border-indigo-500/30 dark:bg-zinc-900/95">
                                    <p className="text-sm text-zinc-700 dark:text-zinc-300">
                                        Unsaved changes for{" "}
                                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                            {selectedRole.name}
                                        </span>
                                    </p>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={handleDiscardPermissions}
                                            className={buttonCls("secondary")}
                                        >
                                            <RotateCcw size={14} />
                                            Discard
                                        </button>
                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() => void handleSavePermissions()}
                                            className={buttonCls("primary")}
                                        >
                                            {saving ? (
                                                <>
                                                    <Loader2 size={14} className="animate-spin" />
                                                    Saving...
                                                </>
                                            ) : (
                                                <>
                                                    <Save size={14} />
                                                    Save changes
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* New Role Modal */}
            {showNewRoleModal && (
                <Modal
                    size="sm"
                    title="Create new role"
                    description="Add a custom role and configure its permissions afterwards."
                    onClose={() => {
                        if (saving) return;
                        setShowNewRoleModal(false);
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => setShowNewRoleModal(false)}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                form="new-role-form"
                                disabled={saving || !newRoleName.trim()}
                                className={buttonCls("primary")}
                            >
                                {saving ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Creating...
                                    </>
                                ) : (
                                    "Create role"
                                )}
                            </button>
                        </>
                    }
                >
                    <form id="new-role-form" onSubmit={(e) => void handleCreateRole(e)}>
                        <Field label="Role name" htmlFor="newRoleName">
                            <input
                                id="newRoleName"
                                type="text"
                                value={newRoleName}
                                onChange={(e) => setNewRoleName(e.target.value)}
                                placeholder="e.g. Security Analyst"
                                required
                                autoFocus
                                className={inputCls}
                            />
                        </Field>
                    </form>
                </Modal>
            )}

            {/* Rename Role Modal */}
            {renamingRole && !renamingRole.isSystemRole && (
                <Modal
                    size="sm"
                    title="Rename role"
                    description={`Update the display name for "${renamingRole.name}".`}
                    onClose={() => {
                        if (saving) return;
                        setRenamingRole(null);
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => setRenamingRole(null)}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                form="rename-role-form"
                                disabled={
                                    saving ||
                                    !renameValue.trim() ||
                                    renameValue.trim() === renamingRole.name
                                }
                                className={buttonCls("primary")}
                            >
                                {saving ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    "Save name"
                                )}
                            </button>
                        </>
                    }
                >
                    <form id="rename-role-form" onSubmit={(e) => void handleRenameRole(e)}>
                        <Field label="Role name" htmlFor="renameRoleInput">
                            <input
                                id="renameRoleInput"
                                type="text"
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                required
                                autoFocus
                                className={inputCls}
                            />
                        </Field>
                    </form>
                </Modal>
            )}

            {/* Delete Role Modal */}
            {deletingRole && !deletingRole.isSystemRole && (
                <Modal
                    size="sm"
                    title="Delete role"
                    description={`Are you sure you want to delete the "${deletingRole.name}" role?`}
                    onClose={() => {
                        if (saving) return;
                        setDeletingRole(null);
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => setDeletingRole(null)}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleDeleteRole()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                            >
                                {saving ? (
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
                        This action cannot be undone. Make sure no users rely on this role before deleting it.
                    </p>
                </Modal>
            )}
        </PageContainer>
    );
}