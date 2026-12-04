
import { useEffect, useState } from "react";
import {
    Search,
    RefreshCw,
    ScanSearch,
    CheckCircle,
    XCircle,
    Users,
    AlertTriangle
} from "lucide-react";
import api from "../api/axios";
import "./DuplicateDetection.css";

function DuplicateDetection() {
    const [reviews, setReviews] = useState([]);
    const [candidates, setCandidates] = useState([]);
    const [reviewStatus, setReviewStatus] = useState("pending");
    const [searchTerm, setSearchTerm] = useState("");
    const [loading, setLoading] = useState(true);
    const [scanningId, setScanningId] = useState(null);
    const [error, setError] = useState("");

    const loadData = async () => {
        setLoading(true);
        setError("");

        try {
            const [reviewResponse, applicantResponse] = await Promise.all([
                api.get("/api/applicants/duplicate-reviews", {
                    params: { review_status: reviewStatus }
                }),
                api.get("/api/applicants/")
            ]);

            setReviews(reviewResponse.data);

            const uniqueCandidates = [
                ...new Map(
                    applicantResponse.data.map((item) => [
                        item.candidate_id,
                        {
                            candidate_id: item.candidate_id,
                            candidate_name: item.candidate_name,
                            email: item.email
                        }
                    ])
                ).values()
            ];

            setCandidates(uniqueCandidates);
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to load duplicate detection data."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [reviewStatus]);

    const scanCandidate = async (candidateId) => {
        setScanningId(candidateId);
        setError("");

        try {
            const response = await api.post(
                `/api/applicants/${candidateId}/check-duplicates`
            );

            await loadData();

            if (response.data.duplicates_found === 0) {
                alert("No possible duplicates found for this candidate.");
            } else {
                alert(
                    `${response.data.duplicates_found} possible duplicate(s) found.`
                );
            }
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Duplicate detection failed."
            );
        } finally {
            setScanningId(null);
        }
    };

    const updateReview = async (reviewId, decision) => {
        const action = decision === "confirmed_duplicate"
            ? "confirm this duplicate"
            : "mark this as not a duplicate";

        if (!window.confirm(`Are you sure you want to ${action}?`)) {
            return;
        }

        try {
            await api.put(
                `/api/applicants/duplicate-reviews/${reviewId}`,
                { decision }
            );

            await loadData();
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to update duplicate review."
            );
        }
    };

    const filteredReviews = reviews.filter((review) => {
        const search = searchTerm.toLowerCase();

        return (
            review.candidate_name?.toLowerCase().includes(search) ||
            review.possible_duplicate_name?.toLowerCase().includes(search) ||
            review.candidate_email?.toLowerCase().includes(search) ||
            review.possible_duplicate_email?.toLowerCase().includes(search)
        );
    });

    const pendingCount = reviews.filter(
        (review) => review.review_status === "pending"
    ).length;

    return (
        <div className="duplicate-page">
            <div className="duplicate-header">
                <div>
                    <h1>Duplicate Detection</h1>
                    <p>
                        Identify matching candidates and manage HR duplicate reviews.
                    </p>
                </div>

                <button
                    className="duplicate-refresh"
                    onClick={loadData}
                    disabled={loading}
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="duplicate-error">
                    <AlertTriangle size={18} />
                    {error}
                </div>
            )}

            <div className="duplicate-stats">
                <div className="duplicate-stat-card">
                    <div className="duplicate-stat-icon">
                        <Users size={22} />
                    </div>
                    <div>
                        <span>Workspace Candidates</span>
                        <h2>{candidates.length}</h2>
                    </div>
                </div>

                <div className="duplicate-stat-card">
                    <div className="duplicate-stat-icon warning">
                        <AlertTriangle size={22} />
                    </div>
                    <div>
                        <span>Pending Reviews</span>
                        <h2>{reviewStatus === "pending" ? pendingCount : "—"}</h2>
                    </div>
                </div>

                <div className="duplicate-stat-card">
                    <div className="duplicate-stat-icon success">
                        <CheckCircle size={22} />
                    </div>
                    <div>
                        <span>Displayed Reviews</span>
                        <h2>{reviews.length}</h2>
                    </div>
                </div>
            </div>

            <section className="duplicate-scan-section">
                <div className="duplicate-section-heading">
                    <div>
                        <h2>Scan Candidates</h2>
                        <p>
                            Run duplicate detection against other candidates in your workspace.
                        </p>
                    </div>
                    <ScanSearch size={24} />
                </div>

                <div className="duplicate-candidate-list">
                    {candidates.length === 0 ? (
                        <p className="duplicate-empty">
                            No candidates are available to scan.
                        </p>
                    ) : (
                        candidates.map((candidate) => (
                            <div
                                className="duplicate-candidate-row"
                                key={candidate.candidate_id}
                            >
                                <div>
                                    <strong>{candidate.candidate_name}</strong>
                                    <span>{candidate.email || "No email provided"}</span>
                                </div>

                                <button
                                    className="duplicate-scan-button"
                                    onClick={() => scanCandidate(candidate.candidate_id)}
                                    disabled={scanningId !== null}
                                >
                                    <ScanSearch size={16} />
                                    {scanningId === candidate.candidate_id
                                        ? "Scanning..."
                                        : "Check Duplicates"}
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </section>

            <section className="duplicate-review-section">
                <div className="duplicate-section-heading">
                    <div>
                        <h2>Duplicate Review Queue</h2>
                        <p>Review potential matches and record your decision.</p>
                    </div>
                </div>

                <div className="duplicate-toolbar">
                    <div className="duplicate-search">
                        <Search size={18} />
                        <input
                            type="text"
                            placeholder="Search candidate name or email..."
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                        />
                    </div>

                    <select
                        value={reviewStatus}
                        onChange={(event) => setReviewStatus(event.target.value)}
                    >
                        <option value="pending">Pending Reviews</option>
                        <option value="confirmed_duplicate">Confirmed Duplicates</option>
                        <option value="not_duplicate">Not Duplicates</option>
                        <option value="all">All Reviews</option>
                    </select>
                </div>

                {loading ? (
                    <p className="duplicate-empty">Loading duplicate reviews...</p>
                ) : filteredReviews.length === 0 ? (
                    <div className="duplicate-empty">
                        <ScanSearch size={32} />
                        <strong>No duplicate reviews found</strong>
                        <span>Run a candidate scan to identify possible matches.</span>
                    </div>
                ) : (
                    <div className="duplicate-table-wrapper">
                        <table className="duplicate-table">
                            <thead>
                                <tr>
                                    <th>Candidate</th>
                                    <th>Possible Duplicate</th>
                                    <th>Similarity</th>
                                    <th>Match Reasons</th>
                                    <th>Status</th>
                                    <th>HR Decision</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredReviews.map((review) => (
                                    <tr key={review.review_id}>
                                        <td>
                                            <strong>{review.candidate_name}</strong>
                                            <span>{review.candidate_email}</span>
                                        </td>
                                        <td>
                                            <strong>{review.possible_duplicate_name}</strong>
                                            <span>{review.possible_duplicate_email}</span>
                                        </td>
                                        <td>
                                            <strong>
                                                {Math.round(
                                                    (review.similarity_score || 0) * 100
                                                )}%
                                            </strong>
                                        </td>
                                        <td>
                                            {(review.match_reasons || []).join(", ")}
                                        </td>
                                        <td>
                                            <span className={`duplicate-status ${review.review_status}`}>
                                                {review.review_status.replaceAll("_", " ")}
                                            </span>
                                        </td>
                                        <td>
                                            {review.review_status === "pending" ? (
                                                <div className="duplicate-actions">
                                                    <button
                                                        className="duplicate-confirm"
                                                        onClick={() => updateReview(
                                                            review.review_id,
                                                            "confirmed_duplicate"
                                                        )}
                                                        title="Confirm duplicate"
                                                    >
                                                        <CheckCircle size={17} />
                                                    </button>
                                                    <button
                                                        className="duplicate-dismiss"
                                                        onClick={() => updateReview(
                                                            review.review_id,
                                                            "not_duplicate"
                                                        )}
                                                        title="Not a duplicate"
                                                    >
                                                        <XCircle size={17} />
                                                    </button>
                                                </div>
                                            ) : (
                                                <span className="duplicate-reviewed">
                                                    {review.reviewed_by
                                                        ? `Reviewed by #${review.reviewed_by}`
                                                        : "Reviewed"}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}

export default DuplicateDetection;
