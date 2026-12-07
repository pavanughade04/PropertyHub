import { validationResult } from "express-validator";

export function requestValidation(request, response, next) {
  const errors = validationResult(request);
  if (errors.isEmpty()) return next();

  return response.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Please check the highlighted information and try again.",
      details: errors.array({ onlyFirstError: true }).map(({ path, msg }) => ({
        field: path,
        message: msg,
      })),
    },
  });
}
