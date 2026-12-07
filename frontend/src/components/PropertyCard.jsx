import { ArrowUpRight, Bath, BedDouble, Maximize2, MapPin } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { formatPrice, imageUrl } from "../data/marketplace.js";
import FavoriteButton from "./customer/FavoriteButton.jsx";

export default function PropertyCard({ property, onDetails, onFavoriteChange, index = 0 }) {
  const reduceMotion = useReducedMotion();
  const isPublicListing = property.propertyPurpose === "sale" || property.propertyPurpose === "rent";
  const transaction = isPublicListing
    ? property.propertyPurpose === "sale" ? "buy" : "rent"
    : property.transaction;
  const propertyImage = isPublicListing
    ? property.primaryImage?.imageUrl
    : imageUrl(property.image, 900);
  const imageAlt = isPublicListing
    ? property.primaryImage?.altText || `${property.title} property`
    : property.imageAlt;
  const areaUnits = { sqft: "sq ft", sqm: "sq m", acre: "acres" };
  const location = [property.locality, property.city, property.state].filter(Boolean).join(", ");
  const typeLabel = property.propertyType
    ? property.propertyType.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : property.type;

  return (
    <motion.article
      className="property-card"
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : Math.min(index * 0.07, 0.28) }}
    >
      <div className="property-image-wrap">
        {propertyImage ? (
          <img src={propertyImage} alt={imageAlt} loading="lazy" referrerPolicy={isPublicListing ? "no-referrer" : undefined} />
        ) : <div className="property-image-placeholder" aria-label="No property image available">Image coming soon</div>}
        {(!isPublicListing || property.isDemo) && (
          <span className="demo-pill">{property.isDemo ? "Illustrative demo" : "Sample listing"}</span>
        )}
        <span className={`transaction-pill transaction-${transaction}`}>
          {transaction === "buy" ? "For sale" : transaction === "rent" ? "For rent" : "Commercial"}
        </span>
        {isPublicListing && <FavoriteButton propertyId={property.id} onChange={onFavoriteChange} />}
      </div>
      <div className="property-card-body">
        <div className="property-location">
          <MapPin size={14} aria-hidden="true" />
          <span>{location}</span>
        </div>
        <h3>{property.title}</h3>
        <div className="property-type-label">{typeLabel}</div>
        <div className="property-price">{formatPrice(property.price, transaction, property.pricePeriod)}</div>
        <div className="property-specs" aria-label="Property details">
          {property.bedrooms > 0 && <span><BedDouble size={15} /> {property.bedrooms} beds</span>}
          {property.bathrooms > 0 && <span><Bath size={15} /> {property.bathrooms} baths</span>}
          <span><Maximize2 size={14} /> {Number(property.area).toLocaleString("en-IN")} {areaUnits[property.areaUnit] ?? "sq ft"}</span>
        </div>
        <button className="property-details-link" type="button" onClick={() => onDetails(property)}>
          View details <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
    </motion.article>
  );
}
