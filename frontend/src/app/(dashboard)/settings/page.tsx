"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { Users } from "lucide-react";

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

type User = {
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
            role => role === "SuperAdmin" || role === "Admin"
        ) ?? false) && hasPermission("roles.manage");

    const [roles, setRoles] = useState<Role[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [showNewRole, setShowNewRole] = useState(false);
    const [permissions, setPermissions] = useState<Permission[]>([]);
    const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
    const [selectedPermissionIds, setSelectedPermissionIds] = useState<number[]>([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [newRoleName, setNewRoleName] = useState("");
    const [roleName, setRoleName] = useState("");
    const [roleSearch, setRoleSearch] = useState("");
    const [permissionSearch, setPermissionSearch] = useState("");

    const token = () => localStorage.getItem("token");

    const selectedRole = roles.find(role => role.id === selectedRoleId);
    const isSystemRole = selectedRole?.isSystemRole ?? false;

    const groupedPermissions = permissions.reduce<Record<string, Permission[]>>(
        (groups, permission) => {
            if (!groups[permission.module]) {
                groups[permission.module] = [];
            }

            groups[permission.module].push(permission);
            return groups;
        },
        {}
    );

    const filteredRoles = roles.filter(role =>
        role.name.toLowerCase().includes(roleSearch.toLowerCase())
    );

    const filteredGroupedPermissions = Object.entries(groupedPermissions)
        .map(([module, modulePermissions]) => [
            module,
            modulePermissions.filter(permission =>
                `${permission.description} ${permission.name} ${permission.module}`
                    .toLowerCase()
                    .includes(permissionSearch.toLowerCase())
            )
        ] as [string, Permission[]])
        .filter(([, modulePermissions]) => modulePermissions.length > 0);

    const fetchData = async () => {
        try {
            setLoading(true);

            const authToken = token();

            if (!authToken) {
                showToast("Authentication token not found.", "error");
                return;
            }

            const headers = {
                Authorization: `Bearer ${authToken}`
            };

            const [rolesResponse, permissionsResponse, usersResponse] = await Promise.all([
                fetch("http://localhost:5245/api/roles", { headers }),
                fetch("http://localhost:5245/api/roles/permissions", { headers }),
                fetch("http://localhost:5245/api/users", { headers })
            ]);

            if (!rolesResponse.ok || !permissionsResponse.ok || !usersResponse.ok) {
                throw new Error("Settings data could not be loaded.");
            }

            const rolesData: Role[] = await rolesResponse.json();
            const permissionsData: Permission[] = await permissionsResponse.json();
            const usersData: User[] = await usersResponse.json();

            setRoles(rolesData);
            setPermissions(permissionsData);
            setUsers(usersData);

            if (rolesData.length > 0) {
                setSelectedRoleId(currentId =>
                    currentId && rolesData.some(role => role.id === currentId)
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
    };

    useEffect(() => {
        if (authLoading) return;

        if (!canManageSettings) {
            setLoading(false);
            return;
        }

        void fetchData();
    }, [authLoading, canManageSettings]);

    useEffect(() => {
        if (selectedRole) {
            setRoleName(selectedRole.name);
            setSelectedPermissionIds(
                selectedRole.permissions.map(permission => permission.id)
            );
        }
    }, [selectedRole?.id, roles]);

    const handleCreateRole = async () => {
        const name = newRoleName.trim();

        if (!name) {
            showToast("Please enter a role name.", "error");
            return;
        }

        try {
            setSaving(true);

            const response = await fetch("http://localhost:5245/api/roles", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token()}`
                },
                body: JSON.stringify({
                    name,
                    permissionIds: []
                })
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(data?.message || "Role could not be created.");
            }

            setNewRoleName("");
            await fetchData();
            setSelectedRoleId(data.id);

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

    const handleRenameRole = async () => {
        if (!selectedRole || isSystemRole) return;

        const name = roleName.trim();

        if (!name) {
            showToast("Role name cannot be empty.", "error");
            return;
        }

        try {
            setSaving(true);

            const response = await fetch(
                `http://localhost:5245/api/roles/${selectedRole.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token()}`
                    },
                    body: JSON.stringify({ name })
                }
            );

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(data?.message || "Role could not be updated.");
            }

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

    const handleSavePermissions = async () => {
        if (!selectedRole || isSystemRole) return;

        try {
            setSaving(true);

            const response = await fetch(
                `http://localhost:5245/api/roles/${selectedRole.id}/permissions`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token()}`
                    },
                    body: JSON.stringify({
                        permissionIds: selectedPermissionIds
                    })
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

    const handleDeleteRole = async () => {
        if (!selectedRole || isSystemRole) return;

        if (!window.confirm(`Are you sure you want to delete the "${selectedRole.name}" role?`)) {
            return;
        }

        try {
            setSaving(true);

            const response = await fetch(
                `http://localhost:5245/api/roles/${selectedRole.id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token()}`
                    }
                }
            );

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(data?.message || "Role could not be deleted.");
            }

            setSelectedRoleId(null);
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

    const togglePermission = (permissionId: number) => {
        setSelectedPermissionIds(current =>
            current.includes(permissionId)
                ? current.filter(id => id !== permissionId)
                : [...current, permissionId]
        );
    };

    const toggleModulePermissions = (modulePermissions: Permission[]) => {
        const moduleIds = modulePermissions.map(permission => permission.id);

        const allSelected = moduleIds.every(id =>
            selectedPermissionIds.includes(id)
        );

        setSelectedPermissionIds(current =>
            allSelected
                ? current.filter(id => !moduleIds.includes(id))
                : [...new Set([...current, ...moduleIds])]
        );
    };

    if (authLoading) {
        return (
            <div className="p-8 text-sm text-gray-500">
                Loading...
            </div>
        );
    }

    if (!canManageSettings) {
        return (
            <div className="p-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    Access Denied
                </h1>
                <p className="mt-2 text-sm text-gray-500">
                    You do not have permission to access Settings.
                </p>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="p-8 text-sm text-gray-500">
                Loading settings...
            </div>
        );
    }

    return (
        <div className="min-h-full bg-gray-50 p-6 lg:p-8">
            {/* Page Header */}
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900">
                    Settings
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                    Manage application roles and permissions.
                </p>
            </div>

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">

                {/* Roles Panel */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div className="mb-5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h2 className="text-base font-semibold text-gray-900">
                                Roles
                            </h2>

                            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                                {roles.length}
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowNewRole(!showNewRole)}
                            className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
                        >
                            + New Role
                        </button>
                    </div>

                    <div className="mb-3">
                        <input
                            type="text"
                            value={roleSearch}
                            onChange={e => setRoleSearch(e.target.value)}
                            placeholder="Search roles..."
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div className="space-y-2">
                        {filteredRoles.map(role => (
                            <button
                                key={role.id}
                                type="button"
                                onClick={() => setSelectedRoleId(role.id)}
                                className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition ${selectedRoleId === role.id
                                        ? "border-blue-500 bg-blue-50 shadow-sm"
                                        : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                                    }`}
                            >
                                {/* Sol taraf */}
                                <div className="min-w-0">
                                    <span className="block text-base font-semibold text-gray-900">
                                        {role.name}
                                    </span>

                                    <span className="mt-0.5 block text-xs text-gray-500">
                                        {role.isSystemRole ? "System role" : "Custom role"}
                                    </span>

                                    <span className="mt-1 block text-xs text-gray-500">
                                        {role.permissions.length} permissions
                                    </span>
                                </div>

                                {/* Sağ taraf: Sadece kişi sayısı */}
                                <div className="ml-3 flex shrink-0 items-center gap-1.5 text-sm text-gray-500">
                                    <Users size={15} />
                                    <span>
                                        {users.filter(user =>
                                            user.roles?.some(
                                                userRole =>
                                                    userRole.toLowerCase() === role.name.toLowerCase()
                                            )
                                        ).length}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>

                    {/* Create Role */}
                    {showNewRole && (
                        <div className="mt-5 border-t border-gray-200 pt-5">
                            <h3 className="mb-3 text-sm font-semibold text-gray-800">
                                Create New Role
                            </h3>

                            <input
                                type="text"
                                value={newRoleName}
                                onChange={e => setNewRoleName(e.target.value)}
                                placeholder="Enter role name"
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            />

                            <button
                                type="button"
                                onClick={handleCreateRole}
                                disabled={saving}
                                className="mt-2 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                            >
                                {saving ? "Creating..." : "+ Create Role"}
                            </button>
                        </div>
                    )}
                </div>

                {/* Role Details and Permissions */}
                <div className="space-y-5 lg:col-span-2">
                    {selectedRole ? (
                        <>
                            {/* Role Details */}
                            <div className="rounded-xl border border-gray-200 bg-white px-5 py-3 shadow-sm">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-base font-semibold text-gray-900">
                                            Role Details
                                        </h2>
                                        <p className="text-xs text-gray-500">
                                            Manage the selected role.
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {isSystemRole ? (
                                            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                                                Protected System Role
                                            </span>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={handleRenameRole}
                                                    disabled={saving || roleName.trim() === selectedRole.name}
                                                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                                >
                                                    Rename
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={handleDeleteRole}
                                                    disabled={saving}
                                                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                                                >
                                                    Delete Role
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-3">
                                    <label className="shrink-0 text-xs font-medium text-gray-600">
                                        Role Name
                                    </label>

                                    <input
                                        type="text"
                                        value={roleName}
                                        onChange={e => setRoleName(e.target.value)}
                                        disabled={isSystemRole}
                                        className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 disabled:text-gray-500"
                                    />
                                </div>
                            </div>

                            {/* Permissions */}
                            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-base font-semibold text-gray-900">
                                            Permissions
                                        </h2>
                                        <p className="mt-1 text-xs text-gray-500">
                                            Control what this role can access.
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                                            {selectedPermissionIds.length} / {permissions.length} enabled
                                        </span>

                                        {!isSystemRole && (
                                            <button
                                                type="button"
                                                onClick={handleSavePermissions}
                                                disabled={saving}
                                                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                                            >
                                                {saving ? "Saving..." : "Save Permissions"}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Permission Search */}
                                <div className="mb-5">
                                    <input
                                        type="text"
                                        value={permissionSearch}
                                        onChange={e => setPermissionSearch(e.target.value)}
                                        placeholder="Search permissions..."
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                    />
                                </div>

                                {/* Permission Categories */}
                                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                                    {filteredGroupedPermissions.map(
                                        ([module, modulePermissions]) => {
                                            const allSelected =
                                                modulePermissions.every(permission =>
                                                    selectedPermissionIds.includes(permission.id)
                                                );

                                            const selectedCount =
                                                modulePermissions.filter(permission =>
                                                    selectedPermissionIds.includes(permission.id)
                                                ).length;

                                            return (
                                                <div
                                                    key={module}
                                                    className="overflow-hidden rounded-xl border border-gray-200"
                                                >
                                                    {/* Category Header */}
                                                    <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-4 py-3">
                                                        <div>
                                                            <h3 className="text-sm font-semibold text-gray-800">
                                                                {module}
                                                            </h3>
                                                            <p className="mt-0.5 text-[11px] text-gray-500">
                                                                {selectedCount} / {modulePermissions.length} enabled
                                                            </p>
                                                        </div>

                                                        {!isSystemRole && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    toggleModulePermissions(modulePermissions)
                                                                }
                                                                className="shrink-0 text-xs font-medium text-blue-600 transition hover:text-blue-800"
                                                            >
                                                                {allSelected
                                                                    ? "Deselect All"
                                                                    : "Select All"}
                                                            </button>
                                                        )}
                                                    </div>

                                                    {/* Permission Rows */}
                                                    <div className="divide-y divide-gray-100 px-4">
                                                        {modulePermissions.map(permission => {
                                                            const enabled =
                                                                selectedPermissionIds.includes(permission.id);

                                                            return (
                                                                <div
                                                                    key={permission.id}
                                                                    className="flex items-center justify-between gap-3 py-3"
                                                                >
                                                                    <div className="min-w-0">
                                                                        <p className="text-sm font-medium text-gray-800">
                                                                            {permission.description}
                                                                        </p>
                                                                        <p className="mt-0.5 truncate text-[11px] text-gray-400">
                                                                            {permission.name}
                                                                        </p>
                                                                    </div>

                                                                    {/* Toggle Switch */}
                                                                    <button
                                                                        type="button"
                                                                        role="switch"
                                                                        aria-checked={enabled}
                                                                        aria-label={permission.description}
                                                                        disabled={isSystemRole}
                                                                        onClick={() =>
                                                                            togglePermission(permission.id)
                                                                        }
                                                                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${enabled
                                                                            ? "bg-blue-600"
                                                                            : "bg-gray-300"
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
                                                </div>
                                            );
                                        }
                                    )}
                                </div>

                                {filteredGroupedPermissions.length === 0 && (
                                    <div className="rounded-lg border border-dashed border-gray-300 py-10 text-center">
                                        <p className="text-sm text-gray-500">
                                            No permissions found.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="flex min-h-64 items-center justify-center rounded-xl border border-gray-200 bg-white p-8 text-center shadow-sm">
                            <div>
                                <h2 className="font-semibold text-gray-900">
                                    No role selected
                                </h2>
                                <p className="mt-2 text-sm text-gray-500">
                                    Select a role from the list to view its permissions.
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
