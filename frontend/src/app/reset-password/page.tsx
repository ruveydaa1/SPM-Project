"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import AuthShell, { AuthAlert, AuthField, AuthSubmit } from "@/components/AuthShell";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5245";

function ResetPasswordForm() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const token = searchParams.get("token");

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        setError("");
        setSuccess("");

        if (!token) {
            setError("Invalid or missing password reset token.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        if (newPassword.length < 4) {
            setError("Password must be at least 4 characters.");
            return;
        }

        try {
            setLoading(true);

            const response = await fetch(
                `${API_URL}/api/auth/reset-password`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        token,
                        newPassword,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setError(
                    data.message ||
                    "Password reset failed. Please try again."
                );
                return;
            }

            setSuccess("Your password has been reset successfully.");

            setTimeout(() => {
                router.push("/login");
            }, 1500);
        } catch (error) {
            console.error("Password reset error:", error);
            setError("An error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell
            title="Set a new password"
            subtitle="Your password must be at least 4 characters."
            footer={
                <Link
                    href="/login"
                    className="font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                    Back to sign in
                </Link>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-5">
                <AuthField
                    id="new-password"
                    label="New password"
                    icon={Lock}
                    type="password"
                    placeholder="Enter your new password"
                    autoComplete="new-password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                />

                <AuthField
                    id="confirm-password"
                    label="Confirm password"
                    icon={Lock}
                    type="password"
                    placeholder="Enter it again"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                />

                {error && <AuthAlert type="error">{error}</AuthAlert>}
                {success && <AuthAlert type="success">{success}</AuthAlert>}

                <AuthSubmit loading={loading} loadingText="Resetting password...">
                    Reset password
                </AuthSubmit>
            </form>
        </AuthShell>
    );
}

export default function ResetPasswordPage() {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-screen items-center justify-center">
                    <p className="text-sm text-zinc-500">Loading...</p>
                </div>
            }
        >
            <ResetPasswordForm />
        </Suspense>
    );
}