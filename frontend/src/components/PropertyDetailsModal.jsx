import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Bath, BedDouble, MapPin, Maximize2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { formatPrice, imageUrl } from "../data/marketplace.js";
import FavoriteButton from "./customer/FavoriteButton.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCustomerFeatures } from "../context/CustomerFeaturesContext.jsx";
import { apiRequest } from "../services/api.js";

export default function PropertyDetailsModal({ property, onClose, onFavoriteChange }) {
  const reduceMotion = useReducedMotion();
  const { user } = useAuth();
  const { recordRecentlyViewed } = useCustomerFeatures();
  const [viewError, setViewError] = useState("");
  const [inquiryFields, setInquiryFields] = useState({ name: "", email: "", phone: "", message: "" });
  const [inquiryError, setInquiryError] = useState("");
  const [inquirySuccess, setInquirySuccess] = useState("");
  const [isSubmittingInquiry, setIsSubmittingInquiry] = useState(false);
  const isPublicListing = property?.propertyPurpose === "sale" || property?.propertyPurpose === "rent";
  const isDemoListing = isPublicListing && property.isDemo === true;
  const transaction = isPublicListing
    ? property.propertyPurpose === "sale" ? "buy" : "rent"
    : property?.transaction;
  const image = isPublicListing
    ? property.primaryImage?.imageUrl
    : property?.image && imageUrl(property.image, 1200);
  const imageAlt = isPublicListing
    ? property.primaryImage?.altText || `${property.title} property`
    : property?.imageAlt;
  const areaUnits = { sqft: "sq ft", sqm: "sq m", acre: "acres" };

  useEffect(() => {
    if (!property) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [property, onClose]);

  useEffect(() => {
    if (!property || !isPublicListing) {
      setViewError("");
      return;
    }

    setViewError("");
    let active = true;
    const activities = [
      apiRequest(`/api/properties/${property.id}/views`, { method: "POST" }),
    ];
    if (user?.role === "customer") activities.push(recordRecentlyViewed(property.id));
    Promise.allSettled(activities).then((results) => {
      if (!active) return;
      const failedActivity = results.find((result) => result.status === "rejected");
      if (failedActivity) setViewError(failedActivity.reason.message);
    });
    return () => { active = false; };
  }, [property?.id, isPublicListing, user?.id, user?.role, recordRecentlyViewed]);

  useEffect(() => {
    setInquiryFields({ name: "", email: "", phone: "", message: "" });
    setInquiryError("");
    setInquirySuccess("");
  }, [property?.id]);

  async function submitInquiry(event) {
    event.preventDefault();
    setInquiryError("");
    setInquirySuccess("");
    setIsSubmittingInquiry(true);
    const body = user?.role === "customer"
      ? { message: inquiryFields.message }
      : inquiryFields;
    try {
      const response = await apiRequest(`/api/properties/${property.id}/inquiries`, {
        method: "POST",
        body,
      });
      setInquirySuccess(response.message);
      setInquiryFields((current) => ({ ...current, message: "" }));
    } catch (requestError) {
      setInquiryError(requestError.message);
    } finally {
      setIsSubmittingInquiry(false);
    }
  }

  return (
    <AnimatePresence>
      {property && (
        <motion.div
          className="modal-backdrop"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.section
            className="property-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="property-modal-title"
            initial={reduceMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: reduceMotion ? 0 : 0.22 }}
          >
            <button className="modal-close" type="button" aria-label="Close property details" onClick={onClose}>
              <X size={20} />
            </button>
            {image ? (
              <img className="modal-image" src={image} alt={imageAlt} referrerPolicy={isPublicListing ? "no-referrer" : undefined} />
            ) : <div className="modal-image property-image-placeholder">No property image available</div>}
            <div className="modal-content">
              <span className={isPublicListing && !isDemoListing ? "live-property-pill" : "demo-pill"}>
                {isDemoListing ? "Sample listing · Illustrative only" : isPublicListing ? "PropertyHub listing" : "Sample listing · Illustrative only"}
              </span>
              {isPublicListing && (
                <div className="customer-modal-actions">
                  <FavoriteButton propertyId={property.id} inline onChange={onFavoriteChange} />
                </div>
              )}
              <p className="property-location"><MapPin size={14} /> {[property.locality, property.city, property.state].filter(Boolean).join(", ")}</p>
              <h2 id="property-modal-title">{property.title}</h2>
              <p className="property-price">{formatPrice(property.price, transaction, property.pricePeriod)}</p>
              <div className="property-specs">
                {property.bedrooms > 0 && <span><BedDouble size={16} /> {property.bedrooms} bedrooms</span>}
                {property.bathrooms > 0 && <span><Bath size={16} /> {property.bathrooms} bathrooms</span>}
                <span><Maximize2 size={15} /> {Number(property.area).toLocaleString("en-IN")} {areaUnits[property.areaUnit] ?? "sq ft"}</span>
              </div>
              {isPublicListing ? (
                <>
                  {property.description && <p className="modal-property-description">{property.description}</p>}
                  {isDemoListing && (
                    <p className="modal-disclaimer">Demo content only. This is not a verified or real property, and its price and availability are illustrative.</p>
                  )}
                  {viewError && <p className="customer-inline-error" role="status">Property activity could not be recorded: {viewError}</p>}
                  {user?.role !== "owner" && user?.role !== "admin" && (
                    <form className="property-inquiry-form" onSubmit={submitInquiry}>
                      <p className="eyebrow">Contact the owner</p>
                      <h3>Interested in this property?</h3>
                      {user?.role === "customer" ? (
                        <p className="property-inquiry-note">Your account name, email and phone number (if provided) will be shared with this listing’s owner.</p>
                      ) : (
                        <>
                          <label htmlFor="inquiry-name">Your name
                            <input id="inquiry-name" autoComplete="name" required minLength={2} maxLength={120} value={inquiryFields.name} onChange={(event) => setInquiryFields((current) => ({ ...current, name: event.target.value }))} />
                          </label>
                          <label htmlFor="inquiry-email">Email address
                            <input id="inquiry-email" type="email" autoComplete="email" required maxLength={320} value={inquiryFields.email} onChange={(event) => setInquiryFields((current) => ({ ...current, email: event.target.value }))} />
                          </label>
                          <label htmlFor="inquiry-phone">Phone number <span className="customer-optional-label">Optional</span>
                            <input id="inquiry-phone" type="tel" autoComplete="tel" maxLength={24} pattern="[+0-9 ()-]{7,24}" value={inquiryFields.phone} onChange={(event) => setInquiryFields((current) => ({ ...current, phone: event.target.value }))} />
                          </label>
                        </>
                      )}
                      <label htmlFor="inquiry-message">Message
                        <textarea id="inquiry-message" required minLength={10} maxLength={2000} rows={4} value={inquiryFields.message} onChange={(event) => setInquiryFields((current) => ({ ...current, message: event.target.value }))} placeholder="Tell the owner what you would like to know." />
                      </label>
                      {inquiryError && <p className="customer-inline-error" role="alert">{inquiryError}</p>}
                      {inquirySuccess && <p className="property-inquiry-success" role="status">{inquirySuccess}</p>}
                      <button className="button button-primary" type="submit" disabled={isSubmittingInquiry}>
                        {isSubmittingInquiry ? "Sending…" : "Send inquiry"}
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <>
                  <p className="modal-disclaimer">This is demonstration content, not a real property listing. Property enquiry features are planned for a future phase.</p>
                  <Link className="button button-primary" to="/contact" onClick={onClose}>
                    Get in touch <ArrowUpRight size={17} />
                  </Link>
                </>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
