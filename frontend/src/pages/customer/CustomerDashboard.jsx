import { useCallback, useEffect, useState } from "react";
import { Bookmark, Clock3, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import CustomerLayout from "../../layouts/CustomerLayout.jsx";
import CustomerStatCard from "../../components/customer/CustomerStatCard.jsx";
import PropertyCard from "../../components/PropertyCard.jsx";
import PropertyDetailsModal from "../../components/PropertyDetailsModal.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

export default function CustomerDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest("/api/customer/dashboard");
      setDashboard(response.dashboard);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <>
      <CustomerLayout
        eyebrow="Customer workspace"
        title={dashboard ? `Welcome back, ${dashboard.profile.fullName.split(" ")[0]}.` : "Your dashboard"}
        description="A clear view of your saved homes and recent discovery."
      >
        {error && <AuthError>{error}</AuthError>}
        {isLoading ? (
          <p className="customer-loading" role="status">Loading your dashboard…</p>
        ) : error ? (
          <div className="customer-empty-state">
            <h2>Your dashboard is temporarily unavailable.</h2>
            <button className="button button-outline-dark" type="button" onClick={loadDashboard}>Try again</button>
          </div>
        ) : dashboard && (
          <>
            <section className="customer-welcome-card">
              <div>
                <p className="eyebrow">Good to see you</p>
                <h2>{dashboard.profile.fullName}</h2>
                <p>Your property search, saved listings and account details are all in one place.</p>
                <div className="customer-welcome-meta">
                  <span>{dashboard.profile.email}</span>
                  <span>{dashboard.profile.phone || "No phone number added"}</span>
                </div>
              </div>
              <Link className="button button-gold" to="/customer/profile">Review your profile</Link>
            </section>

            <div className="customer-stat-grid">
              <CustomerStatCard label="Saved properties" value={dashboard.favoriteCount.toLocaleString("en-IN")} icon={Bookmark} detail="Approved and active listings" />
              <CustomerStatCard label="Account status" value={dashboard.profile.isActive ? "Active" : "Inactive"} icon={ShieldCheck} detail={dashboard.profile.isEmailVerified ? "Email verified" : "Email not verified"} />
            </div>

            <section className="customer-section">
              <div className="customer-section-heading">
                <div>
                  <p className="eyebrow">Your activity</p>
                  <h2>Recently viewed</h2>
                </div>
                <Link className="customer-text-link" to="/customer/recently-viewed">View history <Clock3 size={15} /></Link>
              </div>
              {dashboard.recentlyViewed.length ? (
                <div className="property-grid customer-property-grid">
                  {dashboard.recentlyViewed.map((property, index) => (
                    <PropertyCard key={property.id} property={property} index={index} onDetails={setSelectedProperty} />
                  ))}
                </div>
              ) : (
                <div className="customer-empty-state">
                  <h3>No recently viewed listings yet.</h3>
                  <p>Explore current listings and open a property to add it to your history.</p>
                  <Link className="button button-primary" to="/properties">Explore properties</Link>
                </div>
              )}
            </section>

            <section className="customer-shortcuts" aria-label="Customer shortcuts">
              <Link to="/customer/favorites"><Bookmark size={17} /> Browse saved properties</Link>
              <Link to="/customer/settings"><ShieldCheck size={17} /> Review account settings</Link>
            </section>
          </>
        )}
      </CustomerLayout>
      <PropertyDetailsModal property={selectedProperty} onClose={() => setSelectedProperty(null)} />
    </>
  );
}
