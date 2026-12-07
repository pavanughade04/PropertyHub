import { useState } from "react";
import { AuthError } from "../auth/AuthMessage.jsx";

const propertyTypes = [
  ["apartment", "Apartment"],
  ["flat", "Flat"],
  ["house", "House"],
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

const initialValues = {
  title: "",
  description: "",
  propertyPurpose: "sale",
  propertyType: "apartment",
  price: "",
  bedrooms: "",
  bathrooms: "",
  balconies: "",
  area: "",
  areaUnit: "sqft",
  furnishingStatus: "",
  parkingSpaces: "",
  floorNumber: "",
  totalFloors: "",
  address: "",
  locality: "",
  city: "",
  district: "",
  state: "",
  postalCode: "",
  latitude: "",
  longitude: "",
  amenities: [],
};

function getInitialValues(property) {
  if (!property) return initialValues;
  return {
    ...initialValues,
    ...property,
    bedrooms: property.bedrooms ?? "",
    bathrooms: property.bathrooms ?? "",
    balconies: property.balconies ?? "",
    furnishingStatus: property.furnishingStatus ?? "",
    parkingSpaces: property.parkingSpaces ?? "",
    floorNumber: property.floorNumber ?? "",
    totalFloors: property.totalFloors ?? "",
    locality: property.locality ?? "",
    district: property.district ?? "",
    postalCode: property.postalCode ?? "",
    latitude: property.latitude ?? "",
    longitude: property.longitude ?? "",
    amenities: property.amenities?.map((amenity) => amenity.id) ?? [],
  };
}

function optionalValue(value) {
  return value === "" ? null : value;
}

function makePayload(values) {
  return {
    title: values.title.trim(),
    description: String(values.description ?? "").trim() || null,
    propertyPurpose: values.propertyPurpose,
    propertyType: values.propertyType,
    price: values.price,
    bedrooms: optionalValue(values.bedrooms),
    bathrooms: optionalValue(values.bathrooms),
    balconies: optionalValue(values.balconies),
    area: values.area,
    areaUnit: values.areaUnit,
    furnishingStatus: optionalValue(values.furnishingStatus),
    parkingSpaces: optionalValue(values.parkingSpaces),
    floorNumber: optionalValue(values.floorNumber),
    totalFloors: optionalValue(values.totalFloors),
    address: values.address.trim(),
    locality: optionalValue(values.locality.trim()),
    city: values.city.trim(),
    district: optionalValue(values.district.trim()),
    state: values.state.trim(),
    postalCode: optionalValue(values.postalCode.trim()),
    latitude: optionalValue(values.latitude),
    longitude: optionalValue(values.longitude),
    amenities: values.amenities,
  };
}

export default function PropertyForm({ property, amenities, onSubmit, submitting, error, submitLabel }) {
  const [values, setValues] = useState(() => getInitialValues(property));

  function updateField(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function toggleAmenity(amenityId) {
    setValues((current) => ({
      ...current,
      amenities: current.amenities.includes(amenityId)
        ? current.amenities.filter((id) => id !== amenityId)
        : [...current.amenities, amenityId],
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(makePayload(values));
  }

  return (
    <form className="pm-form" onSubmit={handleSubmit}>
      <div className="pm-form-grid">
        <label className="pm-field pm-field-wide">
          Property title *
          <input name="title" value={values.title} onChange={updateField} maxLength={180} required />
        </label>
        <label className="pm-field">
          Purpose *
          <select name="propertyPurpose" value={values.propertyPurpose} onChange={updateField} required>
            <option value="sale">For sale</option>
            <option value="rent">For rent</option>
          </select>
        </label>
        <label className="pm-field">
          Property type *
          <select name="propertyType" value={values.propertyType} onChange={updateField} required>
            {propertyTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label className="pm-field">
          Price in INR *
          <input name="price" type="number" min="0" max="9999999999999.99" step="0.01" value={values.price} onChange={updateField} required />
        </label>
        <label className="pm-field">
          Area *
          <input name="area" type="number" min="0.01" max="9999999999.99" step="0.01" value={values.area} onChange={updateField} required />
        </label>
        <label className="pm-field">
          Area unit *
          <select name="areaUnit" value={values.areaUnit} onChange={updateField} required>
            <option value="sqft">Square feet</option>
            <option value="sqm">Square metres</option>
            <option value="acre">Acres</option>
          </select>
        </label>
        <label className="pm-field">
          Bedrooms
          <input name="bedrooms" type="number" min="0" max="32767" step="1" value={values.bedrooms} onChange={updateField} />
        </label>
        <label className="pm-field">
          Bathrooms
          <input name="bathrooms" type="number" min="0" max="999.9" step="0.1" value={values.bathrooms} onChange={updateField} />
        </label>
        <label className="pm-field">
          Balconies
          <input name="balconies" type="number" min="0" max="32767" step="1" value={values.balconies} onChange={updateField} />
        </label>
        <label className="pm-field">
          Furnishing
          <select name="furnishingStatus" value={values.furnishingStatus} onChange={updateField}>
            <option value="">Not specified</option>
            <option value="unfurnished">Unfurnished</option>
            <option value="semi_furnished">Semi-furnished</option>
            <option value="furnished">Furnished</option>
          </select>
        </label>
        <label className="pm-field">
          Parking spaces
          <input name="parkingSpaces" type="number" min="0" max="32767" step="1" value={values.parkingSpaces} onChange={updateField} />
        </label>
        <label className="pm-field">
          Floor number <span>(basements may be negative)</span>
          <input name="floorNumber" type="number" min="-1000" max="100000" step="1" value={values.floorNumber} onChange={updateField} />
        </label>
        <label className="pm-field">
          Total floors
          <input name="totalFloors" type="number" min="1" max="100000" step="1" value={values.totalFloors} onChange={updateField} />
        </label>
        <label className="pm-field pm-field-wide">
          Street address *
          <input name="address" value={values.address} onChange={updateField} maxLength={1000} required />
        </label>
        <label className="pm-field">
          Locality
          <input name="locality" value={values.locality} onChange={updateField} maxLength={160} />
        </label>
        <label className="pm-field">
          District
          <input name="district" value={values.district} onChange={updateField} maxLength={120} />
        </label>
        <label className="pm-field">
          City *
          <input name="city" value={values.city} onChange={updateField} maxLength={120} required />
        </label>
        <label className="pm-field">
          State *
          <input name="state" value={values.state} onChange={updateField} maxLength={120} required />
        </label>
        <label className="pm-field">
          Postal code
          <input name="postalCode" value={values.postalCode} onChange={updateField} maxLength={16} />
        </label>
        <label className="pm-field">
          Latitude
          <input name="latitude" type="number" min="-90" max="90" step="any" value={values.latitude} onChange={updateField} />
        </label>
        <label className="pm-field">
          Longitude
          <input name="longitude" type="number" min="-180" max="180" step="any" value={values.longitude} onChange={updateField} />
        </label>
        <label className="pm-field pm-field-wide">
          Description
          <textarea name="description" rows="5" maxLength={5000} value={values.description ?? ""} onChange={updateField} />
        </label>
      </div>

      <fieldset className="pm-amenities">
        <legend>Amenities</legend>
        {amenities.length === 0 ? (
          <p className="pm-muted">Amenities are not available yet.</p>
        ) : (
          <div className="pm-amenity-grid">
            {amenities.map((amenity) => (
              <label className="pm-checkbox" key={amenity.id}>
                <input
                  type="checkbox"
                  checked={values.amenities.includes(amenity.id)}
                  onChange={() => toggleAmenity(amenity.id)}
                />
                <span>{amenity.name}</span>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <p className="pm-form-note">New and edited listings are submitted for admin review. Owner and review fields are managed securely by PropertyHub.</p>
      <AuthError>{error}</AuthError>
      <button className="button button-primary pm-submit" type="submit" disabled={submitting}>
        {submitting ? "Saving property…" : submitLabel}
      </button>
    </form>
  );
}
