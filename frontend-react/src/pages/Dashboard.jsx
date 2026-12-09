
import { useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import {
    LayoutDashboard,
    Users,
    BriefcaseBusiness,
    FileSearch,
    GitCompareArrows,
    Plug,
    LogOut,
    Activity,
    Clock
} from "lucide-react";
import "./Dashboard.css";
import { useNavigate } from "react-router-dom";

const menuItems = [
    { label: "Overview", icon: LayoutDashboard },
    { label: "Applicant Inbox", icon: Users },
    { label: "Vacancies", icon: BriefcaseBusiness },
    { label: "AI Applicant Filtering", icon: FileSearch },
    { label: "Duplicate Detection", icon: GitCompareArrows },
    { label: "Portal Integrations", icon: Plug }
];

export default function Dashboard() {
    const { recruiter, logout } = useAuth();
    const navigate = useNavigate();

    const [stats, setStats] = useState(null);
    const [statsError, setStatsError] = useState("");

    useEffect(() => {
        async function loadStats() {
            try {
                const response = await api.get("/api/dashboard/stats");
                setStats(response.data);
                setStatsError("");
            } catch (error) {
                setStatsError(
                    error.response?.data?.detail ||
                    "Unable to load dashboard information."
                );
            }
        }

        loadStats();
    }, []);

    const formatDate = (date) => {
        if (!date) return "Date unavailable";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Date unavailable";
        }

        return parsedDate.toLocaleString();
    };

    const formatLabel = (value) => {
        if (!value) return "Activity";

        return value
            .replace(/_/g, " ")
            .replace(/\b\w/g, character => character.toUpperCase());
    };

    const handleNavigation = (label) => {
        if (label === "Vacancies") {
            navigate("/vacancies");
        } else if (label === "Applicant Inbox") {
            navigate("/applicants");
        } else if (label === "AI Applicant Filtering") {
            navigate("/ai-filtering");
        } else if (label === "Duplicate Detection") {
            navigate("/duplicate-detection");
        } else if (label === "Portal Integrations") {
            navigate("/portal-integrations");
        } else {
            navigate("/dashboard");
        }
    };

    const statCards = [
        ["Total Applications", stats?.total_applications ?? 0],
        ["Active Vacancies", stats?.active_vacancies ?? 0],
        ["Shortlisted Candidates", stats?.shortlisted_candidates ?? 0],
        ["Pending Reviews", stats?.pending_reviews ?? 0]
    ];

    return (
        <div className="nova-dashboard">

            <aside className="nova-sidebar">

                <div className="nova-logo">
                    <h2>NOVA</h2>
                    <span>Talent Intelligence</span>
                </div>

                <div className="sidebar-section">
                    <p className="sidebar-heading">WORKSPACE</p>

                    {menuItems.map((item) => {
                        const Icon = item.icon;

                        return (
                            <button
                                className={`sidebar-link ${
                                    item.label === "Overview" ? "active" : ""
                                }`}
                                key={item.label}
                                onClick={() => handleNavigation(item.label)}
                            >
                                <Icon size={19} />
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="sidebar-bottom">

                    <div className="recruiter-info">
                        <div className="recruiter-avatar">
                            {recruiter?.full_name?.charAt(0) || "R"}
                        </div>

                        <div>
                            <strong>{recruiter?.full_name}</strong>
                            <small>{recruiter?.role}</small>
                        </div>
                    </div>

                    <button className="logout-button" onClick={logout}>
                        <LogOut size={18} />
                        Logout
                    </button>

                </div>
            </aside>

            <main className="nova-main">

                <header className="dashboard-header">
                    <div>
                        <h1>Overview</h1>
                        <p>Welcome back, {recruiter?.full_name}</p>
                    </div>

                    <div className="workspace-badge">
                        Workspace #{recruiter?.workspace_id}
                    </div>
                </header>

                <section className="dashboard-welcome">
                    <div>
                        <h2>Recruitment Overview</h2>
                        <p>
                            Manage applicants, vacancies and intelligent
                            recruitment activities from one place.
                        </p>
                    </div>
                </section>

                <section className="dashboard-stats">
                    {statCards.map(([label, value]) => (
                        <div className="stat-card" key={label}>
                            <p>{label}</p>
                            <h2>{stats ? value : "..."}</h2>
                        </div>
                    ))}
                </section>

                {statsError && (
                    <p style={{ color: "red" }}>
                        {statsError}
                    </p>
                )}

                <section className="pipeline-section">
                    <div className="pipeline-heading">
                        <div>
                            <h3>Recruitment Pipeline</h3>
                            <p>Application distribution across recruitment stages</p>
                        </div>
                        <span>
                            {stats?.total_applications ?? 0} Applications
                        </span>
                    </div>

                    {!stats ? (
                        <p>Loading recruitment pipeline...</p>
                    ) : (
                        <div className="pipeline-list">
                            {(stats.application_pipeline || []).map((item) => {
                                const percentage = stats.total_applications
                                    ? Math.round(
                                        item.count / stats.total_applications * 100
                                    )
                                    : 0;

                                return (
                                    <div className="pipeline-row" key={item.status}>
                                        <div className="pipeline-label">
                                            <strong>{formatLabel(item.status)}</strong>
                                            <span>{item.count}</span>
                                        </div>

                                        <div className="pipeline-track">
                                            <div
                                                className="pipeline-fill"
                                                style={{ width: `${percentage}%` }}
                                            />
                                        </div>

                                        <small>{percentage}%</small>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                <section className="dashboard-content">

                    {/* Recent Applications */}

                    <div className="content-card">

                        <h3>
                            <Users
                                size={19}
                                style={{
                                    marginRight: "8px",
                                    verticalAlign: "middle"
                                }}
                            />
                            Recent Applications
                        </h3>

                        {!stats ? (
                            <p>Loading recent applications...</p>
                        ) : stats.recent_applications?.length > 0 ? (

                            stats.recent_applications.map((application) => (
                                <div
                                    key={application.application_id}
                                    style={{
                                        padding: "13px 0",
                                        borderBottom: "1px solid #e5e7eb"
                                    }}
                                >
                                    <strong>
                                        {application.candidate_name}
                                    </strong>

                                    <p style={{
                                        margin: "5px 0",
                                        color: "#64748b"
                                    }}>
                                        {application.job_title}
                                    </p>

                                    <small style={{ color: "#64748b" }}>
                                        {application.email || "No email"} 
                                        {" · "}
                                        {formatLabel(application.source)}
                                    </small>

                                    <div style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        gap: "8px",
                                        flexWrap: "wrap",
                                        marginTop: "7px"
                                    }}>
                                        <small style={{
                                            color: "#64748b"
                                        }}>
                                            Status: {formatLabel(application.status)}
                                        </small>

                                        <small style={{
                                            color: "#64748b"
                                        }}>
                                            {formatDate(application.received_at)}
                                        </small>
                                    </div>
                                </div>
                            ))

                        ) : (
                            <p>No applications received yet.</p>
                        )}

                    </div>

                    {/* Recruitment Activity */}

                    <div className="content-card">

                        <h3>
                            <Activity
                                size={19}
                                style={{
                                    marginRight: "8px",
                                    verticalAlign: "middle"
                                }}
                            />
                            Recruitment Activity
                        </h3>

                        {!stats ? (
                            <p>Loading recruitment activities...</p>
                        ) : stats.recent_activity?.length > 0 ? (

                            stats.recent_activity.map((activity, index) => (
                                <div
                                    key={`${activity.entity_type}-${activity.entity_id}-${activity.created_at}-${index}`}
                                    style={{
                                        display: "flex",
                                        gap: "12px",
                                        padding: "13px 0",
                                        borderBottom: "1px solid #e5e7eb"
                                    }}
                                >
                                    <div style={{
                                        minWidth: "34px",
                                        height: "34px",
                                        borderRadius: "50%",
                                        background: "#eef2ff",
                                        color: "#4f46e5",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center"
                                    }}>
                                        <Clock size={17} />
                                    </div>

                                    <div>
                                        <strong>
                                            {formatLabel(activity.action)}
                                        </strong>

                                        <p style={{
                                            margin: "5px 0",
                                            color: "#64748b",
                                            fontSize: "13px"
                                        }}>
                                            {formatLabel(activity.entity_type)}
                                            {activity.entity_id
                                                ? ` #${activity.entity_id}`
                                                : ""}
                                        </p>

                                        <small style={{
                                            color: "#64748b"
                                        }}>
                                            {formatDate(activity.created_at)}
                                        </small>
                                    </div>
                                </div>
                            ))

                        ) : (
                            <p>No recruitment activities recorded yet.</p>
                        )}

                    </div>

                </section>

                <p style={{
                    color: "#94a3b8",
                    fontSize: "12px",
                    marginTop: "18px"
                }}>
                    NOVA Talent Intelligence · Recruitment Dashboard
                </p>

            </main>
        </div>
    );
}
