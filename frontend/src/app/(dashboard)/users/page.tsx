"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";

type User = {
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

export default function UsersPage() {
    const {
        user,
        updateUser,
        hasPermission,
        isLoading: authLoading,
    } = useAuth();

    const currentRole = user?.roles?.[0];

    const isSuperAdmin = currentRole === "SuperAdmin";

    const isAdmin =
        currentRole === "SuperAdmin" || currentRole === "Admin";

    const canManageUsers =
        isAdmin && hasPermission("users.manage");

    const canViewUsers =
        hasPermission("users.view");

    const canManageRoles =
        isAdmin && hasPermission("roles.manage");

    const [users, setUsers] = useState<User[]>([]);
    const [roles, setRoles] = useState<Role[]>([]);
    const [rolesLoading, setRolesLoading] = useState(false);
    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
    const [search, setSearch] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [deletingUser, setDeletingUser] = useState<User | null>(null);
    const { showToast } = useToast();
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("User");
    const [isActive, setIsActive] = useState(true);
    const [formError, setFormError] = useState("");

    const fetchUsers = async () => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                return;
            }
            const response = await fetch(
                "http://localhost:5245/api/users",
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);

                console.error(
                    "Failed to fetch users:",
                    errorData
                );

                return;
            }

            const data = await response.json();

            setUsers(data);
        } catch (error) {
            console.error("Users connection error:", error);
        }
    };

    const fetchRoles = async () => {
        try {
            setRolesLoading(true);

            const token = localStorage.getItem("token");

            if (!token) {
                return;
            }

            const response = await fetch(
                "http://localhost:5245/api/roles",
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                console.error("Failed to fetch roles:", errorData);
                showToast("Roles could not be loaded.", "error");
                return;
            }

            const data: Role[] = await response.json();

            setRoles(data);

            // Varsayılan rolü User olarak belirle.
            if (data.some((item) => item.name === "User")) {
                setRole("User");
            } else {
                const firstAssignableRole = data.find(
                    (item) => item.name !== "SuperAdmin"
                );

                if (firstAssignableRole) {
                    setRole(firstAssignableRole.name);
                }
            }
        } catch (error) {
            console.error("Roles connection error:", error);
            showToast("Roles connection failed.", "error");
        } finally {
            setRolesLoading(false);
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
                showToast("Organizations could not be loaded.", "error");
                return;
            }

            const data: Organization[] = await response.json();

            setOrganizations(data.filter(org => org.isActive));
        } catch (error) {
            console.error("Organizations connection error:", error);
            showToast("Organizations could not be loaded.", "error");
        }
    };

    useEffect(() => {
        if (authLoading) return;

        if (isSuperAdmin) {
            void fetchOrganizations();
        }

        if (canViewUsers) {
            void fetchUsers();
        }

        if (canManageRoles) {
            void fetchRoles();
        }
    }, [authLoading, canViewUsers, canManageRoles]);

    // User rolündeki kullanıcı sayfaya doğrudan girerse
    // sayfayı göstermiyoruz.
    if (authLoading) {
        return (
            <div className="p-8 text-sm text-gray-500">
                Loading...
            </div>
        );
    }

    if (!user) {
        return null;
    }

    if (!canViewUsers) {
        return (
            <div className="flex min-h-screen items-center justify-center p-8">
                <div className="text-center">
                    <h1 className="text-xl font-semibold text-gray-900">
                        Access Denied
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        You do not have permission to access this page.
                    </p>
                </div>
            </div>
        );
    }

    const filteredUsers = users.filter((user) => {
        const fullName =
            `${user.firstName} ${user.lastName}`.toLowerCase();

        const searchValue = search.toLowerCase();

        const roles = user.roles.join(" ").toLowerCase();

        return (
            fullName.includes(searchValue) ||
            user.email.toLowerCase().includes(searchValue) ||
            roles.includes(searchValue)
        );
    });

    const handleSaveUser = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError("");

        if (!canManageUsers) {
            return;
        }

        try {
            const token = localStorage.getItem("token");

            if (!token) {
                showToast("Session information not found.", "error");
                return;
            }

            if (editingUser) {
                const response = await fetch(
                    `http://localhost:5245/api/users/${editingUser.id}`,
                    {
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
                    }
                );

                const data = await response.json().catch(() => null);

                if (!response.ok) {
                    const message = data?.message || "User could not be updated.";
                    setFormError(message);
                    showToast(message, "error");
                    return;
                }

                // Güncellenen kullanıcı mevcut oturumun sahibi ise
                // AuthProvider içindeki kullanıcı bilgilerini de yenile.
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
                closeUserModal();
                showToast("User successfully updated.", "success");
                return;
            }

            const response = await fetch(
                "http://localhost:5245/api/users",
                {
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
                        organizationId: isSuperAdmin
                            ? Number(selectedOrganizationId)
                            : null,
                    }),
                }
            );

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                const message = data?.message || "User could not be created.";
                setFormError(message);
                showToast(message, "error");
                return;
            }

            await fetchUsers();
            closeUserModal();
            showToast("User successfully created.", "success");

        } catch (error) {
            console.error("User operation error:", error);
            setFormError("An error occurred during the operation.");
            showToast("User operation failed.", "error");
        }
    };

    const closeUserModal = () => {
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

    const handleEditUser = (user: User) => {
        if (!canManageUsers) {
            return;
        }

        setEditingUser(user);
        setFirstName(user.firstName);
        setLastName(user.lastName);
        setEmail(user.email);
        setIsActive(user.isActive);
        setRole(user.roles[0] || "User");
        setPassword("");
        setIsModalOpen(true);
    };


    const handleDeleteUser = async () => {
        if (!deletingUser || !canManageUsers) return;

        try {
            const token = localStorage.getItem("token");

            if (!token) {
                showToast("Session information not found.", "error");
                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/users/${deletingUser.id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                showToast(
                    data?.message || "User could not be deleted.",
                    "error"
                );
                return;
            }

            await fetchUsers();
            setDeletingUser(null);

            showToast("User successfully deleted.", "success");

        } catch (error) {
            console.error("User deletion error:", error);
            showToast("An error occurred while deleting the user.", "error");
        }
    };

    return (
        <div className="p-8">

            {/* Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">
                    Users
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    Manage users in the application.
                </p>
            </div>

            {/* Search & Add User */}
            <div className="mb-6 flex items-center justify-between gap-4">

                <input
                    type="text"
                    placeholder="Search users..."
                    value={search}
                    onChange={(e) =>
                        setSearch(e.target.value)
                    }
                    className="w-full max-w-md rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-gray-500 focus:ring-2 focus:ring-gray-100"
                />

                {/* Sadece Admin ve SuperAdmin */}
                {canManageUsers && (
                    <button
                        type="button"
                        onClick={() => {
                            setEditingUser(null);
                            setFirstName("");
                            setLastName("");
                            setEmail("");
                            setSelectedOrganizationId("");
                            setPassword("");
                            setRole("User");
                            setIsActive(true);
                            setIsModalOpen(true);
                        }}
                        className="whitespace-nowrap rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-gray-800"
                    >
                        + Add User
                    </button>
                )}
            </div>

            {/* Users Table */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

                <div className="overflow-x-auto">

                    <table className="w-full text-left">

                        <thead className="border-b border-gray-200 bg-gray-50">
                            <tr>

                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Name
                                </th>

                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Email
                                </th>

                                {isSuperAdmin && (
                                    <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                        Organization
                                    </th>
                                )}

                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Role
                                </th>

                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Status
                                </th>

                                {/* Actions sadece yönetebilenlerde */}
                                {canManageUsers && (
                                    <th className="px-6 py-4 text-right text-sm font-semibold text-gray-700">
                                        Actions
                                    </th>
                                )}

                            </tr>
                        </thead>

                        <tbody className="divide-y divide-gray-100">

                            {filteredUsers.map((user) => (
                                <tr
                                    key={user.id}
                                    className="transition hover:bg-gray-50"
                                >

                                    <td className="px-6 py-4">
                                        <div className="font-medium text-gray-900">
                                            {user.firstName}{" "}
                                            {user.lastName}
                                        </div>
                                    </td>

                                    <td className="px-6 py-4 text-sm text-gray-600">
                                        {user.email}
                                    </td>

                                    {isSuperAdmin && (
                                        <td className="px-6 py-4 text-sm text-gray-600">
                                            {user.organizationName || "-"}
                                        </td>
                                    )}

                                    <td className="px-6 py-4">

                                        {user.roles.map((role) => (
                                            <span
                                                key={role}
                                                className={`mr-2 rounded-full px-3 py-1 text-xs font-medium ${role === "SuperAdmin"
                                                    ? "bg-red-100 text-red-700"
                                                    : role === "Admin"
                                                        ? "bg-purple-100 text-purple-700"
                                                        : role === "Developer"
                                                            ? "bg-blue-100 text-blue-700"
                                                            : "bg-gray-100 text-gray-700"
                                                    }`}
                                            >
                                                {role}
                                            </span>
                                        ))}

                                    </td>

                                    <td className="px-6 py-4">

                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-medium ${user.isActive
                                                ? "bg-green-100 text-green-700"
                                                : "bg-gray-100 text-gray-600"
                                                }`}
                                        >
                                            {user.isActive
                                                ? "Active"
                                                : "Inactive"}
                                        </span>

                                    </td>

                                    {/* Actions */}
                                    {canManageUsers && (
                                        <td className="px-6 py-4 text-right">

                                            <div className="flex justify-end gap-2">

                                                {/* Edit */}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleEditUser(user)
                                                    }
                                                    className="rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
                                                >
                                                    Edit
                                                </button>

                                                {/* Delete */}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeletingUser(user)
                                                    }
                                                    className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                                                >
                                                    Delete
                                                </button>

                                            </div>

                                        </td>
                                    )}

                                </tr>
                            ))}

                            {filteredUsers.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={canManageUsers ? (isSuperAdmin ? 6 : 5) : (isSuperAdmin ? 5 : 4)}
                                        className="px-6 py-10 text-center text-sm text-gray-500"
                                    >
                                        No users found.
                                    </td>
                                </tr>
                            )}

                        </tbody>

                    </table>

                </div>

            </div>

            {/* User Count */}
            <div className="mt-4 text-sm text-gray-500">
                Showing {filteredUsers.length} of{" "}
                {users.length} users
            </div>

            {/* Add / Edit User Modal */}
            {isModalOpen && canManageUsers && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">

                    <div className="my-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">

                        <div className="mb-6 flex items-center justify-between">

                            <div>
                                <h2 className="text-xl font-semibold text-gray-900">
                                    {editingUser
                                        ? "Edit User"
                                        : "Add New User"}
                                </h2>

                                <p className="mt-1 text-sm text-gray-500">
                                    {editingUser
                                        ? "Update user information."
                                        : "Create a new application user."}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeUserModal}
                                className="rounded-lg px-3 py-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                            >
                                ✕
                            </button>

                        </div>

                        <form
                            onSubmit={handleSaveUser}
                            className="space-y-4"
                        >
                            {formError && (
                                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                                    <p className="text-sm text-red-600">
                                        {formError}
                                    </p>
                                </div>
                            )}

                            {/* First Name */}
                            <div>
                                <label
                                    htmlFor="firstName"
                                    className="mb-2 block text-sm font-medium text-gray-700"
                                >
                                    First Name
                                </label>

                                <input
                                    id="firstName"
                                    type="text"
                                    value={firstName}
                                    onChange={(e) =>
                                        setFirstName(e.target.value)
                                    }
                                    required
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-500"
                                />
                            </div>

                            {/* Last Name */}
                            <div>
                                <label
                                    htmlFor="lastName"
                                    className="mb-2 block text-sm font-medium text-gray-700"
                                >
                                    Last Name
                                </label>

                                <input
                                    id="lastName"
                                    type="text"
                                    value={lastName}
                                    onChange={(e) =>
                                        setLastName(e.target.value)
                                    }
                                    required
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-500"
                                />
                            </div>

                            {/* Email */}
                            <div>
                                <label
                                    htmlFor="email"
                                    className="mb-2 block text-sm font-medium text-gray-700"
                                >
                                    Email
                                </label>

                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) =>
                                        setEmail(e.target.value)
                                    }
                                    required
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-500"
                                />
                            </div>

                            {/* Organization - SuperAdmin only */}
                            {!editingUser && isSuperAdmin && (
                                <div>
                                    <label
                                        htmlFor="organization"
                                        className="mb-2 block text-sm font-medium text-gray-700"
                                    >
                                        Organization
                                    </label>

                                    <select
                                        id="organization"
                                        value={selectedOrganizationId}
                                        onChange={(e) =>
                                            setSelectedOrganizationId(e.target.value)
                                        }
                                        required
                                        className="h-[46px] w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-700 outline-none focus:border-gray-500"
                                    >
                                        <option value="">Select an organization</option>

                                        {organizations.map((organization) => (
                                            <option
                                                key={organization.id}
                                                value={organization.id}
                                            >
                                                {organization.name}
                                            </option>
                                        ))}
                                    </select>

                                    {organizations.length === 0 && (
                                        <p className="mt-1 text-xs text-red-500">
                                            No active organizations available.
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Password */}
                            {!editingUser && (
                                <div>
                                    <label
                                        htmlFor="password"
                                        className="mb-2 block text-sm font-medium text-gray-700"
                                    >
                                        Password
                                    </label>

                                    <input
                                        id="password"
                                        type="password"
                                        value={password}
                                        onChange={(e) =>
                                            setPassword(e.target.value)
                                        }
                                        required
                                        className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-500"
                                    />
                                </div>
                            )}

                            {/* Role */}
                            <div>
                                <div>
                                    <label
                                        htmlFor="role"
                                        className="mb-2 block text-sm font-medium text-gray-700"
                                    >
                                        Role
                                    </label>

                                    <select
                                        id="role"
                                        value={role}
                                        onChange={(e) => setRole(e.target.value)}
                                        disabled={rolesLoading || roles.length === 0}
                                        className="h-[46px] w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-700 outline-none focus:border-gray-500 disabled:cursor-not-allowed disabled:bg-gray-100"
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
                                                    {item.isSystemRole ? " (System Role)" : ""}
                                                </option>
                                            ))}
                                    </select>

                                    {rolesLoading && (
                                        <p className="mt-1 text-xs text-gray-500">
                                            Loading roles...
                                        </p>
                                    )}

                                    {!rolesLoading && roles.length === 0 && (
                                        <p className="mt-1 text-xs text-red-500">
                                            No roles available.
                                        </p>
                                    )}
                                </div>

                            </div>

                            {/* Status */}
                            {editingUser && (
                                <div>
                                    <label
                                        htmlFor="isActive"
                                        className="mb-2 block text-sm font-medium text-gray-700"
                                    >
                                        Status
                                    </label>

                                    <select
                                        id="isActive"
                                        value={
                                            isActive
                                                ? "active"
                                                : "inactive"
                                        }
                                        onChange={(e) =>
                                            setIsActive(
                                                e.target.value ===
                                                "active"
                                            )
                                        }
                                        className="h-[46px] w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-700 outline-none focus:border-gray-500"
                                    >
                                        <option value="active">
                                            Active
                                        </option>

                                        <option value="inactive">
                                            Inactive
                                        </option>
                                    </select>
                                </div>
                            )}


                            {/* New Password - Edit */}
                            {editingUser && (
                                <div>
                                    <label
                                        htmlFor="newPassword"
                                        className="mb-2 block text-sm font-medium text-gray-700"
                                    >
                                        New Password
                                    </label>

                                    <input
                                        id="newPassword"
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        minLength={8}
                                        placeholder="Leave empty to keep current password"
                                        className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-500"
                                    />

                                    <p className="mt-1 text-xs text-gray-500">
                                        Leave empty if you do not want to change the password.
                                        Minimum 8 characters.
                                    </p>
                                </div>
                            )}

                            {/* Buttons */}
                            <div className="flex justify-end gap-3 pt-4">

                                <button
                                    type="button"
                                    onClick={closeUserModal}
                                    className="rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-gray-800"
                                >
                                    {editingUser
                                        ? "Save Changes"
                                        : "Add User"}
                                </button>

                            </div>

                        </form>

                    </div>

                </div>
            )}

            {/* Delete User Modal */}
            {deletingUser && canManageUsers && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

                    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">

                        <h2 className="text-xl font-semibold text-gray-900">
                            Delete User?
                        </h2>

                        <p className="mt-2 text-sm text-gray-500">
                            Are you sure you want to delete{" "}
                            <span className="font-medium text-gray-700">
                                {deletingUser.firstName}{" "}
                                {deletingUser.lastName}
                            </span>
                            ?
                        </p>

                        <div className="mt-6 flex justify-end gap-3">

                            <button
                                type="button"
                                onClick={() =>
                                    setDeletingUser(null)
                                }
                                className="rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={handleDeleteUser}
                                className="rounded-lg bg-red-600 px-5 py-3 text-sm font-medium text-white hover:bg-red-700"
                            >
                                Delete
                            </button>

                        </div>

                    </div>

                </div>
            )}

        </div>
    );
}