import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Mail, MessageSquareText, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import OwnerLayout from "../../layouts/OwnerLayout.jsx";
import { apiRequest } from "../../services/api.js";

const pageSize = 12;

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function OwnerInquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInquiries = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (status) params.set("status", status);
      const response = await apiRequest(`/api/owner/inquiries?${params}`);
      setInquiries(response.inquiries);
      setPagination(response.pagination);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  return (
    <OwnerLayout title="Customer inquiries" description="Review and follow up on requests for your property listings.">
      {error && <AuthError>{error}</AuthError>}
      <div className="owner-list-toolbar">
        <label htmlFor="owner-inquiry-status">Filter by status</label>
        <select id="owner-inquiry-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="">All inquiries</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="closed">Closed</option>
        </select>
        {pagination && <span>{pagination.total.toLocaleString("en-IN")} total</span>}
      </div>
      {isLoading ? (
        <p className="owner-loading" role="status">Loading inquiries…</p>
      ) : error && inquiries.length === 0 ? (
        <div className="owner-empty-state"><h2>Inquiries could not be loaded.</h2><button className="button button-outline-dark" type="button" onClick={loadInquiries}>Try again</button></div>
      ) : inquiries.length ? (
        <>
          <div className="owner-inquiry-list">
            {inquiries.map((inquiry) => (
              <article className="owner-inquiry-card" key={inquiry.id}>
                <div className="owner-inquiry-card-heading">
                  <div>
                    <span className={`owner-inquiry-status status-${inquiry.status}`}>{inquiry.status}</span>
                    <h2>{inquiry.customerName}</h2>
                    <p>Regarding <strong>{inquiry.propertyTitle}</strong> · {formatDate(inquiry.createdAt)}</p>
                  </div>
                  <Link className="customer-text-link" to={`/owner/inquiries/${inquiry.id}`}>Open inquiry <ArrowUpRight size={14} /></Link>
                </div>
                <p className="owner-inquiry-message">{inquiry.message}</p>
                <div className="owner-inquiry-contact">
                  <a href={`mailto:${inquiry.customerEmail}`}><Mail size={14} /> {inquiry.customerEmail}</a>
                  {inquiry.customerPhone && <a href={`tel:${inquiry.customerPhone}`}><Phone size={14} /> {inquiry.customerPhone}</a>}
                  <span><MessageSquareText size={14} /> {inquiry.propertyTitle}</span>
                </div>
              </article>
            ))}
          </div>
          {pagination && pagination.totalPages > 1 && (
            <nav className="owner-pagination" aria-label="Inquiry pages">
              <button type="button" className="button button-outline-dark" disabled={!pagination.hasPreviousPage} onClick={() => setPage((current) => current - 1)}>
                <ChevronLeft size={16} /> Previous
              </button>
              <span>Page {pagination.page} of {pagination.totalPages}</span>
              <button type="button" className="button button-outline-dark" disabled={!pagination.hasNextPage} onClick={() => setPage((current) => current + 1)}>
                Next <ChevronRight size={16} />
              </button>
            </nav>
          )}
        </>
      ) : (
        <div className="owner-empty-state">
          <MessageSquareText size={24} aria-hidden="true" />
          <h2>No inquiries found.</h2>
          <p>New requests for your public listings will appear here.</p>
        </div>
      )}
    </OwnerLayout>
  );
}
