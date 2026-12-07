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

export const ownerPropertyIdValidation = [
  param("id").isUUID().withMessage("Property identifier is invalid."),
  requestValidation,
];

export const ownerAvailabilityValidation = [
  ...ownerPropertyIdValidation,
  rejectUnknownFields(["status"]),
  body("status").isIn(["active", "inactive", "sold", "rented"]).withMessage("Choose a supported availability status."),
  requestValidation,
];

export const ownerInquiryIdValidation = [
  param("id").isUUID().withMessage("Inquiry identifier is invalid."),
  requestValidation,
];

export const ownerInquiryStatusValidation = [
  ...ownerInquiryIdValidation,
  rejectUnknownFields(["status"]),
  body("status").isIn(["new", "contacted", "closed"]).withMessage("Choose a supported inquiry status."),
  requestValidation,
];

export const ownerInquiryListValidation = [
  rejectUnknownQueryFields(["page", "limit", "status"]),
  query("page").optional().isInt({ min: 1, max: 1000000 }).withMessage("page must be a positive whole number.").bail().toInt(),
  query("limit").optional().isInt({ min: 1, max: 48 }).withMessage("limit must be between 1 and 48.").bail().toInt(),
  query("status").optional().isIn(["new", "contacted", "closed"]).withMessage("Choose a supported inquiry status."),
  requestValidation,
  (request, _response, next) => {
    const filters = matchedData(request, { locations: ["query"], includeOptionals: false });
    request.inquiryPagination = {
      page: filters.page ?? 1,
      limit: filters.limit ?? 12,
      status: filters.status ?? null,
    };
    return next();
  },
];
