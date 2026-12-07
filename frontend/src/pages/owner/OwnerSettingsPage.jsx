import { useState } from "react";
import { ArrowUpRight, LogOut, Mail, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import OwnerLayout from "../../layouts/OwnerLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

export default function OwnerSettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleLogout() {
    setError("");
    setIsSigningOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <OwnerLayout title="Account settings" description="Review account information and security options.">
      {error && <AuthError>{error}</AuthError>}
      <div className="owner-settings-grid">
        <section className="owner-panel">
          <p className="eyebrow">Account</p>
          <h2>Account information</h2>
          <dl className="owner-settings-list">
            <div><dt>Email address</dt><dd><Mail size={15} />{user.email}</dd></div>
            <div><dt>Account status</dt><dd><ShieldCheck size={15} />{user.isActive ? "Active" : "Inactive"}</dd></div>
            <div><dt>Email verification</dt><dd>{user.isEmailVerified ? "Verified" : "Not verified"}</dd></div>
            <div><dt>Account type</dt><dd>Property owner</dd></div>
          </dl>
          <Link className="customer-text-link" to="/owner/profile">Manage profile <ArrowUpRight size={15} /></Link>
        </section>
        <section className="owner-panel">
          <p className="eyebrow">Security</p>
          <h2>Password and sign-in</h2>
          <p className="customer-panel-copy">Use the existing account recovery flow to reset your password. Password hashes, reset tokens and session details are never displayed.</p>
          <Link className="button button-outline-dark" to="/forgot-password" state={{ email: user.email }}>Reset password <ArrowUpRight size={15} /></Link>
          <button className="button button-primary owner-logout-button" type="button" onClick={handleLogout} disabled={isSigningOut}>
            <LogOut size={16} /> {isSigningOut ? "Signing out…" : "Sign out"}
          </button>
        </section>
      </div>
    </OwnerLayout>
  );
}
