import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, MapPin } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../../services/api.js";
import PropertyStatusBadge from "../../components/property/PropertyStatusBadge.jsx";
import { formatPropertyArea, formatPropertyLocation, formatPropertyPrice } from "../../components/property/formatting.js";
import { AuthError } from "../../components/auth/AuthMessage.jsx";

function Detail({ label, value }) {
  if (value === null || value === undefined || value === "") return null;
  return <div className="pm-detail"><dt>{label}</dt><dd>{value}</dd></div>;
}

export default function AdminPropertyReviewPage() {
  const { id } = useParams();
  const [property, setProperty] = useState(null);
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadProperty = useCallback(async () => {
    const response = await apiRequest(`/api/admin/properties/${id}`);
    setProperty(response.property);
  }, [id]);

  const refreshProperty = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      await loadProperty();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [loadProperty]);

  useEffect(() => {
    refreshProperty();
  }, [refreshProperty]);

  async function review(action) {
    setIsWorking(true);
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/admin/properties/${id}/${action}`, {
        method: "PATCH",
        body: action === "reject" ? { reason } : undefined,
      });
      setProperty(response.property);
      setMessage(response.message);
      setReason("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <section className="pm-page">
      <div className="container pm-narrow">
        <Link className="pm-back-link" to="/admin/properties/pending"><ArrowLeft size={16} /> Review queue</Link>
        {isLoading ? <p className="pm-loading" role="status">Loading property review…</p> : !property ? (
          <div className="pm-empty-state">
            <h1>Property unavailable</h1>
            <AuthError>{error}</AuthError>
            <button className="button button-outline-dark" type="button" onClick={refreshProperty}>Try again</button>
          </div>
        ) : (
          <>
            <div className="pm-page-heading pm-page-heading-compact">
              <div>
                <p className="eyebrow">Property submission</p>
                <h1>{property.title}</h1>
                <PropertyStatusBadge status={property.propertyStatus} />
                <p className="pm-location pm-review-location"><MapPin size={14} /> {formatPropertyLocation(property)}</p>
              </div>
              <p className="pm-price">{formatPropertyPrice(property.price, property.currency)}</p>
            </div>
            {message && <p className="pm-success" role="status">{message}</p>}
            <AuthError>{error}</AuthError>

            {property.images.length > 0 && (
              <div className="pm-review-images">
                {property.images.map((image) => (
                  <figure key={image.id}>
                    <img src={image.imageUrl} alt={image.altText || property.title} loading="lazy" referrerPolicy="no-referrer" />
                    {image.isPrimary && <figcaption>Primary image</figcaption>}
                  </figure>
                ))}
              </div>
            )}

            <section className="pm-panel">
              <div className="pm-panel-heading">
                <div><p className="eyebrow">Listing information</p><h2>Property details</h2></div>
              </div>
              <p className="pm-review-description">{property.description || "No description provided."}</p>
              <dl className="pm-details-grid">
                <Detail label="Purpose" value={property.propertyPurpose} />
                <Detail label="Type" value={property.propertyType} />
                <Detail label="Area" value={formatPropertyArea(property.area, property.areaUnit)} />
                <Detail label="Bedrooms" value={property.bedrooms} />
                <Detail label="Bathrooms" value={property.bathrooms} />
                <Detail label="Balconies" value={property.balconies} />
                <Detail label="Furnishing" value={property.furnishingStatus?.replace("_", " ")} />
                <Detail label="Parking spaces" value={property.parkingSpaces} />
                <Detail label="Floor" value={property.floorNumber} />
                <Detail label="Total floors" value={property.totalFloors} />
                <Detail label="Address" value={property.address} />
                <Detail label="Locality" value={property.locality} />
                <Detail label="District" value={property.district} />
                <Detail label="Postal code" value={property.postalCode} />
                <Detail label="Owner" value={property.owner.fullName} />
                <Detail label="Amenities" value={property.amenities.map((amenity) => amenity.name).join(", ") || "None listed"} />
              </dl>
            </section>

            {property.propertyStatus === "pending" ? (
              <section className="pm-panel pm-review-actions">
                <div><p className="eyebrow">Admin decision</p><h2>Approve or return this listing</h2></div>
                <button className="button button-primary" type="button" onClick={() => review("approve")} disabled={isWorking}>
                  {isWorking ? "Saving…" : "Approve property"}
                </button>
                <form className="pm-reject-form" onSubmit={(event) => { event.preventDefault(); review("reject"); }}>
                  <label className="pm-field">
                    Rejection reason *
                    <textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={5} maxLength={2000} rows="3" required />
                  </label>
                  <button className="button pm-reject-button" type="submit" disabled={isWorking || reason.trim().length < 5}>
                    {isWorking ? "Saving…" : "Reject with reason"}
                  </button>
                </form>
              </section>
            ) : (
              <p className="pm-review-complete">This property has already been reviewed; no further decision is available.</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
