import { BarChart3, Building2, Inbox, LayoutDashboard, ListChecks, Settings, ShieldCheck, UserRound, Users } from "lucide-react";
import { NavLink } from "react-router-dom";

const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/owners", label: "Owners", icon: ShieldCheck },
  { to: "/admin/customers", label: "Customers", icon: UserRound },
  { to: "/admin/properties", label: "Properties", icon: Building2 },
  { to: "/admin/inquiries", label: "Inquiries", icon: Inbox },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/audit-logs", label: "Audit logs", icon: ListChecks },
  { to: "/admin/profile", label: "Profile", icon: UserRound },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

export default function AdminSidebar() {
  return (
    <aside className="admin-sidebar" aria-label="Admin navigation">
      <p className="eyebrow">Platform administration</p>
      <nav>
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `admin-sidebar-link${isActive ? " active" : ""}`}>
            <Icon size={16} aria-hidden="true" />{label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
