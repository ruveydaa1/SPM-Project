"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Building2,
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    ClipboardList,
    LayoutDashboard,
    Package,
    PackageSearch,
    PlugZap,
    ScanLine,
    Settings,
    ShieldAlert,
    ShieldCheck,
    Users,
} from "lucide-react";

import { useAuth } from "@/components/AuthProvider";

type SidebarProps = {
    isCollapsed: boolean;
    setIsCollapsed: (value: boolean) => void;
};

export default function Sidebar({ isCollapsed, setIsCollapsed }: SidebarProps) {
    const { user, hasPermission } = useAuth();
    const pathname = usePathname();

    const isSuperAdmin = user?.roles?.includes("SuperAdmin") ?? false;
    const isAdmin = isSuperAdmin || (user?.roles?.includes("Admin") ?? false);

    const groups = [
        {
            title: "Overview",
            items: [{ href: "/", label: "Dashboard", Icon: LayoutDashboard, show: true }],
        },
        {
            title: "Security",
            items: [
                { href: "/assets", label: "Assets", Icon: Package, show: hasPermission("assets.view") },
                { href: "/scans", label: "Scans", Icon: ScanLine, show: hasPermission("scans.view") },
                { href: "/sboms", label: "SBOMs", Icon: PackageSearch, show: hasPermission("sboms.view") },
                { href: "/vulnerabilities", label: "Vulnerabilities", Icon: ShieldAlert, show: hasPermission("findings.view") },
                { href: "/approvals", label: "Approvals", Icon: ClipboardCheck, show: isAdmin },
            ],
        },
        {
            title: "Administration",
            items: [
                { href: "/users", label: "Users", Icon: Users, show: hasPermission("users.view") },
                { href: "/organizations", label: "Organizations", Icon: Building2, show: isAdmin },
                { href: "/integrations", label: "Integrations", Icon: PlugZap, show: isAdmin },
                { href: "/settings", label: "Settings", Icon: Settings, show: isAdmin && hasPermission("roles.manage") },
                { href: "/audit-logs", label: "Audit Logs", Icon: ClipboardList, show: hasPermission("auditlogs.view") },
            ],
        },
    ];

    const isActive = (href: string) =>
        href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

    return (
        <aside
            className={`fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-zinc-200 bg-white transition-all duration-300 dark:border-zinc-800 dark:bg-zinc-900 ${isCollapsed ? "w-20" : "w-64"}`}
        >
            <div
                className={`flex h-20 items-center border-b border-zinc-200 dark:border-zinc-800 ${isCollapsed ? "justify-center px-3" : "gap-3 px-6"}`}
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

            <button
                type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="absolute -right-3 top-24 flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 shadow-sm hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:text-white"
            >
                {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            </button>

            <nav className="flex-1 overflow-y-auto px-4 py-4">
                {groups.map((group) => {
                    const items = group.items.filter((item) => item.show);
                    if (items.length === 0) return null;

                    return (
                        <div
                            key={group.title}
                            className={`mb-5 ${isCollapsed ? "border-b border-zinc-200 pb-4 last:border-0 dark:border-zinc-800" : ""}`}
                        >
                            {!isCollapsed && (
                                <p className="mb-2 px-3 text-xs font-medium text-zinc-400 dark:text-zinc-500">
                                    {group.title}
                                </p>
                            )}

                            <div className="space-y-1">
                                {items.map(({ href, label, Icon }) => {
                                    const active = isActive(href);

                                    return (
                                        <Link
                                            key={href}
                                            href={href}
                                            title={isCollapsed ? label : undefined}
                                            aria-label={label}
                                            aria-current={active ? "page" : undefined}
                                            className={`flex items-center rounded-lg py-2.5 text-sm font-medium transition-colors ${isCollapsed ? "justify-center px-3" : "gap-3 px-3"} ${active
                                                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                                                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                                }`}
                                        >
                                            <Icon size={19} className="shrink-0" />
                                            {!isCollapsed && <span>{label}</span>}
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </nav>

            <div className="border-t border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
                <Link
                    href="/profile"
                    title={isCollapsed ? "Profile" : undefined}
                    className={`flex items-center rounded-lg py-1.5 transition-colors ${isCollapsed ? "justify-center px-1.5" : "gap-3 px-3"} ${isActive("/profile")
                        ? "bg-indigo-50 dark:bg-indigo-500/15"
                        : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        }`}
                >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">
                        {user?.firstName?.charAt(0).toUpperCase()}
                    </div>
                    {!isCollapsed && (
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                {user?.firstName} {user?.lastName}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">{user?.roles?.[0]}</p>
                        </div>
                    )}
                </Link>
            </div>
        </aside>
    );
}