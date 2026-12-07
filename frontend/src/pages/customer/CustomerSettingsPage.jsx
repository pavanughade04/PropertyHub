import { useState } from "react";
import { ArrowUpRight, LogOut, Mail, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import CustomerLayout from "../../layouts/CustomerLayout.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

export default function CustomerSettingsPage() {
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
    <CustomerLayout
      title="Account settings"
      description="Review account information and security options."
    >
      {error && <AuthError>{error}</AuthError>}
      <div className="customer-settings-grid">
        <section className="customer-panel">
          <p className="eyebrow">Account</p>
          <h2>Account information</h2>
          <dl className="customer-settings-list">
            <div><dt>Email address</dt><dd><Mail size={15} />{user.email}</dd></div>
            <div><dt>Account status</dt><dd><ShieldCheck size={15} />{user.isActive ? "Active" : "Inactive"}</dd></div>
            <div><dt>Email verification</dt><dd>{user.isEmailVerified ? "Verified" : "Not verified"}</dd></div>
          </dl>
          <Link className="customer-text-link" to="/customer/profile">Manage profile <ArrowUpRight size={15} /></Link>
        </section>
        <section className="customer-panel">
          <p className="eyebrow">Security</p>
          <h2>Password and sign-in</h2>
          <p className="customer-panel-copy">If you need to reset your password, use the existing account recovery flow. No password or session details are shown here.</p>
          <Link className="button button-outline-dark" to="/forgot-password" state={{ email: user.email }}>Reset password <ArrowUpRight size={15} /></Link>
          <button className="button button-primary customer-logout-button" type="button" onClick={handleLogout} disabled={isSigningOut}>
            <LogOut size={16} /> {isSigningOut ? "Signing out…" : "Sign out"}
          </button>
        </section>
      </div>
    </CustomerLayout>
  );
}
