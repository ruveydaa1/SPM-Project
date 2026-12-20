
"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";

type Organization = {
    id: number;
    name: string;
    description: string | null;
    isActive: boolean;
    createdAt: string;
    userCount: number;
    assetCount: number;
};

export default function OrganizationsPage() {
    const { user, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    const isSuperAdmin =
        user?.roles?.includes("SuperAdmin") ?? false;

    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingOrganization, setEditingOrganization] =
        useState<Organization | null>(null);

    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    const [updatingStatusId, setUpdatingStatusId] =
        useState<number | null>(null);

    const fetchOrganizations = useCallback(async () => {
        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            if (!token) {
                setOrganizations([]);
                return;
            }

            const response = await fetch(
                "http://localhost:5245/api/organizations",
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                const data = await response.json().catch(() => null);
                showToast(
                    data?.message || "Organizations could not be loaded.",
                    "error"
                );
                return;
            }

            const data: Organization[] = await response.json();
            setOrganizations(data);
        } catch (error) {
            console.error("Organizations connection error:", error);
            showToast("Organizations connection failed.", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        if (authLoading) return;

        if (isSuperAdmin) {
            void fetchOrganizations();
        } else {
            setLoading(false);
        }
    }, [authLoading, isSuperAdmin, fetchOrganizations]);

    if (authLoading) {
        return (
            <div className="p-8 text-sm text-gray-500">
                Loading...
            </div>
        );
    }

    if (!user) return null;

    if (!isSuperAdmin) {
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

    const filteredOrganizations = organizations.filter((organization) => {
        const searchValue = search.toLowerCase();

        return (
            organization.name.toLowerCase().includes(searchValue) ||
            (organization.description || "").toLowerCase().includes(searchValue)
        );
    });

    const closeModal = () => {
        if (saving) return;
        setIsModalOpen(false);
        setEditingOrganization(null);
        setName("");
        setDescription("");
        setFormError("");
    };

    const openCreateModal = () => {
        setEditingOrganization(null);
        setName("");
        setDescription("");
        setFormError("");
        setIsModalOpen(true);
    };

    const openEditModal = (organization: Organization) => {
        setEditingOrganization(organization);
        setName(organization.name);
        setDescription(organization.description || "");
        setFormError("");
        setIsModalOpen(true);
    };

    const handleSaveOrganization = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError("");

        const trimmedName = name.trim();

        if (!trimmedName) {
            setFormError("Organization name is required.");
            return;
        }

        try {
            setSaving(true);

            const token = localStorage.getItem("token");

            if (!token) {
                showToast("Session information not found.", "error");
                return;
            }

            const isEditing = editingOrganization !== null;

            const url = isEditing
                ? `http://localhost:5245/api/organizations/${editingOrganization.id}`
                : "http://localhost:5245/api/organizations";

            const response = await fetch(url, {
                method: isEditing ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    name: trimmedName,
                    description: description.trim() || null,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                const message =
                    data?.message ||
                    data?.title ||
                    "Organization could not be saved.";

                setFormError(message);
                showToast(message, "error");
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

    const handleStatusChange = async (organization: Organization) => {
        const newStatus = !organization.isActive;

        const confirmed = window.confirm(
            newStatus
                ? `Are you sure you want to activate "${organization.name}"?`
                : `Are you sure you want to deactivate "${organization.name}"?`
        );

        if (!confirmed) return;

        try {
            setUpdatingStatusId(organization.id);

            const token = localStorage.getItem("token");

            if (!token) {
                showToast("Session information not found.", "error");
                return;
            }

            const response = await fetch(
                `http://localhost:5245/api/organizations/${organization.id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        isActive: newStatus,
                    }),
                }
            );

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
        <div className="p-8">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">
                    Organizations
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    Manage organizations in the application.
                </p>
            </div>

            {/* Search & Add */}
            <div className="mb-6 flex items-center justify-between gap-4">
                <input
                    type="text"
                    placeholder="Search organizations..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full max-w-md rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-gray-500 focus:ring-2 focus:ring-gray-100"
                />

                <button
                    type="button"
                    onClick={openCreateModal}
                    className="whitespace-nowrap rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-gray-800"
                >
                    + Add Organization
                </button>
            </div>

            {/* Organizations Table */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="border-b border-gray-200 bg-gray-50">
                            <tr>
                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Organization
                                </th>
                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Users
                                </th>
                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Assets
                                </th>
                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Created At
                                </th>
                                <th className="px-6 py-4 text-sm font-semibold text-gray-700">
                                    Status
                                </th>
                                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-700">
                                    Actions
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-500">
                                        Loading organizations...
                                    </td>
                                </tr>
                            ) : (
                                <>
                                    {filteredOrganizations.map((organization) => (
                                        <tr
                                            key={organization.id}
                                            className="transition hover:bg-gray-50"
                                        >
                                            <td className="px-6 py-4">
                                                <div className="font-medium text-gray-900">
                                                    {organization.name}
                                                </div>
                                                <div className="mt-1 text-xs text-gray-500">
                                                    {organization.description || "No description"}
                                                </div>
                                            </td>

                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {organization.userCount}
                                            </td>

                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {organization.assetCount}
                                            </td>

                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {new Date(organization.createdAt).toLocaleDateString()}
                                            </td>

                                            <td className="px-6 py-4">
                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-medium ${organization.isActive
                                                        ? "bg-green-100 text-green-700"
                                                        : "bg-gray-100 text-gray-600"
                                                        }`}
                                                >
                                                    {organization.isActive ? "Active" : "Inactive"}
                                                </span>
                                            </td>

                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(organization)}
                                                        className="rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
                                                    >
                                                        Edit
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={updatingStatusId === organization.id}
                                                        onClick={() => handleStatusChange(organization)}
                                                        className={`rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${organization.isActive
                                                            ? "text-red-600 hover:bg-red-50"
                                                            : "text-green-600 hover:bg-green-50"
                                                            }`}
                                                    >
                                                        {updatingStatusId === organization.id
                                                            ? "Updating..."
                                                            : organization.isActive
                                                                ? "Deactivate"
                                                                : "Activate"}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}

                                    {filteredOrganizations.length === 0 && (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-500">
                                                No organizations found.
                                            </td>
                                        </tr>
                                    )}
                                </>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Organization Count */}
            <div className="mt-4 text-sm text-gray-500">
                Showing {filteredOrganizations.length} of {organizations.length} organizations
            </div>

            {/* Create / Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
                    <div className="my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <div className="mb-6 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-semibold text-gray-900">
                                    {editingOrganization
                                        ? "Edit Organization"
                                        : "Add New Organization"}
                                </h2>

                                <p className="mt-1 text-sm text-gray-500">
                                    {editingOrganization
                                        ? "Update organization information."
                                        : "Create a new organization."}
                                </p>
                            </div>

                            <button
                                type="button"
                                disabled={saving}
                                onClick={closeModal}
                                className="rounded-lg px-3 py-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveOrganization} className="space-y-4">
                            {formError && (
                                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                                    <p className="text-sm text-red-600">
                                        {formError}
                                    </p>
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="organizationName"
                                    className="mb-2 block text-sm font-medium text-gray-700"
                                >
                                    Organization Name
                                </label>

                                <input
                                    id="organizationName"
                                    type="text"
                                    maxLength={200}
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-500"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="organizationDescription"
                                    className="mb-2 block text-sm font-medium text-gray-700"
                                >
                                    Description
                                </label>

                                <textarea
                                    id="organizationDescription"
                                    rows={4}
                                    maxLength={1000}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    className="w-full resize-none rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-500"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={saving}
                                    className="rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {saving
                                        ? "Saving..."
                                        : editingOrganization
                                            ? "Save Changes"
                                            : "Add Organization"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
