"use client";

import Link from "next/link";
import {
    LayoutDashboard,
    Users,
    Package,
    ScanLine,
    ShieldAlert,
    ClipboardList,
    ClipboardCheck,
    PlugZap,
    Settings,
    ChevronLeft,
    ChevronRight,
    PackageSearch,
    Building2,
    ShieldCheck,
} from "lucide-react";

import { useAuth } from "@/components/AuthProvider";

type SidebarProps = {
    isCollapsed: boolean;
    setIsCollapsed: (value: boolean) => void;
};

export default function Sidebar({
    isCollapsed,
    setIsCollapsed,
}: SidebarProps) {
    const { user, hasPermission } = useAuth();

    const canViewAssets = hasPermission("assets.view");
    const canViewScans = hasPermission("scans.view");
    const canViewSboms = hasPermission("sboms.view");
    const canViewFindings = hasPermission("findings.view");
    const canViewUsers = hasPermission("users.view");
    const canViewOrganizations =
        user?.roles?.includes("SuperAdmin") ?? false;
    const canViewAuditLogs = hasPermission("auditlogs.view");
    const canViewApprovals =
        user?.roles?.some(
            role => role === "Admin" || role === "SuperAdmin"
        ) ?? false;

    const canViewIntegrations =
        user?.roles?.some(
            role => role === "Admin" || role === "SuperAdmin"
        ) ?? false;

    const canManageSettings =
        (user?.roles?.some(
            role => role === "Admin" || role === "SuperAdmin"
        ) ?? false) &&
        hasPermission("roles.manage");

    const linkClass = (isCollapsed: boolean) =>
        `flex items-center rounded-lg py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 hover:text-gray-900 ${isCollapsed
            ? "justify-center px-3"
            : "gap-3 px-4"
        }`;

    return (
        <aside
            className={`fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-gray-200 bg-white transition-all duration-300 ${isCollapsed ? "w-20" : "w-64"
                }`}
        >
            {/* Logo */}
            <div
                className={`flex h-20 items-center border-b border-gray-200 ${isCollapsed ? "justify-center px-3" : "gap-3 px-6"
                    }`}
            >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
                    <ShieldCheck size={22} />
                </span>

                {!isCollapsed && (
                    <span className="truncate text-lg font-semibold tracking-tight text-zinc-900 dark:text-white">
                        Security Platform
                    </span>
                )}
            </div>

            {/* Collapse Button */}
            <button
                type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="absolute -right-3 top-24 flex h-6 w-6 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
            >
                {isCollapsed ? (
                    <ChevronRight size={14} />
                ) : (
                    <ChevronLeft size={14} />
                )}
            </button>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto px-4 py-4">

                {/* Main */}
                <div>
                    {!isCollapsed && (
                        <p className="mb-2 px-4 text-xs font-semibold uppercase tracking-wider text-gray-400">
                            Main
                        </p>
                    )}

                    <div className="space-y-1">

                        {/* Dashboard - All roles */}
                        <Link
                            href="/"
                            title={isCollapsed ? "Dashboard" : undefined}
                            className={linkClass(isCollapsed)}
                        >
                            <LayoutDashboard size={19} />

                            {!isCollapsed && <span>Dashboard</span>}
                        </Link>

                        {/* Assets */}
                        {canViewAssets && (
                            <Link
                                href="/assets"
                                title={isCollapsed ? "Assets" : undefined}
                                className={linkClass(isCollapsed)}
                            >
                                <Package size={19} />

                                {!isCollapsed && <span>Assets</span>}
                            </Link>
                        )}

                        {/* Scans */}
                        {canViewScans && (
                            <Link
                                href="/scans"
                                title={isCollapsed ? "Scans" : undefined}
                                className={linkClass(isCollapsed)}
                            >
                                <ScanLine size={19} />

                                {!isCollapsed && <span>Scans</span>}
                            </Link>
                        )}

                        {/* SBOMs */}
                        {canViewSboms && (
                            <Link
                                href="/sboms"
                                title={isCollapsed ? "SBOMs" : undefined}
                                className={linkClass(isCollapsed)}
                            >
                                <PackageSearch size={19} />

                                {!isCollapsed && <span>SBOMs</span>}
                            </Link>
                        )}

                        {/* Vulnerabilities */}
                        {canViewFindings && (
                            <Link
                                href="/vulnerabilities"
                                title={isCollapsed ? "Vulnerabilities" : undefined}
                                className={linkClass(isCollapsed)}
                            >
                                <ShieldAlert size={19} />

                                {!isCollapsed && <span>Vulnerabilities</span>}
                            </Link>
                        )}

                        {/* Approvals */}
                        {canViewApprovals && (
                            <Link
                                href="/approvals"
                                title={isCollapsed ? "Approvals" : undefined}
                                className={linkClass(isCollapsed)}
                            >
                                <ClipboardCheck size={19} />

                                {!isCollapsed && <span>Approvals</span>}
                            </Link>
                        )}

                        {/* Integrations */}
                        {canViewIntegrations && (
                            <Link
                                href="/integrations"
                                title={isCollapsed ? "Integrations" : undefined}
                                className={linkClass(isCollapsed)}
                            >
                                <PlugZap size={19} />

                                {!isCollapsed && <span>Integrations</span>}
                            </Link>
                        )}

                    </div>
                </div>

                {/* Users Section */}
                {canViewUsers && (
                    <div className="mt-5 border-t border-gray-200 pt-4 shadow-[0_-2px_4px_-3px_rgba(0,0,0,0.15)]">
                        <Link
                            href="/users"
                            title={isCollapsed ? "Users" : undefined}
                            className={linkClass(isCollapsed)}
                        >
                            <Users size={19} />

                            {!isCollapsed && <span>Users</span>}
                        </Link>
                    </div>
                )}

                {/* Organizations */}
                {canViewOrganizations && (
                    <div>
                        <Link
                            href="/organizations"
                            title={isCollapsed ? "Organizations" : undefined}
                            className={linkClass(isCollapsed)}
                        >
                            <Building2 size={19} />

                            {!isCollapsed && <span>Organizations</span>}
                        </Link>
                    </div>
                )}

                {/* Settings */}
                {canManageSettings && (
                    <div>
                        <Link
                            href="/settings"
                            title={isCollapsed ? "Settings" : undefined}
                            className={linkClass(isCollapsed)}
                        >
                            <Settings size={19} />

                            {!isCollapsed && <span>Settings</span>}
                        </Link>
                    </div>
                )}

                {/* Audit Logs */}
                {canViewAuditLogs && (
                    <div>
                        <Link
                            href="/audit-logs"
                            title={isCollapsed ? "Audit Logs" : undefined}
                            className={linkClass(isCollapsed)}
                        >
                            <ClipboardList size={19} />

                            {!isCollapsed && <span>Audit Logs</span>}
                        </Link>
                    </div>
                )}

            </nav>

            {/* Current User */}
            <div className="border-t border-gray-200 px-4 py-2.5">
                <Link
                    href="/profile"
                    title={isCollapsed ? "Profile" : undefined}
                    className={`flex items-center rounded-lg py-1.5 transition hover:bg-gray-100 ${isCollapsed ? "justify-center px-1.5" : "gap-3 px-3"
                        }`}
                >
                    {/* Avatar */}
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-900 text-sm font-semibold text-white">
                        {user?.firstName?.charAt(0).toUpperCase()}
                    </div>

                    {/* User Info */}
                    {!isCollapsed && (
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900">
                                {user?.firstName} {user?.lastName}
                            </p>

                            <p className="text-xs text-gray-500">
                                {user?.roles?.[0]}
                            </p>
                        </div>
                    )}
                </Link>
            </div>

        </aside>
    );
}
