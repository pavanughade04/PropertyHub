import { body, param } from "express-validator";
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

export const publicInquiryValidation = [
  param("propertyId").isUUID().withMessage("Property identifier is invalid."),
  rejectUnknownFields(["name", "email", "phone", "message"]),
  body("name").if((_value, { req }) => req.authUser?.role !== "customer")
    .isString().withMessage("Enter your name.")
    .bail().trim().isLength({ min: 2, max: 120 }).withMessage("Name must be between 2 and 120 characters."),
  body("email").if((_value, { req }) => req.authUser?.role !== "customer")
    .isString().withMessage("Enter a valid email address.")
    .bail().trim().isEmail().withMessage("Enter a valid email address.")
    .isLength({ max: 320 }).withMessage("Email address is too long.")
    .customSanitizer((email) => email.toLowerCase()),
  body("phone").optional({ values: "falsy" })
    .isString().withMessage("Enter a valid phone number.")
    .bail().trim().matches(/^[+0-9 ()-]{7,24}$/).withMessage("Enter a valid phone number."),
  body("message").isString().withMessage("Enter a message.")
    .bail().trim().isLength({ min: 10, max: 2000 }).withMessage("Message must be between 10 and 2,000 characters."),
  requestValidation,
];

export const propertyViewValidation = [
  param("propertyId").isUUID().withMessage("Property identifier is invalid."),
  rejectUnknownFields([]),
  requestValidation,
];
