import {useState} from "react";
import {useNavigate} from "react-router-dom";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import {AuthError} from "../../components/auth/AuthMessage.jsx";
import {apiRequest} from "../../services/api.js";
import {useAuth} from "../../context/AuthContext.jsx";

export default function AdminSettingsPage(){
 const[currentPassword,setCurrentPassword]=useState(""),[newPassword,setNewPassword]=useState(""),[error,setError]=useState(""),[message,setMessage]=useState("");
 const{logout}=useAuth(),navigate=useNavigate();
 async function submit(e){e.preventDefault();setError("");setMessage("");try{const r=await apiRequest("/api/admin/password",{method:"PATCH",body:{currentPassword,newPassword}});setMessage(r.message);setCurrentPassword("");setNewPassword("");}catch(e){setError(e.message);}}
 async function signOut(){try{await logout();navigate("/admin/login",{replace:true});}catch(e){setError(e.message);}}
 return <AdminLayout title="Account settings" description="Change your password or securely end your admin session.">
 {error&&<AuthError>{error}</AuthError>}{message&&<p className="admin-success" role="status">{message}</p>}
 <form className="admin-panel admin-form" onSubmit={submit}><h2>Change password</h2><label>Current password<input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required/></label><label>New password<input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={10} required/></label><button className="button button-primary" type="submit">Update password</button></form>
 <section className="admin-panel"><h2>Session</h2><button className="button button-outline-dark" type="button" onClick={signOut}>Logout</button></section>
 </AdminLayout>;
}
