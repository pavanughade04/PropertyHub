import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../../services/api.js";
import PropertyForm from "../../components/property/PropertyForm.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";

export default function AddPropertyPage() {
  const navigate = useNavigate();
  const [amenities, setAmenities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/api/properties/amenities")
      .then(({ amenities: availableAmenities }) => {
        if (active) setAmenities(availableAmenities);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function submitProperty(payload) {
    setIsSubmitting(true);
    setError("");
    try {
      const response = await apiRequest("/api/owner/properties", { method: "POST", body: payload });
      navigate(`/owner/properties/${response.property.id}/edit`, { replace: true, state: { created: true } });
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
        <div className="pm-page-heading pm-page-heading-compact">
          <div>
            <p className="eyebrow">New listing</p>
            <h1>Add a property</h1>
            <p>Your listing will be submitted as pending review. Approval details are managed by PropertyHub.</p>
          </div>
        </div>
        {isLoading ? (
          <>
            <AuthError>{error}</AuthError>
            <p className="pm-loading" role="status">Loading property options…</p>
          </>
        ) : (
          <PropertyForm
            amenities={amenities}
            onSubmit={submitProperty}
            submitting={isSubmitting}
            error={error}
            submitLabel="Submit for review"
          />
        )}
      </div>
    </section>
  );
}
