import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { apiRequest } from "../../services/api.js";
import PropertyForm from "../../components/property/PropertyForm.jsx";
import PropertyImageManager from "../../components/property/PropertyImageManager.jsx";
import PropertyStatusBadge from "../../components/property/PropertyStatusBadge.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";

export default function EditPropertyPage() {
  const { id } = useParams();
  const location = useLocation();
  const [property, setProperty] = useState(null);
  const [amenities, setAmenities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(location.state?.created ? "Property submitted and waiting for admin review." : "");

  const loadProperty = useCallback(async () => {
    const response = await apiRequest(`/api/owner/properties/${id}`);
    setProperty(response.property);
  }, [id]);

  const refreshProperty = useCallback(async () => {
    setError("");
    try {
      await loadProperty();
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [loadProperty]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    Promise.all([
      apiRequest(`/api/owner/properties/${id}`),
      apiRequest("/api/properties/amenities"),
    ])
      .then(([propertyResponse, amenityResponse]) => {
        if (!active) return;
        setProperty(propertyResponse.property);
        setAmenities(amenityResponse.amenities);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  async function submitProperty(payload) {
    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/owner/properties/${id}`, { method: "PUT", body: payload });
      setProperty(response.property);
      setMessage(response.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="pm-page">
      <div className="container pm-narrow">
        <Link className="pm-back-link" to="/owner/properties"><ArrowLeft size={16} /> My properties</Link>
        {isLoading ? <p className="pm-loading" role="status">Loading property…</p> : !property ? (
          <div className="pm-empty-state"><h1>Property unavailable</h1><AuthError>{error}</AuthError></div>
        ) : (
          <>
            <div className="pm-page-heading pm-page-heading-compact">
              <div>
                <p className="eyebrow">Manage listing</p>
                <h1>Edit property</h1>
                <PropertyStatusBadge status={property.propertyStatus} />
              </div>
            </div>
            {message && <p className="pm-success" role="status">{message}</p>}
            {property.rejectionReason && (
              <div className="pm-review-note"><strong>Admin review note</strong><p>{property.rejectionReason}</p></div>
            )}
            <PropertyForm
              key={property.id}
              property={property}
              amenities={amenities}
              onSubmit={submitProperty}
              submitting={isSubmitting}
              error={error}
              submitLabel="Save and resubmit for review"
            />
            <PropertyImageManager propertyId={property.id} images={property.images} onRefresh={refreshProperty} />
          </>
        )}
      </div>
    </section>
  );
}
