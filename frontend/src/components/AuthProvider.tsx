"use client";

import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";

type User = {
    userId: number;
    firstName: string;
    lastName: string;
    email: string;
    roles: string[];
};

type LoginResponse = {
    token: string;
    expiresAt: string;
    userId: number;
    firstName: string;
    lastName: string;
    email: string;
    roles: string[];
};

type AuthContextType = {
    user: User | null;
    token: string | null;
    permissions: string[];
    hasPermission: (permission: string) => boolean;
    isLoggedIn: boolean;
    isLoading: boolean;
    login: (data: LoginResponse) => void;
    logout: () => void;
    updateUser: (userData: User) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [permissions, setPermissions] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const storedToken = localStorage.getItem("token");
        const storedUser = localStorage.getItem("user");

        if (storedToken && storedUser) {
            try {
                const parsedUser = JSON.parse(storedUser) as User;

                setToken(storedToken);
                setUser(parsedUser);
            } catch (error) {
                console.error("Stored user data is invalid:", error);

                localStorage.removeItem("token");
                localStorage.removeItem("user");

                setIsLoading(false);
            }
        } else {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!token) {
            setPermissions([]);
            return;
        }

        let cancelled = false;

        const fetchPermissions = async () => {
            setIsLoading(true);

            try {
                const response = await fetch(
                    "http://localhost:5245/api/permissions/me",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        cache: "no-store",
                    }
                );

                if (!response.ok) {
                    throw new Error("Could not load user permissions.");
                }

                const data: string[] = await response.json();

                if (!cancelled) {
                    setPermissions(data);
                }
            } catch (error) {
                console.error("Permission loading error:", error);

                if (!cancelled) {
                    setPermissions([]);
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        void fetchPermissions();

        return () => {
            cancelled = true;
        };
    }, [token]);

    const login = (data: LoginResponse) => {
        setIsLoading(true);
        const userData: User = {
            userId: data.userId,
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email,
            roles: data.roles,
        };

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(userData));
        localStorage.setItem("expiresAt", data.expiresAt);

        setToken(data.token);
        setUser(userData);
    };

    const updateUser = (userData: User) => {
        localStorage.setItem("user", JSON.stringify(userData));
        setUser(userData);
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        localStorage.removeItem("expiresAt");

        setToken(null);
        setUser(null);
        setPermissions([]);
        setIsLoading(false);
    };

    const hasPermission = (permission: string) => {
        return permissions.includes(permission);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                permissions,
                hasPermission,
                isLoggedIn: !!token,
                isLoading,
                login,
                logout,
                updateUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside AuthProvider");
    }

    return context;
}