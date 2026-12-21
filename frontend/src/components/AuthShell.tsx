"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import {
    AlertCircle,
    CheckCircle2,
    Eye,
    EyeOff,
    Loader2,
    PackageSearch,
    ScanLine,
    ShieldAlert,
    ShieldCheck,
    type LucideIcon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Shell: sol marka paneli + sağ form alanı                           */
/* ------------------------------------------------------------------ */

const highlights: { icon: LucideIcon; title: string; text: string }[] = [
    {
        icon: ScanLine,
        title: "Unified scanning",
        text: "Run and schedule scans across all your assets from one place.",
    },
    {
        icon: ShieldAlert,
        title: "Findings, triaged",
        text: "Prioritise by severity and track every finding through to resolution.",
    },
    {
        icon: PackageSearch,
        title: "SBOM visibility",
        text: "Know exactly which components ship with each of your assets.",
    },
];

export function BrandMark({ className = "" }: { className?: string }) {
    return (
        <div className={`flex items-center gap-3 ${className}`}>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
                <ShieldCheck size={22} />
            </span>
            <span className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-white">
                Security Platform
            </span>
        </div>
    );
}

export default function AuthShell({
    title,
    subtitle,
    children,
    footer,
}: {
    title: string;
    subtitle?: ReactNode;
    children: ReactNode;
    footer?: ReactNode;
}) {
    return (
        <main className="grid min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 lg:grid-cols-[1.05fr_1fr]">
            {/* Brand panel */}
            <aside className="relative hidden overflow-hidden border-r border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
                {/* Decorative background */}
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_40rem_at_0%_0%,rgb(99_102_241/0.14),transparent_60%),radial-gradient(50rem_40rem_at_100%_100%,rgb(139_92_246/0.12),transparent_60%)] dark:bg-[radial-gradient(60rem_40rem_at_0%_0%,rgb(99_102_241/0.35),transparent_60%),radial-gradient(50rem_40rem_at_100%_100%,rgb(139_92_246/0.28),transparent_60%)]"
                />
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(to_right,#18181b_1px,transparent_1px),linear-gradient(to_bottom,#18181b_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)] dark:opacity-[0.07] dark:[background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)]"
                />

                <BrandMark className="relative" />

                <div className="relative max-w-lg">
                    <h2 className="text-4xl font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white">
                        Find, triage and fix vulnerabilities{" "}
                        <span className="bg-linear-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-300 dark:to-violet-300">
                            in one place.
                        </span>
                    </h2>

                    <ul className="mt-10 space-y-6">
                        {highlights.map(({ icon: Icon, title: t, text }) => (
                            <li key={t} className="flex gap-4">
                                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200/80 bg-white/80 text-indigo-600 shadow-xs backdrop-blur dark:border-white/10 dark:bg-white/5 dark:text-indigo-300 dark:shadow-none">
                                    <Icon size={19} />
                                </span>
                                <div>
                                    <p className="font-medium text-zinc-900 dark:text-white">
                                        {t}
                                    </p>
                                    <p className="mt-0.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                                        {text}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>

                <p className="relative text-xs text-zinc-500">
                    &copy; {new Date().getFullYear()} Security Platform
                </p>
            </aside>

            {/* Form area */}
            <section className="flex items-center justify-center px-5 py-12 sm:px-10">
                <div className="w-full max-w-sm">
                    <BrandMark className="mb-10 lg:hidden" />

                    <h1 className="text-2xl font-semibold tracking-tight">
                        {title}
                    </h1>
                    {subtitle && (
                        <p className="mt-2 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                            {subtitle}
                        </p>
                    )}

                    <div className="mt-8">{children}</div>

                    {footer && (
                        <div className="mt-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                            {footer}
                        </div>
                    )}
                </div>
            </section>
        </main>
    );
}

/* ------------------------------------------------------------------ */
/*  Form parçaları                                                     */
/* ------------------------------------------------------------------ */

type AuthFieldProps = {
    id: string;
    label: string;
    icon: LucideIcon;
    labelAction?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id">;

export function AuthField({
    id,
    label,
    icon: Icon,
    labelAction,
    type = "text",
    ...props
}: AuthFieldProps) {
    const [visible, setVisible] = useState(false);
    const isPassword = type === "password";

    return (
        <div>
            <div className="mb-1.5 flex items-center justify-between">
                <label
                    htmlFor={id}
                    className="text-sm font-medium text-zinc-700 dark:text-zinc-300"
                >
                    {label}
                </label>
                {labelAction}
            </div>

            <div className="relative">
                <Icon
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
                />

                <input
                    id={id}
                    type={isPassword && visible ? "text" : type}
                    {...props}
                    className={`w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400 ${isPassword ? "pr-11" : "pr-3.5"
                        }`}
                />

                {isPassword && (
                    <button
                        type="button"
                        onClick={() => setVisible((v) => !v)}
                        aria-label={visible ? "Hide password" : "Show password"}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    >
                        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                )}
            </div>
        </div>
    );
}

export function AuthAlert({
    type,
    children,
}: {
    type: "error" | "success";
    children: ReactNode;
}) {
    const isError = type === "error";
    const Icon = isError ? AlertCircle : CheckCircle2;

    return (
        <div
            role={isError ? "alert" : "status"}
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${isError
                    ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                }`}
        >
            <Icon size={17} className="mt-0.5 shrink-0" />
            <p>{children}</p>
        </div>
    );
}

export function AuthSubmit({
    loading,
    loadingText,
    children,
}: {
    loading: boolean;
    loadingText: string;
    children: ReactNode;
}) {
    return (
        <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 focus-visible:ring-4 focus-visible:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {loading ? loadingText : children}
        </button>
    );
}