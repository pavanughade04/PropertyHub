const apiBaseUrl = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest(path, { method = "GET", body, signal } = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    credentials: "include",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    if (response.ok) throw new ApiError("The server returned an unreadable response.", response.status);
  }

  if (!response.ok) {
    const error = payload.error ?? {};
    throw new ApiError(
      error.message || "The request could not be completed.",
      response.status,
      error.code,
      error.details,
    );
  }

  return payload;
}
