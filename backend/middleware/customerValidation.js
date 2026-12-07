import { body, matchedData, param, query } from "express-validator";
import { requestValidation } from "./requestValidation.js";

function rejectUnknownFields(allowedFields) {
  const allowed = new Set(allowedFields);
  return function rejectUnsupportedFields(request, response, next) {
    const unknownFields = Object.keys(request.body ?? {}).filter((field) => !allowed.has(field));
    if (unknownFields.length > 0) {
      return response.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "The request includes unsupported fields.",
          details: unknownFields.map((field) => ({ field, message: "This field cannot be set." })),
        },
      });
    }
    return next();
  };
}

function rejectUnknownQueryFields(allowedFields) {
  const allowed = new Set(allowedFields);
  return function rejectUnsupportedQueryFields(request, response, next) {
    const unknownFields = Object.keys(request.query).filter((field) => !allowed.has(field));
    if (unknownFields.length > 0) {
      return response.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "The request includes unsupported query parameters.",
          details: unknownFields.map((field) => ({ field, message: "This query parameter is not supported." })),
        },
      });
    }
    return next();
  };
}

export const customerPropertyIdValidation = [
  param("propertyId").isUUID().withMessage("Property identifier is invalid."),
  requestValidation,
];

export const customerProfileValidation = [
  rejectUnknownFields(["fullName", "phone"]),
  body("fullName")
    .isString().withMessage("Enter your full name.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 }).withMessage("Name must be between 2 and 120 characters."),
  body("phone")
    .optional({ values: "falsy" })
    .isString().withMessage("Enter a valid phone number.")
    .bail()
    .trim()
    .matches(/^[+0-9 ()-]{7,24}$/).withMessage("Enter a valid phone number."),
  requestValidation,
];

export const customerFavoritesPaginationValidation = [
  rejectUnknownQueryFields(["page", "limit"]),
  query("page").optional().isInt({ min: 1, max: 1000000 }).withMessage("page must be a positive whole number.").bail().toInt(),
  query("limit").optional().isInt({ min: 1, max: 48 }).withMessage("limit must be between 1 and 48.").bail().toInt(),
  requestValidation,
  (request, _response, next) => {
    const filters = matchedData(request, { locations: ["query"], includeOptionals: false });
    request.customerPagination = {
      page: filters.page ?? 1,
      limit: filters.limit ?? 12,
    };
    return next();
  },
];
