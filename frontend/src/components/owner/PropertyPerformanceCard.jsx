import { ArrowUpRight, Eye, Image as ImageIcon } from "lucide-react";
import { Link } from "react-router-dom";
import PropertyStatusBadge from "../property/PropertyStatusBadge.jsx";

export default function PropertyPerformanceCard({ property, views = property.totalViews ?? property.viewCount ?? 0 }) {
  return (
    <article className="owner-performance-card">
      <div className="owner-performance-image">
        {property.primaryImage?.imageUrl
          ? <img src={property.primaryImage.imageUrl} alt={property.primaryImage.altText || property.title} loading="lazy" referrerPolicy="no-referrer" />
          : <ImageIcon size={22} aria-hidden="true" />}
        <PropertyStatusBadge status={property.propertyStatus} />
      </div>
      <div className="owner-performance-body">
        <p className="owner-performance-location">{[property.city, property.state].filter(Boolean).join(", ")}</p>
        <h3>{property.title}</h3>
        <div className="owner-performance-meta">
          <span><Eye size={14} aria-hidden="true" /> {Number(views).toLocaleString("en-IN")} views</span>
          {property.imageCount !== undefined && (
            <span><ImageIcon size={14} aria-hidden="true" /> {property.imageCount} images</span>
          )}
        </div>
        <Link className="customer-text-link" to={`/owner/properties/${property.id}/edit`}>
          Manage listing <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
