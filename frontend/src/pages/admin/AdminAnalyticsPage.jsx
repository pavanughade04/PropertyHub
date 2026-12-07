import { useEffect,useState } from "react";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

export default function AdminAnalyticsPage(){
 const [data,setData]=useState(null),[error,setError]=useState("");
 useEffect(()=>{apiRequest("/api/admin/analytics?days=30").then(r=>setData(r.analytics)).catch(e=>setError(e.message));},[]);
 return <AdminLayout title="Platform analytics" description="Real database trends and listing activity for the selected period.">
 {error&&<AuthError>{error}</AuthError>}{data&&<>
 <p className="admin-notice">{data.trackingNotice}</p>
 <div className="admin-dashboard-grid">
 <section className="admin-panel"><h2>User registrations</h2>{data.registrationTrends.map(r=><div className="admin-bar-row" key={r.date}><span>{r.date}</span><strong>{r.count}</strong></div>)}</section>
 <section className="admin-panel"><h2>Property listings</h2>{data.listingTrends.map(r=><div className="admin-bar-row" key={r.date}><span>{r.date}</span><strong>{r.count}</strong></div>)}</section>
 <section className="admin-panel"><h2>Inquiries</h2>{data.inquiryTrends.map(r=><div className="admin-bar-row" key={r.date}><span>{r.date}</span><strong>{r.count}</strong></div>)}</section>
 <section className="admin-panel"><h2>Tracked views</h2>{data.viewTrends.map(r=><div className="admin-bar-row" key={r.date}><span>{r.date}</span><strong>{r.count}</strong></div>)}</section>
 </div>
 <div className="admin-dashboard-grid"><section className="admin-panel"><h2>Top viewed properties</h2>{data.topViewedProperties.map(p=><div className="admin-bar-row" key={p.id}><span>{p.title}</span><strong>{p.totalViews}</strong></div>)}</section><section className="admin-panel"><h2>Most active owners</h2>{data.activeOwners.map(o=><div className="admin-bar-row" key={o.id}><span>{o.fullName}</span><strong>{o.listingCount}</strong></div>)}</section></div>
 </>}
 </AdminLayout>;
}
