import { NavLink } from "react-router-dom";
import { Bookmark, Clock3, LayoutDashboard, Settings, UserRound } from "lucide-react";

const links = [
  { to: "/customer/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/customer/profile", label: "My profile", icon: UserRound },
  { to: "/customer/favorites", label: "Saved properties", icon: Bookmark },
  { to: "/customer/recently-viewed", label: "Recently viewed", icon: Clock3 },
  { to: "/customer/settings", label: "Account settings", icon: Settings },
];

export default function CustomerSidebar() {
  return (
    <aside className="customer-sidebar" aria-label="Customer navigation">
      <p className="eyebrow">My PropertyHub</p>
      <nav>
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `customer-sidebar-link${isActive ? " active" : ""}`}>
            <Icon size={16} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
