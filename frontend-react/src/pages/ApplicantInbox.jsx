
import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import {
    Users,
    UserCheck,
    Clock,
    Search,
    BriefcaseBusiness,
    RefreshCw,
    Download,
    BrainCircuit,
    Target,
    Eye,
    X
} from "lucide-react";

export default function ApplicantInbox() {
    const [applicants, setApplicants] = useState([]);
    const [vacancies, setVacancies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [sourceFilter, setSourceFilter] = useState("all");
    const [vacancyFilter, setVacancyFilter] = useState("all");

    const [filterVacancyId, setFilterVacancyId] = useState("");
    const [filterResults, setFilterResults] = useState(null);
    const [filterLoading, setFilterLoading] = useState(false);
    const [filterError, setFilterError] = useState("");

    // Application status update states
    const [statusUpdatingId, setStatusUpdatingId] = useState(null);
    const [statusUpdateMessage, setStatusUpdateMessage] = useState("");
    const [statusUpdateError, setStatusUpdateError] = useState("");
    const [selectedApplicant, setSelectedApplicant] = useState(null);

    async function loadApplicants() {
        try {
            setLoading(true);
            setError("");

            const [applicantsResponse, vacanciesResponse] = await Promise.all([
                api.get("/api/applicants/"),
                api.get("/api/vacancies/")
            ]);

            setApplicants(applicantsResponse.data);
            setVacancies(vacanciesResponse.data);

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to load applicants."
            );
        } finally {
            setLoading(false);
        }
    }

    // Update an application's recruitment status
    async function updateApplicationStatus(applicationId, newStatus) {
        try {
            setStatusUpdatingId(applicationId);
            setStatusUpdateMessage("");
            setStatusUpdateError("");

            const response = await api.put(
                `/api/applicants/${applicationId}/status`,
                {
                    status: newStatus
                }
            );

            // Update the application immediately in the UI
            setApplicants(previousApplicants =>
                previousApplicants.map(applicant =>
                    applicant.application_id === applicationId
                        ? {
                            ...applicant,
                            status: response.data.status
                        }
                        : applicant
                )
            );

            const statusLabel =
                newStatus.charAt(0).toUpperCase() + newStatus.slice(1);

            setStatusUpdateMessage(
                `Application #${applicationId} status updated to ${statusLabel}.`
            );

        } catch (err) {
            setStatusUpdateError(
                err.response?.data?.detail ||
                "Unable to update application status."
            );
        } finally {
            setStatusUpdatingId(null);
        }
    }

    async function runIntelligentFilter() {
        if (!filterVacancyId) {
            setFilterError("Please select a vacancy.");
            return;
        }

        try {
            setFilterLoading(true);
            setFilterError("");
            setFilterResults(null);

            const response = await api.get(
                `/api/applicants/intelligent-filter/${filterVacancyId}`
            );

            setFilterResults(response.data);
        } catch (err) {
            setFilterError(
                err.response?.data?.detail ||
                "Unable to evaluate applicants."
            );
        } finally {
            setFilterLoading(false);
        }
    }

    async function downloadResume(applicationId) {
        try {
            const response = await api.get(
                `/api/applicants/${applicationId}/resume`,
                { responseType: "blob" }
            );

            const fileURL = window.URL.createObjectURL(
                new Blob([response.data])
            );

            const link = document.createElement("a");
            link.href = fileURL;
            link.download = `NOVA_Resume_${applicationId}.pdf`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(fileURL);
        } catch (err) {
            alert(
                err.response?.status === 404
                    ? "Resume is not available for this application."
                    : "Unable to download resume."
            );
        }
    }

    useEffect(() => {
        loadApplicants();
    }, []);

    const total = applicants.length;

    const received = applicants.filter(
        a => a.status?.toLowerCase() === "received"
    ).length;

    const shortlisted = applicants.filter(
        a => a.status?.toLowerCase() === "shortlisted"
    ).length;

    const vacanciesAppliedFor = new Set(
        applicants.map(a => a.vacancy_id)
    ).size;

    const sources = [
        ...new Set(applicants.map(a => a.source).filter(Boolean))
    ];

    const vacancyOptions = vacancies.map(vacancy => ({
        id: vacancy.id,
        title: vacancy.job_title
    }));

    const filteredApplicants = useMemo(() => {
        return applicants.filter(a => {
            const searchMatch =
                a.candidate_name?.toLowerCase().includes(search.toLowerCase()) ||
                a.email?.toLowerCase().includes(search.toLowerCase());

            const statusMatch =
                statusFilter === "all" ||
                a.status?.toLowerCase() === statusFilter;

            const sourceMatch =
                sourceFilter === "all" || a.source === sourceFilter;

            const vacancyMatch =
                vacancyFilter === "all" ||
                String(a.vacancy_id) === vacancyFilter;

            return searchMatch && statusMatch && sourceMatch && vacancyMatch;
        });
    }, [applicants, search, statusFilter, sourceFilter, vacancyFilter]);

    const cardStyle = {
        background: "#ffffff",
        border: "1px solid #e5e7eb",
        borderRadius: "12px",
        padding: "20px",
        display: "flex",
        alignItems: "center",
        gap: "15px"
    };

    const iconStyle = {
        width: "46px",
        height: "46px",
        borderRadius: "10px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
    };

    const filterStyle = {
        padding: "10px 12px",
        border: "1px solid #d1d5db",
        borderRadius: "8px",
        background: "white",
        fontSize: "14px",
        minWidth: "145px"
    };

    const statusColors = {
        received: { background: "#dbeafe", color: "#1d4ed8" },
        shortlisted: { background: "#dcfce7", color: "#15803d" },
        rejected: { background: "#fee2e2", color: "#b91c1c" },
        interview: { background: "#fef3c7", color: "#92400e" },
        hired: { background: "#ede9fe", color: "#6d28d9" }
    };

    const recommendationColor = recommendation => {
        if (recommendation === "Recommended for Shortlist") {
            return { background: "#dcfce7", color: "#166534" };
        }

        if (recommendation === "Does Not Meet Experience Requirement") {
            return { background: "#fee2e2", color: "#991b1b" };
        }

        return { background: "#fef3c7", color: "#92400e" };
    };

    return (
        <div style={{
            padding: "32px",
            background: "#f8fafc",
            minHeight: "100vh",
            color: "#1e293b"
        }}>
            {selectedApplicant && (
                <div
                    onClick={() => setSelectedApplicant(null)}
                    style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 1000,
                        background: "rgba(15, 23, 42, 0.55)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "20px"
                    }}
                >
                    <div
                        onClick={event => event.stopPropagation()}
                        style={{
                            width: "100%",
                            maxWidth: "620px",
                            maxHeight: "85vh",
                            overflowY: "auto",
                            background: "white",
                            borderRadius: "14px",
                            padding: "25px",
                            boxShadow: "0 20px 50px rgba(0,0,0,0.2)"
                        }}
                    >
                        <div style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: "15px",
                            marginBottom: "20px"
                        }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: "22px" }}>
                                    Candidate Details
                                </h2>
                                <p style={{ color: "#64748b", margin: "6px 0 0" }}>
                                    Application #{selectedApplicant.application_id}
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedApplicant(null)}
                                aria-label="Close candidate details"
                                style={{
                                    border: "none",
                                    background: "#f1f5f9",
                                    borderRadius: "8px",
                                    padding: "8px",
                                    cursor: "pointer",
                                    display: "flex"
                                }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                            gap: "16px"
                        }}>
                            {[
                                ["Candidate Name", selectedApplicant.candidate_name],
                                ["Email", selectedApplicant.email],
                                ["Job Title", selectedApplicant.job_title],
                                ["Experience", selectedApplicant.experience == null ? "Not available" : `${selectedApplicant.experience} years`],
                                ["Application Source", selectedApplicant.source],
                                ["Application Status", selectedApplicant.status]
                            ].map(([label, value]) => (
                                <div key={label} style={{
                                    padding: "13px",
                                    background: "#f8fafc",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: "9px",
                                    minWidth: 0
                                }}>
                                    <div style={{
                                        color: "#64748b",
                                        fontSize: "12px",
                                        marginBottom: "6px"
                                    }}>
                                        {label}
                                    </div>
                                    <div style={{
                                        color: "#1e293b",
                                        fontSize: "14px",
                                        fontWeight: "600",
                                        overflowWrap: "anywhere"
                                    }}>
                                        {value || "Not available"}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div style={{ marginTop: "22px" }}>
                            <h3 style={{ margin: "0 0 10px", fontSize: "16px" }}>
                                Extracted Skills
                            </h3>
                            {selectedApplicant.skills && String(selectedApplicant.skills).trim() ? (
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                                    {String(selectedApplicant.skills)
                                        .split(",")
                                        .map(skill => skill.trim())
                                        .filter(Boolean)
                                        .map((skill, index) => (
                                            <span key={`${skill}-${index}`} style={{
                                                padding: "7px 10px",
                                                borderRadius: "7px",
                                                background: "#eef2ff",
                                                color: "#4338ca",
                                                fontSize: "12px",
                                                fontWeight: "600"
                                            }}>
                                                {skill}
                                            </span>
                                        ))}
                                </div>
                            ) : (
                                <p style={{ color: "#64748b", fontSize: "13px" }}>
                                    No extracted skills available.
                                </p>
                            )}
                        </div>

                        <div style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            marginTop: "25px"
                        }}>
                            <button
                                onClick={() => downloadResume(selectedApplicant.application_id)}
                                disabled={!selectedApplicant.resume_path}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "7px",
                                    padding: "10px 14px",
                                    border: "1px solid #2563eb",
                                    borderRadius: "8px",
                                    background: selectedApplicant.resume_path ? "#eff6ff" : "#f1f5f9",
                                    color: selectedApplicant.resume_path ? "#1d4ed8" : "#94a3b8",
                                    cursor: selectedApplicant.resume_path ? "pointer" : "not-allowed",
                                    fontWeight: "600"
                                }}
                            >
                                <Download size={16} />
                                Download Resume
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "15px",
                marginBottom: "25px"
            }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: "27px" }}>
                        Applicant Inbox
                    </h1>
                    <p style={{ color: "#64748b", marginTop: "8px" }}>
                        Manage and track applications from all recruitment sources.
                    </p>
                </div>

                <button
                    onClick={loadApplicants}
                    disabled={loading}
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "11px 16px",
                        border: "1px solid #d1d5db",
                        borderRadius: "8px",
                        background: "white",
                        cursor: "pointer"
                    }}
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            {error && (
                <p style={{ color: "#dc2626" }}>{error}</p>
            )}

            <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                gap: "16px",
                marginBottom: "25px"
            }}>
                <div style={cardStyle}>
                    <div style={{ ...iconStyle, background: "#dbeafe", color: "#2563eb" }}>
                        <Users size={23} />
                    </div>
                    <div>
                        <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>
                            Total Applications
                        </p>
                        <h2 style={{ margin: "5px 0 0", fontSize: "25px" }}>
                            {total}
                        </h2>
                    </div>
                </div>

                <div style={cardStyle}>
                    <div style={{ ...iconStyle, background: "#fef3c7", color: "#d97706" }}>
                        <Clock size={23} />
                    </div>
                    <div>
                        <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>
                            New Applications
                        </p>
                        <h2 style={{ margin: "5px 0 0", fontSize: "25px" }}>
                            {received}
                        </h2>
                    </div>
                </div>

                <div style={cardStyle}>
                    <div style={{ ...iconStyle, background: "#dcfce7", color: "#16a34a" }}>
                        <UserCheck size={23} />
                    </div>
                    <div>
                        <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>
                            Shortlisted
                        </p>
                        <h2 style={{ margin: "5px 0 0", fontSize: "25px" }}>
                            {shortlisted}
                        </h2>
                    </div>
                </div>

                <div style={cardStyle}>
                    <div style={{ ...iconStyle, background: "#ede9fe", color: "#7c3aed" }}>
                        <BriefcaseBusiness size={23} />
                    </div>
                    <div>
                        <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>
                            Vacancies Applied For
                        </p>
                        <h2 style={{ margin: "5px 0 0", fontSize: "25px" }}>
                            {vacanciesAppliedFor}
                        </h2>
                    </div>
                </div>
            </div>

            {/* Intelligent Applicant Filtering */}
            <div style={{
                background: "white",
                border: "1px solid #c7d2fe",
                borderRadius: "12px",
                padding: "22px",
                marginBottom: "22px"
            }}>
                <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "8px"
                }}>
                    <BrainCircuit size={23} color="#4f46e5" />
                    <h3 style={{ margin: 0 }}>
                        Intelligent Applicant Filtering
                    </h3>
                </div>

                <p style={{
                    color: "#64748b",
                    fontSize: "14px",
                    marginTop: "5px",
                    marginBottom: "18px"
                }}>
                    Evaluate resumes against vacancy requirements, compare skills,
                    check experience, and rank applicants.
                </p>

                <div style={{
                    display: "flex",
                    gap: "12px",
                    flexWrap: "wrap"
                }}>
                    <select
                        value={filterVacancyId}
                        onChange={e => {
                            setFilterVacancyId(e.target.value);
                            setFilterResults(null);
                            setFilterError("");
                        }}
                        style={{ ...filterStyle, flex: "1", minWidth: "220px" }}
                    >
                        <option value="">Select a vacancy</option>
                        {vacancyOptions.map(vacancy => (
                            <option key={vacancy.id} value={vacancy.id}>
                                {vacancy.title} (ID: {vacancy.id})
                            </option>
                        ))}
                    </select>

                    <button
                        onClick={runIntelligentFilter}
                        disabled={filterLoading || !filterVacancyId}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "8px",
                            padding: "11px 18px",
                            border: "none",
                            borderRadius: "8px",
                            background: filterLoading || !filterVacancyId ? "#a5b4fc" : "#4f46e5",
                            color: "white",
                            fontWeight: "600",
                            cursor: filterLoading || !filterVacancyId ? "not-allowed" : "pointer"
                        }}
                    >
                        <Target size={17} />
                        {filterLoading ? "Evaluating..." : "Run Intelligent Filtering"}
                    </button>
                </div>

                {filterError && (
                    <p style={{ color: "#dc2626", marginTop: "14px" }}>
                        {filterError}
                    </p>
                )}

                {filterResults && (
                    <div style={{ marginTop: "22px" }}>
                        <div style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "10px",
                            marginBottom: "14px"
                        }}>
                            <div>
                                <h3 style={{ margin: 0 }}>
                                    {filterResults.job_title}
                                </h3>
                                <p style={{ color: "#64748b", fontSize: "13px" }}>
                                    {filterResults.total_applications} applications evaluated
                                </p>
                            </div>
                            <span style={{
                                background: "#eef2ff",
                                color: "#4338ca",
                                padding: "7px 12px",
                                borderRadius: "8px",
                                fontSize: "13px",
                                fontWeight: "600"
                            }}>
                                Minimum experience: {filterResults.minimum_experience} years
                            </span>
                        </div>

                        {filterResults.applicants.length === 0 ? (
                            <p style={{ color: "#64748b" }}>
                                No applications are available for this vacancy.
                            </p>
                        ) : (
                            <div style={{ overflowX: "auto" }}>
                                <table style={{
                                    width: "100%",
                                    borderCollapse: "collapse",
                                    minWidth: "900px"
                                }}>
                                    <thead>
                                        <tr style={{
                                            background: "#f1f5f9",
                                            textAlign: "left"
                                        }}>
                                            {[
                                                "Rank",
                                                "Candidate",
                                                "Match Score",
                                                "Matched Skills",
                                                "Missing Skills",
                                                "Experience",
                                                "Recommendation"
                                            ].map(heading => (
                                                <th key={heading} style={{
                                                    padding: "12px",
                                                    fontSize: "12px",
                                                    color: "#475569"
                                                }}>
                                                    {heading}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filterResults.applicants.map((candidate, index) => (
                                            <tr key={candidate.application_id} style={{
                                                borderBottom: "1px solid #e5e7eb"
                                            }}>
                                                <td style={{ padding: "13px" }}>
                                                    #{index + 1}
                                                </td>
                                                <td style={{ padding: "13px" }}>
                                                    <strong>{candidate.candidate_name}</strong>
                                                    <div style={{
                                                        color: "#64748b",
                                                        fontSize: "12px"
                                                    }}>
                                                        {candidate.email}
                                                    </div>
                                                </td>
                                                <td style={{ padding: "13px" }}>
                                                    <strong style={{
                                                        color: candidate.candidate_score >= 70
                                                            ? "#15803d"
                                                            : "#b45309"
                                                    }}>
                                                        {candidate.candidate_score !== null
                                                            ? `${candidate.candidate_score}%`
                                                            : "Not scored"}
                                                    </strong>
                                                </td>
                                                <td style={{
                                                    padding: "13px",
                                                    maxWidth: "190px",
                                                    fontSize: "13px"
                                                }}>
                                                    {candidate.matched_skills.length
                                                        ? candidate.matched_skills.map(s => s.skill).join(", ")
                                                        : "-"}
                                                </td>
                                                <td style={{
                                                    padding: "13px",
                                                    maxWidth: "160px",
                                                    color: "#b45309",
                                                    fontSize: "13px"
                                                }}>
                                                    {candidate.missing_skills.length
                                                        ? candidate.missing_skills.join(", ")
                                                        : "-"}
                                                </td>
                                                <td style={{ padding: "13px" }}>
                                                    {candidate.experience ?? "Unknown"} years
                                                    <div style={{
                                                        color: "#64748b",
                                                        fontSize: "12px"
                                                    }}>
                                                        {candidate.experience_eligible === true
                                                            ? "Meets requirement"
                                                            : candidate.experience_eligible === false
                                                                ? "Below requirement"
                                                                : "Manual review"}
                                                    </div>
                                                </td>
                                                <td style={{ padding: "13px" }}>
                                                    <span style={{
                                                        display: "inline-block",
                                                        padding: "6px 9px",
                                                        borderRadius: "7px",
                                                        fontSize: "12px",
                                                        fontWeight: "600",
                                                        ...recommendationColor(candidate.recommendation)
                                                    }}>
                                                        {candidate.recommendation}
                                                    </span>
                                                    <div style={{
                                                        color: "#64748b",
                                                        fontSize: "11px",
                                                        marginTop: "5px",
                                                        maxWidth: "190px"
                                                    }}>
                                                        {candidate.reason}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <p style={{
                            color: "#64748b",
                            fontSize: "12px",
                            marginTop: "14px"
                        }}>
                            {filterResults.note}
                        </p>
                    </div>
                )}
            </div>

            {/* Existing Search and Filters */}
            <div style={{
                background: "white",
                border: "1px solid #e5e7eb",
                borderRadius: "12px",
                padding: "20px",
                marginBottom: "20px"
            }}>
                <h3 style={{ marginTop: 0 }}>Search and Filter Applications</h3>

                <div style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "12px"
                }}>
                    <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        border: "1px solid #d1d5db",
                        borderRadius: "8px",
                        padding: "0 12px",
                        flex: "1",
                        minWidth: "220px"
                    }}>
                        <Search size={18} color="#64748b" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search candidate name or email..."
                            style={{
                                border: "none",
                                outline: "none",
                                padding: "11px 0",
                                width: "100%",
                                fontSize: "14px"
                            }}
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        style={filterStyle}
                    >
                        <option value="all">All Statuses</option>
                        <option value="received">Received</option>
                        <option value="shortlisted">Shortlisted</option>
                        <option value="interview">Interview</option>
                        <option value="rejected">Rejected</option>
                        <option value="hired">Hired</option>
                    </select>

                    <select
                        value={sourceFilter}
                        onChange={e => setSourceFilter(e.target.value)}
                        style={filterStyle}
                    >
                        <option value="all">All Sources</option>
                        {sources.map(source => (
                            <option key={source} value={source}>
                                {source}
                            </option>
                        ))}
                    </select>

                    <select
                        value={vacancyFilter}
                        onChange={e => setVacancyFilter(e.target.value)}
                        style={filterStyle}
                    >
                        <option value="all">All Vacancies</option>
                        {vacancyOptions.map(vacancy => (
                            <option key={vacancy.id} value={String(vacancy.id)}>
                                {vacancy.title}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Existing Applications Table */}
            <div style={{
                background: "white",
                border: "1px solid #e5e7eb",
                borderRadius: "12px",
                padding: "20px"
            }}>
                <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "15px"
                }}>
                    <h3 style={{ margin: 0 }}>All Applications</h3>
                    <span style={{ color: "#64748b", fontSize: "13px" }}>
                        Showing {filteredApplicants.length} of {total}
                    </span>
                </div>

                {statusUpdateMessage && (
                    <p style={{
                        color: "#15803d",
                        background: "#f0fdf4",
                        padding: "10px 12px",
                        borderRadius: "7px",
                        fontSize: "13px"
                    }}>
                        {statusUpdateMessage}
                    </p>
                )}

                {statusUpdateError && (
                    <p style={{
                        color: "#dc2626",
                        background: "#fef2f2",
                        padding: "10px 12px",
                        borderRadius: "7px",
                        fontSize: "13px"
                    }}>
                        {statusUpdateError}
                    </p>
                )}

                {loading ? (
                    <p>Loading applications...</p>
                ) : filteredApplicants.length === 0 ? (
                    <p style={{
                        textAlign: "center",
                        padding: "35px",
                        color: "#64748b"
                    }}>
                        No applications match your filters.
                    </p>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table style={{
                            width: "100%",
                            borderCollapse: "collapse",
                            minWidth: "1050px"
                        }}>
                            <thead>
                                <tr style={{
                                    background: "#f1f5f9",
                                    textAlign: "left"
                                }}>
                                    {[
                                        "Candidate",
                                        "Email",
                                        "Job Title",
                                        "Source",
                                        "Experience",
                                        "Status",
                                        "Update Status",
                                        "Applied Date",
                                        "Received Date",
                                        "Resume"
                                    ].map(heading => (
                                        <th key={heading} style={{
                                            padding: "14px",
                                            fontSize: "13px",
                                            color: "#475569",
                                            whiteSpace: "nowrap"
                                        }}>
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody>
                                {filteredApplicants.map(a => {
                                    const status = a.status?.toLowerCase() || "received";
                                    const colors = statusColors[status] || {
                                        background: "#f1f5f9",
                                        color: "#475569"
                                    };

                                    return (
                                        <tr key={a.application_id} style={{
                                            borderBottom: "1px solid #e5e7eb"
                                        }}>
                                            <td style={{ padding: "15px", fontWeight: "600" }}>
                                                <div>{a.candidate_name}</div>
                                                <button
                                                    onClick={() => setSelectedApplicant(a)}
                                                    style={{
                                                        display: "flex",
                                                        alignItems: "center",
                                                        gap: "5px",
                                                        marginTop: "7px",
                                                        padding: "6px 9px",
                                                        border: "1px solid #c7d2fe",
                                                        borderRadius: "6px",
                                                        background: "#eef2ff",
                                                        color: "#4338ca",
                                                        cursor: "pointer",
                                                        fontSize: "12px",
                                                        fontWeight: "600"
                                                    }}
                                                >
                                                    <Eye size={14} />
                                                    View Details
                                                </button>
                                            </td>

                                            <td style={{ padding: "15px", color: "#64748b" }}>
                                                {a.email || "-"}
                                            </td>

                                            <td style={{ padding: "15px" }}>
                                                {a.job_title}
                                            </td>

                                            <td style={{ padding: "15px" }}>
                                                {a.source}
                                            </td>

                                            <td style={{ padding: "15px" }}>
                                                {a.experience ?? "-"} years
                                            </td>

                                            <td style={{ padding: "15px" }}>
                                                <span style={{
                                                    display: "inline-block",
                                                    padding: "5px 10px",
                                                    borderRadius: "20px",
                                                    fontSize: "12px",
                                                    fontWeight: "600",
                                                    background: colors.background,
                                                    color: colors.color
                                                }}>
                                                    {status}
                                                </span>
                                            </td>

                                            {/* Recruiter status control */}
                                            <td style={{ padding: "15px" }}>
                                                <select
                                                    value={status}
                                                    disabled={statusUpdatingId === a.application_id}
                                                    onChange={e =>
                                                        updateApplicationStatus(
                                                            a.application_id,
                                                            e.target.value
                                                        )
                                                    }
                                                    style={{
                                                        padding: "8px 10px",
                                                        border: "1px solid #cbd5e1",
                                                        borderRadius: "7px",
                                                        background: statusUpdatingId === a.application_id
                                                            ? "#f1f5f9"
                                                            : "white",
                                                        fontSize: "12px",
                                                        minWidth: "125px",
                                                        cursor: statusUpdatingId === a.application_id
                                                            ? "wait"
                                                            : "pointer"
                                                    }}
                                                >
                                                    <option value="received">Received</option>
                                                    <option value="shortlisted">Shortlisted</option>
                                                    <option value="interview">Interview</option>
                                                    <option value="rejected">Rejected</option>
                                                    <option value="hired">Hired</option>
                                                </select>

                                                {statusUpdatingId === a.application_id && (
                                                    <div style={{
                                                        color: "#64748b",
                                                        fontSize: "11px",
                                                        marginTop: "5px"
                                                    }}>
                                                        Updating...
                                                    </div>
                                                )}
                                            </td>

                                            <td style={{
                                                padding: "15px",
                                                whiteSpace: "nowrap"
                                            }}>
                                                {a.applied_at
                                                    ? new Date(a.applied_at).toLocaleDateString("en-GB")
                                                    : "-"}
                                            </td>

                                            <td style={{
                                                padding: "15px",
                                                whiteSpace: "nowrap"
                                            }}>
                                                {a.received_at
                                                    ? new Date(a.received_at).toLocaleString("en-GB")
                                                    : "-"}
                                            </td>

                                            <td style={{ padding: "15px" }}>
                                                {a.resume_path ? (
                                                    <button
                                                        onClick={() => downloadResume(a.application_id)}
                                                        style={{
                                                            display: "flex",
                                                            alignItems: "center",
                                                            gap: "6px",
                                                            padding: "8px 12px",
                                                            border: "1px solid #2563eb",
                                                            borderRadius: "7px",
                                                            background: "#eff6ff",
                                                            color: "#1d4ed8",
                                                            cursor: "pointer",
                                                            fontWeight: "600"
                                                        }}
                                                    >
                                                        <Download size={15} />
                                                        Download
                                                    </button>
                                                ) : (
                                                    <span style={{ color: "#94a3b8" }}>
                                                        Not uploaded
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
