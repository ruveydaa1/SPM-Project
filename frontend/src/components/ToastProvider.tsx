"use client";

import {
    createContext,
    useContext,
    useState,
} from "react";

import {
    CheckCircle2,
    AlertCircle,
    Info,
    X,
} from "lucide-react";

type ToastType = "success" | "error" | "info";

type Toast = {
    id: number;
    message: string;
    type: ToastType;
};

type ToastContextType = {
    showToast: (message: string, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const removeToast = (id: number) => {
        setToasts(current =>
            current.filter(toast => toast.id !== id)
        );
    };

    const showToast = (
        message: string,
        type: ToastType = "success"
    ) => {
        const id = Date.now() + Math.random();

        setToasts(current => [
            ...current,
            { id, message, type }
        ]);

        setTimeout(() => {
            removeToast(id);
        }, 4000);
    };

    const toastConfig = {
        success: {
            title: "Success",
            icon: CheckCircle2,
            iconColor: "text-emerald-600",
            iconBackground: "bg-emerald-50",
            borderColor: "border-l-emerald-500",
        },
        error: {
            title: "Error",
            icon: AlertCircle,
            iconColor: "text-red-600",
            iconBackground: "bg-red-50",
            borderColor: "border-l-red-500",
        },
        info: {
            title: "Information",
            icon: Info,
            iconColor: "text-blue-600",
            iconBackground: "bg-blue-50",
            borderColor: "border-l-blue-500",
        },
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}

            <div className="fixed right-5 top-5 z-[100] flex w-[calc(100%-40px)] max-w-sm flex-col gap-3">
                {toasts.map(toast => {
                    const config = toastConfig[toast.type];
                    const Icon = config.icon;

                    return (
                        <div
                            key={toast.id}
                            role={toast.type === "error" ? "alert" : "status"}
                            aria-live={toast.type === "error" ? "assertive" : "polite"}
                            className={`flex items-start gap-3 rounded-xl border border-gray-200 border-l-4 ${config.borderColor} bg-white p-4 shadow-lg shadow-gray-200/60 transition-all duration-300`}
                        >
                            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${config.iconBackground}`}>
                                <Icon
                                    size={19}
                                    className={config.iconColor}
                                    strokeWidth={2.2}
                                />
                            </div>

                            <div className="min-w-0 flex-1 pt-0.5">
                                <p className="text-sm font-semibold text-gray-900">
                                    {config.title}
                                </p>

                                <p className="mt-1 break-words text-sm leading-5 text-gray-500">
                                    {toast.message}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => removeToast(toast.id)}
                                aria-label="Close notification"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                            >
                                <X size={17} />
                            </button>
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
