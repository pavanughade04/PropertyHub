import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownUp, ChevronLeft, ChevronRight, MapPin, RotateCcw, Search, SlidersHorizontal,
} from "lucide-react";
import { useLocation, useSearchParams } from "react-router-dom";
import PropertyCard from "../components/PropertyCard.jsx";
import PropertyDetailsModal from "../components/PropertyDetailsModal.jsx";
import LocationAutocomplete from "../components/LocationAutocomplete.jsx";
import Reveal from "../components/Reveal.jsx";
import { apiRequest } from "../services/api.js";
import { buildPropertySearchApiUrl } from "../utils/propertySearchUrl.js";

const defaultFilters = {
  q: "",
  city: "",
  state: "",
  district: "",
  locality: "",
  state_id: "",
  district_id: "",
  city_id: "",
  locality_id: "",
  postal_code: "",
  purpose: "",
  type: "",
  min_price: "",
  max_price: "",
  bedrooms: "",
  bathrooms: "",
  min_area: "",
  max_area: "",
  area_unit: "",
  furnishing_status: "",
  amenities: [],
  sort_by: "newest",
  sort_order: "",
  page: "1",
  limit: "12",
};

const legacyTypeMap = {
  apartments: "apartment",
  "independent house": "house",
  "independent houses": "house",
  villas: "villa",
  "plot & land": "plot",
  "plots & land": "plot",
  "commercial space": "commercial",
  "commercial spaces": "commercial",
  "office space": "office",
  "office spaces": "office",
};

const typeOptions = [
  ["apartment", "Apartment"],
  ["flat", "Flat"],
  ["house", "Independent house"],
  ["villa", "Villa"],
  ["plot", "Plot"],
  ["land", "Land"],
  ["commercial", "Commercial"],
  ["office", "Office"],
  ["shop", "Shop"],
  ["warehouse", "Warehouse"],
  ["industrial", "Industrial"],
  ["farmhouse", "Farmhouse"],
  ["studio", "Studio"],
  ["building", "Building"],
  ["other", "Other"],
];

const queryKeys = new Set([
  ...Object.keys(defaultFilters),
  "location", "transaction", "maxPrice",
]);
const textFilterKeys = ["q", "city", "state", "district", "locality", "postal_code"];

function parseSearchParams(params) {
  const filters = { ...defaultFilters };
  for (const key of Object.keys(defaultFilters)) {
    if (key !== "amenities" && params.has(key)) filters[key] = params.get(key);
  }
  if (!params.has("q") && params.has("location")) filters.q = params.get("location") ?? "";
  if (!params.has("max_price") && params.has("maxPrice")) filters.max_price = params.get("maxPrice") ?? "";
  if (!params.has("purpose")) {
    const transaction = params.get("transaction");
    if (transaction === "buy") filters.purpose = "sale";
    if (transaction === "rent") filters.purpose = "rent";
    if (transaction === "commercial" && !filters.type) filters.type = "commercial";
  }
  if (filters.type) filters.type = legacyTypeMap[filters.type.toLowerCase()] ?? filters.type.toLowerCase();
  if (filters.sort_by === "price-low") filters.sort_by = "price_low_to_high";
  if (filters.sort_by === "price-high") filters.sort_by = "price_high_to_low";
  filters.amenities = params.getAll("amenities").flatMap((slug) => slug.split(",")).map((slug) => slug.trim().toLowerCase()).filter(Boolean);
  return filters;
}

function toSearchParams(filters) {
  const params = new URLSearchParams();
  for (const key of textFilterKeys) {
    const value = filters[key]?.trim();
    if (value) params.set(key, value);
  }
  const simpleKeys = [
    "purpose", "type", "min_price", "max_price", "bedrooms", "bathrooms",
    "min_area", "max_area", "area_unit", "furnishing_status",
    "state_id", "district_id", "city_id", "locality_id",
  ];
  for (const key of simpleKeys) {
    if (filters[key] !== "") params.set(key, filters[key]);
  }
  for (const slug of filters.amenities) params.append("amenities", slug);
  if (filters.sort_by && filters.sort_by !== "newest") params.set("sort_by", filters.sort_by);
  if (filters.sort_order) params.set("sort_order", filters.sort_order);
  if (filters.page !== "1") params.set("page", filters.page);
  if (filters.limit !== "12") params.set("limit", filters.limit);
  return params;
}

function displayType(type) {
  return typeOptions.find(([value]) => value === type)?.[1] ?? type;
}

function activeFilters(filters, amenities) {
  const tags = [];
  const add = (value, label) => { if (value) tags.push(label); };
  add(filters.q, `Search: ${filters.q}`);
  add(filters.city, `City: ${filters.city}`);
  add(filters.state, `State: ${filters.state}`);
  add(filters.district, `District: ${filters.district}`);
  add(filters.locality, `Locality: ${filters.locality}`);
  add(filters.postal_code, `PIN: ${filters.postal_code}`);
  add(filters.purpose, filters.purpose === "sale" ? "Buy" : "Rent");
  add(filters.type, displayType(filters.type));
  if (filters.min_price || filters.max_price) tags.push(`Price: ${filters.min_price || "₹0"} – ${filters.max_price || "No limit"}`);
  add(filters.bedrooms, `${filters.bedrooms} bedrooms`);
  add(filters.bathrooms, `${filters.bathrooms}+ bathrooms`);
  if (filters.min_area || filters.max_area || filters.area_unit) {
    tags.push(filters.min_area || filters.max_area
      ? `Area: ${filters.min_area || "Any"} – ${filters.max_area || "Any"} ${filters.area_unit || ""}`
      : `Area unit: ${filters.area_unit}`);
  }
  add(filters.furnishing_status, filters.furnishing_status.replace("_", " "));
  for (const slug of filters.amenities) {
    const name = amenities.find((amenity) => amenity.slug === slug)?.name ?? slug.replace(/-/g, " ");
    tags.push(name);
  }
  return tags;
}

function requestErrorMessage(error) {
  const detail = error.details?.map((item) => item.message).filter(Boolean).join(" ");
  return detail ? `${error.message} ${detail}` : error.message;
}

export default function Properties() {
  const reduceMotion = useReducedMotion();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchString = searchParams.toString();
  const searchApiUrl = buildPropertySearchApiUrl(location.pathname, searchString);
  const urlFilters = useMemo(() => parseSearchParams(new URLSearchParams(searchString)), [searchString]);
  const [filters, setFilters] = useState(urlFilters);
  const [locationInput, setLocationInput] = useState(
    urlFilters.locality || urlFilters.city || urlFilters.district || urlFilters.state,
  );
  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [amenities, setAmenities] = useState([]);
  const [amenityError, setAmenityError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedProperty, setSelectedProperty] = useState(null);
  const currentHasUnknownParams = [...searchParams.keys()].some((key) => !queryKeys.has(key));

  useEffect(() => {
    setFilters(urlFilters);
    setLocationInput(urlFilters.locality || urlFilters.city || urlFilters.district || urlFilters.state);
  }, [urlFilters]);

  useEffect(() => {
    if (currentHasUnknownParams) return undefined;
    const nextParams = toSearchParams(filters);
    if (nextParams.toString() === searchString) return undefined;
    const timer = window.setTimeout(() => setSearchParams(nextParams, { replace: true }), 400);
    return () => window.clearTimeout(timer);
  }, [currentHasUnknownParams, filters, searchString, setSearchParams]);

  useEffect(() => {
    if (!searchApiUrl) return undefined;
    const controller = new AbortController();
    setIsLoading(true);
    setError("");
    apiRequest(searchApiUrl, { signal: controller.signal })
      .then((response) => {
        setProperties(response.data.properties);
        setPagination(response.data.pagination);
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;
        setError(requestErrorMessage(requestError));
        setProperties([]);
        setPagination(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [searchApiUrl]);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/api/properties/amenities", { signal: controller.signal })
      .then((response) => setAmenities(response.amenities))
      .catch((requestError) => {
        if (!controller.signal.aborted) setAmenityError(requestError.message);
      });
    return () => controller.abort();
  }, []);

  function updateFilter(key, value) {
    setFilters((current) => {
      const next = { ...current, [key]: value, page: "1" };
      const locationIdKeys = {
        state: ["state_id", "district_id", "city_id", "locality_id"],
        district: ["district_id", "city_id", "locality_id"],
        city: ["city_id", "locality_id"],
        locality: ["locality_id"],
      }[key] ?? [];
      for (const locationIdKey of locationIdKeys) next[locationIdKey] = "";
      return next;
    });
  }

  function updateLocationInput(value) {
    setLocationInput(value);
    setFilters((current) => ({
      ...current,
      city: value,
      state: "",
      district: "",
      locality: "",
      state_id: "",
      district_id: "",
      city_id: "",
      locality_id: "",
      page: "1",
    }));
  }

  function selectLocation(locationOption) {
    setFilters((current) => {
      const next = {
        ...current,
        state: "",
        district: "",
        city: "",
        locality: "",
        state_id: "",
        district_id: "",
        city_id: "",
        locality_id: "",
        page: "1",
      };
      if (locationOption.type === "state") {
        next.state = locationOption.name;
        next.state_id = locationOption.id;
      } else if (locationOption.type === "district") {
        next.state = locationOption.stateName;
        next.district = locationOption.name;
        next.state_id = locationOption.stateId;
        next.district_id = locationOption.id;
      } else if (locationOption.type === "city") {
        next.state = locationOption.stateName;
        next.city = locationOption.name;
        next.state_id = locationOption.stateId;
        next.city_id = locationOption.id;
      } else if (locationOption.type === "locality") {
        next.state = locationOption.stateName;
        next.city = locationOption.cityName ?? "";
        next.locality = locationOption.name;
        next.state_id = locationOption.stateId;
        next.city_id = locationOption.cityId ?? "";
        next.locality_id = locationOption.cityId ? locationOption.id : "";
        if (!locationOption.cityId) {
          next.district = locationOption.districtName ?? "";
          next.district_id = locationOption.districtId ?? "";
        }
      }
      return next;
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const next = { ...filters, page: "1" };
    setFilters(next);
    setSearchParams(toSearchParams(next));
  }

  function clearFilters() {
    setFilters({ ...defaultFilters, amenities: [] });
    setSearchParams(new URLSearchParams());
  }

  function changePage(page) {
    const next = { ...filters, page: String(page) };
    setFilters(next);
    setSearchParams(toSearchParams(next));
  }

  function toggleAmenity(slug, checked) {
    const nextAmenities = checked
      ? [...filters.amenities, slug]
      : filters.amenities.filter((item) => item !== slug);
    updateFilter("amenities", nextAmenities);
  }

  const filterTags = activeFilters(filters, amenities);
  const hasActiveFilters = filterTags.length > 0;
  const pageNumber = Number(pagination?.page ?? filters.page);
  const totalPages = pagination?.totalPages ?? 0;

  return (
    <>
      <section className="page-banner properties-banner">
        <div className="container page-banner-content">
          <Reveal>
            <p className="eyebrow eyebrow-light">Property discovery</p>
            <h1>Find a place<br /><span>that feels like yours.</span></h1>
            <p>Search approved property listings by location, budget, space and the details that matter to you.</p>
          </Reveal>
          <div className="banner-note"><span className="demo-dot" /> Approved listings · Across India</div>
        </div>
      </section>

      <section className="properties-page-section">
        <div className="container">
          <form className="discovery-search" onSubmit={handleSubmit}>
            <label className="discovery-location">
              <span><Search size={16} /> Search properties</span>
              <input
                type="search"
                value={filters.q}
                onChange={(event) => updateFilter("q", event.target.value)}
                placeholder="Title, city, neighbourhood, PIN..."
                aria-label="Search title, description, city, locality, district, state or postal code"
              />
            </label>
            <div className="discovery-location-filter">
              <span><MapPin size={16} /> Location</span>
              <LocationAutocomplete
                ariaLabel="Filter by state, district, city or locality"
                value={locationInput}
                onChange={updateLocationInput}
                onSelect={selectLocation}
                placeholder="Any Indian location"
              />
            </div>
            <label>
              <span><SlidersHorizontal size={16} /> Purpose</span>
              <select value={filters.purpose} onChange={(event) => updateFilter("purpose", event.target.value)} aria-label="Property purpose">
                <option value="">Buy or rent</option>
                <option value="sale">Buy</option>
                <option value="rent">Rent</option>
              </select>
            </label>
            <button type="submit" className="search-submit filter-search">
              <Search size={17} /><span>Search</span>
            </button>
          </form>

          <details className="discovery-advanced">
            <summary><SlidersHorizontal size={16} /> Advanced filters <span>{filterTags.length ? `${filterTags.length} active` : "Optional"}</span></summary>
            <div className="discovery-filter-grid">
              <label>
                <span>State</span>
                <input value={filters.state} onChange={(event) => updateFilter("state", event.target.value)} placeholder="Any state" />
              </label>
              <label>
                <span>District</span>
                <input value={filters.district} onChange={(event) => updateFilter("district", event.target.value)} placeholder="Any district" />
              </label>
              <label>
                <span>Locality</span>
                <input value={filters.locality} onChange={(event) => updateFilter("locality", event.target.value)} placeholder="Neighbourhood" />
              </label>
              <label>
                <span>Postal code</span>
                <input value={filters.postal_code} onChange={(event) => updateFilter("postal_code", event.target.value)} inputMode="numeric" placeholder="PIN code" />
              </label>
              <label>
                <span>Property type</span>
                <select value={filters.type} onChange={(event) => updateFilter("type", event.target.value)}>
                  <option value="">All property types</option>
                  {typeOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
              <label>
                <span>Minimum price (₹)</span>
                <input type="number" min="0" step="1" value={filters.min_price} onChange={(event) => updateFilter("min_price", event.target.value)} placeholder="No minimum" />
              </label>
              <label>
                <span>Maximum price (₹)</span>
                <input type="number" min="0" step="1" value={filters.max_price} onChange={(event) => updateFilter("max_price", event.target.value)} placeholder="No maximum" />
              </label>
              <label>
                <span>Bedrooms</span>
                <select value={filters.bedrooms} onChange={(event) => updateFilter("bedrooms", event.target.value)}>
                  <option value="">Any</option>
                  <option value="0">No bedrooms / land</option>
                  {[1, 2, 3, 4, 5, 6].map((number) => <option value={number} key={number}>{number} BHK</option>)}
                </select>
              </label>
              <label>
                <span>Minimum bathrooms</span>
                <select value={filters.bathrooms} onChange={(event) => updateFilter("bathrooms", event.target.value)}>
                  <option value="">Any</option>
                  {[1, 2, 3, 4, 5].map((number) => <option value={number} key={number}>{number}+ bathrooms</option>)}
                </select>
              </label>
              <label>
                <span>Minimum area</span>
                <input type="number" min="0.01" step="any" value={filters.min_area} onChange={(event) => updateFilter("min_area", event.target.value)} placeholder="No minimum" />
              </label>
              <label>
                <span>Maximum area</span>
                <input type="number" min="0.01" step="any" value={filters.max_area} onChange={(event) => updateFilter("max_area", event.target.value)} placeholder="No maximum" />
              </label>
              <label>
                <span>Area unit</span>
                <select value={filters.area_unit} onChange={(event) => updateFilter("area_unit", event.target.value)}>
                  <option value="">Any unit</option>
                  <option value="sqft">Square feet</option>
                  <option value="sqm">Square metres</option>
                  <option value="acre">Acres</option>
                </select>
              </label>
              <label>
                <span>Furnishing</span>
                <select value={filters.furnishing_status} onChange={(event) => updateFilter("furnishing_status", event.target.value)}>
                  <option value="">Any</option>
                  <option value="unfurnished">Unfurnished</option>
                  <option value="semi_furnished">Semi-furnished</option>
                  <option value="furnished">Furnished</option>
                </select>
              </label>
              <fieldset className="discovery-amenities">
                <legend>Amenities <small>(listings must have all selected)</small></legend>
                {amenityError ? <p className="discovery-amenity-error" role="alert">{amenityError}</p> : amenities.length === 0 ? (
                  <p className="discovery-filter-note">No amenities are currently available.</p>
                ) : (
                  <div className="discovery-amenity-list">
                    {amenities.map((amenity) => (
                      <label key={amenity.id}>
                        <input
                          type="checkbox"
                          checked={filters.amenities.includes(amenity.slug)}
                          onChange={(event) => toggleAmenity(amenity.slug, event.target.checked)}
                        />
                        {amenity.name}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            </div>
          </details>

          <div className="discovery-results-toolbar">
            <div className="results-summary">
              <div>
                <h2>Property listings</h2>
                <p aria-live="polite">
                  {isLoading ? "Searching approved listings…" : error ? "Search could not be completed." : `${(pagination?.total ?? 0).toLocaleString("en-IN")} ${pagination?.total === 1 ? "property" : "properties"} found`}
                </p>
              </div>
              {hasActiveFilters && (
                <button type="button" className="reset-filters" onClick={clearFilters}>
                  <RotateCcw size={14} /> Clear all
                </button>
              )}
            </div>
            <label className="discovery-sort">
              <ArrowDownUp size={15} aria-hidden="true" />
              <span>Sort by</span>
              <select value={filters.sort_by} onChange={(event) => updateFilter("sort_by", event.target.value)} aria-label="Sort properties">
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="price_low_to_high">Price: low to high</option>
                <option value="price_high_to_low">Price: high to low</option>
                <option value="area_low_to_high">Area: low to high</option>
                <option value="area_high_to_low">Area: high to low</option>
              </select>
            </label>
          </div>

          {filterTags.length > 0 && (
            <div className="active-filter-list" aria-label="Active filters">
              {filterTags.map((tag, index) => <span className="active-filter-chip" key={`${tag}-${index}`}>{tag}</span>)}
            </div>
          )}

          {error ? (
            <div className="empty-state discovery-error" role="alert">
              <span className="empty-icon"><Search size={24} /></span>
              <h3>We couldn’t complete that search.</h3>
              <p>{error}</p>
              <button className="button button-primary" type="button" onClick={clearFilters}>Clear filters <RotateCcw size={15} /></button>
            </div>
          ) : isLoading ? (
            <div className="discovery-loading" role="status"><span className="discovery-spinner" /> Loading property results…</div>
          ) : properties.length > 0 ? (
            <>
              <motion.div layout={!reduceMotion} className="property-grid">
                {properties.map((property, index) => (
                  <PropertyCard key={property.id} property={property} index={index} onDetails={setSelectedProperty} />
                ))}
              </motion.div>
              {pagination && pagination.totalPages > 1 && (
                <nav className="discovery-pagination" aria-label="Property result pages">
                  <button type="button" onClick={() => changePage(pageNumber - 1)} disabled={!pagination.hasPreviousPage}>
                    <ChevronLeft size={17} /> Previous
                  </button>
                  <span>Page {pagination.page} of {pagination.totalPages}</span>
                  <button type="button" onClick={() => changePage(pageNumber + 1)} disabled={!pagination.hasNextPage}>
                    Next <ChevronRight size={17} />
                  </button>
                </nav>
              )}
            </>
          ) : (
            <div className="empty-state">
              <span className="empty-icon"><Search size={24} /></span>
              <h3>No properties match these filters</h3>
              <p>Try a different location or relax one or more filters.</p>
              {hasActiveFilters && <button className="button button-primary" type="button" onClick={clearFilters}>Clear all filters <RotateCcw size={15} /></button>}
            </div>
          )}
        </div>
      </section>
      <PropertyDetailsModal property={selectedProperty} onClose={() => setSelectedProperty(null)} />
    </>
  );
}
