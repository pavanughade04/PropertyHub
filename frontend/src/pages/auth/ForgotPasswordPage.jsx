import { useState } from "react";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import AuthFrame from "../../components/auth/AuthFrame.jsx";
import { AuthError, AuthSuccess } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

export default function ForgotPasswordPage() {
  const location = useLocation();
  const [email, setEmail] = useState(() => location.state?.email ?? "");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);
    try {
      const response = await apiRequest("/api/auth/forgot-password", { method: "POST", body: { email } });
      setSuccess(response.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Account recovery"
      storyTitle={<>A fresh start<br />is always possible.</>}
      storyCopy="We’ll help you get back to your PropertyHub account without revealing whether an email is registered."
      image="photo-1600607687939-ce8a6c25118c"
    >
      <div className="auth-form-heading">
        <p className="eyebrow">Password recovery</p>
        <h2>Forgot your password?</h2>
        <p>Enter the email address associated with your account.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="recovery-email">Email address *</label>
          <div className="auth-input-wrap">
            <Mail size={16} aria-hidden="true" />
            <input id="recovery-email" type="email" autoComplete="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          </div>
        </div>
        <AuthError>{error}</AuthError>
        <AuthSuccess>{success}</AuthSuccess>
        <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Submitting…" : "Continue"} {!isSubmitting && <ArrowRight size={16} />}
        </button>
        <p className="auth-recovery-note">Email delivery is not configured. In development, an operator can issue a one-time reset link with the local reset utility.</p>
      </form>
      <p className="auth-switch"><Link to="/login"><ArrowLeft size={14} /> Back to sign in</Link></p>
    </AuthFrame>
  );
}
