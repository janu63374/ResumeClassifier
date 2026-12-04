
import { useEffect, useState } from "react";
import {
    RefreshCw,
    Link2,
    Mail,
    Globe,
    BriefcaseBusiness,
    CheckCircle,
    Clock,
    XCircle,
    AlertTriangle,
    Unplug
} from "lucide-react";
import api from "../api/axios";
import "./PortalIntegrations.css";

const portalIcons = {
    LinkedIn: BriefcaseBusiness,
    Naukri: BriefcaseBusiness,
    Indeed: Globe,
    "Company Career Website": Globe,
    "Email Applications": Mail
};

function PortalIntegrations() {
    const [portals, setPortals] = useState([]);
    const [connections, setConnections] = useState([]);
    const [accountIds, setAccountIds] = useState({});
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const loadData = async () => {
        setLoading(true);
        setError("");

        try {
            const [portalResponse, connectionResponse] = await Promise.all([
                api.get("/api/portals/supported"),
                api.get("/api/portals/")
            ]);

            setPortals(portalResponse.data);
            setConnections(connectionResponse.data);
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to load portal integration details."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const getConnection = (portalName) =>
        connections.find((item) => item.portal_name === portalName);

    const createConnection = async (portalName) => {
        setProcessingId(portalName);
        setError("");
        setMessage("");

        try {
            const externalAccountId = accountIds[portalName]?.trim();

            await api.post("/api/portals/", {
                portal_name: portalName,
                external_account_id: externalAccountId || null
            });

            setMessage(`${portalName} connection record created successfully.`);
            await loadData();
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                `Unable to create ${portalName} connection record.`
            );
        } finally {
            setProcessingId(null);
        }
    };

    const reconnectPortal = async (connectionId, portalName) => {
        setProcessingId(connectionId);
        setError("");
        setMessage("");

        try {
            await api.put(`/api/portals/${connectionId}/status`, {
                connection_status: "pending"
            });

            setMessage(`${portalName} status changed to pending.`);
            await loadData();
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to update portal status."
            );
        } finally {
            setProcessingId(null);
        }
    };

    const disconnectPortal = async (connectionId, portalName) => {
        if (!window.confirm(`Disconnect ${portalName}?`)) return;

        setProcessingId(connectionId);
        setError("");
        setMessage("");

        try {
            await api.delete(`/api/portals/${connectionId}`);

            setMessage(`${portalName} has been marked as disconnected.`);
            await loadData();
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to disconnect this portal."
            );
        } finally {
            setProcessingId(null);
        }
    };

    const statusIcon = (status) => {
        if (status === "connected") return <CheckCircle size={16} />;
        if (status === "pending") return <Clock size={16} />;
        if (status === "error") return <AlertTriangle size={16} />;
        return <XCircle size={16} />;
    };

    const connectedCount = connections.filter(
        (item) => item.connection_status === "connected"
    ).length;

    const pendingCount = connections.filter(
        (item) => item.connection_status === "pending"
    ).length;

    const configuredCount = connections.length;

    return (
        <div className="portal-page">
            <div className="portal-header">
                <div>
                    <h1>Portal Integrations</h1>
                    <p>
                        Manage recruitment portal connection records
                        from your NOVA workspace.
                    </p>
                </div>

                <button
                    className="portal-refresh"
                    onClick={loadData}
                    disabled={loading}
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="portal-alert error">
                    <AlertTriangle size={18} />
                    {error}
                </div>
            )}

            {message && (
                <div className="portal-alert success">
                    <CheckCircle size={18} />
                    {message}
                </div>
            )}

            <div className="portal-notice">
                <AlertTriangle size={19} />
                <div>
                    <strong>Integration access notice</strong>
                    <p>
                        These controls manage connection records and statuses.
                        Live portal authentication and applicant synchronization
                        require approved API access, credentials and integration setup.
                        A status change alone does not establish a live connection.
                    </p>
                </div>
            </div>

            <div className="portal-stats">
                <div className="portal-stat-card">
                    <span>Supported Portals</span>
                    <h2>{portals.length}</h2>
                </div>

                <div className="portal-stat-card">
                    <span>Connection Records</span>
                    <h2>{configuredCount}</h2>
                </div>

                <div className="portal-stat-card">
                    <span>Pending Connections</span>
                    <h2>{pendingCount}</h2>
                </div>

                <div className="portal-stat-card">
                    <span>Marked Connected</span>
                    <h2>{connectedCount}</h2>
                </div>
            </div>

            <section className="portal-section">
                <div className="portal-section-heading">
                    <div>
                        <h2>Available Integrations</h2>
                        <p>
                            Create and manage connection records for supported sources.
                        </p>
                    </div>
                    <Link2 size={23} />
                </div>

                {loading ? (
                    <div className="portal-empty">Loading integrations...</div>
                ) : (
                    <div className="portal-grid">
                        {portals.map((portal) => {
                            const Icon =
                                portalIcons[portal.portal_name] || Globe;

                            const connection = getConnection(portal.portal_name);
                            const status = connection
                                ? connection.connection_status
                                : "not_configured";

                            return (
                                <div className="portal-card" key={portal.portal_name}>
                                    <div className="portal-card-top">
                                        <div className="portal-icon">
                                            <Icon size={25} />
                                        </div>

                                        <span className={`portal-status ${status}`}>
                                            {statusIcon(status)}
                                            {status.replaceAll("_", " ")}
                                        </span>
                                    </div>

                                    <h3>{portal.portal_name}</h3>

                                    <p className="portal-type">
                                        Integration type: {portal.integration_type.replaceAll("_", " ")}
                                    </p>

                                    {connection?.external_account_id && (
                                        <p className="portal-account">
                                            Account: {connection.external_account_id}
                                        </p>
                                    )}

                                    {!connection ? (
                                        <div className="portal-card-actions">
                                            <input
                                                type="text"
                                                placeholder="External account ID (optional)"
                                                value={accountIds[portal.portal_name] || ""}
                                                onChange={(event) =>
                                                    setAccountIds((previous) => ({
                                                        ...previous,
                                                        [portal.portal_name]: event.target.value
                                                    }))
                                                }
                                            />

                                            <button
                                                className="portal-connect-button"
                                                onClick={() => createConnection(portal.portal_name)}
                                                disabled={processingId !== null}
                                            >
                                                {processingId === portal.portal_name
                                                    ? "Creating..."
                                                    : "Create Connection Record"}
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="portal-card-actions">
                                            {connection.connection_status === "disconnected" && (
                                                <button
                                                    className="portal-connect-button"
                                                    onClick={() =>
                                                        reconnectPortal(
                                                            connection.id,
                                                            portal.portal_name
                                                        )
                                                    }
                                                    disabled={processingId !== null}
                                                >
                                                    {processingId === connection.id
                                                        ? "Updating..."
                                                        : "Reopen as Pending"}
                                                </button>
                                            )}

                                            {connection.connection_status !== "disconnected" && (
                                                <button
                                                    className="portal-disconnect-button"
                                                    onClick={() =>
                                                        disconnectPortal(
                                                            connection.id,
                                                            portal.portal_name
                                                        )
                                                    }
                                                    disabled={processingId !== null}
                                                >
                                                    <Unplug size={16} />
                                                    {processingId === connection.id
                                                        ? "Processing..."
                                                        : "Disconnect"}
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}

export default PortalIntegrations;
