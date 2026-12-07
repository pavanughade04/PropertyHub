export function errorHandler(error, _request, response, next) {
  if (response.headersSent) return next(error);

  const status = Number(error.status ?? error.statusCode) || 500;
  const publicError = status >= 500
    ? { code: "INTERNAL_ERROR", message: "Internal server error." }
    : error.expose === true
      ? { code: error.code ?? "REQUEST_ERROR", message: error.message }
      : { code: "REQUEST_ERROR", message: "The request could not be completed." };

  console.error("api.request.error", { status, code: error.code ?? "UNEXPECTED_ERROR" });
  return response.status(status).json({ error: publicError });
}
