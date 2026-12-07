import { useEffect, useState } from "react";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Clock3,
  Eye,
  FilePlus2,
  Inbox,
  PauseCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import OwnerStatCard from "../../components/owner/OwnerStatCard.jsx";
import PropertyPerformanceCard from "../../components/owner/PropertyPerformanceCard.jsx";
import OwnerLayout from "../../layouts/OwnerLayout.jsx";
import { apiRequest } from "../../services/api.js";

const statisticCards = [
  { key: "totalProperties", label: "Total listings", icon: Building2 },
  { key: "activeProperties", label: "Active listings", note: "Approved and live", icon: CheckCircle2 },
  { key: "pendingProperties", label: "Pending review", icon: Clock3 },
  { key: "rejectedProperties", label: "Needs attention", icon: XCircle },
  { key: "inactiveProperties", label: "Inactive", icon: PauseCircle },
  { key: "soldProperties", label: "Sold", icon: CheckCircle2 },
  { key: "rentedProperties", label: "Rented", icon: RotateCcw },
  { key: "viewsLast30Days", label: "Views · 30 days", icon: Eye },
  { key: "newInquiries", label: "New inquiries", icon: Inbox },
];

export default function OwnerDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest("/api/owner/dashboard");
      setDashboard(response.dashboard);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <OwnerLayout
      title="Owner dashboard"
      description="A clear overview of your listings, performance and customer inquiries."
      actions={<Link className="button button-primary" to="/owner/properties/new"><FilePlus2 size={16} /> Add a property</Link>}
    >
      {error && <AuthError>{error}</AuthError>}
      {isLoading ? (
        <p className="owner-loading" role="status">Loading your business overview…</p>
      ) : dashboard ? (
        <>
          <div className="owner-stat-grid">
            {statisticCards.map(({ key, ...card }) => (
              <OwnerStatCard key={key} {...card} value={dashboard.statistics[key]} />
            ))}
          </div>
          <section className="owner-section">
            <div className="owner-section-heading">
              <div><p className="eyebrow">Recent additions</p><h2>Your latest listings</h2></div>
              <Link className="customer-text-link" to="/owner/properties">Manage all listings <Building2 size={14} /></Link>
            </div>
            {dashboard.recentProperties.length ? (
              <div className="owner-performance-grid">
                {dashboard.recentProperties.map((property) => (
                  <PropertyPerformanceCard key={property.id} property={property} />
                ))}
              </div>
            ) : (
              <div className="owner-empty-state">
                <h3>Your listings will appear here.</h3>
                <p>Create a listing to submit it for admin review. It will not be public until approved.</p>
                <Link className="button button-primary" to="/owner/properties/new"><FilePlus2 size={16} /> Add your first property</Link>
              </div>
            )}
          </section>
          <section className="owner-quick-actions" aria-label="Owner shortcuts">
            <Link to="/owner/analytics"><BarChart3 size={18} /> Review listing performance</Link>
            <Link to="/owner/inquiries"><Inbox size={18} /> Open customer inquiries <span>{dashboard.statistics.newInquiries}</span></Link>
          </section>
        </>
      ) : (
        <div className="owner-empty-state">
          <h2>Your dashboard is unavailable.</h2>
          <button className="button button-outline-dark" type="button" onClick={loadDashboard}>Try again</button>
        </div>
      )}
    </OwnerLayout>
  );
}
