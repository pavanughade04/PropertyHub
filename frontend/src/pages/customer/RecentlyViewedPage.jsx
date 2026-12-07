import { useCallback, useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import CustomerLayout from "../../layouts/CustomerLayout.jsx";
import PropertyCard from "../../components/PropertyCard.jsx";
import PropertyDetailsModal from "../../components/PropertyDetailsModal.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

export default function RecentlyViewedPage() {
  const [properties, setProperties] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRecentlyViewed = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest("/api/customer/recently-viewed");
      setProperties(response.properties);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecentlyViewed();
  }, [loadRecentlyViewed]);

  return (
    <>
      <CustomerLayout
        title="Recently viewed"
        description="Eligible properties you opened while signed in. Your history is limited to the latest 20."
      >
        {error && <AuthError>{error}</AuthError>}
        {isLoading ? (
          <p className="customer-loading" role="status">Loading your viewing history…</p>
        ) : error ? (
          <div className="customer-empty-state">
            <h2>Your viewing history could not be loaded.</h2>
            <button className="button button-outline-dark" type="button" onClick={loadRecentlyViewed}>Try again</button>
          </div>
        ) : properties.length ? (
          <div className="property-grid customer-property-grid">
            {properties.map((property, index) => (
              <PropertyCard key={property.id} property={property} index={index} onDetails={setSelectedProperty} />
            ))}
          </div>
        ) : (
          <div className="customer-empty-state">
            <span className="customer-empty-icon"><Clock3 size={22} /></span>
            <h2>Your viewing history is ready when you are.</h2>
            <p>Open an approved listing while signed in to see it here.</p>
            <Link className="button button-primary" to="/properties">Explore properties</Link>
          </div>
        )}
      </CustomerLayout>
      <PropertyDetailsModal property={selectedProperty} onClose={() => setSelectedProperty(null)} />
    </>
  );
}
