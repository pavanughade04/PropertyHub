import { useCallback, useEffect, useState } from "react";
import { AuthError, AuthSuccess } from "../../components/auth/AuthMessage.jsx";
import CustomerLayout from "../../layouts/CustomerLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { apiRequest } from "../../services/api.js";

function formatAccountDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unavailable" : date.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function CustomerProfilePage() {
  const { updateCurrentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest("/api/customer/profile");
      setProfile(response.profile);
      setFullName(response.profile.fullName);
      setPhone(response.profile.phone ?? "");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSaving(true);
    try {
      const response = await apiRequest("/api/customer/profile", {
        method: "PUT",
        body: { fullName, phone },
      });
      setProfile(response.profile);
      setFullName(response.profile.fullName);
      setPhone(response.profile.phone ?? "");
      updateCurrentUser(response.profile);
      setSuccess(response.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <CustomerLayout
      title="My profile"
      description="Keep the contact details associated with your customer account up to date."
    >
      {error && <AuthError>{error}</AuthError>}
      {success && <AuthSuccess>{success}</AuthSuccess>}
      {isLoading ? (
        <p className="customer-loading" role="status">Loading your profile…</p>
      ) : profile ? (
        <div className="customer-panel">
          <div className="customer-panel-heading">
            <div>
              <p className="eyebrow">Personal information</p>
              <h2>Profile details</h2>
            </div>
            <p className="customer-account-date">Member since {formatAccountDate(profile.createdAt)}</p>
          </div>
          <form className="customer-form" onSubmit={handleSubmit}>
            <label>
              Full name
              <input autoComplete="name" required maxLength={120} minLength={2} value={fullName} onChange={(event) => setFullName(event.target.value)} />
            </label>
            <label>
              Email address
              <input type="email" autoComplete="email" value={profile.email} readOnly aria-describedby="customer-email-note" />
              <small id="customer-email-note">Email changes are not supported. Contact support if this address needs correction.</small>
            </label>
            <label>
              Phone number <span className="customer-optional-label">Optional</span>
              <input
                type="tel"
                autoComplete="tel"
                maxLength={24}
                pattern="[+0-9 ()-]{7,24}"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Add a contact number"
              />
            </label>
            <div className="customer-form-actions">
              <button className="button button-primary" type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : "Save profile"}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="customer-empty-state">
          <h2>Profile information is unavailable.</h2>
          <button className="button button-outline-dark" type="button" onClick={loadProfile}>Try again</button>
        </div>
      )}
    </CustomerLayout>
  );
}
