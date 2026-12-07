import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { AuthError, AuthSuccess } from "../../components/auth/AuthMessage.jsx";
import OwnerLayout from "../../layouts/OwnerLayout.jsx";
import { apiRequest } from "../../services/api.js";

export default function OwnerInquiryDetailsPage() {
  const { id } = useParams();
  const [inquiry, setInquiry] = useState(null);
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadInquiry = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest(`/api/owner/inquiries/${id}`);
      setInquiry(response.inquiry);
      setStatus(response.inquiry.status);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadInquiry();
  }, [loadInquiry]);

  async function saveStatus(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSaving(true);
    try {
      const response = await apiRequest(`/api/owner/inquiries/${id}/status`, {
        method: "PATCH",
        body: { status },
      });
      setInquiry(response.inquiry);
      setSuccess(response.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <OwnerLayout title="Inquiry details" description="Respond directly using the contact details provided by the customer.">
      <Link className="pm-back-link owner-back-link" to="/owner/inquiries"><ArrowLeft size={16} /> All inquiries</Link>
      {error && <AuthError>{error}</AuthError>}
      {success && <AuthSuccess>{success}</AuthSuccess>}
      {isLoading ? (
        <p className="owner-loading" role="status">Loading inquiry…</p>
      ) : inquiry ? (
        <article className="owner-panel owner-inquiry-detail">
          <div className="owner-inquiry-card-heading">
            <div>
              <p className="eyebrow">About this listing</p>
              <h2>{inquiry.propertyTitle}</h2>
              <Link className="customer-text-link" to="/owner/properties">Manage your listings</Link>
            </div>
            <span className={`owner-inquiry-status status-${inquiry.status}`}>{inquiry.status}</span>
          </div>
          <div className="owner-inquiry-person">
            <p className="eyebrow">Customer</p>
            <h3>{inquiry.customerName}</h3>
            <a href={`mailto:${inquiry.customerEmail}`}><Mail size={15} /> {inquiry.customerEmail}</a>
            {inquiry.customerPhone && <a href={`tel:${inquiry.customerPhone}`}><Phone size={15} /> {inquiry.customerPhone}</a>}
          </div>
          <div className="owner-inquiry-message-block">
            <p className="eyebrow">Message</p>
            <p>{inquiry.message}</p>
            <small>Received {new Date(inquiry.createdAt).toLocaleString("en-IN")}</small>
          </div>
          <form className="owner-status-form" onSubmit={saveStatus}>
            <label htmlFor="inquiry-status">Update inquiry status</label>
            <select id="inquiry-status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="closed">Closed</option>
            </select>
            <button className="button button-primary" type="submit" disabled={isSaving || status === inquiry.status}>
              {isSaving ? "Saving…" : "Save status"}
            </button>
          </form>
        </article>
      ) : (
        <div className="owner-empty-state"><h2>Inquiry unavailable.</h2><button className="button button-outline-dark" type="button" onClick={loadInquiry}>Try again</button></div>
      )}
    </OwnerLayout>
  );
}
