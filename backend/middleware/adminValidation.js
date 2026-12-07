import { body, matchedData, param, query } from "express-validator";
import { requestValidation } from "./requestValidation.js";

function rejectUnknownFields(allowedFields) {
  const allowed = new Set(allowedFields);
  return (request, response, next) => {
    const unknownFields = Object.keys(request.body ?? {}).filter((field) => !allowed.has(field));
    if (unknownFields.length) {
      return response.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "The request includes unsupported fields." },
      });
    }
    return next();
  };
}

function rejectUnknownQueryFields(allowedFields) {
  const allowed = new Set(allowedFields);
  return (request, response, next) => {
    const unknownFields = Object.keys(request.query).filter((field) => !allowed.has(field));
    if (unknownFields.length) {
      return response.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "The request includes unsupported query parameters." },
      });
    }
    return next();
  };
}

export const adminIdValidation = [
  param("id").isUUID().withMessage("Identifier is invalid."),
  requestValidation,
];

export const adminUserStatusValidation = [
  ...adminIdValidation,
  rejectUnknownFields(["isActive"]),
  body("isActive").isBoolean().withMessage("isActive must be true or false.").bail().toBoolean(),
  requestValidation,
];

export const adminUserListValidation = [
  rejectUnknownQueryFields(["q", "role", "status", "page", "limit", "sort"]),
  query("q").optional().isLength({ max: 120 }).withMessage("Search text is too long."),
  query("role").optional().isIn(["customer", "owner"]).withMessage("Choose a supported role."),
  query("status").optional().isIn(["active", "inactive"]).withMessage("Choose a supported account status."),
  query("page").optional().isInt({ min: 1, max: 1000000 }).bail().toInt(),
  query("limit").optional().isInt({ min: 1, max: 48 }).bail().toInt(),
  query("sort").optional().isIn(["newest", "oldest"]).withMessage("Choose a supported sort."),
  requestValidation,
  (request, _response, next) => {
    const filters = matchedData(request, { locations: ["query"], includeOptionals: false });
    request.adminFilters = {
      q: filters.q?.trim() || null,
      role: filters.role || null,
      status: filters.status || null,
      page: filters.page ?? 1,
      limit: filters.limit ?? 12,
      sort: filters.sort ?? "newest",
    };
    return next();
  },
];

export const adminPropertyListValidation = [
  rejectUnknownQueryFields(["q", "status", "page", "limit"]),
  query("q").optional().isLength({ max: 120 }),
  query("status").optional().isIn(["pending", "approved", "active", "inactive", "rejected", "sold", "rented"]),
  query("page").optional().isInt({ min: 1, max: 1000000 }).bail().toInt(),
  query("limit").optional().isInt({ min: 1, max: 48 }).bail().toInt(),
  requestValidation,
];

export const adminInquiryListValidation = [
  rejectUnknownQueryFields(["q", "status", "from", "to", "page", "limit"]),
  query("q").optional().isLength({ max: 120 }),
  query("status").optional().isIn(["new", "contacted", "closed"]),
  query("from").optional().isISO8601(),
  query("to").optional().isISO8601(),
  query("page").optional().isInt({ min: 1, max: 1000000 }).bail().toInt(),
  query("limit").optional().isInt({ min: 1, max: 48 }).bail().toInt(),
  requestValidation,
];

export const adminAuditListValidation = [
  rejectUnknownQueryFields(["action", "from", "to", "page", "limit"]),
  query("action").optional().isLength({ min: 2, max: 64 }),
  query("from").optional().isISO8601(),
  query("to").optional().isISO8601(),
  query("page").optional().isInt({ min: 1, max: 1000000 }).bail().toInt(),
  query("limit").optional().isInt({ min: 1, max: 48 }).bail().toInt(),
  requestValidation,
];

export const adminProfileValidation = [
  rejectUnknownFields(["fullName", "phone"]),
  body("fullName").optional().isLength({ min: 2, max: 120 }).withMessage("Name must be between 2 and 120 characters."),
  body("phone").optional({ values: "null" }).isString().bail().trim()
    .matches(/^[+0-9 ()-]{7,24}$/).withMessage("Phone number is invalid."),
  requestValidation,
];

