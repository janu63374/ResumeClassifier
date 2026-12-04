
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import Vacancies from "./pages/Vacancies";
import ApplicantInbox from "./pages/ApplicantInbox";
import DuplicateDetection from "./pages/DuplicateDetection";
import PortalIntegrations from "./pages/PortalIntegrations";
import CareerPage from "./pages/CareerPage";
import AIApplicantFiltering from "./pages/AIApplicantFiltering";

function ProtectedRoute({ children }) {
    const { recruiter, loading } = useAuth();

    if (loading) return <p>Loading NOVA...</p>;

    return recruiter ? children : <Navigate to="/login" replace />;
}

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/login" element={<AuthPage />} />

                    <Route
                        path="/careers/:workspaceId"
                        element={<CareerPage/>}    
                    />

                    <Route
                        path="/dashboard"
                        element={
                            <ProtectedRoute>
                                <Dashboard />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/vacancies"
                        element={
                            <ProtectedRoute>
                                <Vacancies />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/applicants"
                        element={
                            <ProtectedRoute>
                                <ApplicantInbox />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/ai-filtering"
                        element={
                            <ProtectedRoute>
                                <AIApplicantFiltering/>
                            </ProtectedRoute>
                        }                    
                    />

                    <Route
                        path="/duplicate-detection"
                        element={
                            <ProtectedRoute>
                                <DuplicateDetection />
                            </ProtectedRoute>
                        }
                    />

                    <Route
                        path="/portal-integrations"
                        element={
                            <ProtectedRoute>
                                <PortalIntegrations/>
                            </ProtectedRoute>
                        }
                    />

                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}

export default App;
