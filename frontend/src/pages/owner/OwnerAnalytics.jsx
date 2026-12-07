import { useEffect, useState } from "react";
import { Eye, TrendingUp } from "lucide-react";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import OwnerStatCard from "../../components/owner/OwnerStatCard.jsx";
import PropertyPerformanceCard from "../../components/owner/PropertyPerformanceCard.jsx";
import OwnerLayout from "../../layouts/OwnerLayout.jsx";
import { apiRequest } from "../../services/api.js";

function formatDay(value) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function OwnerAnalytics() {
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAnalytics() {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest("/api/owner/analytics");
      setAnalytics(response.analytics);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  return (
    <OwnerLayout title="Listing performance" description="Review qualified property views across your approved and active listings.">
      {error && <AuthError>{error}</AuthError>}
      {isLoading ? (
        <p className="owner-loading" role="status">Loading performance data…</p>
      ) : analytics ? (
        <>
          <div className="owner-stat-grid owner-analytics-summary">
            <OwnerStatCard icon={Eye} label="All-time views" value={analytics.totalViews} note="Qualified listing views" />
            <OwnerStatCard icon={TrendingUp} label="Views · 30 days" value={analytics.viewsLast30Days} note="Across all your listings" />
          </div>
          <section className="owner-panel owner-trend-panel">
            <div className="owner-section-heading">
              <div><p className="eyebrow">Recent activity</p><h2>Views over the last 30 days</h2></div>
            </div>
            {analytics.viewsByDay.some((item) => item.views > 0) ? (
              <div className="owner-chart" role="img" aria-label="Daily property views over the last 30 days">
                {analytics.viewsByDay.map((item) => {
                  const peak = Math.max(...analytics.viewsByDay.map((day) => day.views), 1);
                  return (
                    <div className="owner-chart-column" key={item.date} title={`${formatDay(item.date)}: ${item.views} views`}>
                      <span>{item.views || ""}</span>
                      <div className="owner-chart-track">
                        <div className="owner-chart-bar" style={{ height: `${Math.max(item.views / peak * 100, item.views ? 8 : 0)}%` }} />
                      </div>
                      <small>{formatDay(item.date)}</small>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="owner-chart-empty">No qualified views were recorded in the last 30 days.</p>
            )}
          </section>
          <section className="owner-section">
            <div className="owner-section-heading">
              <div><p className="eyebrow">By listing</p><h2>Most viewed properties</h2></div>
            </div>
            {analytics.properties.some((property) => property.totalViews > 0) ? (
              <div className="owner-performance-grid">
                {analytics.properties.filter((property) => property.totalViews > 0).map((property) => (
                  <PropertyPerformanceCard key={property.id} property={property} views={property.totalViews} />
                ))}
              </div>
            ) : (
              <div className="owner-empty-state"><h3>No views recorded yet.</h3><p>Views will appear after people open an approved or active listing.</p></div>
            )}
          </section>
          <p className="owner-analytics-note">A view is counted once per browser session for a property in a rolling 30-minute window. Your own views are excluded. Customer identities are not shown; recent customer activity is not used as analytics.</p>
        </>
      ) : (
        <div className="owner-empty-state"><h2>Performance data is unavailable.</h2><button className="button button-outline-dark" type="button" onClick={loadAnalytics}>Try again</button></div>
      )}
    </OwnerLayout>
  );
}
