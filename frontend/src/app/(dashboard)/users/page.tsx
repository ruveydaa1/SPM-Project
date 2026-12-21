"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
    AlertTriangle,
    Loader2,
    Pencil,
    Plus,
    ShieldCheck,
    ShieldOff,
    Trash2,
    UserCheck,
    Users as UsersIcon,
    X,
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
    SearchInput,
    buttonCls,
    inputCls,
    table,
} from "@/components/ui";

const API_URL = "http://localhost:5245";

type UserItem = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    roles: string[];
    isActive: boolean;
    organizationId: number | null;
    organizationName: string | null;
};

type Organization = {
    id: number;
    name: string;
    isActive: boolean;
};

type Role = {
    id: number;
    name: string;
    isSystemRole: boolean;
    permissions: {
        id: number;
        name: string;
        description: string;
        module: string;
    }[];
};

const getRoleTone = (roleName: string): "danger" | "info" | "warning" | "neutral" => {
    switch (roleName) {
        case "SuperAdmin":
            return "danger";
        case "Admin":
            return "warning";
        case "Developer":
            return "info";
        default:
            return "neutral";
    }
};

const getAvatarCls = (roleName?: string) => {
    switch (roleName) {
        case "SuperAdmin":
            return "bg-red-50 text-red-700 ring-red-200/70 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30";
        case "Admin":
            return "bg-amber-50 text-amber-700 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30";
        case "Developer":
            return "bg-indigo-50 text-indigo-700 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30";
        default:
            return "bg-zinc-100 text-zinc-700 ring-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700";
    }
};

const getInitials = (firstName: string, lastName: string) =>
    `${firstName?.trim().charAt(0) || ""}${lastName?.trim().charAt(0) || ""}`.toUpperCase() || "?";

export default function UsersPage() {
    const {
        user,
        updateUser,
        hasPermission,
        isLoading: authLoading,
    } = useAuth();
    const { showToast } = useToast();

    const currentRole = user?.roles?.[0];
    const isSuperAdmin = currentRole === "SuperAdmin";
    const isAdmin = currentRole === "SuperAdmin" || currentRole === "Admin";
    const canManageUsers = isAdmin && hasPermission("users.manage");
    const canViewUsers = hasPermission("users.view");
    const canManageRoles = isAdmin && hasPermission("roles.manage");

    const [users, setUsers] = useState<UserItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [roles, setRoles] = useState<Role[]>([]);
    const [rolesLoading, setRolesLoading] = useState(false);
    const [organizations, setOrganizations] = useState<Organization[]>([]);
    // Filters
    const [search, setSearch] = useState("");
    const [roleFilter, setRoleFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [orgFilter, setOrgFilter] = useState("");

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<UserItem | null>(null);
    const [deletingUser, setDeletingUser] = useState<UserItem | null>(null);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("User");
    const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
    const [isActive, setIsActive] = useState(true);
    const [formError, setFormError] = useState("");

    const fetchUsers = useCallback(async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem("token");
            if (!token) return;

            const response = await fetch(`${API_URL}/api/users`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                console.error("Failed to fetch users:", errorData);
                showToast(errorData?.message || "Users could not be loaded.", "error");
                return;
            }

            const data: UserItem[] = await response.json();
            setUsers(data);
        } catch (error) {
            console.error("Users connection error:", error);
            showToast("Unable to connect to the backend.", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    const fetchRoles = useCallback(async () => {
        try {
            setRolesLoading(true);
            const token = localStorage.getItem("token");
            if (!token) return;

            const response = await fetch(`${API_URL}/api/roles`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                console.error("Failed to fetch roles:", errorData);
                showToast("Roles could not be loaded.", "error");
                return;
            }

            const data: Role[] = await response.json();
            setRoles(data);

            if (data.some((item) => item.name === "User")) {
                setRole("User");
            } else {
                const firstAssignable = data.find((item) => item.name !== "SuperAdmin");
                if (firstAssignable) setRole(firstAssignable.name);
            }
        } catch (error) {
            console.error("Roles connection error:", error);
            showToast("Roles connection failed.", "error");
        } finally {
            setRolesLoading(false);
        }
    }, [showToast]);

    const fetchOrganizations = useCallback(async () => {
        try {
            const token = localStorage.getItem("token");
            if (!token || !isSuperAdmin) return;

            const response = await fetch(`${API_URL}/api/organizations`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store",
            });

            if (!response.ok) {
                showToast("Organizations could not be loaded.", "error");
                return;
            }

            const data: Organization[] = await response.json();
            setOrganizations(data.filter((org) => org.isActive));
        } catch (error) {
            console.error("Organizations connection error:", error);
            showToast("Organizations could not be loaded.", "error");
        }
    }, [isSuperAdmin, showToast]);

    useEffect(() => {
        if (authLoading) return;

        if (isSuperAdmin) {
            void fetchOrganizations();
        }
        if (canViewUsers) {
            void fetchUsers();
        } else {
            setLoading(false);
        }
        if (canManageRoles) {
            void fetchRoles();
        }
    }, [authLoading, isSuperAdmin, canViewUsers, canManageRoles, fetchOrganizations, fetchUsers, fetchRoles]);

    const availableRoles = useMemo(
        () => Array.from(new Set(users.flatMap((item) => item.roles))).sort(),
        [users]
    );

    const activeUsersCount = useMemo(
        () => users.filter((item) => item.isActive).length,
        [users]
    );

    const adminUsersCount = useMemo(
        () =>
            users.filter((item) =>
                item.roles.some((r) => r === "Admin" || r === "SuperAdmin")
            ).length,
        [users]
    );

    const hasActiveFilters = Boolean(search || roleFilter || statusFilter || orgFilter);

    const clearFilters = () => {
        setSearch("");
        setRoleFilter("");
        setStatusFilter("");
        setOrgFilter("");
    };

    const filteredUsers = useMemo(() => {
        const q = search.trim().toLowerCase();
        return users.filter((item) => {
            if (roleFilter && !item.roles.includes(roleFilter)) return false;
            if (statusFilter === "active" && !item.isActive) return false;
            if (statusFilter === "inactive" && item.isActive) return false;
            if (orgFilter === "global" && item.organizationName) return false;
            if (
                orgFilter &&
                orgFilter !== "global" &&
                String(item.organizationId) !== orgFilter
            ) {
                return false;
            }

            if (!q) return true;
            const fullName = `${item.firstName} ${item.lastName}`.toLowerCase();
            const userRoles = item.roles.join(" ").toLowerCase();
            return (
                fullName.includes(q) ||
                item.email.toLowerCase().includes(q) ||
                userRoles.includes(q) ||
                (item.organizationName?.toLowerCase().includes(q) ?? false)
            );
        });
    }, [users, search, roleFilter, statusFilter, orgFilter]);

    const closeUserModal = () => {
        if (saving) return;
        setIsModalOpen(false);
        setEditingUser(null);
        setFirstName("");
        setLastName("");
        setEmail("");
        setSelectedOrganizationId("");
        setPassword("");
        setRole("User");
        setIsActive(true);
        setFormError("");
    };

    const openAddModal = () => {
        setEditingUser(null);
        setFirstName("");
        setLastName("");
        setEmail("");
        setSelectedOrganizationId("");
        setPassword("");
        setRole(
            roles.some((r) => r.name === "User")
                ? "User"
                : roles.find((r) => r.name !== "SuperAdmin")?.name || "User"
        );
        setIsActive(true);
        setFormError("");
        setIsModalOpen(true);
    };

    const handleEditUser = (target: UserItem) => {
        if (!canManageUsers) return;
        setEditingUser(target);
        setFirstName(target.firstName);
        setLastName(target.lastName);
        setEmail(target.email);
        setIsActive(target.isActive);
        setRole(target.roles[0] || "User");
        setPassword("");
        setFormError("");
        setIsModalOpen(true);
    };

    const handleSaveUser = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setFormError("");

        if (!canManageUsers) return;

        try {
            setSaving(true);
            const token = localStorage.getItem("token");
            if (!token) {
                showToast("Session information not found.", "error");
                return;
            }

            if (editingUser) {
                const response = await fetch(`${API_URL}/api/users/${editingUser.id}`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        firstName,
                        lastName,
                        email,
                        isActive,
                        role,
                        newPassword: password || null,
                    }),
                });

                const data = await response.json().catch(() => null);
                if (!response.ok) {
                    const message = data?.message || "User could not be updated.";
                    setFormError(message);
                    showToast(message, "error");
                    return;
                }

                if (user && editingUser.id === user.userId) {
                    updateUser({
                        ...user,
                        firstName,
                        lastName,
                        email,
                        roles: [role],
                    });
                }

                await fetchUsers();
                setSaving(false);
                closeUserModal();
                showToast("User successfully updated.", "success");
                return;
            }

            const response = await fetch(`${API_URL}/api/users`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    firstName,
                    lastName,
                    email,
                    password,
                    role,
                    organizationId: isSuperAdmin ? Number(selectedOrganizationId) : null,
                }),
            });

            const data = await response.json().catch(() => null);
            if (!response.ok) {
                const message = data?.message || "User could not be created.";
                setFormError(message);
                showToast(message, "error");
                return;
            }

            await fetchUsers();
            setSaving(false);
            closeUserModal();
            showToast("User successfully created.", "success");
        } catch (error) {
            console.error("User operation error:", error);
            setFormError("An error occurred during the operation.");
            showToast("User operation failed.", "error");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteUser = async () => {
        if (!deletingUser || !canManageUsers) return;

        try {
            setDeleting(true);
            const token = localStorage.getItem("token");
            if (!token) {
                showToast("Session information not found.", "error");
                return;
            }

            const response = await fetch(`${API_URL}/api/users/${deletingUser.id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });

            const data = await response.json().catch(() => null);
            if (!response.ok) {
                showToast(data?.message || "User could not be deleted.", "error");
                return;
            }

            await fetchUsers();
            setDeletingUser(null);
            showToast("User successfully deleted.", "success");
        } catch (error) {
            console.error("User deletion error:", error);
            showToast("An error occurred while deleting the user.", "error");
        } finally {
            setDeleting(false);
        }
    };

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

    if (!canViewUsers) {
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

    return (
        <PageContainer>
            <PageHeader
                title="Users"
                description="Manage users, roles, and access across the platform."
                actions={
                    canManageUsers ? (
                        <button
                            type="button"
                            onClick={openAddModal}
                            className={buttonCls("primary")}
                        >
                            <Plus size={15} />
                            Add user
                        </button>
                    ) : undefined
                }
            />

            {/* Summary Stats */}
            {!loading && (
                <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Card className="flex items-center justify-between p-4">
                        <div>
                            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                Total Users
                            </p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                {users.length}
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            <UsersIcon size={18} />
                        </div>
                    </Card>

                    <Card className="flex items-center justify-between p-4">
                        <div>
                            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                Active Users
                            </p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                                {activeUsersCount}
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                            <UserCheck size={18} />
                        </div>
                    </Card>

                    <Card className="flex items-center justify-between p-4">
                        <div>
                            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                Admins & SuperAdmins
                            </p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                                {adminUsersCount}
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                            <ShieldCheck size={18} />
                        </div>
                    </Card>
                </div>
            )}

            {/* Search & Filters */}
            <Card className="mb-5 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        placeholder="Search by name, email, role..."
                        className="flex-1 lg:max-w-sm"
                    />

                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <select
                            aria-label="Filter by role"
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                            className={`${inputCls} sm:w-40`}
                        >
                            <option value="">All roles</option>
                            {availableRoles.map((r) => (
                                <option key={r} value={r}>
                                    {r}
                                </option>
                            ))}
                        </select>

                        {isSuperAdmin && organizations.length > 0 && (
                            <select
                                aria-label="Filter by organization"
                                value={orgFilter}
                                onChange={(e) => setOrgFilter(e.target.value)}
                                className={`${inputCls} sm:w-48`}
                            >
                                <option value="">All organizations</option>
                                <option value="global">Global (No org)</option>
                                {organizations.map((org) => (
                                    <option key={org.id} value={org.id}>
                                        {org.name}
                                    </option>
                                ))}
                            </select>
                        )}

                        <select
                            aria-label="Filter by status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className={`${inputCls} sm:w-36`}
                        >
                            <option value="">All statuses</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className={buttonCls("secondary")}
                            >
                                <X size={14} />
                                Clear
                            </button>
                        )}
                    </div>
                </div>
            </Card>

            {/* Users Table */}
            <Card className="overflow-hidden">
                {loading ? (
                    <div className="flex justify-center py-14">
                        <Loader2 size={22} className="animate-spin text-zinc-400" />
                    </div>
                ) : filteredUsers.length === 0 ? (
                    <EmptyState
                        icon={UsersIcon}
                        title="No users found"
                        text={
                            hasActiveFilters
                                ? "Try adjusting your search or filter criteria."
                                : "Created users will appear here."
                        }
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={table.th}>User</th>
                                    {isSuperAdmin && <th className={table.th}>Organization</th>}
                                    <th className={table.th}>Role</th>
                                    <th className={table.th}>Status</th>
                                    {canManageUsers && (
                                        <th className={`${table.th} text-right`}>Actions</th>
                                    )}
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {filteredUsers.map((item) => {
                                    const primaryRole = item.roles[0];
                                    const isCurrentUser = user?.userId === item.id;
                                    return (
                                        <tr key={item.id} className={table.row}>
                                            <td className={table.td}>
                                                <div className="flex items-center gap-3">
                                                    <span
                                                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ring-inset ${getAvatarCls(
                                                            primaryRole
                                                        )}`}
                                                    >
                                                        {getInitials(item.firstName, item.lastName)}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                                                {item.firstName} {item.lastName}
                                                            </span>
                                                            {isCurrentUser && (
                                                                <Badge tone="info">You</Badge>
                                                            )}
                                                        </div>
                                                        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                                            {item.email}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            

                                            {isSuperAdmin && (
                                                <td className={table.td}>
                                                    {item.organizationName ? (
                                                        item.organizationName
                                                    ) : (
                                                        <span className="text-xs italic text-zinc-400 dark:text-zinc-500">
                                                            Global
                                                        </span>
                                                    )}
                                                </td>
                                            )}

                                            <td className={table.td}>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {item.roles.map((r) => (
                                                        <Badge key={r} tone={getRoleTone(r)}>
                                                            {r}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            </td>

                                            <td className={table.td}>
                                                <Badge dot tone={item.isActive ? "success" : "neutral"}>
                                                    {item.isActive ? "Active" : "Inactive"}
                                                </Badge>
                                            </td>

                                            {canManageUsers && (
                                                <td className={`${table.td} text-right`}>
                                                    {isCurrentUser ? (
                                                        <span className="text-xs italic text-zinc-400 dark:text-zinc-500">
                                                            Current session
                                                        </span>
                                                    ) : (
                                                        <div className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEditUser(item)}
                                                                title="Edit user"
                                                                aria-label={`Edit ${item.firstName} ${item.lastName}`}
                                                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:text-zinc-400 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-400"
                                                            >
                                                                <Pencil size={15} />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => setDeletingUser(item)}
                                                                title="Delete user"
                                                                aria-label={`Delete ${item.firstName} ${item.lastName}`}
                                                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                                                            >
                                                                <Trash2 size={15} />
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {!loading && (
                <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    Showing {filteredUsers.length} of {users.length} users
                </p>
            )}

            {/* Add / Edit User Modal */}
            {isModalOpen && canManageUsers && (
                <Modal
                    size="sm"
                    title={editingUser ? "Edit user" : "Add new user"}
                    description={
                        editingUser
                            ? "Update user information and permissions."
                            : "Create a new application user."
                    }
                    onClose={closeUserModal}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={closeUserModal}
                                disabled={saving}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                form="user-form"
                                disabled={saving}
                                className={buttonCls("primary")}
                            >
                                {saving ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Saving...
                                    </>
                                ) : editingUser ? (
                                    "Save changes"
                                ) : (
                                    "Add user"
                                )}
                            </button>
                        </>
                    }
                >
                    <form
                        id="user-form"
                        onSubmit={(e) => void handleSaveUser(e)}
                        className="space-y-4"
                    >
                        {formError && (
                            <div
                                role="alert"
                                className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                            >
                                <AlertTriangle size={14} className="shrink-0" />
                                <p>{formError}</p>
                            </div>
                        )}

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="firstName"
                                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                >
                                    First name
                                </label>
                                <input
                                    id="firstName"
                                    type="text"
                                    value={firstName}
                                    onChange={(e) => setFirstName(e.target.value)}
                                    required
                                    className={inputCls}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="lastName"
                                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                >
                                    Last name
                                </label>
                                <input
                                    id="lastName"
                                    type="text"
                                    value={lastName}
                                    onChange={(e) => setLastName(e.target.value)}
                                    required
                                    className={inputCls}
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="email"
                                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                            >
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                className={inputCls}
                            />
                        </div>

                        {!editingUser && isSuperAdmin && (
                            <div>
                                <label
                                    htmlFor="organization"
                                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                >
                                    Organization
                                </label>
                                <select
                                    id="organization"
                                    value={selectedOrganizationId}
                                    onChange={(e) => setSelectedOrganizationId(e.target.value)}
                                    required
                                    className={inputCls}
                                >
                                    <option value="">Select an organization</option>
                                    {organizations.map((org) => (
                                        <option key={org.id} value={org.id}>
                                            {org.name}
                                        </option>
                                    ))}
                                </select>
                                {organizations.length === 0 && (
                                    <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                        No active organizations available.
                                    </p>
                                )}
                            </div>
                        )}

                        {!editingUser && (
                            <div>
                                <label
                                    htmlFor="password"
                                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                >
                                    Password
                                </label>
                                <input
                                    id="password"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    className={inputCls}
                                />
                            </div>
                        )}

                        <div>
                            <label
                                htmlFor="role"
                                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                            >
                                Role
                            </label>
                            <select
                                id="role"
                                value={role}
                                onChange={(e) => setRole(e.target.value)}
                                disabled={rolesLoading || roles.length === 0}
                                className={inputCls}
                            >
                                {roles
                                    .filter(
                                        (item) =>
                                            item.name !== "SuperAdmin" ||
                                            editingUser?.roles.includes("SuperAdmin")
                                    )
                                    .map((item) => (
                                        <option
                                            key={item.id}
                                            value={item.name}
                                            disabled={item.name === "SuperAdmin"}
                                        >
                                            {item.name}
                                        </option>
                                    ))}
                            </select>
                            {rolesLoading && (
                                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                    Loading roles...
                                </p>
                            )}
                            {!rolesLoading && roles.length === 0 && (
                                <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                                    No roles available.
                                </p>
                            )}
                        </div>

                        {editingUser && (
                            <>
                                <div>
                                    <label
                                        htmlFor="isActive"
                                        className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                    >
                                        Status
                                    </label>
                                    <select
                                        id="isActive"
                                        value={isActive ? "active" : "inactive"}
                                        onChange={(e) => setIsActive(e.target.value === "active")}
                                        className={inputCls}
                                    >
                                        <option value="active">Active</option>
                                        <option value="inactive">Inactive</option>
                                    </select>
                                </div>

                                <div>
                                    <label
                                        htmlFor="newPassword"
                                        className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                    >
                                        New password
                                    </label>
                                    <input
                                        id="newPassword"
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        minLength={8}
                                        placeholder="Leave empty to keep current password"
                                        className={inputCls}
                                    />
                                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                        Minimum 8 characters if changing password.
                                    </p>
                                </div>
                            </>
                        )}
                    </form>
                </Modal>
            )}

            {/* Delete User Modal */}
            {deletingUser && canManageUsers && (
                <Modal
                    size="sm"
                    title="Delete user"
                    description={`Are you sure you want to delete ${deletingUser.firstName} ${deletingUser.lastName}?`}
                    onClose={() => {
                        if (deleting) return;
                        setDeletingUser(null);
                    }}
                    footer={
                        <>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeletingUser(null)}
                                className={buttonCls("secondary")}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => void handleDeleteUser()}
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
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                            {deletingUser.email}
                        </span>{" "}
                        from the platform.
                    </p>
                </Modal>
            )}
        </PageContainer>
    );
}