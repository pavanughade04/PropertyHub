const stateChangingMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function createOriginGuard(clientOrigin, isProduction) {
  return function originGuard(request, response, next) {
    if (!stateChangingMethods.has(request.method)) return next();

    const origin = request.get("origin");
    if ((isProduction && !origin) || (origin && origin !== clientOrigin)) {
      return response.status(403).json({
        error: { code: "INVALID_ORIGIN", message: "This request origin is not allowed." },
      });
    }

    return next();
  };
}
