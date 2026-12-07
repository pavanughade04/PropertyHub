import {useCallback,useEffect,useState} from "react";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import {AuthError} from "../../components/auth/AuthMessage.jsx";
import {apiRequest} from "../../services/api.js";

export default function AdminAuditLogsPage(){
 const[logs,setLogs]=useState([]),[action,setAction]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const load=useCallback(async()=>{setLoading(true);setError("");try{const p=new URLSearchParams({limit:"30"});if(action)p.set("action",action);const r=await apiRequest(`/api/admin/audit-logs?${p}`);setLogs(r.logs);}catch(e){setError(e.message);}finally{setLoading(false);}},[action]);
 useEffect(()=>{load();},[load]);
 return <AdminLayout title="Administrative audit logs" description="Server-generated records of sensitive platform actions.">
 {error&&<AuthError>{error}</AuthError>}<div className="admin-toolbar"><input aria-label="Action type" value={action} onChange={e=>setAction(e.target.value)} placeholder="Filter action type"/></div>
 {loading?<p className="admin-loading">Loading audit history…</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Action</th><th>Admin</th><th>Target</th><th>Timestamp</th></tr></thead><tbody>{logs.map(l=><tr key={l.id}><td><strong>{l.actionType}</strong></td><td>{l.admin.fullName}</td><td>{l.targetType} · {l.targetId||"—"}</td><td>{new Date(l.createdAt).toLocaleString("en-IN")}</td></tr>)}</tbody></table></div>}
 </AdminLayout>;
}
