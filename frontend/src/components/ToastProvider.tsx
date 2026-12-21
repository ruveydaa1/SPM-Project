"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";

type Toast = {
    id: number;
    message: string;
    type: ToastType;
    closing?: boolean;
};

type ToastContextType = {
    showToast: (message: string, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const config = {
    success: {
        icon: CheckCircle2,
        ring: "border-emerald-200/80 dark:border-emerald-500/25",
        badge: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
        glow: "from-emerald-500/60 via-emerald-400/20 to-transparent",
    },
    error: {
        icon: AlertCircle,
        ring: "border-rose-200/80 dark:border-rose-500/30",
        badge: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
        glow: "from-rose-500/60 via-rose-400/20 to-transparent",
    },
    info: {
        icon: Info,
        ring: "border-indigo-200/80 dark:border-indigo-500/25",
        badge: "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
        glow: "from-indigo-500/60 via-indigo-400/20 to-transparent",
    },
} as const;

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const [expanded, setExpanded] = useState(false);

    const dismiss = useCallback((id: number) => {
        setToasts((cur) =>
            cur.map((t) => (t.id === id ? { ...t, closing: true } : t))
        );
        setTimeout(() => {
            setToasts((cur) => cur.filter((t) => t.id !== id));
        }, 200);
    }, []);

    const showToast = useCallback(
        (message: string, type: ToastType = "success") => {
            const id = Date.now() + Math.random();
            setToasts((cur) => [...cur.slice(-3), { id, message, type }]);
            setTimeout(() => dismiss(id), 4200);
        },
        [dismiss]
    );

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}

            <div
                onMouseEnter={() => setExpanded(true)}
                onMouseLeave={() => setExpanded(false)}
                className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[calc(100%-40px)] max-w-sm flex-col items-end"
            >
                {toasts.map((toast, i) => {
                    const c = config[toast.type];
                    const Icon = c.icon;
                    const depth = toasts.length - 1 - i;

                    const transform = toast.closing
                        ? "translateY(12px) scale(0.96)"
                        : expanded
                            ? "translateY(0) scale(1)"
                            : `translateY(${depth * 10}px) scale(${1 - depth * 0.045})`;

                    return (
                        <div
                            key={toast.id}
                            role={toast.type === "error" ? "alert" : "status"}
                            aria-live={toast.type === "error" ? "assertive" : "polite"}
                            style={{
                                transform,
                                zIndex: i + 1,
                                marginTop: expanded ? (i === 0 ? 0 : 10) : i === 0 ? 0 : -58,
                                opacity: toast.closing ? 0 : expanded ? 1 : Math.max(0.55, 1 - depth * 0.22),
                            }}
                            className={`pointer-events-auto relative w-full overflow-hidden rounded-xl border bg-white/95 px-3.5 py-3 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)] backdrop-blur-xl transition-all duration-250 ease-out dark:bg-[#111827]/95 dark:shadow-[0_16px_40px_-10px_rgba(0,0,0,0.65)] ${c.ring}`}
                        >
                            {/* Subtle top accent sheen */}
                            <span
                                className={`pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r ${c.glow}`}
                            />

                            <div className="flex items-center gap-3">
                                <span
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${c.badge}`}
                                >
                                    <Icon size={17} strokeWidth={2.2} />
                                </span>

                                <p className="min-w-0 flex-1 break-words text-[13.5px] font-medium leading-5 text-zinc-800 dark:text-zinc-100">
                                    {toast.message}
                                </p>

                                <button
                                    type="button"
                                    onClick={() => dismiss(toast.id)}
                                    aria-label="Close notification"
                                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error("useToast must be used inside ToastProvider");
    }
    return context;
}