import {
  BarChart3,
  Building2,
  Inbox,
  LayoutDashboard,
  Settings,
  UserRound,
} from "lucide-react";
import { NavLink } from "react-router-dom";

const links = [
  { to: "/owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/owner/properties", label: "My listings", icon: Building2 },
  { to: "/owner/analytics", label: "Performance", icon: BarChart3 },
  { to: "/owner/inquiries", label: "Inquiries", icon: Inbox },
  { to: "/owner/profile", label: "My profile", icon: UserRound },
  { to: "/owner/settings", label: "Account settings", icon: Settings },
];

export default function OwnerSidebar() {
  return (
    <aside className="owner-sidebar" aria-label="Owner navigation">
      <p className="eyebrow">Owner workspace</p>
      <nav>
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `owner-sidebar-link${isActive ? " active" : ""}`}>
            <Icon size={16} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
