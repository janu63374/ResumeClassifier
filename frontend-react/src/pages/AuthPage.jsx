
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./AuthPage.css";

export default function AuthPage() {
    const [isRegister, setIsRegister] = useState(false);
    const [form, setForm] = useState({
        full_name: "",
        workspace_id: "",
        workspace_name: "",
        company_name: "",
        email: "",
        password: ""
    });
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const { login, register } = useAuth();
    const navigate = useNavigate();

    function handleChange(event) {
        setForm({ ...form, [event.target.name]: event.target.value });
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSubmitting(true);

        try {
            if (isRegister) {
                await register({
                    full_name: form.full_name,
                    email: form.email,
                    password: form.password,
                    workspace: {
                        workspace_name: form.workspace_name,
                        company_name: form.company_name
                    }
                });
            } else {
                await login({
                    workspace_id: Number(form.workspace_id),
                    email: form.email,
                    password: form.password
                });
            }

            navigate("/dashboard");
        } catch (err) {
            setError(
                err.response?.data?.detail || "Authentication failed. Please try again."
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="auth-page">
            <div className="auth-card">
                <div className="auth-brand">
                    <h1>NOVA</h1>
                    <p>AI-Powered Talent Intelligence Platform</p>
                </div>

                <h2>{isRegister ? "Create your workspace" : "Welcome back"}</h2>
                <p className="auth-subtitle">
                    {isRegister
                        ? "Register your company and recruiter account."
                        : "Sign in to your recruitment workspace."}
                </p>

                <form onSubmit={handleSubmit}>
                    {isRegister && (
                        <>
                            <label>Full Name</label>
                            <input name="full_name" value={form.full_name}
                                onChange={handleChange} required minLength={2} />

                            <label>Workspace Name</label>
                            <input name="workspace_name" value={form.workspace_name}
                                onChange={handleChange} required minLength={2} />

                            <label>Company Name</label>
                            <input name="company_name" value={form.company_name}
                                onChange={handleChange} required minLength={2} />
                        </>
                    )}

                    {!isRegister && (
                        <>
                            <label>Workspace ID</label>
                            <input type="number" name="workspace_id"
                                value={form.workspace_id} onChange={handleChange}
                                min="1" required />
                        </>
                    )}

                    <label>Email Address</label>
                    <input type="email" name="email" value={form.email}
                        onChange={handleChange} required />

                    <label>Password</label>
                    <input type="password" name="password" value={form.password}
                        onChange={handleChange} required minLength={8} />

                    {error && <p className="auth-error">{error}</p>}

                    <button type="submit" disabled={submitting}>
                        {submitting
                            ? "Please wait..."
                            : isRegister ? "Create Account" : "Sign In"}
                    </button>
                </form>

                <p className="auth-switch">
                    {isRegister ? "Already registered?" : "New to NOVA?"}
                    <button type="button" onClick={() => {
                        setIsRegister(!isRegister);
                        setError("");
                    }}>
                        {isRegister ? "Sign In" : "Create Account"}
                    </button>
                </p>
            </div>
        </div>
    );
}
