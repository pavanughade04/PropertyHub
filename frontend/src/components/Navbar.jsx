import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, House, Menu, X } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { roleHome } from "../auth/paths.js";
import { useAuth } from "../context/AuthContext.jsx";

const customerLinks = [
  { to: "/customer/dashboard", label: "Dashboard" },
  { to: "/customer/profile", label: "My profile" },
  { to: "/customer/favorites", label: "Saved properties" },
  { to: "/customer/recently-viewed", label: "Recently viewed" },
  { to: "/customer/settings", label: "Account settings" },
];

const links = [
  { to: "/", label: "Home", end: true },
  { to: "/properties", label: "Properties" },
  { to: "/about", label: "About Us" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { user, isLoading, logout } = useAuth();
  const isHome = location.pathname === "/";
  const accountLabel = user?.role === "owner" ? "Owner portal" : user?.role === "admin" ? "Admin portal" : "My account";
  const listPropertyPath = user?.role === "owner" ? "/owner/properties/new" : "/list-property";

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // The authentication context exposes sign-out failures to the shared status notice.
    }
  }

  function closeCustomerMenu(event) {
    event.currentTarget.closest("details")?.removeAttribute("open");
  }

  useEffect(() => {
    const updateScroll = () => setScrolled(window.scrollY > 24);
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <header className={`site-header${isHome && !scrolled ? " header-transparent" : " header-solid"}`}>
      <nav className="navbar container" aria-label="Main navigation">
        <Link className="brand" to="/" aria-label="PropertyHub home">
          <span className="brand-mark"><House size={18} strokeWidth={2.2} /></span>
          <span>Property<span className="brand-accent">Hub</span></span>
        </Link>
        <div className="desktop-nav">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              {link.label}
            </NavLink>
          ))}
        </div>
        <div className="nav-actions">
          {user ? (
            <>
              {user.role === "customer" ? (
                <details className="nav-customer-menu">
                  <summary className="login-link nav-account-link">{accountLabel}</summary>
                  <div className="nav-customer-links">
                    {customerLinks.map((link) => (
                      <Link key={link.to} to={link.to} onClick={closeCustomerMenu}>{link.label}</Link>
                    ))}
                  </div>
                </details>
              ) : (
                <Link className="login-link nav-account-link" to={roleHome(user.role)}>{accountLabel}</Link>
              )}
              <button className="login-link nav-signout" type="button" onClick={handleLogout}>Sign out</button>
            </>
          ) : !isLoading && <Link className="login-link" to="/login">Log in</Link>}
          <Link className="button button-gold nav-list-button" to={listPropertyPath}>
            List your property <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <button
          className="menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </nav>
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="mobile-nav-panel"
            id="mobile-navigation"
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.24 }}
          >
            <div className="container mobile-nav-content">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </NavLink>
              ))}
              {user ? (
                <>
                  {user.role === "customer" ? customerLinks.map((link) => (
                    <Link key={link.to} className="mobile-login" to={link.to} onClick={() => setMenuOpen(false)}>{link.label}</Link>
                  )) : (
                    <Link className="mobile-login" to={roleHome(user.role)} onClick={() => setMenuOpen(false)}>{accountLabel}</Link>
                  )}
                  <button className="mobile-login mobile-signout" type="button" onClick={handleLogout}>Sign out</button>
                </>
              ) : !isLoading && <Link className="mobile-login" to="/login" onClick={() => setMenuOpen(false)}>Log in</Link>}
              <Link className="button button-gold" to={listPropertyPath} onClick={() => setMenuOpen(false)}>
                List your property <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
