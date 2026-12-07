import { query } from "express-validator";
import { requestValidation } from "./requestValidation.js";

const idParameter = (field, required = false) => {
  const validator = query(field);
  if (!required) validator.optional();
  return validator
    .isString().withMessage(`${field} must be a positive identifier.`)
    .bail()
    .matches(/^[1-9]\d{0,18}$/).withMessage(`${field} must be a positive identifier.`);
};

const textQuery = (field, required = false) => {
  const validator = query(field);
  if (!required) validator.optional();
  return validator
    .isString().withMessage(`${field} must be text.`)
    .bail()
    .trim()
    .isLength({ min: required ? 2 : 1, max: 120 })
    .withMessage(`${field} must be between ${required ? 2 : 1} and 120 characters.`);
};

const limitQuery = query("limit")
  .optional()
  .isInt({ min: 1, max: 50 }).withMessage("limit must be between 1 and 50.")
  .bail()
  .toInt();

export const locationSearchValidation = [
  textQuery("q", true),
  requestValidation,
];

export const locationDistrictsValidation = [
  idParameter("stateId", true),
  requestValidation,
];

export const locationCitiesValidation = [
  idParameter("stateId", true),
  idParameter("districtId"),
  textQuery("q"),
  limitQuery,
  requestValidation,
];

export const locationLocalitiesValidation = [
  idParameter("cityId", true),
  textQuery("q"),
  limitQuery,
  requestValidation,
];
