"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import { BackendStatusBadge } from "@/components/BackendStatusBadge";
import { Moon, Sun } from "lucide-react";

export default function ProfileMenu() {
  const [isOpen, setIsOpen] = useState(false);

  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  if (!user) {
    return null;
  }

  const initials =
    `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  return (
    <div className="flex items-center gap-7">
      <BackendStatusBadge />

      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-900 text-sm font-semibold text-white transition hover:bg-gray-800"
        >
          {initials}
        </button>

        {isOpen && (
          <div className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
            <div className="border-b border-gray-100 px-3 py-2">
              <p className="text-sm font-semibold text-gray-900">
                {user.firstName} {user.lastName}
              </p>

              <p className="text-xs text-gray-500">
                {user.email}
              </p>
            </div>

            <a
              href="/profile"
              className="mt-1 block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
            >
              Profile
            </a>

            <button
              onClick={toggleTheme}
              className="mt-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-gray-700 transition hover:bg-gray-100"
            >
              <span className="flex items-center gap-2">
                {theme === "dark" ? (
                  <Moon size={16} />
                ) : (
                  <Sun size={16} />
                )}

                {theme === "dark" ? "Dark Mode" : "Light Mode"}
              </span>

              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${theme === "dark" ? "bg-blue-600" : "bg-gray-300"
                  }`}
              >
                <span
                  className={`absolute left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${theme === "dark" ? "translate-x-4" : "translate-x-0"
                    }`}
                />
              </span>
            </button>

            <button
              onClick={handleLogout}
              className="mt-1 block w-full rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-100"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}