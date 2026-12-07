import { useState } from "react";
import { ArrowRight, Mail, ShieldCheck } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { roleHome } from "../../auth/paths.js";
import AuthFrame from "../../components/auth/AuthFrame.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import PasswordField from "../../components/auth/PasswordField.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

export default function AdminLoginPage() {
  const { login, user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user?.role === "admin") return <Navigate to={roleHome(user.role)} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const admin = await login({ email, password }, { admin: true });
      navigate(roleHome(admin.role), { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame
      admin
      eyebrow="Restricted access"
      storyTitle={<>Steward the<br />PropertyHub vision.</>}
      storyCopy="Administrator access is limited to the configured PropertyHub admin account. Public admin registration is disabled."
      image="photo-1497366754035-f200968a6e72"
    >
      <div className="auth-form-heading">
        <span className="admin-access-label"><ShieldCheck size={16} /> Private administrator sign-in</span>
        <h2>Admin sign in</h2>
        <p>Use the account configured for this installation.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="admin-email">Admin email *</label>
          <div className="auth-input-wrap">
            <Mail size={16} aria-hidden="true" />
            <input id="admin-email" name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" />
          </div>
        </div>
        <PasswordField id="admin-password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
        <AuthError>{error}</AuthError>
        <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Verifying access…" : "Sign in securely"} {!isSubmitting && <ArrowRight size={16} />}
        </button>
      </form>
      <p className="auth-switch"><Link to="/login">Return to customer and owner sign in</Link></p>
    </AuthFrame>
  );
}
