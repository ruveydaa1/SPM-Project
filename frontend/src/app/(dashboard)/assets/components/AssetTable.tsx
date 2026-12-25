"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ExternalLink,
    Eye,
    Globe,
    LayoutGrid,
    List,
    MoreHorizontal,
    Package,
    Pencil,
    Plus,
    Server,
    Terminal,
    Trash2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Asset } from "../types";
import {
    Badge,
    Card,
    EmptyState,
    buttonCls,
    table,
} from "@/components/ui";
import AdvancedFilter, {
    FilterFieldDef,
    FilterValues,
    matchFilterValues,
} from "@/components/AdvancedFilter";

type AssetTableProps = {
    assets: Asset[];
    search?: string;
    onSearchChange?: (value: string) => void;
    onAdd: () => void;
    onEdit: (asset: Asset) => void;
    onDelete: (asset: Asset) => void;
    canManageAssets: boolean;
    canDeleteAssets: boolean;
};

type ViewMode = "grid" | "list";

const BASE_ASSET_FILTER_FIELDS: FilterFieldDef[] = [
    { key: "name", label: "Name", placeholder: "e.g. Production API" },
    { key: "type", label: "Type", placeholder: "e.g. API, Website" },
    { key: "status", label: "Status", placeholder: "e.g. Active, Inactive" },
];

const SUPERADMIN_ASSET_FILTER_FIELDS: FilterFieldDef[] = [
    { key: "name", label: "Name", placeholder: "e.g. Production API" },
    { key: "type", label: "Type", placeholder: "e.g. API, Website" },
    { key: "organizationName", label: "Organization", placeholder: "Organization name..." },
    { key: "status", label: "Status", placeholder: "e.g. Active, Inactive" },
];

function getTypeStyle(type: string) {
    const normalized = type.toLowerCase();
    if (normalized.includes("api")) {
        return {
            Icon: Terminal,
            cls: "bg-sky-50 text-sky-600 ring-1 ring-sky-200/70 dark:bg-sky-500/15 dark:text-sky-400 dark:ring-sky-500/25",
        };
    }
    if (normalized.includes("web") || normalized.includes("site")) {
        return {
            Icon: Globe,
            cls: "bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-500/25",
        };
    }
    if (normalized.includes("server")) {
        return {
            Icon: Server,
            cls: "bg-violet-50 text-violet-600 ring-1 ring-violet-200/70 dark:bg-violet-500/15 dark:text-violet-400 dark:ring-violet-500/25",
        };
    }
    return {
        Icon: Package,
        cls: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/25",
    };
}

export default function AssetTable({
    assets,
    onAdd,
    onEdit,
    onDelete,
    canManageAssets,
    canDeleteAssets,
}: AssetTableProps) {
    const router = useRouter();
    const { user } = useAuth();
    const isSuperAdmin = user?.roles?.includes("SuperAdmin") ?? false;

    const [filterValues, setFilterValues] = useState<FilterValues>({});
    const [viewMode, setViewMode] = useState<ViewMode>("grid");
    const [openMenuId, setOpenMenuId] = useState<number | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);

    const filterFields = isSuperAdmin
        ? SUPERADMIN_ASSET_FILTER_FIELDS
        : BASE_ASSET_FILTER_FIELDS;

    useEffect(() => {
        if (openMenuId === null) return;

        const onPointerDown = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpenMenuId(null);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpenMenuId(null);
        };

        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [openMenuId]);

    const filteredAssets = assets.filter((asset) =>
        matchFilterValues(
            {
                ...asset,
                organizationName:
                    asset.organizationName ||
                    (asset as { organization?: { name?: string } }).organization?.name ||
                    "",
                status: asset.isActive ? "Active" : "Inactive",
            } as unknown as Record<string, unknown>,
            filterValues
        )
    );

    const hasFilters = Object.values(filterValues).some((v) => v.trim() !== "");

    const clearFilters = () => {
        setFilterValues({});
    };

    const handleDetails = (asset: Asset) => {
        setOpenMenuId(null);
        router.push(`/assets/${asset.id}`);
    };

    const getOrgName = (asset: Asset) =>
        asset.organizationName ||
        (asset as { organization?: { name?: string } }).organization?.name ||
        null;

    const renderActionMenu = (asset: Asset) => {
        const isOpen = openMenuId === asset.id;

        return (
            <div className="relative" ref={isOpen ? menuRef : undefined}>
                <button
                    type="button"
                    onClick={() => setOpenMenuId(isOpen ? null : asset.id)}
                    aria-label={`Actions for ${asset.name}`}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                    <MoreHorizontal size={16} />
                </button>

                {isOpen && (
                    <div
                        role="menu"
                        className="absolute right-0 top-9 z-30 w-44 overflow-hidden rounded-xl border border-zinc-200 bg-white p-1 shadow-lg shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/40"
                    >
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleDetails(asset)}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                            <Eye size={15} className="text-zinc-400" />
                            View details
                        </button>

                        {canManageAssets && (
                            <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                    setOpenMenuId(null);
                                    onEdit(asset);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                                <Pencil size={15} className="text-zinc-400" />
                                Edit
                            </button>
                        )}

                        {canDeleteAssets && (
                            <>
                                <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                        setOpenMenuId(null);
                                        onDelete(asset);
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                                >
                                    <Trash2 size={15} />
                                    Delete
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>
        );
    };

    const renderEmptyState = () => (
        <Card>
            <EmptyState
                icon={Package}
                title={hasFilters ? "No assets match your filters" : "No assets yet"}
                text={
                    hasFilters
                        ? "Try different filter terms or clear the filters."
                        : "Add your first asset to start scanning it for vulnerabilities."
                }
                action={
                    hasFilters ? (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className={buttonCls("secondary")}
                        >
                            Clear filters
                        </button>
                    ) : canManageAssets ? (
                        <button
                            type="button"
                            onClick={onAdd}
                            className={buttonCls("primary")}
                        >
                            <Plus size={16} />
                            Add asset
                        </button>
                    ) : undefined
                }
            />
        </Card>
    );

    return (
        <>
            {/* Toolbar: advanced filter + view toggle */}
            <div className="relative mb-4">
                <AdvancedFilter
                    fields={filterFields}
                    values={filterValues}
                    onChange={setFilterValues}
                    className="w-full"
                />

                {/* Grid / List toggle */}
                <div
                    role="group"
                    aria-label="View mode"
                    className="absolute right-0 top-0 inline-flex shrink-0 rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                    <button
                        type="button"
                        onClick={() => setViewMode("grid")}
                        aria-pressed={viewMode === "grid"}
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
                        aria-pressed={viewMode === "list"}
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

            {filteredAssets.length === 0 ? (
                renderEmptyState()
            ) : viewMode === "grid" ? (
                /* Grid view */
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredAssets.map((asset) => {
                        const { Icon: TypeIcon, cls: typeCls } = getTypeStyle(asset.type);
                        const orgName = getOrgName(asset);

                        return (
                            <Card
                                key={asset.id}
                                className="flex flex-col p-5 transition-all hover:border-indigo-300/80 hover:shadow-sm dark:hover:border-indigo-500/40 dark:hover:bg-zinc-900/80"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${typeCls}`}>
                                            <TypeIcon size={18} />
                                        </span>
                                        <div className="min-w-0">
                                            <button
                                                type="button"
                                                onClick={() => handleDetails(asset)}
                                                className="block truncate text-left font-semibold text-zinc-900 transition-colors hover:text-indigo-600 dark:text-zinc-100 dark:hover:text-indigo-300"
                                            >
                                                {asset.name}
                                            </button>
                                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                                <Badge>{asset.type}</Badge>
                                                {isSuperAdmin && orgName && (
                                                    <Badge tone="neutral">{orgName}</Badge>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {renderActionMenu(asset)}
                                </div>

                                {asset.description && (
                                    <p className="mt-3 line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400">
                                        {asset.description}
                                    </p>
                                )}

                                <a
                                    href={asset.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={asset.url}
                                    className="mt-3 inline-flex max-w-full items-center gap-1.5 text-xs text-zinc-500 transition-colors hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-300"
                                >
                                    <span className="truncate font-mono">{asset.url}</span>
                                    <ExternalLink size={12} className="shrink-0" />
                                </a>

                                <div className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-4 dark:border-zinc-800">
                                    <Badge
                                        dot
                                        tone={asset.isActive ? "success" : "neutral"}
                                    >
                                        {asset.isActive ? "Active" : "Inactive"}
                                    </Badge>

                                    <button
                                        type="button"
                                        onClick={() => handleDetails(asset)}
                                        className="text-xs font-medium text-indigo-600 transition-colors hover:text-indigo-700 hover:underline dark:text-indigo-400 dark:hover:text-indigo-300"
                                    >
                                        View details &rarr;
                                    </button>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            ) : (
                /* List view */
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="border-b border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                                <tr>
                                    <th className={table.th}>Name</th>
                                    <th className={table.th}>Type</th>
                                    {isSuperAdmin && <th className={table.th}>Organization</th>}
                                    <th className={table.th}>URL</th>
                                    <th className={table.th}>Status</th>
                                    <th className={`${table.th} text-right`}>Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {filteredAssets.map((asset) => {
                                    const { Icon: TypeIcon, cls: typeCls } = getTypeStyle(asset.type);
                                    const orgName = getOrgName(asset);

                                    return (
                                        <tr key={asset.id} className={table.row}>
                                            <td className={table.td}>
                                                <div className="flex items-center gap-3">
                                                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${typeCls}`}>
                                                        <TypeIcon size={15} />
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDetails(asset)}
                                                        className="font-medium text-zinc-900 transition-colors hover:text-indigo-600 dark:text-zinc-100 dark:hover:text-indigo-300"
                                                    >
                                                        {asset.name}
                                                    </button>
                                                </div>
                                            </td>

                                            <td className={table.td}>
                                                <Badge>{asset.type}</Badge>
                                            </td>

                                            {isSuperAdmin && (
                                                <td className={table.td}>
                                                    {orgName ? (
                                                        orgName
                                                    ) : (
                                                        <span className="text-xs italic text-zinc-400 dark:text-zinc-500">
                                                            Global
                                                        </span>
                                                    )}
                                                </td>
                                            )}

                                            <td className={table.td}>
                                                <a
                                                    href={asset.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    title={asset.url}
                                                    className="inline-flex max-w-xs items-center gap-1.5 font-mono text-xs text-zinc-500 transition-colors hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-300"
                                                >
                                                    <span className="truncate">{asset.url}</span>
                                                    <ExternalLink size={12} className="shrink-0" />
                                                </a>
                                            </td>

                                            <td className={table.td}>
                                                <Badge
                                                    dot
                                                    tone={asset.isActive ? "success" : "neutral"}
                                                >
                                                    {asset.isActive ? "Active" : "Inactive"}
                                                </Badge>
                                            </td>

                                            <td className={`${table.td} text-right`}>
                                                <div className="flex justify-end">
                                                    {renderActionMenu(asset)}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                Showing {filteredAssets.length} of {assets.length} assets
            </p>
        </>
    );
}