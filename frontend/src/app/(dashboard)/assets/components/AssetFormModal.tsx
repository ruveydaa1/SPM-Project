"use client";

import { useEffect } from "react";
import { ExternalLink, X } from "lucide-react";
import { Asset } from "../types";
import { Field, buttonCls, inputCls } from "@/components/ui";

type Organization = {
    id: number;
    name: string;
    isActive: boolean;
};

type AssetFormModalProps = {
    isOpen: boolean;
    editingAsset: Asset | null;

    name: string;
    type: string;
    url: string;
    description: string;
    isActive: boolean;
    isSuperAdmin: boolean;
    organizations: Organization[];
    selectedOrganizationId: string;
    onOrganizationChange: (value: string) => void;

    onNameChange: (value: string) => void;
    onTypeChange: (value: string) => void;
    onUrlChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onIsActiveChange: (value: boolean) => void;

    onSubmit: (e: React.FormEvent) => void;
    onClose: () => void;
};

export default function AssetFormModal({
    isOpen,
    editingAsset,
    name,
    type,
    url,
    description,
    isActive,
    isSuperAdmin,
    organizations,
    selectedOrganizationId,
    onOrganizationChange,
    onNameChange,
    onTypeChange,
    onUrlChange,
    onDescriptionChange,
    onIsActiveChange,
    onSubmit,
    onClose,
}: AssetFormModalProps) {
    useEffect(() => {
        if (!isOpen) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-50 flex justify-end bg-zinc-950/45 backdrop-blur-[2px]"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <aside
                role="dialog"
                aria-modal="true"
                aria-label={editingAsset ? "Edit asset" : "Add new asset"}
                className="flex h-full w-full max-w-lg flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-5 dark:border-zinc-800">
                    <div>
                        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                            {editingAsset ? "Edit asset" : "Add new asset"}
                        </h2>
                        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                            {editingAsset
                                ? "Update the asset information below."
                                : "Add a new asset to the application."}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <form
                    id="asset-form"
                    onSubmit={onSubmit}
                    className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field label="Name" htmlFor="asset-name">
                            <input
                                id="asset-name"
                                type="text"
                                value={name}
                                onChange={(e) => onNameChange(e.target.value)}
                                placeholder="e.g. Production API"
                                required
                                className={inputCls}
                            />
                        </Field>

                        <Field label="Type" htmlFor="asset-type">
                            <input
                                id="asset-type"
                                type="text"
                                value={type}
                                onChange={(e) => onTypeChange(e.target.value)}
                                placeholder="e.g. API, Website, Server"
                                required
                                className={inputCls}
                            />
                        </Field>
                    </div>

                    <div>
                        <div className="mb-1.5 flex items-center justify-between">
                            <label
                                htmlFor="asset-url"
                                className="text-sm font-medium text-zinc-700 dark:text-zinc-300"
                            >
                                URL
                            </label>

                            {url && (
                                <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 transition-colors hover:underline dark:text-indigo-400"
                                >
                                    Open URL
                                    <ExternalLink size={12} />
                                </a>
                            )}
                        </div>

                        <input
                            id="asset-url"
                            type="url"
                            value={url}
                            onChange={(e) => onUrlChange(e.target.value)}
                            placeholder="https://github.com/example/repository"
                            required
                            className={inputCls}
                        />

                        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                            The repository URL that will be used for security scanning.
                        </p>
                    </div>

                    <Field label="Description" htmlFor="asset-description">
                        <textarea
                            id="asset-description"
                            value={description}
                            onChange={(e) => onDescriptionChange(e.target.value)}
                            rows={4}
                            placeholder="Describe what this asset is used for..."
                            className={`${inputCls} resize-none`}
                        />
                    </Field>

                    {/* Organization - SuperAdmin only */}
                    {!editingAsset && isSuperAdmin && (
                        <Field label="Organization" htmlFor="asset-organization">
                            <select
                                id="asset-organization"
                                value={selectedOrganizationId}
                                onChange={(e) => onOrganizationChange(e.target.value)}
                                required
                                className={inputCls}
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
                                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                                    No active organizations available.
                                </p>
                            )}
                        </Field>
                    )}

                    {editingAsset && (
                        <Field label="Status" htmlFor="asset-status">
                            <select
                                id="asset-status"
                                value={isActive ? "active" : "inactive"}
                                onChange={(e) =>
                                    onIsActiveChange(e.target.value === "active")
                                }
                                className={inputCls}
                            >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </Field>
                    )}
                </form>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 border-t border-zinc-200 bg-zinc-50 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <button
                        type="button"
                        onClick={onClose}
                        className={buttonCls("secondary")}
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        form="asset-form"
                        className={buttonCls("primary")}
                    >
                        {editingAsset ? "Save changes" : "Create asset"}
                    </button>
                </div>
            </aside>
        </div>
    );
}