import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import CustomerLayout from "../../layouts/CustomerLayout.jsx";
import PropertyCard from "../../components/PropertyCard.jsx";
import PropertyDetailsModal from "../../components/PropertyDetailsModal.jsx";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import { apiRequest } from "../../services/api.js";

const pageLimit = 12;

export default function CustomerFavoritesPage() {
  const [favorites, setFavorites] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFavorites = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest(`/api/customer/favorites?page=${page}&limit=${pageLimit}`);
      setFavorites(response.favorites);
      setPagination(response.pagination);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  function handleFavoriteChange(isFavorite) {
    if (isFavorite) return;
    if (favorites.length === 1 && page > 1) setPage((current) => current - 1);
    else loadFavorites();
  }

  return (
    <>
      <CustomerLayout
        title="Saved properties"
        description="Listings you have saved for a closer look."
      >
        {error && <AuthError>{error}</AuthError>}
        {isLoading ? (
          <p className="customer-loading" role="status">Loading your saved properties…</p>
        ) : error ? (
          <div className="customer-empty-state">
            <h2>Your saved properties could not be loaded.</h2>
            <button className="button button-outline-dark" type="button" onClick={loadFavorites}>Try again</button>
          </div>
        ) : favorites.length ? (
          <>
            <p className="customer-results-count" aria-live="polite">
              {pagination.total.toLocaleString("en-IN")} saved {pagination.total === 1 ? "property" : "properties"}
            </p>
            <div className="property-grid customer-property-grid">
              {favorites.map((property, index) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  index={index}
                  onDetails={setSelectedProperty}
                  onFavoriteChange={handleFavoriteChange}
                />
              ))}
            </div>
            {pagination.totalPages > 1 && (
              <nav className="discovery-pagination" aria-label="Saved property pages">
                <button type="button" onClick={() => setPage((current) => current - 1)} disabled={!pagination.hasPreviousPage}>
                  <ChevronLeft size={17} /> Previous
                </button>
                <span>Page {pagination.page} of {pagination.totalPages}</span>
                <button type="button" onClick={() => setPage((current) => current + 1)} disabled={!pagination.hasNextPage}>
                  Next <ChevronRight size={17} />
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="customer-empty-state">
            <p className="eyebrow">A shortlist for what comes next</p>
            <h2>You haven’t saved a property yet.</h2>
            <p>Use the heart on an eligible listing to keep it here.</p>
            <Link className="button button-primary" to="/properties">Explore properties</Link>
          </div>
        )}
      </CustomerLayout>
      <PropertyDetailsModal
        property={selectedProperty}
        onClose={() => setSelectedProperty(null)}
        onFavoriteChange={handleFavoriteChange}
      />
    </>
  );
}
