import {useEffect,useState} from "react";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import {AuthError} from "../../components/auth/AuthMessage.jsx";
import {apiRequest} from "../../services/api.js";

export default function AdminProfilePage(){
 const[profile,setProfile]=useState(null),[fullName,setFullName]=useState(""),[phone,setPhone]=useState(""),[error,setError]=useState(""),[message,setMessage]=useState("");
 useEffect(()=>{apiRequest("/api/admin/profile").then(r=>{setProfile(r.profile);setFullName(r.profile.fullName);setPhone(r.profile.phone||"");}).catch(e=>setError(e.message));},[]);
 async function submit(e){e.preventDefault();setError("");setMessage("");try{const r=await apiRequest("/api/admin/profile",{method:"PATCH",body:{fullName,phone:phone||null}});setProfile(r.profile);setMessage(r.message);}catch(e){setError(e.message);}}
 return <AdminLayout title="Admin profile" description="Manage permitted account display information.">
 {error&&<AuthError>{error}</AuthError>}{message&&<p className="admin-success" role="status">{message}</p>}
 {profile&&<form className="admin-panel admin-form" onSubmit={submit}><label>Full name<input value={fullName} onChange={e=>setFullName(e.target.value)} required/></label><label>Phone<input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Optional"/></label><label>Email<input value={profile.email} readOnly/></label><label>Role<input value={profile.role} readOnly/></label><button className="button button-primary" type="submit">Save profile</button></form>}
 </AdminLayout>;
}
