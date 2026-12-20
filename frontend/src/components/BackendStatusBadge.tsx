"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5245";

export function BackendStatusBadge() {
    const [systemStatus, setSystemStatus] = useState<"Operational" | "Unavailable">("Unavailable");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const checkSystemStatus = async () => {
            try {
                const response = await fetch(`${API_URL}/api/health`);
                if (!response.ok) {
                    setSystemStatus("Unavailable");
                    return;
                }
                const data = await response.json();
                setSystemStatus(data.status === "Operational" ? "Operational" : "Unavailable");
            } catch {
                setSystemStatus("Unavailable");
            } finally {
                setLoading(false);
            }
        };

        void checkSystemStatus();
    }, []);

    const isOperational = !loading && systemStatus === "Operational";

    return (
        <div
            role="status"
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium transition-colors ${loading
                    ? "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                    : isOperational
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                        : "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400"
                }`}
        >
            <span className="relative flex h-2 w-2">
                {isOperational && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />
                )}
                <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${loading ? "bg-zinc-400" : isOperational ? "bg-emerald-500" : "bg-red-500"
                        }`}
                />
            </span>
            <span>{loading ? "Checking API…" : isOperational ? "Backend Operational" : "API Offline"}</span>
        </div>
    );
}