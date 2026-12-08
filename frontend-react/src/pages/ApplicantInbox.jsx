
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
    const [analysisLoading, setAnalysisLoading] = useState(false);
    const [analysisError, setAnalysisError] = useState("");
    const [analysisResult, setAnalysisResult] = useState(null);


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


    async function runCandidateAnalysis(analysisType) {
        if (!selectedApplicant?.application_id) return;

        const endpoints = {
            skillGraph: {
                path: "skill-graph",
                title: "Skill Graph",
                resultKey: "skill_graph"
            },
            careerTimeline: {
                path: "career-timeline",
                title: "Career Timeline",
                resultKey: "career_timeline"
            },
            roleRecommendations: {
                path: "recommend-roles",
                title: "Role Recommendations",
                resultKey: "role_recommendations"
            }
        };

        const config = endpoints[analysisType];
        if (!config) return;

        try {
            setAnalysisLoading(true);
            setAnalysisError("");
            setAnalysisResult(null);

            const response = await api.post(
                `/api/applicants/${selectedApplicant.application_id}/${config.path}`
            );

            setAnalysisResult({
                applicationId: selectedApplicant.application_id,
                title: config.title,
                data: response.data[config.resultKey] ?? response.data
            });
        } catch (err) {
            setAnalysisError(
                err.response?.data?.detail ||
                `Unable to generate ${config.title.toLowerCase()}.`
            );
        } finally {
            setAnalysisLoading(false);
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
                            marginTop: "22px",
                            padding: "16px",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            background: "#f8fafc"
                        }}>
                            <h3 style={{ margin: "0 0 12px", fontSize: "16px" }}>
                                AI Career Analysis
                            </h3>

                            <div style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: "9px"
                            }}>
                                {[
                                    ["skillGraph", "Skill Graph"],
                                    ["careerTimeline", "Career Timeline"],
                                    ["roleRecommendations", "Recommend Roles"]
                                ].map(([type, label]) => (
                                    <button
                                        key={type}
                                        onClick={() => runCandidateAnalysis(type)}
                                        disabled={!selectedApplicant.resume_path || analysisLoading}
                                        style={{
                                            padding: "9px 12px",
                                            border: "1px solid #c7d2fe",
                                            borderRadius: "7px",
                                            background: (!selectedApplicant.resume_path || analysisLoading) ? "#f1f5f9" : "#eef2ff",
                                            color: (!selectedApplicant.resume_path || analysisLoading) ? "#94a3b8" : "#4338ca",
                                            cursor: (!selectedApplicant.resume_path || analysisLoading) ? "not-allowed" : "pointer",
                                            fontWeight: "600",
                                            fontSize: "12px"
                                        }}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                            {!selectedApplicant.resume_path && (
                                <p style={{ color: "#b45309", fontSize: "13px", marginBottom: 0 }}>
                                    A resume is required to run career analysis.
                                </p>
                            )}

                            {analysisLoading && (
                                <p style={{ color: "#475569", fontSize: "13px", marginBottom: 0 }}>
                                    Analyzing resume...
                                </p>
                            )}

                            {analysisError && (
                                <p style={{ color: "#b91c1c", fontSize: "13px" }}>
                                    {analysisError}
                                </p>
                            )}

                            {analysisResult?.applicationId === selectedApplicant.application_id && (
                                <div style={{ marginTop: "18px" }}>
                                    {analysisResult.title === "Skill Graph" && (
                                        <div>
                                            <h4 style={{ margin: "0 0 12px", fontSize: "15px", color: "#0f172a" }}>
                                                Skill Relationship Overview
                                            </h4>

                                            <div style={{
                                                display: "grid",
                                                gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
                                                gap: "10px",
                                                marginBottom: "16px"
                                            }}>
                                                <div style={{ background: "white", padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                                                    <div style={{ color: "#64748b", fontSize: "11px" }}>Identified Skills</div>
                                                    <strong style={{ fontSize: "22px", color: "#4338ca" }}>
                                                        {analysisResult.data.total_skills ?? analysisResult.data.nodes?.length ?? 0}
                                                    </strong>
                                                </div>
                                                <div style={{ background: "white", padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                                                    <div style={{ color: "#64748b", fontSize: "11px" }}>Relationships</div>
                                                    <strong style={{ fontSize: "22px", color: "#0f766e" }}>
                                                        {analysisResult.data.total_relationships ?? analysisResult.data.edges?.length ?? 0}
                                                    </strong>
                                                </div>
                                            </div>

                                            <h5 style={{ margin: "0 0 9px", color: "#334155" }}>Detected Skills</h5>
                                            <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
                                                {(analysisResult.data.nodes || []).map((node, index) => (
                                                    <span key={`${node.skill}-${index}`} style={{
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "7px",
                                                        padding: "7px 10px",
                                                        background: node.connections > 0 ? "#eef2ff" : "white",
                                                        border: "1px solid #c7d2fe",
                                                        borderRadius: "7px",
                                                        color: "#3730a3",
                                                        fontSize: "12px",
                                                        fontWeight: "600"
                                                    }}>
                                                        {node.skill}
                                                        <span style={{
                                                            minWidth: "19px",
                                                            textAlign: "center",
                                                            padding: "2px 5px",
                                                            borderRadius: "10px",
                                                            background: "#dbeafe",
                                                            color: "#1e40af",
                                                            fontSize: "10px"
                                                        }}>
                                                            {node.connections ?? 0}
                                                        </span>
                                                    </span>
                                                ))}
                                            </div>

                                            <h5 style={{ margin: "17px 0 9px", color: "#334155" }}>Related Skills</h5>
                                            {(analysisResult.data.edges || []).length > 0 ? (
                                                <div style={{ display: "grid", gap: "8px" }}>
                                                    {analysisResult.data.edges.map((edge, index) => (
                                                        <div key={`${edge.source}-${edge.target}-${index}`} style={{
                                                            display: "flex",
                                                            alignItems: "center",
                                                            flexWrap: "wrap",
                                                            gap: "8px",
                                                            padding: "10px",
                                                            background: "white",
                                                            border: "1px solid #e2e8f0",
                                                            borderRadius: "8px",
                                                            fontSize: "12px"
                                                        }}>
                                                            <strong style={{ color: "#4338ca" }}>{edge.source}</strong>
                                                            <span style={{ color: "#94a3b8" }}>?</span>
                                                            <strong style={{ color: "#0f766e" }}>{edge.target}</strong>
                                                            <span style={{ marginLeft: "auto", color: "#64748b" }}>{edge.relationship}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p style={{ color: "#64748b", fontSize: "13px" }}>No skill relationships were identified.</p>
                                            )}
                                        </div>
                                    )}

                                    {analysisResult.title === "Career Timeline" && (
                                        <div>
                                            <h4 style={{ margin: "0 0 14px", fontSize: "15px", color: "#0f172a" }}>
                                                Professional Experience
                                            </h4>
                                            <div style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "10px",
                                                marginBottom: "15px"
                                            }}>
                                                <strong style={{ fontSize: "24px", color: "#4338ca" }}>
                                                    {analysisResult.data.total_positions ?? analysisResult.data.timeline?.length ?? 0}
                                                </strong>
                                                <span style={{ color: "#64748b", fontSize: "12px" }}>positions identified</span>
                                            </div>

                                            {(analysisResult.data.timeline || []).length > 0 ? (
                                                <div style={{
                                                    display: "grid",
                                                    gap: "12px",
                                                    borderLeft: "2px solid #c7d2fe",
                                                    marginLeft: "7px",
                                                    paddingLeft: "17px"
                                                }}>
                                                    {analysisResult.data.timeline.map((item, index) => (
                                                        <div key={`${item.job_title}-${item.start_date}-${index}`} style={{
                                                            position: "relative",
                                                            background: "white",
                                                            border: "1px solid #e2e8f0",
                                                            borderRadius: "9px",
                                                            padding: "13px"
                                                        }}>
                                                            <span style={{
                                                                position: "absolute",
                                                                left: "-24px",
                                                                top: "17px",
                                                                width: "11px",
                                                                height: "11px",
                                                                borderRadius: "50%",
                                                                background: "#4f46e5",
                                                                border: "2px solid white"
                                                            }} />
                                                            <div style={{ color: "#4338ca", fontSize: "11px", fontWeight: "700", marginBottom: "5px" }}>
                                                                {item.date_range || `${item.start_date || "Date unavailable"} - ${item.end_date || "Present"}`}
                                                            </div>
                                                            <div style={{ color: "#0f172a", fontSize: "14px", fontWeight: "700" }}>
                                                                {item.job_title || "Position not specified"}
                                                            </div>
                                                            <div style={{ color: "#475569", fontSize: "12px", marginTop: "4px" }}>
                                                                {item.organization || "Organization not specified"}
                                                            </div>
                                                            {item.evidence && (
                                                                <div style={{
                                                                    marginTop: "9px",
                                                                    padding: "8px",
                                                                    background: "#f8fafc",
                                                                    borderRadius: "6px",
                                                                    color: "#64748b",
                                                                    fontSize: "11px"
                                                                }}>
                                                                    Resume evidence: {item.evidence}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p style={{ color: "#64748b", fontSize: "13px" }}>No employment timeline entries were identified.</p>
                                            )}
                                        </div>
                                    )}

                                    {analysisResult.title === "Role Recommendations" && (
                                        <div>
                                            <h4 style={{ margin: "0 0 12px", fontSize: "15px", color: "#0f172a" }}>
                                                Recommended Career Roles
                                            </h4>
                                            <p style={{ color: "#64748b", fontSize: "12px", margin: "0 0 13px" }}>
                                                Roles are ranked by overlap between extracted resume skills and role requirements.
                                            </p>

                                            {(analysisResult.data.recommendations || []).map((role, index) => {
                                                const score = Math.min(100, Math.max(0, Number(role.match_score) || 0));
                                                return (
                                                    <div key={`${role.job_role}-${index}`} style={{
                                                        background: "white",
                                                        border: "1px solid #e2e8f0",
                                                        borderRadius: "9px",
                                                        padding: "13px",
                                                        marginBottom: "10px"
                                                    }}>
                                                        <div style={{
                                                            display: "flex",
                                                            justifyContent: "space-between",
                                                            alignItems: "center",
                                                            gap: "10px",
                                                            marginBottom: "9px"
                                                        }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                                                                <span style={{
                                                                    width: "25px",
                                                                    height: "25px",
                                                                    display: "inline-flex",
                                                                    alignItems: "center",
                                                                    justifyContent: "center",
                                                                    borderRadius: "7px",
                                                                    background: "#eef2ff",
                                                                    color: "#4338ca",
                                                                    fontWeight: "700",
                                                                    fontSize: "12px"
                                                                }}>
                                                                    {index + 1}
                                                                </span>
                                                                <strong style={{ color: "#0f172a", fontSize: "13px" }}>
                                                                    {role.job_role}
                                                                </strong>
                                                            </div>
                                                            <strong style={{ color: "#4338ca", fontSize: "17px" }}>
                                                                {score.toFixed(2).replace(/\.00$/, "")}%
                                                            </strong>
                                                        </div>

                                                        <div style={{
                                                            height: "8px",
                                                            background: "#e2e8f0",
                                                            borderRadius: "10px",
                                                            overflow: "hidden"
                                                        }}>
                                                            <div style={{
                                                                width: `${score}%`,
                                                                height: "100%",
                                                                background: "#4f46e5",
                                                                borderRadius: "10px"
                                                            }} />
                                                        </div>

                                                        <div style={{ color: "#64748b", fontSize: "11px", marginTop: "7px" }}>
                                                            {role.total_matched_skills ?? role.matched_skills?.length ?? 0} of {role.total_role_skills ?? "?"} role skills matched
                                                        </div>

                                                        {(role.matched_skills || []).length > 0 && (
                                                            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "9px" }}>
                                                                {role.matched_skills.map((skill, skillIndex) => (
                                                                    <span key={`${skill}-${skillIndex}`} style={{
                                                                        padding: "5px 8px",
                                                                        borderRadius: "6px",
                                                                        background: "#ecfdf5",
                                                                        color: "#047857",
                                                                        fontSize: "11px",
                                                                        fontWeight: "600"
                                                                    }}>
                                                                        {skill}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}

                                            {!(analysisResult.data.recommendations || []).length && (
                                                <p style={{ color: "#64748b", fontSize: "13px" }}>No role recommendations are available.</p>
                                            )}
                                        </div>
                                    )}
                                </div>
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
                                                {candidate.score_breakdown && (
                                                    <div style={{
                                                        color: "#64748b",
                                                        fontSize: "11px",
                                                        marginTop: "5px"
                                                    }}>
                                                        {candidate.score_breakdown.matched_skill_count}/{candidate.score_breakdown.total_job_skills} required skills matched
                                                    </div>
                                                )}
                                                </td>
                                                <td style={{
                                                    padding: "13px",
                                                    maxWidth: "190px",
                                                    fontSize: "13px"
                                                }}>
                                                    {candidate.matched_skills.length
                                                ? candidate.matched_skills.map(skill => (
<div key={skill.skill} style={{ marginBottom: "5px" }}>
    <strong>{skill.skill}</strong>
    <details style={{ marginTop: "2px" }}>
        <summary style={{
            color: "#475569",
            fontSize: "11px",
            cursor: "pointer"
        }}>
            View Evidence
        </summary>
        <div style={{
            color: "#64748b",
            fontSize: "11px",
            marginTop: "4px",
            whiteSpace: "normal"
        }}>
            {skill.resume_evidence || "Evidence unavailable"}
        </div>
        <div style={{ color: "#64748b", fontSize: "10px" }}>
            {skill.evidence_confidence === "ai_extracted"
                ? "AI extraction"
                : skill.evidence_confidence === "explicit_match"
                    ? "Dictionary match"
                    : "Evidence source unavailable"}
        </div>
    </details>
</div>

                                                ))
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
