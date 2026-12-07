import { useCallback,useEffect,useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

export default function AdminInquiriesPage(){
 const [rows,setRows]=useState([]),[q,setQ]=useState(""),[status,setStatus]=useState(""),[page,setPage]=useState(1),[pagination,setPagination]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const load=useCallback(async()=>{setLoading(true);setError("");try{const p=new URLSearchParams({page:String(page),limit:"12"});if(q)p.set("q",q);if(status)p.set("status",status);const r=await apiRequest(`/api/admin/inquiries?${p}`);setRows(r.inquiries);setPagination(r.pagination);}catch(e){setError(e.message);}finally{setLoading(false);}},[page,q,status]);
 useEffect(()=>{load();},[load]);
 return <AdminLayout title="Inquiry oversight" description="Monitor property inquiries and their associated customers and owners.">
 {error&&<AuthError>{error}</AuthError>}
 <div className="admin-toolbar"><input aria-label="Search inquiries" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}} placeholder="Search property or people"/>
 <select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select>{pagination&&<span>{pagination.total} inquiries</span>}</div>
 {loading?<p className="admin-loading">Loading inquiries…</p>:<div className="admin-inquiry-grid">{rows.map(i=><Link key={i.id} className="admin-inquiry-card" to={`/admin/inquiries/${i.id}`}><div><span className={`admin-status ${i.status}`}>{i.status}</span><h2>{i.propertyTitle}</h2><p>{i.customerName}</p><p>{i.owner.fullName}</p></div><strong>{new Date(i.createdAt).toLocaleDateString("en-IN")}</strong></Link>)}</div>}
 </AdminLayout>;
}
