import { useEffect,useState } from "react";
import { useParams,Link } from "react-router-dom";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

export default function AdminInquiryDetailsPage(){
 const {id}=useParams(),[inquiry,setInquiry]=useState(null),[error,setError]=useState("");
 useEffect(()=>{apiRequest(`/api/admin/inquiries/${id}`).then(r=>setInquiry(r.inquiry)).catch(e=>setError(e.message));},[id]);
 return <AdminLayout title="Inquiry details" description="Administrative inquiry record; viewing does not change its status." actions={<Link className="button button-outline-dark" to="/admin/inquiries">Back to inquiries</Link>}>
 {error&&<AuthError>{error}</AuthError>} {inquiry&&<div className="admin-detail-grid"><section className="admin-panel"><p className="eyebrow">Inquiry</p><h2>{inquiry.propertyTitle}</h2><p>{inquiry.message}</p><span className={`admin-status ${inquiry.status}`}>{inquiry.status}</span></section><section className="admin-panel"><h2>Customer</h2><p><strong>{inquiry.customerName}</strong></p><p>{inquiry.customerEmail}</p>{inquiry.customerPhone&&<p>{inquiry.customerPhone}</p>}</section><section className="admin-panel"><h2>Owner</h2><p><strong>{inquiry.owner.fullName}</strong></p><p>{inquiry.owner.email}</p><Link className="admin-action-button" to={`/admin/properties/${inquiry.propertyId}`}>View property</Link></section></div>}
 </AdminLayout>;
}
