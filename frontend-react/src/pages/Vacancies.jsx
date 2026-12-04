import { useEffect, useState } from "react";
import api from "../api/axios";

const inputStyle = {
    display: "block",
    width: "100%",
    padding: "12px",
    marginBottom: "14px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    fontSize: "14px"
};

export default function Vacancies() {
    const [vacancies, setVacancies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [saving, setSaving] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [formData, setFormData] = useState({
        job_title: "",
        job_description: "",
        required_skills: "",
        minimum_experience: 0,
        employment_type: "Full-time",
        location: ""
    });
    
async function handleCreateVacancy(event) {
    event.preventDefault();

    setSaving(true);
    setError("");

    try {
        if (editingId) {
            await api.put(`/api/vacancies/${editingId}`, {
                ...formData,
                minimum_experience: Number(formData.minimum_experience)
            });

            alert("Vacancy updated successfully!");
        } else {
            await api.post("/api/vacancies/", {
                ...formData,
                minimum_experience: Number(formData.minimum_experience)
            });

            alert("Vacancy created successfully!");
        }

        const response = await api.get("/api/vacancies/");
        setVacancies(response.data);

        setFormData({
            job_title: "",
            job_description: "",
            required_skills: "",
            minimum_experience: 0,
            employment_type: "Full-time",
            location: ""
        });

        setEditingId(null);
        setShowForm(false);

    } catch (err) {
        setError(
            err.response?.data?.detail ||
            "Unable to save vacancy."
        );
    } finally {
        setSaving(false);
    }
}

function handleEditVacancy(vacancy) {
    setEditingId(vacancy.id);

    setFormData({
        job_title: vacancy.job_title,
        job_description: vacancy.job_description,
        required_skills: vacancy.required_skills,
        minimum_experience: vacancy.minimum_experience,
        employment_type: vacancy.employment_type,
        location: vacancy.location
    });

    setShowForm(true);
}

async function handleDeleteVacancy(vacancyId) {
    const confirmed = window.confirm(
        "Are you sure you want to delete this vacancy?"
    );

    if (!confirmed) return;

    try {
        await api.delete(`/api/vacancies/${vacancyId}`);

        setVacancies((previousVacancies) =>
            previousVacancies.filter(
                (vacancy) => vacancy.id !== vacancyId
            )
        );

        alert("Vacancy deleted successfully!");
    } catch (err) {
        alert(
            err.response?.data?.detail ||
            "Unable to delete vacancy."
        );
    }
}

useEffect(() => {
    async function loadVacancies() {
        try {
            const response = await api.get("/api/vacancies/");
            setVacancies(response.data);
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to load vacancies."
            );
        } finally {
            setLoading(false);
        }
    }

    loadVacancies();
}, []);

    return (
        <div style={{ padding: "30px" }}>
            <h1>Vacancy Management</h1>
            <p>View and manage your workspace vacancies.</p>

            <div style={{ marginTop: "20px", marginBottom: "20px" }}>
    <button
        onClick={() => setShowForm(!showForm)}
        style={{
            background: "#1e3a8a",
            color: "white",
            padding: "12px 20px",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer"
        }}
    >
        {showForm ? "Cancel" : "+ Create Vacancy"}
    </button>
</div>

{showForm && (
    <form
        onSubmit={handleCreateVacancy}
        style={{
            background: "#f8fafc",
            padding: "24px",
            borderRadius: "10px",
            marginBottom: "25px",
            maxWidth: "700px"
        }}
    >
        <h2>{editingId ? "Edit Vacancy" : "Create New Vacancy"}</h2>

        <input
            required
            placeholder="Job Title"
            value={formData.job_title}
            onChange={(e) =>
                setFormData({ ...formData, job_title: e.target.value })
            }
            style={inputStyle}
        />

        <textarea
            required
            placeholder="Job Description"
            value={formData.job_description}
            onChange={(e) =>
                setFormData({ ...formData, job_description: e.target.value })
            }
            style={{ ...inputStyle, minHeight: "100px" }}
        />

        <input
            required
            placeholder="Required Skills (e.g. Python, SQL, FastAPI)"
            value={formData.required_skills}
            onChange={(e) =>
                setFormData({ ...formData, required_skills: e.target.value })
            }
            style={inputStyle}
        />

        <input
            required
            type="number"
            min="0"
            placeholder="Minimum Experience (years)"
            value={formData.minimum_experience}
            onChange={(e) =>
                setFormData({
                    ...formData,
                    minimum_experience: e.target.value
                })
            }
            style={inputStyle}
        />

        <select
            value={formData.employment_type}
            onChange={(e) =>
                setFormData({ ...formData, employment_type: e.target.value })
            }
            style={inputStyle}
        >
            <option>Full-time</option>
            <option>Part-time</option>
            <option>Internship</option>
            <option>Contract</option>
        </select>

        <input
            required
            placeholder="Location"
            value={formData.location}
            onChange={(e) =>
                setFormData({ ...formData, location: e.target.value })
            }
            style={inputStyle}
        />

        <button
            type="submit"
            disabled={saving}
            style={{
                background: "#15803d",
                color: "white",
                padding: "12px 20px",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer"
            }}
        >
            {saving ? "Saving..." : editingId ? "Update Vacancy" : "Save Vacancy"}
        </button>
    </form>
)}

            {loading && <p>Loading vacancies...</p>}
            {error && <p style={{ color: "red" }}>{error}</p>}

            {!loading && !error && (
                <>
                    <h3>Total Vacancies: {vacancies.length}</h3>

                    <div style={{ overflowX: "auto" }}>
                        <table
                            style={{
                                width: "100%",
                                borderCollapse: "collapse",
                                marginTop: "20px"
                            }}
                        >
                            <thead>
                                <tr>
                                    {["Job Title", "Location", "Employment Type",
                                      "Experience", "Status", "Action"].map((heading) => (
                                        <th
                                            key={heading}
                                            style={{
                                                padding: "14px",
                                                textAlign: "left",
                                                borderBottom: "1px solid #ddd"
                                            }}
                                        >
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody>
                                {vacancies.map((vacancy) => (
                                    <tr key={vacancy.id}>
                                        <td style={{ padding: "14px" }}>
                                            {vacancy.job_title}
                                        </td>
                                        <td style={{ padding: "14px" }}>
                                            {vacancy.location}
                                        </td>
                                        <td style={{ padding: "14px" }}>
                                            {vacancy.employment_type}
                                        </td>
                                        <td style={{ padding: "14px" }}>
                                            {vacancy.minimum_experience} years
                                        </td>
                                        <td style={{ padding: "14px" }}>
                                            {vacancy.status}
                                        </td>
                                        <td style={{ padding: "14px" }}>
<button
    onClick={() => handleEditVacancy(vacancy)}
    style={{
        backgroundColor: "#2563eb",
        color: "white",
        margin:"2px",
        padding: "8px 14px",
        border: "none",
        borderRadius: "5px",
        cursor: "pointer",
        marginRight: "8px"
    }}
>
    Edit
</button>

<button
    onClick={() => handleDeleteVacancy(vacancy.id)}
    style={{
        backgroundColor: "#dc2626",
        color: "white",
        padding: "8px 14px",
        border: "none",
        borderRadius: "5px",
        cursor: "pointer"
    }}
>
    Delete
</button>

                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}