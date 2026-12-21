"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Loader2, Mail, RotateCcw, Save } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import {
    Badge,
    Card,
    Field,
    PageContainer,
    PageHeader,
    buttonCls,
    inputCls,
} from "@/components/ui";

const API_URL = "http://localhost:5245";

type BadgeTone = "neutral" | "info" | "success" | "danger" | "warning";

const getRoleTone = (role: string): BadgeTone => {
    if (role === "SuperAdmin") return "danger";
    if (role === "Admin" || role === "Developer") return "info";
    return "neutral";
};

const getInitials = (firstName: string, lastName: string) => {
    const first = firstName.trim().charAt(0);
    const last = lastName.trim().charAt(0);
    const combined = `${first}${last}`.toUpperCase();
    return combined || "U";
};

export default function ProfilePage() {
    const { user, updateUser, isLoading: authLoading } = useAuth();
    const { showToast } = useToast();

    const [firstName, setFirstName] = useState(user?.firstName ?? "");
    const [lastName, setLastName] = useState(user?.lastName ?? "");
    const [email, setEmail] = useState(user?.email ?? "");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (user) {
            setFirstName(user.firstName ?? "");
            setLastName(user.lastName ?? "");
            setEmail(user.email ?? "");
        }
    }, [user]);

    const hasChanges = useMemo(() => {
        if (!user) return false;
        return (
            firstName.trim() !== (user.firstName ?? "").trim() ||
            lastName.trim() !== (user.lastName ?? "").trim() ||
            email.trim() !== (user.email ?? "").trim()
        );
    }, [user, firstName, lastName, email]);

    if (authLoading) {
        return (
            <PageContainer>
                <div className="flex justify-center py-20">
                    <Loader2 size={22} className="animate-spin text-zinc-400" />
                </div>
            </PageContainer>
        );
    }

    if (!user) {
        return null;
    }

    const role = user.roles?.[0] ?? "User";
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim() || "User";

    const handleDiscard = () => {
        setFirstName(user.firstName ?? "");
        setLastName(user.lastName ?? "");
        setEmail(user.email ?? "");
    };

    const handleSave = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const trimmedFirst = firstName.trim();
        const trimmedLast = lastName.trim();
        const trimmedEmail = email.trim();

        if (!trimmedFirst || !trimmedLast || !trimmedEmail) {
            showToast("Please fill in all profile fields.", "error");
            return;
        }

        try {
            setSaving(true);
            const token = localStorage.getItem("token");

            if (!token) {
                showToast("Authentication token not found.", "error");
                return;
            }

            const response = await fetch(`${API_URL}/api/users/me`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    firstName: trimmedFirst,
                    lastName: trimmedLast,
                    email: trimmedEmail,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                showToast(
                    data?.message || "Profile could not be updated.",
                    "error"
                );
                return;
            }

            updateUser({
                ...user,
                firstName: trimmedFirst,
                lastName: trimmedLast,
                email: trimmedEmail,
            });

            showToast("Profile updated successfully.", "success");
        } catch (err) {
            console.error("Profile update error:", err);
            showToast("Could not connect to the backend.", "error");
        } finally {
            setSaving(false);
        }
    };

    return (
        <PageContainer>
            <div className="mx-auto max-w-3xl space-y-5">
                <PageHeader
                    title="Profile"
                    description="Manage your personal information and account details."
                />

                {/* Horizontal Profile Summary Card */}
                <Card className="p-6">
                    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-4">
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xl font-semibold text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/25">
                                {getInitials(firstName, lastName)}
                            </div>

                            <div className="min-w-0">
                                <h2 className="truncate text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                                    {fullName}
                                </h2>
                                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                    <Mail size={13} className="shrink-0" />
                                    <span className="truncate">{email || user.email}</span>
                                </p>
                            </div>
                        </div>

                        <Badge tone={getRoleTone(role)}>{role}</Badge>
                    </div>
                </Card>

                {/* Personal Information Form */}
                <Card className="p-6">
                    <div className="border-b border-zinc-100 pb-4 dark:border-zinc-800">
                        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                            Personal Information
                        </h2>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            Update your name and email address associated with your account.
                        </p>
                    </div>

                    <form onSubmit={(e) => void handleSave(e)} className="mt-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="First Name" htmlFor="firstName">
                                <input
                                    id="firstName"
                                    type="text"
                                    value={firstName}
                                    onChange={(e) => setFirstName(e.target.value)}
                                    placeholder="First name"
                                    required
                                    className={inputCls}
                                />
                            </Field>

                            <Field label="Last Name" htmlFor="lastName">
                                <input
                                    id="lastName"
                                    type="text"
                                    value={lastName}
                                    onChange={(e) => setLastName(e.target.value)}
                                    placeholder="Last name"
                                    required
                                    className={inputCls}
                                />
                            </Field>

                            <div className="sm:col-span-2">
                                <Field label="Email" htmlFor="email">
                                    <input
                                        id="email"
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        required
                                        className={inputCls}
                                    />
                                </Field>
                            </div>
                        </div>

                        {hasChanges && (
                            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-5 dark:border-zinc-800">
                                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                    You have unsaved changes.
                                </span>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={handleDiscard}
                                        className={buttonCls("secondary")}
                                    >
                                        <RotateCcw size={14} />
                                        Discard
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className={buttonCls("primary")}
                                    >
                                        {saving ? (
                                            <>
                                                <Loader2 size={14} className="animate-spin" />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save size={14} />
                                                Save changes
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}
                    </form>
                </Card>
            </div>
        </PageContainer>
    );
}