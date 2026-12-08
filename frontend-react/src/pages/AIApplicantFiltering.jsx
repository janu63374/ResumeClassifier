
import { useEffect, useState } from "react";
import api from "../api/axios";
import {
    BrainCircuit,
    Target,
    Users,
    UserCheck,
    AlertCircle,
    RefreshCw
} from "lucide-react";

export default function AIApplicantFiltering() {
    const [vacancies, setVacancies] = useState([]);
    const [vacancyId, setVacancyId] = useState("");
    const [results, setResults] = useState(null);
    const [loadingVacancies, setLoadingVacancies] = useState(true);
    const [filterLoading, setFilterLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadVacancies() {
            try {
                const response = await api.get("/api/vacancies/");
                const data = Array.isArray(response.data)
                    ? response.data
                    : [];

                setVacancies(data.filter(
                    vacancy => vacancy.status?.toLowerCase() === "active"
                ));
            } catch (err) {
                setError(
                    err.response?.data?.detail ||
                    "Unable to load vacancies."
                );
            } finally {
                setLoadingVacancies(false);
            }
        }

        loadVacancies();
    }, []);

    async function runFiltering() {
        if (!vacancyId) {
            setError("Please select a vacancy.");
            return;
        }

        try {
            setFilterLoading(true);
            setError("");
            setResults(null);

            const response = await api.get(
                `/api/applicants/intelligent-filter/${vacancyId}`
            );

            setResults(response.data);
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to evaluate applicants."
            );
        } finally {
            setFilterLoading(false);
        }
    }

    const applicants = results?.applicants || [];

    const recommended = applicants.filter(
        candidate =>
            candidate.recommendation === "Recommended for Shortlist"
    ).length;

    const reviewRequired = applicants.filter(
        candidate => candidate.recommendation === "Review Required"
    ).length;

    const recommendationStyle = recommendation => {
        if (recommendation === "Recommended for Shortlist") {
            return { background: "#dcfce7", color: "#166534" };
        }

        if (
            recommendation ===
            "Does Not Meet Experience Requirement"
        ) {
            return { background: "#fee2e2", color: "#991b1b" };
        }

        return { background: "#fef3c7", color: "#92400e" };
    };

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

    return (
        <div style={{
            padding: "32px",
            background: "#f8fafc",
            minHeight: "100vh",
            color: "#1e293b"
        }}>
            <div style={{ marginBottom: "25px" }}>
                <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px"
                }}>
                    <BrainCircuit size={30} color="#4f46e5" />
                    <h1 style={{ margin: 0, fontSize: "27px" }}>
                        AI Applicant Filtering
                    </h1>
                </div>

                <p style={{ color: "#64748b", marginTop: "8px" }}>
                    Evaluate applicants using resume skills, job
                    requirements, experience and AI-assisted
                    recommendations.
                </p>
            </div>

            <section style={{
                background: "white",
                border: "1px solid #c7d2fe",
                borderRadius: "12px",
                padding: "22px",
                marginBottom: "22px"
            }}>
                <h3 style={{ marginTop: 0 }}>
                    Select Vacancy
                </h3>

                <p style={{ color: "#64748b", fontSize: "14px" }}>
                    Select an active vacancy to evaluate its applicants.
                </p>

                <div style={{
                    display: "flex",
                    gap: "12px",
                    flexWrap: "wrap"
                }}>
                    <select
                        value={vacancyId}
                        onChange={event => {
                            setVacancyId(event.target.value);
                            setResults(null);
                            setError("");
                        }}
                        disabled={loadingVacancies}
                        style={{
                            padding: "11px 12px",
                            border: "1px solid #d1d5db",
                            borderRadius: "8px",
                            minWidth: "250px",
                            flex: 1,
                            background: "white"
                        }}
                    >
                        <option value="">
                            {loadingVacancies
                                ? "Loading vacancies..."
                                : "Select a vacancy"}
                        </option>

                        {vacancies.map(vacancy => (
                            <option
                                key={vacancy.id}
                                value={vacancy.id}
                            >
                                {vacancy.job_title} (ID: {vacancy.id})
                            </option>
                        ))}
                    </select>

                    <button
                        onClick={runFiltering}
                        disabled={
                            filterLoading ||
                            !vacancyId ||
                            loadingVacancies
                        }
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "11px 18px",
                            border: "none",
                            borderRadius: "8px",
                            background: "#4f46e5",
                            color: "white",
                            fontWeight: "600",
                            cursor: "pointer",
                            opacity: filterLoading || !vacancyId ? 0.6 : 1
                        }}
                    >
                        <Target size={17} />
                        {filterLoading
                            ? "Evaluating..."
                            : "Run AI Filtering"}
                    </button>
                </div>

                {vacancies.length === 0 && !loadingVacancies && (
                    <p style={{ color: "#64748b", fontSize: "13px" }}>
                        No active vacancies are available.
                    </p>
                )}
            </section>

            {error && (
                <p style={{ color: "#dc2626", marginBottom: "18px" }}>
                    {error}
                </p>
            )}

            {results && (
                <>
                    <div style={{ marginBottom: "20px" }}>
                        <h2 style={{ marginBottom: "5px" }}>
                            {results.job_title}
                        </h2>
                        <p style={{ color: "#64748b", marginTop: 0 }}>
                            {results.total_applications} applicants evaluated
                            {" · "}
                            Minimum experience: {results.minimum_experience} years
                        </p>
                    </div>

                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                        gap: "16px",
                        marginBottom: "22px"
                    }}>
                        <div style={cardStyle}>
                            <div style={{
                                ...iconStyle,
                                background: "#dbeafe",
                                color: "#2563eb"
                            }}>
                                <Users size={23} />
                            </div>
                            <div>
                                <p style={{ margin: 0, color: "#64748b" }}>
                                    Total Evaluated
                                </p>
                                <h2 style={{ margin: "5px 0 0" }}>
                                    {results.total_applications}
                                </h2>
                            </div>
                        </div>

                        <div style={cardStyle}>
                            <div style={{
                                ...iconStyle,
                                background: "#dcfce7",
                                color: "#15803d"
                            }}>
                                <UserCheck size={23} />
                            </div>
                            <div>
                                <p style={{ margin: 0, color: "#64748b" }}>
                                    Recommended
                                </p>
                                <h2 style={{ margin: "5px 0 0" }}>
                                    {recommended}
                                </h2>
                            </div>
                        </div>

                        <div style={cardStyle}>
                            <div style={{
                                ...iconStyle,
                                background: "#fef3c7",
                                color: "#d97706"
                            }}>
                                <AlertCircle size={23} />
                            </div>
                            <div>
                                <p style={{ margin: 0, color: "#64748b" }}>
                                    Review Required
                                </p>
                                <h2 style={{ margin: "5px 0 0" }}>
                                    {reviewRequired}
                                </h2>
                            </div>
                        </div>
                    </div>

                    <section style={{
                        background: "white",
                        border: "1px solid #e5e7eb",
                        borderRadius: "12px",
                        padding: "20px"
                    }}>
                        <div style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "10px",
                            flexWrap: "wrap",
                            marginBottom: "15px"
                        }}>
                            <h3 style={{ margin: 0 }}>
                                Applicant Evaluation Results
                            </h3>

                            <button
                                onClick={runFiltering}
                                disabled={filterLoading}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "7px",
                                    padding: "8px 12px",
                                    border: "1px solid #d1d5db",
                                    borderRadius: "8px",
                                    background: "white",
                                    cursor: "pointer"
                                }}
                            >
                                <RefreshCw size={15} />
                                Refresh Results
                            </button>
                        </div>

                        {applicants.length === 0 ? (
                            <p style={{ color: "#64748b" }}>
                                No applicants are available for this vacancy.
                            </p>
                        ) : (
                            <div style={{ overflowX: "auto" }}>
                                <table style={{
                                    width: "100%",
                                    borderCollapse: "collapse",
                                    minWidth: "950px"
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
                                                <th
                                                    key={heading}
                                                    style={{
                                                        padding: "12px",
                                                        fontSize: "12px",
                                                        color: "#475569"
                                                    }}
                                                >
                                                    {heading}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {applicants.map((candidate, index) => (
                                            <tr
                                                key={candidate.application_id}
                                                style={{
                                                    borderBottom: "1px solid #e5e7eb"
                                                }}
                                            >
                                                <td style={{ padding: "13px" }}>
                                                    #{index + 1}
                                                </td>

                                                <td style={{ padding: "13px" }}>
                                                    <strong>
                                                        {candidate.candidate_name}
                                                    </strong>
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
                                                        {candidate.candidate_score != null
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
                                                    {candidate.matched_skills?.length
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
                                                    {candidate.missing_skills?.length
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
                                                        ...recommendationStyle(
                                                            candidate.recommendation
                                                        )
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
                            {results.note}
                        </p>
                    </section>
                </>
            )}
        </div>
    );
}
