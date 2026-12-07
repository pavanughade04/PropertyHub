import { useState } from "react";
import { ImagePlus, Star, Trash2 } from "lucide-react";
import { apiRequest } from "../../services/api.js";
import { AuthError } from "../auth/AuthMessage.jsx";

export default function PropertyImageManager({ propertyId, images, onRefresh }) {
  const [imageUrl, setImageUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [makePrimary, setMakePrimary] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function addImage(event) {
    event.preventDefault();
    setBusyAction("add");
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/owner/properties/${propertyId}/images`, {
        method: "POST",
        body: { imageUrl, altText: altText.trim() || null, isPrimary: makePrimary },
      });
      setImageUrl("");
      setAltText("");
      setMakePrimary(false);
      setMessage(response.message);
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyAction("");
    }
  }

  async function setPrimary(imageId) {
    setBusyAction(imageId);
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/owner/properties/${propertyId}/images/${imageId}/primary`, { method: "PATCH" });
      setMessage(response.message);
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyAction("");
    }
  }

  async function removeImage(image) {
    if (!window.confirm("Remove this image from the property?")) return;
    setBusyAction(image.id);
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/owner/properties/${propertyId}/images/${image.id}`, { method: "DELETE" });
      setMessage(response.message);
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyAction("");
    }
  }

  return (
    <section className="pm-panel pm-image-manager" aria-labelledby="property-images-heading">
      <div className="pm-panel-heading">
        <div>
          <p className="eyebrow">Property media</p>
          <h2 id="property-images-heading">Images</h2>
        </div>
        <span className="pm-muted">{images.length} / 12</span>
      </div>
      <p className="pm-image-notice">
        Cloudinary upload is not configured. Add public HTTPS image URLs; PropertyHub does not upload files or remove remote assets.
      </p>
      <form className="pm-image-form" onSubmit={addImage}>
        <label className="pm-field">
          Public HTTPS image URL *
          <input type="url" required value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://example.com/property-image.jpg" />
        </label>
        <label className="pm-field">
          Alternative text
          <input maxLength={250} value={altText} onChange={(event) => setAltText(event.target.value)} placeholder="Describe the property image" />
        </label>
        <label className="pm-checkbox">
          <input type="checkbox" checked={makePrimary} onChange={(event) => setMakePrimary(event.target.checked)} />
          <span>Make this the primary image</span>
        </label>
        <button className="button button-primary" type="submit" disabled={Boolean(busyAction) || images.length >= 12}>
          <ImagePlus size={16} /> {busyAction === "add" ? "Adding…" : "Add image URL"}
        </button>
      </form>
      <AuthError>{error}</AuthError>
      {message && <p className="pm-success" role="status">{message}</p>}
      {images.length === 0 ? (
        <p className="pm-empty-inline">No image URLs have been added.</p>
      ) : (
        <div className="pm-image-grid">
          {images.map((image) => (
            <article className="pm-image-item" key={image.id}>
              <img src={image.imageUrl} alt={image.altText || "Property"} loading="lazy" referrerPolicy="no-referrer" />
              <div className="pm-image-actions">
                {image.isPrimary ? <span className="pm-primary-label"><Star size={14} fill="currentColor" /> Primary</span> : (
                  <button type="button" className="pm-text-button" onClick={() => setPrimary(image.id)} disabled={Boolean(busyAction)}>
                    Set primary
                  </button>
                )}
                <button type="button" className="pm-icon-button" aria-label="Remove image" onClick={() => removeImage(image)} disabled={Boolean(busyAction)}>
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
