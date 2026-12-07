import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useCustomerFeatures } from "../../context/CustomerFeaturesContext.jsx";

export default function FavoriteButton({ propertyId, onChange, inline = false }) {
  const { user, isLoading } = useAuth();
  const { getFavoriteStatus, isFavoritePending, checkFavorite, toggleFavorite } = useCustomerFeatures();
  const location = useLocation();
  const [loginPrompt, setLoginPrompt] = useState(false);
  const [error, setError] = useState("");
  const status = getFavoriteStatus(propertyId);
  const pending = isFavoritePending(propertyId);
  const isCustomer = user?.role === "customer";

  useEffect(() => {
    if (!isCustomer || !propertyId) return;
    checkFavorite(propertyId).catch((requestError) => setError(requestError.message));
  }, [checkFavorite, isCustomer, propertyId]);

  if (isLoading || (user && !isCustomer)) return null;

  async function handleClick() {
    if (!isCustomer) {
      setLoginPrompt(true);
      return;
    }

    setLoginPrompt(false);
    setError("");
    try {
      const isFavorite = await toggleFavorite(propertyId);
      onChange?.(isFavorite);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function retryCheck() {
    setError("");
    try {
      await checkFavorite(propertyId);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <>
      <button
        className={`${inline ? "customer-favorite-inline" : "favorite-button"}${status ? " is-favorite" : ""}`}
        type="button"
        aria-label={status ? "Remove from saved properties" : "Save property"}
        aria-pressed={status ?? false}
        aria-busy={pending}
        disabled={isCustomer && (pending || status === undefined)}
        onClick={handleClick}
      >
        <Heart size={inline ? 18 : 19} fill={status ? "currentColor" : "none"} />
      </button>
      {loginPrompt && (
        <span className={`favorite-guidance${inline ? " favorite-guidance-inline" : ""}`} role="status">
          Sign in with a customer account to save properties.{" "}
          <Link to="/login" state={{ from: `${location.pathname}${location.search}` }}>Log in</Link>
        </span>
      )}
      {error && (
        <span className={`favorite-guidance favorite-guidance-error${inline ? " favorite-guidance-inline" : ""}`} role="alert">
          {error} <button type="button" className="favorite-guidance-retry" onClick={retryCheck}>Try again</button>
        </span>
      )}
    </>
  );
}
