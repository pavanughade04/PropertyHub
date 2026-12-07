import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import { apiRequest } from "../services/api.js";

const CustomerFeaturesContext = createContext(null);

export function CustomerFeaturesProvider({ children }) {
  const { user } = useAuth();
  const customerId = user?.role === "customer" ? user.id : null;
  const [favoriteStatuses, setFavoriteStatuses] = useState(() => new Map());
  const [pendingFavorites, setPendingFavorites] = useState(() => new Set());
  const favoriteStatusesRef = useRef(favoriteStatuses);
  favoriteStatusesRef.current = favoriteStatuses;
  const favoriteChecks = useRef(new Map());
  const favoriteChanges = useRef(new Map());
  const propertyViews = useRef(new Map());

  const keyFor = useCallback((propertyId) => customerId ? `${customerId}:${propertyId}` : "", [customerId]);

  const cacheFavoriteStatus = useCallback((key, isFavorite) => {
    const next = new Map(favoriteStatusesRef.current);
    next.set(key, isFavorite);
    favoriteStatusesRef.current = next;
    setFavoriteStatuses(next);
  }, []);

  const markFavoritePending = useCallback((key, isPending) => {
    setPendingFavorites((current) => {
      const next = new Set(current);
      if (isPending) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const getFavoriteStatus = useCallback((propertyId) => {
    const key = keyFor(propertyId);
    return key ? favoriteStatuses.get(key) : undefined;
  }, [favoriteStatuses, keyFor]);

  const isFavoritePending = useCallback((propertyId) => {
    const key = keyFor(propertyId);
    return key ? pendingFavorites.has(key) : false;
  }, [keyFor, pendingFavorites]);

  const checkFavorite = useCallback((propertyId) => {
    if (!customerId) return Promise.resolve(undefined);
    const key = keyFor(propertyId);
    if (favoriteStatusesRef.current.has(key)) {
      return Promise.resolve(favoriteStatusesRef.current.get(key));
    }
    if (favoriteChecks.current.has(key)) return favoriteChecks.current.get(key);

    const request = (async () => {
      markFavoritePending(key, true);
      try {
        const response = await apiRequest(`/api/customer/favorites/check/${propertyId}`);
        cacheFavoriteStatus(key, Boolean(response.isFavorite));
        return Boolean(response.isFavorite);
      } finally {
        markFavoritePending(key, false);
        favoriteChecks.current.delete(key);
      }
    })();
    favoriteChecks.current.set(key, request);
    return request;
  }, [cacheFavoriteStatus, customerId, keyFor, markFavoritePending]);

  const toggleFavorite = useCallback((propertyId) => {
    if (!customerId) return Promise.reject(new Error("Sign in with a customer account to save properties."));
    const key = keyFor(propertyId);
    if (favoriteChanges.current.has(key)) return favoriteChanges.current.get(key);

    const request = (async () => {
      try {
        if (!favoriteStatusesRef.current.has(key)) await checkFavorite(propertyId);
        const wasFavorite = favoriteStatusesRef.current.get(key) === true;
        markFavoritePending(key, true);
        const response = await apiRequest(`/api/customer/favorites/${propertyId}`, {
          method: wasFavorite ? "DELETE" : "POST",
        });
        const isFavorite = Boolean(response.favorite?.isFavorite ?? response.isFavorite ?? !wasFavorite);
        cacheFavoriteStatus(key, isFavorite);
        return isFavorite;
      } finally {
        markFavoritePending(key, false);
        favoriteChanges.current.delete(key);
      }
    })();
    favoriteChanges.current.set(key, request);
    return request;
  }, [cacheFavoriteStatus, checkFavorite, customerId, keyFor, markFavoritePending]);

  const recordRecentlyViewed = useCallback((propertyId) => {
    if (!customerId) return Promise.resolve(null);
    const key = keyFor(propertyId);
    if (propertyViews.current.has(key)) return propertyViews.current.get(key);
    const request = apiRequest(`/api/customer/recently-viewed/${propertyId}`, { method: "POST" })
      .finally(() => propertyViews.current.delete(key));
    propertyViews.current.set(key, request);
    return request;
  }, [customerId, keyFor]);

  const value = useMemo(() => ({
    getFavoriteStatus,
    isFavoritePending,
    checkFavorite,
    toggleFavorite,
    recordRecentlyViewed,
  }), [getFavoriteStatus, isFavoritePending, checkFavorite, toggleFavorite, recordRecentlyViewed]);

  return <CustomerFeaturesContext.Provider value={value}>{children}</CustomerFeaturesContext.Provider>;
}

export function useCustomerFeatures() {
  const context = useContext(CustomerFeaturesContext);
  if (!context) throw new Error("useCustomerFeatures must be used within a CustomerFeaturesProvider.");
  return context;
}
