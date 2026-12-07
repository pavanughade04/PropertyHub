import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Eye, MapPin, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../services/api.js";
import PropertyStatusBadge from "../../components/property/PropertyStatusBadge.jsx";
import { formatPropertyArea, formatPropertyLocation, formatPropertyPrice } from "../../components/property/formatting.js";
import { AuthError } from "../../components/auth/AuthMessage.jsx";
import PropertyDetailsModal from "../../components/PropertyDetailsModal.jsx";

export default function OwnerPropertiesPage() {
  const [properties, setProperties] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [viewingId, setViewingId] = useState("");
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");

  const visibleProperties = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return properties
      .filter((property) => !statusFilter || property.propertyStatus === statusFilter)
      .filter((property) => !normalizedSearch || property.title.toLocaleLowerCase().includes(normalizedSearch))
      .slice()
      .sort((left, right) => {
        const order = new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
        return sortOrder === "oldest" ? -order : order;
      });
  }, [properties, search, sortOrder, statusFilter]);

  const loadProperties = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest("/api/owner/properties");
      setProperties(response.properties);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  async function deleteProperty(property) {
    if (!window.confirm(`Permanently delete "${property.title}" and its linked images and amenities?`)) return;
    setDeletingId(property.id);
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/owner/properties/${property.id}`, { method: "DELETE" });
      setProperties((current) => current.filter((item) => item.id !== property.id));
      setMessage(response.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeletingId("");
    }
  }

  async function updateAvailability(property, status) {
    if (!status) return;
    if (
      ["sold", "rented"].includes(status)
      && !window.confirm("This will close the listing and remove it from public search. You cannot reopen it directly. Continue?")
    ) return;
    setUpdatingId(property.id);
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/owner/properties/${property.id}/availability`, {
        method: "PATCH",
        body: { status },
      });
      setProperties((current) => current.map((item) => item.id === property.id ? response.property : item));
      setMessage(response.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUpdatingId("");
    }
  }

  async function viewPublicListing(property) {
    setViewingId(property.id);
    setError("");
    try {
      const response = await apiRequest(`/api/properties/${property.slug}`);
      const detail = response.property;
      const primaryImage = detail.images.find((image) => image.isPrimary) ?? detail.images[0];
      setSelectedProperty({
        ...detail,
        primaryImage: primaryImage ? { imageUrl: primaryImage.imageUrl, altText: primaryImage.altText } : null,
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setViewingId("");
    }
  }

  function availabilityOptions(property) {
    if (!["approved", "active", "inactive"].includes(property.propertyStatus)) return [];
    return [
      { value: "active", label: "Set active" },
      { value: "inactive", label: "Set inactive" },
      ...(property.propertyPurpose === "sale"
        ? [{ value: "sold", label: "Mark sold" }]
        : [{ value: "rented", label: "Mark rented" }]),
    ];
  }

  return (
    <section className="pm-page">
      <div className="container">
        <div className="pm-page-heading">
          <div>
            <p className="eyebrow">Owner workspace</p>
            <h1>My properties</h1>
            <p>Prepare your listing details, track review status, and manage its image links.</p>
          </div>
          <Link className="button button-primary" to="/owner/properties/new"><Plus size={17} /> Add property</Link>
        </div>
        <AuthError>{error}</AuthError>
        {message && <p className="pm-success" role="status">{message}</p>}
        {!isLoading && properties.length > 0 && (
          <div className="owner-list-toolbar">
            <label htmlFor="owner-property-search">Search your titles
              <input id="owner-property-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your listings" />
            </label>
            <label htmlFor="owner-property-status">Status
              <select id="owner-property-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                {["draft", "pending", "approved", "active", "rejected", "inactive", "sold", "rented"].map((status) => (
                  <option value={status} key={status}>{status.replaceAll("_", " ")}</option>
                ))}
              </select>
            </label>
            <label htmlFor="owner-property-sort">Sort
              <select id="owner-property-sort" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>
            <p>{visibleProperties.length} of {properties.length} listings</p>
          </div>
        )}

        {isLoading ? (
          <p className="pm-loading" role="status">Loading your properties…</p>
        ) : error && properties.length === 0 ? (
          <div className="pm-empty-state">
            <h2>We couldn’t load your properties.</h2>
            <button className="button button-outline-dark" type="button" onClick={loadProperties}>Try again</button>
          </div>
        ) : properties.length === 0 ? (
          <div className="pm-empty-state">
            <p className="eyebrow">A considered first step</p>
            <h2>Your property listings will appear here.</h2>
            <p>Create a listing to submit it for admin review. It will not be public until approved.</p>
            <Link className="button button-primary" to="/owner/properties/new"><Plus size={17} /> Add your first property</Link>
          </div>
        ) : visibleProperties.length === 0 ? (
          <div className="pm-empty-state">
            <h2>No listings match these filters.</h2>
            <button className="button button-outline-dark" type="button" onClick={() => { setSearch(""); setStatusFilter(""); }}>Clear filters</button>
          </div>
        ) : (
          <div className="pm-property-grid owner-listings-grid">
            {visibleProperties.map((property) => {
              const primaryImage = property.images.find((image) => image.isPrimary) ?? property.images[0];
              const availability = availabilityOptions(property);
              return (
                <article className="pm-property-card" key={property.id}>
                  <Link className="pm-property-image" to={`/owner/properties/${property.id}/edit`} aria-label={`Edit ${property.title}`}>
                    {primaryImage ? (
                      <img src={primaryImage.imageUrl} alt={primaryImage.altText || property.title} loading="lazy" referrerPolicy="no-referrer" />
                    ) : <span>No image added</span>}
                    <PropertyStatusBadge status={property.propertyStatus} />
                  </Link>
                  <div className="pm-property-card-body">
                    <p className="pm-location"><MapPin size={14} /> {formatPropertyLocation(property)}</p>
                    <h2>{property.title}</h2>
                    <p className="pm-price">{formatPropertyPrice(property.price, property.currency)}</p>
                    <p className="pm-property-meta">{property.propertyPurpose === "rent" ? "For rent" : "For sale"} · {formatPropertyArea(property.area, property.areaUnit)}</p>
                    <p className="owner-listing-metrics"><span><Eye size={14} /> {Number(property.viewCount ?? 0).toLocaleString("en-IN")} views</span><span>{property.images.length} images</span></p>
                    {property.rejectionReason && <p className="pm-rejection-note"><strong>Review note:</strong> {property.rejectionReason}</p>}
                    <div className="pm-card-actions">
                      <Link className="pm-text-button" to={`/owner/properties/${property.id}/edit`}>Edit listing <ArrowUpRight size={15} /></Link>
                      <button className="pm-icon-button pm-danger-button" type="button" aria-label={`Delete ${property.title}`} onClick={() => deleteProperty(property)} disabled={Boolean(deletingId)}>
                        <Trash2 size={16} /> {deletingId === property.id ? "Deleting…" : ""}
                      </button>
                    </div>
                    <div className="owner-listing-extra-actions">
                      {["approved", "active"].includes(property.propertyStatus) && (
                        <button className="pm-text-button" type="button" onClick={() => viewPublicListing(property)} disabled={Boolean(viewingId)}>
                          <Eye size={15} /> {viewingId === property.id ? "Opening…" : "View public listing"}
                        </button>
                      )}
                      {availability.length > 0 && (
                        <label>
                          Availability
                          <select
                            aria-label={`Update availability for ${property.title}`}
                            value=""
                            onChange={(event) => updateAvailability(property, event.target.value)}
                            disabled={updatingId === property.id}
                          >
                            <option value="" disabled>{updatingId === property.id ? "Updating…" : "Change status"}</option>
                            {availability.map((option) => (
                              <option value={option.value} key={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      <PropertyDetailsModal
        property={selectedProperty}
        onClose={() => setSelectedProperty(null)}
      />
    </section>
  );
}
