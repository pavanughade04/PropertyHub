const trackingParameter = /^utm_[a-z0-9_]+$/i;

export function buildPropertySearchApiUrl(pathname, search) {
  if (pathname !== "/properties") return null;

  const params = new URLSearchParams(search);
  for (const key of [...params.keys()]) {
    if (trackingParameter.test(key)) params.delete(key);
  }
  const query = params.toString();
  return `/api/properties${query ? `?${query}` : ""}`;
}
