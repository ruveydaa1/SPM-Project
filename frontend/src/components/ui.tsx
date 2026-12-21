"use client";

import { useEffect, type ReactNode } from "react";
import { Search, X, type LucideIcon } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Shared utility classes                                             */
/* ------------------------------------------------------------------ */

export const labelCls =
    "mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300";

export const inputCls =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400";

export const btn = {
    base: "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60",
    primary:
        "bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700",
    secondary:
        "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800",
    ghost:
        "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
    danger:
        "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10",
    dangerSolid: "bg-red-600 text-white hover:bg-red-700",
};

export const buttonCls = (
    variant: Exclude<keyof typeof btn, "base">,
    extra = ""
) => `${btn.base} ${btn[variant]} ${extra}`;

export const table = {
    th: "px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400",
    td: "px-5 py-3.5 text-sm text-zinc-700 dark:text-zinc-300",
    row: "transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50",
};

/* ------------------------------------------------------------------ */
/*  Page layout                                                        */
/* ------------------------------------------------------------------ */

export function PageContainer({ children }: { children: ReactNode }) {
    return (
        <div className="mx-auto max-w-7xl p-5 text-zinc-900 dark:text-zinc-100 sm:p-8">
            {children}
        </div>
    );
}

export function PageHeader({
    title,
    description,
    actions,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
}) {
    return (
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                {description && (
                    <p className="mt-1 max-w-prose text-sm text-zinc-500 dark:text-zinc-400">
                        {description}
                    </p>
                )}
            </div>
            {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
    );
}

export function Card({
    children,
    className = "",
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={`rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 ${className}`}
        >
            {children}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/*  Badge                                                              */
/* ------------------------------------------------------------------ */

export type Tone =
    | "neutral"
    | "success"
    | "danger"
    | "orange"
    | "warning"
    | "info"
    | "indigo";

const tones: Record<Tone, { chip: string; dot: string }> = {
    neutral: {
        chip: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
        dot: "bg-zinc-400",
    },
    success: {
        chip: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
        dot: "bg-emerald-500",
    },
    danger: {
        chip: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400",
        dot: "bg-red-500",
    },
    orange: {
        chip: "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400",
        dot: "bg-orange-500",
    },
    warning: {
        chip: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
        dot: "bg-amber-500",
    },
    info: {
        chip: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
        dot: "bg-blue-500",
    },
    indigo: {
        chip: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
        dot: "bg-indigo-500",
    },
};

export function Badge({
    tone = "neutral",
    dot = false,
    children,
}: {
    tone?: Tone;
    dot?: boolean;
    children: ReactNode;
}) {
    const t = tones[tone];
    return (
        <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${t.chip}`}
        >
            {dot && <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />}
            {children}
        </span>
    );
}

/* ------------------------------------------------------------------ */
/*  Form controls                                                      */
/* ------------------------------------------------------------------ */

export function SearchInput({
    value,
    onChange,
    placeholder = "Search...",
    className = "",
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
}) {
    return (
        <div className={`relative ${className}`}>
            <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                aria-label={placeholder}
                className={`${inputCls} pl-9`}
            />
        </div>
    );
}

export function Field({
    label,
    htmlFor,
    hint,
    children,
}: {
    label: string;
    htmlFor?: string;
    hint?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div>
            <label htmlFor={htmlFor} className={labelCls}>
                {label}
            </label>
            {children}
            {hint && (
                <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">{hint}</p>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/*  Empty state                                                        */
/* ------------------------------------------------------------------ */

export function EmptyState({
    icon: Icon,
    title,
    text,
    action,
}: {
    icon: LucideIcon;
    title: string;
    text?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
                <Icon size={22} />
            </span>
            <p className="mt-4 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {title}
            </p>
            {text && (
                <p className="mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
                    {text}
                </p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/*  Modal                                                              */
/* ------------------------------------------------------------------ */

export function Modal({
    title,
    description,
    onClose,
    children,
    footer,
    size = "lg",
}: {
    title: string;
    description?: string;
    onClose: () => void;
    children: ReactNode;
    footer?: ReactNode;
    size?: "sm" | "lg" | "xl";
}) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    const width = { sm: "max-w-sm", lg: "max-w-2xl", xl: "max-w-4xl" }[size];

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 ${width}`}
            >
                <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
                    <div>
                        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                            {title}
                        </h2>
                        {description && (
                            <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                                {description}
                            </p>
                        )}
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

                <div className="overflow-y-auto px-6 py-5">{children}</div>

                {footer && (
                    <div className="flex items-center justify-end gap-3 border-t border-zinc-200 bg-zinc-50 px-6 py-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}