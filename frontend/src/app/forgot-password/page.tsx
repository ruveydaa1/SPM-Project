"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import AuthShell, { AuthAlert, AuthField, AuthSubmit } from "@/components/AuthShell";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5245";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(data?.message || "Something went wrong. Please try again.");
        return;
      }

      setMessage("If the email address is registered, a password reset link has been sent.");
    } catch (err) {
      console.error("Forgot password error:", err);
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email address and we'll send you a reset link."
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
          id="email"
          label="Email"
          icon={Mail}
          type="email"
          placeholder="you@company.com"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        {message && <AuthAlert type="success">{message}</AuthAlert>}
        {error && <AuthAlert type="error">{error}</AuthAlert>}

        <AuthSubmit loading={loading} loadingText="Sending...">
          Send reset link
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}