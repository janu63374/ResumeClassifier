
import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [recruiter, setRecruiter] = useState(() => {
        const saved = sessionStorage.getItem("novaRecruiter");
        return saved ? JSON.parse(saved) : null;
    });

    const [loading, setLoading] = useState(true);

    function saveSession(data) {
        sessionStorage.setItem("novaAccessToken", data.access_token);
        sessionStorage.setItem(
            "novaRecruiter",
            JSON.stringify(data.recruiter)
        );
        setRecruiter(data.recruiter);
    }

    async function login(credentials) {
        const response = await api.post("/api/auth/login", credentials);
        saveSession(response.data);
        return response.data;
    }

    async function register(details) {
        const response = await api.post("/api/auth/register", details);
        saveSession(response.data);
        return response.data;
    }

    function logout() {
        sessionStorage.removeItem("novaAccessToken");
        sessionStorage.removeItem("novaRecruiter");
        setRecruiter(null);
    }

    useEffect(() => {
        async function verifySession() {
            const token = sessionStorage.getItem("novaAccessToken");

            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const response = await api.get("/api/auth/me");
                setRecruiter(response.data);
                sessionStorage.setItem(
                    "novaRecruiter",
                    JSON.stringify(response.data)
                );
            } catch {
                logout();
            } finally {
                setLoading(false);
            }
        }

        verifySession();
    }, []);

    return (
        <AuthContext.Provider
            value={{ recruiter, loading, login, register, logout }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
