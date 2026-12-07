import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import AuthFrame from "../../components/auth/AuthFrame.jsx";
import { AuthError, AuthSuccess } from "../../components/auth/AuthMessage.jsx";
import PasswordField from "../../components/auth/PasswordField.jsx";
import { apiRequest } from "../../services/api.js";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: { token, password },
      });
      setSuccess(response.message);
      setPassword("");
      setConfirmPassword("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Secure your account"
      storyTitle={<>A fresh key<br />for what’s next.</>}
      storyCopy="Choose a new password. Reset links are single-use and expire after 15 minutes."
      image="photo-1600607687920-4e2a09cf159d"
    >
      <div className="auth-form-heading">
        <p className="eyebrow">Password recovery</p>
        <h2>Set a new password</h2>
        <p>Choose a password you haven’t used for PropertyHub before.</p>
      </div>
      {!token ? (
        <div className="auth-invalid-link">
          <AuthError>A reset token is missing. Request a fresh reset link to continue.</AuthError>
          <Link className="button button-primary auth-submit" to="/forgot-password">Request a reset link <ArrowRight size={16} /></Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <PasswordField id="reset-password" label="New password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={10} hint="Use at least 10 characters. Maximum 72 UTF-8 bytes." />
          <PasswordField id="reset-confirm-password" label="Confirm new password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={10} />
          <AuthError>{error}</AuthError>
          <AuthSuccess>{success}</AuthSuccess>
          <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Updating password…" : "Reset password"} {!isSubmitting && <ArrowRight size={16} />}
          </button>
        </form>
      )}
      <p className="auth-switch"><Link to="/login"><ArrowLeft size={14} /> Back to sign in</Link></p>
    </AuthFrame>
  );
}
