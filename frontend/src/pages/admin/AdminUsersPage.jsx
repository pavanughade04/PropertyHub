import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import AdminLayout from "../../layouts/AdminLayout.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

export default function AdminUsersPage({ role = "" }) {
  const [users, setUsers] = useState([]), [pagination, setPagination] = useState(null);
  const [q, setQ] = useState(""), [status, setStatus] = useState(""), [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const title = role === "owner" ? "Owner management" : role === "customer" ? "Customer management" : "User management";
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ page:String(page), limit:"12" });
      if(q) params.set("q",q); if(status) params.set("status",status);
      const endpoint = role ? `/api/admin/${role}s?${params}` : `/api/admin/users?${params}`;
      const r = await apiRequest(endpoint); setUsers(r.users); setPagination(r.pagination);
    } catch(e){setError(e.message);} finally{setLoading(false);}
  }, [page,q,status,role]);
  useEffect(()=>{load();},[load]);
  async function changeStatus(user,isActive) {
    if(!window.confirm(`${isActive?"Activate":"Deactivate"} ${user.fullName}?`)) return;
    try { await apiRequest(`/api/admin/users/${user.id}/status`,{method:"PATCH",body:{isActive}}); await load(); }
    catch(e){setError(e.message);}
  }
  return (
    <AdminLayout title={title} description="Search accounts, review activity and safely activate or deactivate customer and owner access.">
      {error && <AuthError>{error}</AuthError>}
      <div className="admin-toolbar">
        <input aria-label="Search users" value={q} onChange={(e)=>{setQ(e.target.value);setPage(1);}} placeholder="Search name, email or phone" />
        <select aria-label="Account status" value={status} onChange={(e)=>{setStatus(e.target.value);setPage(1);}}>
          <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </select>
        {pagination && <span>{pagination.total} accounts</span>}
      </div>
      {loading ? <p className="admin-loading">Loading accounts…</p> : (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Account</th><th>Role</th><th>Status</th><th>Listings</th><th>Registered</th><th>Action</th></tr></thead>
          <tbody>{users.map((u)=><tr key={u.id}>
            <td><strong>{u.fullName}</strong><span>{u.email}</span></td><td>{u.role}</td>
            <td><span className={`admin-status ${u.isActive?"active":"inactive"}`}>{u.isActive?"Active":"Inactive"}</span></td>
            <td>{u.propertyCount ?? 0}</td><td>{new Date(u.createdAt).toLocaleDateString("en-IN")}</td>
            <td><button className="admin-action-button" type="button" onClick={()=>changeStatus(u,!u.isActive)}>{u.isActive?"Deactivate":"Activate"}</button></td>
          </tr>)}</tbody>
        </table></div>
      )}
      {pagination && pagination.totalPages>1 && <nav className="admin-pagination"><button type="button" disabled={!pagination.hasPreviousPage} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/>Previous</button><span>Page {pagination.page} of {pagination.totalPages}</span><button type="button" disabled={!pagination.hasNextPage} onClick={()=>setPage(p=>p+1)}>Next<ChevronRight size={16}/></button></nav>}
    </AdminLayout>
  );
}
