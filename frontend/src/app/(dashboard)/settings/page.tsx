
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";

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
    const [permissions, setPermissions] = useState<Permission[]>([]);
    const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
    const [selectedPermissionIds, setSelectedPermissionIds] = useState<number[]>([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [newRoleName, setNewRoleName] = useState("");
    const [roleName, setRoleName] = useState("");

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

            const [rolesResponse, permissionsResponse] = await Promise.all([
                fetch("http://localhost:5245/api/roles", { headers }),
                fetch("http://localhost:5245/api/roles/permissions", { headers })
            ]);

            if (!rolesResponse.ok || !permissionsResponse.ok) {
                throw new Error("Settings data could not be loaded.");
            }

            const rolesData: Role[] = await rolesResponse.json();
            const permissionsData: Permission[] = await permissionsResponse.json();

            setRoles(rolesData);
            setPermissions(permissionsData);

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
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">
                    Settings
                </h1>
                <p className="mt-2 text-sm text-gray-500">
                    Manage application roles and permissions.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

                {/* Roles */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div className="mb-5">
                        <h2 className="text-lg font-semibold text-gray-900">
                            Roles
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            Select a role to manage its permissions.
                        </p>
                    </div>

                    <div className="space-y-2">
                        {roles.map(role => (
                            <button
                                key={role.id}
                                type="button"
                                onClick={() => setSelectedRoleId(role.id)}
                                className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition ${selectedRoleId === role.id
                                    ? "border-blue-500 bg-blue-50"
                                    : "border-gray-200 hover:border-gray-400"
                                    }`}
                            >
                                <span className="font-medium text-gray-900">
                                    {role.name}
                                </span>

                                {role.isSystemRole && (
                                    <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600">
                                        System
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>

                    <div className="mt-6 border-t border-gray-200 pt-5">
                        <label className="mb-2 block text-sm font-medium text-gray-700">
                            Create New Role
                        </label>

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
                            className="mt-3 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                        >
                            Create Role
                        </button>
                    </div>
                </div>

                {/* Role Details */}
                <div className="space-y-6 lg:col-span-2">
                    {selectedRole ? (
                        <>
                            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-lg font-semibold text-gray-900">
                                            Role Details
                                        </h2>
                                        <p className="mt-1 text-sm text-gray-500">
                                            Update the selected role.
                                        </p>
                                    </div>

                                    {isSystemRole && (
                                        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                                            Protected System Role
                                        </span>
                                    )}
                                </div>

                                <label className="mb-2 block text-sm font-medium text-gray-700">
                                    Role Name
                                </label>

                                <div className="flex flex-wrap gap-3">
                                    <input
                                        type="text"
                                        value={roleName}
                                        onChange={e => setRoleName(e.target.value)}
                                        disabled={isSystemRole}
                                        className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500"
                                    />

                                    {!isSystemRole && (
                                        <button
                                            type="button"
                                            onClick={handleRenameRole}
                                            disabled={saving || roleName.trim() === selectedRole.name}
                                            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                        >
                                            Rename
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-lg font-semibold text-gray-900">
                                            Permissions
                                        </h2>
                                        <p className="mt-1 text-sm text-gray-500">
                                            Choose which actions this role can perform.
                                        </p>
                                    </div>

                                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                                        {selectedPermissionIds.length} / {permissions.length} selected
                                    </span>
                                </div>

                                <div className="space-y-6">
                                    {Object.entries(groupedPermissions).map(
                                        ([module, modulePermissions]) => (
                                            <div key={module}>
                                                <h3 className="mb-3 border-b border-gray-200 pb-2 text-sm font-semibold text-gray-800">
                                                    {module}
                                                </h3>

                                                <div className="space-y-3">
                                                    {modulePermissions.map(permission => (
                                                        <label
                                                            key={permission.id}
                                                            className="flex cursor-pointer items-start gap-3"
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedPermissionIds.includes(permission.id)}
                                                                disabled={isSystemRole}
                                                                onChange={() => togglePermission(permission.id)}
                                                                className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                                                            />

                                                            <span>
                                                                <span className="block text-sm font-medium text-gray-800">
                                                                    {permission.description}
                                                                </span>
                                                                <span className="mt-0.5 block text-xs text-gray-400">
                                                                    {permission.name}
                                                                </span>
                                                            </span>
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                        )
                                    )}
                                </div>

                                {!isSystemRole && (
                                    <div className="mt-6 flex justify-end border-t border-gray-200 pt-5">
                                        <button
                                            type="button"
                                            onClick={handleSavePermissions}
                                            disabled={saving}
                                            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                                        >
                                            {saving ? "Saving..." : "Save Permissions"}
                                        </button>
                                    </div>
                                )}
                            </div>

                            {!isSystemRole && (
                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={handleDeleteRole}
                                        disabled={saving}
                                        className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                    >
                                        Delete Role
                                    </button>
                                </div>
                            )}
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
