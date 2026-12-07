import { useEffect, useState } from "react";
import { ArrowUpRight, CircleCheck, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest } from "../services/api.js";
import { AuthError } from "../components/auth/AuthMessage.jsx";

const roleDetails = {
  customer: { title: "Your home search starts here.", endpoint: "customer", label: "Customer area" },
  owner: { title: "Your property journey starts here.", endpoint: "owner", label: "Owner area" },
  admin: { title: "PropertyHub administration.", endpoint: "admin", label: "Admin area" },
};

export default function ProtectedPlaceholder({ role }) {
  const { user, logout } = useAuth();
  const [apiMessage, setApiMessage] = useState("");
  const [error, setError] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);
  const details = roleDetails[role];

  useEffect(() => {
    let active = true;
    apiRequest(`/api/private/${details.endpoint}`)
      .then((response) => {
        if (active) setApiMessage(response.message);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => { active = false; };
  }, [details.endpoint]);

  async function handleSignOut() {
    setError("");
    setIsSigningOut(true);
    try {
      await logout();
    } catch (logoutError) {
      setError(logoutError.message);
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <section className="protected-page">
      <div className="container protected-card">
        <span className="protected-icon"><CircleCheck size={23} /></span>
        <p className="eyebrow">{details.label} · Signed in</p>
        <h1>{details.title}</h1>
        <p className="protected-welcome">Welcome, {user.fullName}. Your session is active.</p>
        <p className="protected-note">{apiMessage || "Role access is being checked with the PropertyHub API."}</p>
        <AuthError>{error}</AuthError>
        <div className="protected-actions">
          <Link className="button button-outline-dark" to="/properties">Explore sample properties <ArrowUpRight size={16} /></Link>
          <button className="button button-primary" type="button" onClick={handleSignOut} disabled={isSigningOut}>
            <LogOut size={15} /> {isSigningOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
        <p className="protected-phase-note">This role-protected page is a placeholder. Dashboards and property tools are not part of Phase 3.</p>
      </div>
    </section>
  );
}
