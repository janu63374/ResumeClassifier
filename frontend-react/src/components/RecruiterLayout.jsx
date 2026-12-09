import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
    LayoutDashboard,
    Users,
    BriefcaseBusiness,
    FileSearch,
    GitCompareArrows,
    Plug,
    LogOut,
    Menu,
    X
} from "lucide-react";
import "./RecruiterLayout.css";

const menuItems = [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "Applicant Inbox", path: "/applicants", icon: Users },
    { label: "Vacancies", path: "/vacancies", icon: BriefcaseBusiness },
    { label: "AI Applicant Filtering", path: "/ai-filtering", icon: FileSearch },
    { label: "Duplicate Detection", path: "/duplicate-detection", icon: GitCompareArrows },
    { label: "Portal Integrations", path: "/portal-integrations", icon: Plug }
];

export default function RecruiterLayout() {
    const { recruiter, logout } = useAuth();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const closeMobileMenu = () => setIsMobileMenuOpen(false);

    return (
        <div className="nova-app-shell">
            <aside className="nova-shared-sidebar">
                <div className="nova-shared-logo">
                    <h2>NOVA</h2>
                    <span>Talent Intelligence</span>
                </div>

                <button
                    type="button"
                    className="nova-mobile-menu-toggle"
                    onClick={() => setIsMobileMenuOpen((open) => !open)}
                    aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                    aria-expanded={isMobileMenuOpen}
                    aria-controls="nova-workspace-navigation"
                >
                    {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                </button>

                <nav
                    id="nova-workspace-navigation"
                    className={`nova-shared-nav ${isMobileMenuOpen ? "is-open" : ""}`}
                    aria-label="Workspace navigation"
                >
                    <p className="nova-shared-heading">WORKSPACE</p>

                    {menuItems.map((item) => {
                        const Icon = item.icon;

                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end
                                title={item.label}
                                onClick={closeMobileMenu}
                                className={({ isActive }) =>
                                    `nova-nav-link ${isActive ? "active" : ""}`
                                }
                            >
                                <Icon size={19} />
                                <span>{item.label}</span>
                            </NavLink>
                        );
                    })}
                </nav>

                <div className="nova-shared-bottom">
                    <div className="nova-shared-recruiter">
                        <div className="nova-shared-avatar">
                            {recruiter?.full_name?.charAt(0) || "R"}
                        </div>

                        <div className="nova-shared-recruiter-text">
                            <strong>{recruiter?.full_name || "Recruiter"}</strong>
                            <small>{recruiter?.role || "Recruiter"}</small>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="nova-shared-logout"
                        onClick={logout}
                        aria-label="Log out"
                        title="Log out"
                    >
                        <LogOut size={18} />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            <main className="nova-app-content">
                <Outlet />
            </main>
        </div>
    );
}
