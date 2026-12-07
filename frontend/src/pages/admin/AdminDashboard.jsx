import { useEffect, useState } from "react";
import { Building2, Inbox, ShieldCheck, Users } from "lucide-react";
import { Link } from "react-router-dom";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

const cards = [
  ["totalUsers", "Registered users", Users],
  ["totalOwners", "Owners", ShieldCheck],
  ["totalCustomers", "Customers", Users],
  ["totalProperties", "Properties", Building2],
  ["pendingProperties", "Pending review", Building2],
  ["approvedProperties", "Approved / active", Building2],
  ["totalInquiries", "Inquiries", Inbox],
  ["newInquiries", "New inquiries", Inbox],
  ["totalViews", "Tracked views", Building2],
];

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    apiRequest("/api/admin/dashboard").then((r) => setDashboard(r.dashboard)).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []);
  return (
    <AdminLayout title="Platform dashboard" description="Live operational overview of users, listings and customer activity.">
      {error && <AuthError>{error}</AuthError>}
      {loading ? <p className="admin-loading">Loading platform overview…</p> : dashboard && (
        <>
          <div className="admin-stat-grid">
            {cards.map(([key, label, Icon]) => (
              <article className="admin-stat-card" key={key}>
                <span className="admin-stat-icon"><Icon size={18} /></span>
                <div><p>{label}</p><strong>{dashboard.statistics[key].toLocaleString("en-IN")}</strong></div>
              </article>
            ))}
          </div>
          <div className="admin-dashboard-grid">
            <section className="admin-panel">
              <h2>Recently registered users</h2>
              {dashboard.recentUsers.length ? dashboard.recentUsers.map((user) => (
                <div className="admin-list-row" key={user.id}><div><strong>{user.fullName}</strong><span>{user.role} · {user.email}</span></div></div>
              )) : <p className="admin-muted">No registered users.</p>}
            </section>
            <section className="admin-panel">
              <h2>Recent submissions</h2>
              {dashboard.recentProperties.map((property) => (
                <Link className="admin-list-row" key={property.id} to={`/admin/properties/${property.id}`}><div><strong>{property.title}</strong><span>{property.propertyStatus} · {property.ownerName}</span></div></Link>
              ))}
            </section>
            <section className="admin-panel">
              <h2>Latest inquiries</h2>
              {dashboard.latestInquiries.map((inquiry) => (
                <Link className="admin-list-row" key={inquiry.id} to={`/admin/inquiries/${inquiry.id}`}><div><strong>{inquiry.customerName}</strong><span>{inquiry.propertyTitle} · {inquiry.status}</span></div></Link>
              ))}
            </section>
            <section className="admin-panel">
              <h2>Recent admin activity</h2>
              {dashboard.recentActivities.length ? dashboard.recentActivities.map((item) => (
                <div className="admin-list-row" key={item.id}><div><strong>{item.actionType}</strong><span>{item.adminName} · {new Date(item.createdAt).toLocaleString("en-IN")}</span></div></div>
              )) : <p className="admin-muted">No audit activity yet.</p>}
            </section>
          </div>
          <div className="admin-dashboard-grid">
            <section className="admin-panel"><h2>User role distribution</h2>{dashboard.userRoleDistribution.map((item) => <div className="admin-bar-row" key={item.role}><span>{item.role}</span><strong>{item.count}</strong></div>)}</section>
            <section className="admin-panel"><h2>Property status distribution</h2>{dashboard.propertyStatusDistribution.map((item) => <div className="admin-bar-row" key={item.status}><span>{item.status}</span><strong>{item.count}</strong></div>)}</section>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
