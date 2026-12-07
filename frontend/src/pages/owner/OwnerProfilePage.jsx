import { useCallback, useEffect, useState } from "react";
import { AuthError, AuthSuccess } from "../../components/auth/AuthMessage.jsx";
import OwnerLayout from "../../layouts/OwnerLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { apiRequest } from "../../services/api.js";

export default function OwnerProfilePage() {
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
      const response = await apiRequest("/api/owner/profile");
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
      const response = await apiRequest("/api/owner/profile", {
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
    <OwnerLayout title="Owner profile" description="Manage the contact details attached to your owner account.">
      {error && <AuthError>{error}</AuthError>}
      {success && <AuthSuccess>{success}</AuthSuccess>}
      {isLoading ? (
        <p className="owner-loading" role="status">Loading your profile…</p>
      ) : profile ? (
        <section className="owner-panel">
          <div className="owner-section-heading">
            <div><p className="eyebrow">Personal information</p><h2>Profile details</h2></div>
            <p className="owner-account-date">Member since {new Date(profile.createdAt).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}</p>
          </div>
          <form className="owner-form" onSubmit={handleSubmit}>
            <label htmlFor="owner-full-name">Full name
              <input id="owner-full-name" autoComplete="name" required minLength={2} maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} />
            </label>
            <label htmlFor="owner-email">Email address
              <input id="owner-email" type="email" autoComplete="email" value={profile.email} readOnly aria-describedby="owner-email-note" />
              <small id="owner-email-note">Email changes are not supported.</small>
            </label>
            <label htmlFor="owner-phone">Phone number <span className="customer-optional-label">Optional</span>
              <input id="owner-phone" type="tel" autoComplete="tel" maxLength={24} pattern="[+0-9 ()-]{7,24}" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Add a contact number" />
            </label>
            <div className="owner-form-actions">
              <button className="button button-primary" type="submit" disabled={isSaving}>{isSaving ? "Saving…" : "Save profile"}</button>
            </div>
          </form>
        </section>
      ) : (
        <div className="owner-empty-state"><h2>Profile information is unavailable.</h2><button className="button button-outline-dark" type="button" onClick={loadProfile}>Try again</button></div>
      )}
    </OwnerLayout>
  );
}
