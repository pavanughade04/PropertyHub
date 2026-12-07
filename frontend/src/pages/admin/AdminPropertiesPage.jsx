import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

export default function AdminPropertiesPage() {
  const location = useLocation();
  const [properties,setProperties]=useState([]),[pagination,setPagination]=useState(null);
  const [q,setQ]=useState(""),[status,setStatus]=useState(location.pathname.endsWith("/pending")?"pending":""),[page,setPage]=useState(1);
  const [loading,setLoading]=useState(true),[error,setError]=useState("");
  const load=useCallback(async()=>{setLoading(true);setError("");try{const p=new URLSearchParams({page:String(page),limit:"12"});if(q)p.set("q",q);if(status)p.set("status",status);const r=await apiRequest(`/api/admin/properties?${p}`);setProperties(r.properties);setPagination(r.pagination);}catch(e){setError(e.message);}finally{setLoading(false);}},[page,q,status]);
  useEffect(()=>{load();},[load]);
  return <AdminLayout title="Property moderation" description="Review and manage every listing while preserving the existing approval workflow.">
    {error&&<AuthError>{error}</AuthError>}
    <div className="admin-toolbar"><input aria-label="Search properties" value={q} onChange={(e)=>{setQ(e.target.value);setPage(1);}} placeholder="Search title, city or owner"/>
      <select aria-label="Property status" value={status} onChange={(e)=>{setStatus(e.target.value);setPage(1);}}>
        <option value="">All statuses</option>{["pending","approved","active","inactive","rejected","sold","rented"].map(s=><option key={s} value={s}>{s}</option>)}
      </select>{pagination&&<span>{pagination.total} listings</span>}
    </div>
    {loading?<p className="admin-loading">Loading properties…</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Property</th><th>Owner</th><th>Status</th><th>Location</th><th>Submitted</th><th></th></tr></thead><tbody>{properties.map(p=><tr key={p.id}>
      <td><strong>{p.title}</strong><span>{p.property_purpose} · {p.property_type}</span></td><td>{p.owner_name}</td><td><span className={`admin-status ${p.property_status}`}>{p.property_status}</span></td><td>{p.city}, {p.state}</td><td>{new Date(p.created_at).toLocaleDateString("en-IN")}</td><td><Link className="admin-action-button" to={`/admin/properties/${p.id}`}>Review</Link></td>
    </tr>)}</tbody></table></div>}
  </AdminLayout>;
}
