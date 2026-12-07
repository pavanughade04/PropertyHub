import { useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import AuthFrame from "../../components/auth/AuthFrame.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import PasswordField from "../../components/auth/PasswordField.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { roleHome } from "../../auth/paths.js";

export default function LoginPage() {
  const { login, user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) return <Navigate to={roleHome(user.role)} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const signedInUser = await login({ email, password });
      navigate(roleHome(signedInUser.role), { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Welcome back"
      storyTitle={<>A new chapter<br />starts at home.</>}
      storyCopy="Sign in to continue your PropertyHub journey. Accounts are for customers and property owners."
      image="photo-1600607687939-ce8a6c25118c"
    >
      <div className="auth-form-heading">
        <p className="eyebrow">Your PropertyHub account</p>
        <h2>Sign in</h2>
        <p>Welcome back. Enter your details below.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="login-email">Email address *</label>
          <div className="auth-input-wrap">
            <Mail size={16} aria-hidden="true" />
            <input id="login-email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          </div>
        </div>
        <PasswordField id="login-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <div className="auth-inline-row">
          <span>Use your registered email</span>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
        <AuthError>{error}</AuthError>
        <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"} {!isSubmitting && <ArrowRight size={16} />}
        </button>
      </form>
      <p className="auth-switch">New to PropertyHub? <Link to="/register">Create a customer account</Link></p>
      <p className="auth-switch">Listing properties? <Link to="/register/owner">Create an owner account</Link></p>
    </AuthFrame>
  );
}
