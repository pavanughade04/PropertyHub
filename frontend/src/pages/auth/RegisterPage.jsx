import { useState } from "react";
import { ArrowRight, Mail, Phone, UserRound } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { roleHome } from "../../auth/paths.js";
import AuthFrame from "../../components/auth/AuthFrame.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import PasswordField from "../../components/auth/PasswordField.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

export default function RegisterPage({ accountType = "customer" }) {
  const { register, user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isOwner = accountType === "owner";

  if (!isLoading && user) return <Navigate to={roleHome(user.role)} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const nextErrors = {};
    if (fullName.trim().length < 2) nextErrors.fullName = "Enter at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = "Enter a valid email address.";
    if (phone && !/^[+0-9 ()-]{7,24}$/.test(phone.trim())) nextErrors.phone = "Enter a valid phone number.";
    if (password.length < 10) nextErrors.password = "Use at least 10 characters.";
    if (password !== confirmPassword) nextErrors.confirmPassword = "Your passwords do not match.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setError("Please correct the highlighted fields.");
      return;
    }
    setIsSubmitting(true);
    try {
      const createdUser = await register({ fullName, email, phone, password, accountType });
      navigate(roleHome(createdUser.role), { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow={isOwner ? "For property owners" : "For home seekers"}
      storyTitle={isOwner ? <>Make room for<br />what’s next.</> : <>Find a place<br />to begin again.</>}
      storyCopy={isOwner
        ? "Create an owner account to prepare for future PropertyHub listing tools."
        : "Create an account to begin your future home search with PropertyHub."}
      image={isOwner ? "photo-1600566753086-00f18fb6b3ea" : "photo-1600607687920-4e2a09cf159d"}
    >
      <div className="auth-form-heading">
        <p className="eyebrow">{isOwner ? "Property owner account" : "Customer account"}</p>
        <h2>Create your account</h2>
        <p>{isOwner ? "Start with a few details about you." : "Your next chapter can start right here."}</p>
      </div>
      <div className="account-type-switch" aria-label="Choose account type">
        <Link className={!isOwner ? "is-selected" : ""} to="/register">Customer</Link>
        <Link className={isOwner ? "is-selected" : ""} to="/register/owner">Property owner</Link>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="register-name">Full name *</label>
          <div className="auth-input-wrap">
            <UserRound size={16} aria-hidden="true" />
            <input id="register-name" name="fullName" autoComplete="name" minLength={2} maxLength={120} required value={fullName} aria-invalid={Boolean(fieldErrors.fullName)} aria-describedby={fieldErrors.fullName ? "register-name-error" : undefined} onChange={(event) => { setFullName(event.target.value); setFieldErrors((current) => ({ ...current, fullName: undefined })); }} placeholder="Your full name" />
          </div>
          {fieldErrors.fullName && <small id="register-name-error" className="auth-field-hint">{fieldErrors.fullName}</small>}
        </div>
        <div className="auth-field">
          <label htmlFor="register-email">Email address *</label>
          <div className="auth-input-wrap">
            <Mail size={16} aria-hidden="true" />
            <input id="register-email" name="email" type="email" autoComplete="email" maxLength={320} required value={email} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "register-email-error" : undefined} onChange={(event) => { setEmail(event.target.value); setFieldErrors((current) => ({ ...current, email: undefined })); }} placeholder="you@example.com" />
          </div>
          {fieldErrors.email && <small id="register-email-error" className="auth-field-hint">{fieldErrors.email}</small>}
        </div>
        <div className="auth-field">
          <label htmlFor="register-phone">Phone <span>(optional)</span></label>
          <div className="auth-input-wrap">
            <Phone size={16} aria-hidden="true" />
            <input id="register-phone" name="phone" type="tel" autoComplete="tel" maxLength={24} value={phone} aria-invalid={Boolean(fieldErrors.phone)} aria-describedby={fieldErrors.phone ? "register-phone-error" : undefined} onChange={(event) => { setPhone(event.target.value); setFieldErrors((current) => ({ ...current, phone: undefined })); }} placeholder="+91 98765 43210" />
          </div>
          {fieldErrors.phone && <small id="register-phone-error" className="auth-field-hint">{fieldErrors.phone}</small>}
        </div>
        <PasswordField
          id="register-password"
          label="Password"
          value={password}
          onChange={(event) => { setPassword(event.target.value); setFieldErrors((current) => ({ ...current, password: undefined, confirmPassword: undefined })); }}
          autoComplete="new-password"
          minLength={10}
          error={fieldErrors.password}
          hint="Use at least 10 characters. Maximum 72 UTF-8 bytes."
        />
        <PasswordField
          id="register-confirm-password"
          label="Confirm password"
          value={confirmPassword}
          onChange={(event) => { setConfirmPassword(event.target.value); setFieldErrors((current) => ({ ...current, confirmPassword: undefined })); }}
          autoComplete="new-password"
          minLength={10}
          error={fieldErrors.confirmPassword}
        />
        <AuthError>{error}</AuthError>
        <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating account…" : "Create account"} {!isSubmitting && <ArrowRight size={16} />}
        </button>
        <p className="auth-terms-note">By continuing, you’re creating a {accountType} account. Admin accounts cannot be registered here.</p>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthFrame>
  );
}
