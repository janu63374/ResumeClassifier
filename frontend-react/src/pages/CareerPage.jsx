import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";

export default function CareerPage() {
    const { workspaceId } = useParams();

    const [company, setCompany] = useState("Company Careers");
    const [vacancies, setVacancies] = useState([]);
    const [selectedVacancy, setSelectedVacancy] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [resume, setResume] = useState(null);
    const formRef = useRef(null);

    const [form, setForm] = useState({
        full_name: "",
        email: "",
        phone: "",
        location: "",
        current_job_title: "",
        total_experience: "0",
        skills: ""
    });

    useEffect(() => {
        async function loadVacancies() {
            try {
                const response = await api.get(
                    `/api/public/careers/${workspaceId}/vacancies`
                );
                setCompany(response.data.company);
                setVacancies(response.data.vacancies);
            } catch (err) {
                setError(
                    err.response?.data?.detail ||
                    "Unable to load available vacancies."
                );
            } finally {
                setLoading(false);
            }
        }

        loadVacancies();
    }, [workspaceId]);

    function updateField(event) {
        setForm({
            ...form,
            [event.target.name]: event.target.value
        });
    }

    async function submitApplication(event) {
        event.preventDefault();
        setError("");
        setMessage("");

        if (!selectedVacancy) return;

        if (!resume) {
            setError("Please upload your resume.");
            return;
        }

        if (resume.size > 10 * 1024 * 1024) {
            setError("Resume size must not exceed 10 MB.");
            return;
        }

        const data = new FormData();
        data.append("vacancy_id", selectedVacancy.id);

        Object.entries(form).forEach(([key, value]) => {
            data.append(key, value);
        });

        data.append("resume", resume);

        try {
            setSubmitting(true);

            const response = await api.post(
                `/api/public/careers/${workspaceId}/apply`,
                data
            );

            setMessage(
                `${response.data.message} Application ID: ${response.data.application_id}`
            );

            setSelectedVacancy(null);
            setResume(null);
            setForm({
                full_name: "",
                email: "",
                phone: "",
                location: "",
                current_job_title: "",
                total_experience: "0",
                skills: ""
            });
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to submit your application."
            );
        } finally {
            setSubmitting(false);
        }
    }

    const inputStyle = {
        width: "100%",
        padding: "11px 12px",
        border: "1px solid #d1d5db",
        borderRadius: "7px",
        fontSize: "14px",
        boxSizing: "border-box",
        marginTop: "6px"
    };

    const labelStyle = {
        display: "block",
        fontSize: "14px",
        fontWeight: 600,
        color: "#374151",
        marginBottom: "15px"
    };

    const buttonStyle = {
        background: "#2563eb",
        color: "white",
        border: "none",
        borderRadius: "7px",
        padding: "11px 20px",
        cursor: "pointer",
        fontWeight: 600
    };

    if (loading) {
        return <p style={{ padding: 30 }}>Loading career opportunities...</p>;
    }

    return (
        <div style={{
            minHeight: "100vh",
            background: "#f3f4f6",
            fontFamily: "Arial, sans-serif",
            color: "#1f2937"
        }}>
            <header style={{
                background: "#172554",
                color: "white",
                padding: "35px 7%",
                textAlign: "center"
            }}>
                <h1 style={{ margin: 0, fontSize: "30px" }}>
                    {company}
                </h1>
                <p style={{ marginBottom: 0, color: "#dbeafe" }}>
                    Explore opportunities and join our team
                </p>
            </header>

            <main style={{
                maxWidth: "1000px",
                margin: "35px auto",
                padding: "0 20px"
            }}>
                {message && (
                    <div style={{
                        background: "#dcfce7",
                        color: "#166534",
                        padding: "15px",
                        borderRadius: "8px",
                        marginBottom: "20px"
                    }}>
                        {message}
                    </div>
                )}

                {error && (
                    <div style={{
                        background: "#fee2e2",
                        color: "#991b1b",
                        padding: "15px",
                        borderRadius: "8px",
                        marginBottom: "20px"
                    }}>
                        {error}
                    </div>
                )}

                <h2>Open Positions</h2>

                {vacancies.length === 0 && (
                    <p>No active vacancies are available currently.</p>
                )}

                {vacancies.map((vacancy) => (
                    <section key={vacancy.id} style={{
                        background: "white",
                        padding: "22px",
                        borderRadius: "10px",
                        marginBottom: "18px",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
                    }}>
                        <h3 style={{ marginTop: 0 }}>
                            {vacancy.job_title}
                        </h3>

                        <p style={{ color: "#4b5563" }}>
                            {vacancy.job_description}
                        </p>

                        <p>
                            <strong>Location:</strong>{" "}
                            {vacancy.location || "Not specified"}
                        </p>

                        <p>
                            <strong>Employment:</strong>{" "}
                            {vacancy.employment_type}
                        </p>

                        <p>
                            <strong>Experience:</strong>{" "}
                            {vacancy.minimum_experience} years
                        </p>

                        <p>
                            <strong>Required Skills:</strong>{" "}
                            {vacancy.required_skills}
                        </p>

                        <button
                            style={buttonStyle}
                            onClick={() => {
                                setSelectedVacancy(vacancy);
                                setMessage("");
                                setError("");

                                setTimeout(()=>{
                                    formRef.current?.scrollIntoView({
                                        bahavior:"smooth",
                                        block:"start"
                                    });
                                },100 );
                            }}
                        >
                            Apply Now
                        </button>
                    </section>
                ))}

                {selectedVacancy && (
                    <section ref={formRef}
                    style={{
                        background: "white",
                        padding: "25px",
                        borderRadius: "10px",
                        marginTop: "30px",
                        marginBottom: "40px"
                    }}>
                        <h2>Apply for {selectedVacancy.job_title}</h2>
                        <p>Complete the form and upload your resume.</p>

                        <form onSubmit={submitApplication}>
                            <label style={labelStyle}>
                                Full Name *
                                <input
                                    style={inputStyle}
                                    name="full_name"
                                    value={form.full_name}
                                    onChange={updateField}
                                    required
                                />
                            </label>

                            <label style={labelStyle}>
                                Email *
                                <input
                                    style={inputStyle}
                                    type="email"
                                    name="email"
                                    value={form.email}
                                    onChange={updateField}
                                    required
                                />
                            </label>

                            <label style={labelStyle}>
                                Phone
                                <input
                                    style={inputStyle}
                                    name="phone"
                                    value={form.phone}
                                    onChange={updateField}
                                />
                            </label>

                            <label style={labelStyle}>
                                Location
                                <input
                                    style={inputStyle}
                                    name="location"
                                    value={form.location}
                                    onChange={updateField}
                                />
                            </label>

                            <label style={labelStyle}>
                                Current Job Title
                                <input
                                    style={inputStyle}
                                    name="current_job_title"
                                    value={form.current_job_title}
                                    onChange={updateField}
                                />
                            </label>

                            <label style={labelStyle}>
                                Total Experience (Years)
                                <input
                                    style={inputStyle}
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    name="total_experience"
                                    value={form.total_experience}
                                    onChange={updateField}
                                />
                            </label>

                            <label style={labelStyle}>
                                Skills
                                <textarea
                                    style={{
                                        ...inputStyle,
                                        minHeight: "75px"
                                    }}
                                    name="skills"
                                    value={form.skills}
                                    onChange={updateField}
                                />
                            </label>

                            <label style={labelStyle}>
                                Resume (PDF or DOCX, maximum 10 MB) *
                                <input
                                    style={inputStyle}
                                    type="file"
                                    accept=".pdf,.docx"
                                    onChange={(event) =>
                                        setResume(
                                            event.target.files[0] || null
                                        )
                                    }
                                    required
                                />
                            </label>

                            <button
                                type="submit"
                                style={buttonStyle}
                                disabled={submitting}
                            >
                                {submitting
                                    ? "Submitting..."
                                    : "Submit Application"}
                            </button>

                            <button
                                type="button"
                                onClick={() => setSelectedVacancy(null)}
                                style={{
                                    ...buttonStyle,
                                    background: "#6b7280",
                                    marginLeft: "10px"
                                }}
                            >
                                Cancel
                            </button>
                        </form>
                    </section>
                )}
            </main>
        </div>
    );
}