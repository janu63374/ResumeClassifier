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
import RecruiterLayout from "./components/RecruiterLayout";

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
                        element={<CareerPage />}
                    />

                    <Route
                        element={
                            <ProtectedRoute>
                                <RecruiterLayout />
                            </ProtectedRoute>
                        }
                    >
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/vacancies" element={<Vacancies />} />
                        <Route path="/applicants" element={<ApplicantInbox />} />
                        <Route path="/ai-filtering" element={<AIApplicantFiltering />} />
                        <Route path="/duplicate-detection" element={<DuplicateDetection />} />
                        <Route path="/portal-integrations" element={<PortalIntegrations />} />
                    </Route>

                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}

export default App;
