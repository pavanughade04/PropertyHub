import { body, param } from "express-validator";
import { requestValidation } from "./requestValidation.js";

const propertyTypes = [
  "apartment", "flat", "house", "villa", "plot", "land", "commercial",
  "office", "shop", "warehouse", "industrial", "farmhouse", "studio",
  "building", "other",
];
const propertyFields = new Set([
  "title", "description", "propertyPurpose", "propertyType", "price",
  "bedrooms", "bathrooms", "balconies", "area", "areaUnit", "furnishingStatus",
  "parkingSpaces", "floorNumber", "totalFloors", "address", "locality",
  "city", "district", "state", "stateId", "districtId", "cityId", "localityId",
  "postalCode", "latitude", "longitude", "amenities",
]);

function rejectUnknownFields(allowedFields) {
  const allowed = new Set(allowedFields);
  return function validateFieldAllowlist(request, response, next) {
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

const propertyBodyValidators = [
  body("title").isString().withMessage("Enter a property title.").bail().trim().isLength({ min: 1, max: 180 }).withMessage("Title must be 1 to 180 characters."),
  body("description").optional({ nullable: true }).isString().withMessage("Enter a valid description.").bail().isLength({ max: 5000 }).withMessage("Description is too long.").trim(),
  body("propertyPurpose").isIn(["sale", "rent"]).withMessage("Choose sale or rent."),
  body("propertyType").isIn(propertyTypes).withMessage("Choose a supported property type."),
  body("price").isFloat({ min: 0, max: 9999999999999.99 }).withMessage("Price must be a non-negative amount."),
  body("bedrooms").optional({ nullable: true }).isInt({ min: 0, max: 32767 }).withMessage("Bedrooms must be a non-negative whole number."),
  body("bathrooms").optional({ nullable: true }).isFloat({ min: 0, max: 999.9 }).withMessage("Bathrooms must be a non-negative amount."),
  body("balconies").optional({ nullable: true }).isInt({ min: 0, max: 32767 }).withMessage("Balconies must be a non-negative whole number."),
  body("area").isFloat({ min: 0.01, max: 9999999999.99 }).withMessage("Area must be greater than zero."),
  body("areaUnit").isIn(["sqft", "sqm", "acre"]).withMessage("Choose sqft, sqm, or acre."),
  body("furnishingStatus").optional({ nullable: true }).isIn(["unfurnished", "semi_furnished", "furnished"]).withMessage("Choose a supported furnishing status."),
  body("parkingSpaces").optional({ nullable: true }).isInt({ min: 0, max: 32767 }).withMessage("Parking spaces must be a non-negative whole number."),
  body("floorNumber").optional({ nullable: true }).isInt({ min: -1000, max: 100000 }).withMessage("Enter a valid floor number."),
  body("totalFloors").optional({ nullable: true }).isInt({ min: 1, max: 100000 }).withMessage("Total floors must be a positive whole number."),
  body("address").isString().withMessage("Enter the property address.").bail().trim().isLength({ min: 1, max: 1000 }).withMessage("Address must be 1 to 1,000 characters."),
  body("locality").optional({ nullable: true }).isString().withMessage("Enter a valid locality.").bail().trim().isLength({ max: 160 }).withMessage("Locality is too long."),
  body("stateId").optional().isString().withMessage("Choose a state.").bail().matches(/^[1-9]\d{0,18}$/).withMessage("Choose a valid state."),
  body("districtId").optional({ nullable: true }).isString().withMessage("Choose a valid district.").bail().matches(/^[1-9]\d{0,18}$/).withMessage("Choose a valid district."),
  body("cityId").optional().isString().withMessage("Choose a city.").bail().matches(/^[1-9]\d{0,18}$/).withMessage("Choose a valid city."),
  body("localityId").optional({ nullable: true }).isString().withMessage("Choose a valid locality.").bail().matches(/^[1-9]\d{0,18}$/).withMessage("Choose a valid locality."),
  body("city").isString().withMessage("Enter a city.").bail().trim().isLength({ min: 1, max: 120 }).withMessage("City must be 1 to 120 characters."),
  body("district").optional({ nullable: true }).isString().withMessage("Enter a valid district.").bail().trim().isLength({ max: 120 }).withMessage("District is too long."),
  body("state").isString().withMessage("Enter a state.").bail().trim().isLength({ min: 1, max: 120 }).withMessage("State must be 1 to 120 characters."),
  body("postalCode").optional({ nullable: true }).isString().withMessage("Enter a valid postal code.").bail().trim().isLength({ max: 16 }).withMessage("Postal code is too long."),
  body("latitude").optional({ nullable: true }).isFloat({ min: -90, max: 90 }).withMessage("Latitude must be between -90 and 90."),
  body("longitude").optional({ nullable: true }).isFloat({ min: -180, max: 180 }).withMessage("Longitude must be between -180 and 180."),
  body().custom((value) => (
    !value || typeof value !== "object"
    || value.floorNumber === undefined || value.floorNumber === null || value.floorNumber === ""
    || value.totalFloors === undefined || value.totalFloors === null || value.totalFloors === ""
    || Number(value.floorNumber) <= Number(value.totalFloors)
  )).withMessage("Floor number cannot exceed total floors."),
  body().custom((value) => (
    !value || Boolean(value.stateId) === Boolean(value.cityId)
  )).withMessage("Choose both a state and a city, or provide a matching state and city name."),
  body("amenities").isArray({ max: 40 }).withMessage("Select up to 40 amenities.").bail(),
  body("amenities").custom((values) => Array.isArray(values) && new Set(values).size === values.length).withMessage("Do not select the same amenity more than once."),
  body("amenities.*").isUUID().withMessage("Each amenity must be a valid identifier."),
];

export const propertyIdValidation = [
  param("id").isUUID().withMessage("Property identifier is invalid."),
  requestValidation,
];

export const imageIdValidation = [
  param("id").isUUID().withMessage("Property identifier is invalid."),
  param("imageId").isUUID().withMessage("Image identifier is invalid."),
  requestValidation,
];

export const slugValidation = [
  param("slug").isLength({ min: 1, max: 220 }).matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage("Property slug is invalid."),
  requestValidation,
];

export const createPropertyValidation = [
  ...propertyBodyValidators,
  rejectUnknownFields(propertyFields),
  requestValidation,
];

export const updatePropertyValidation = [
  ...propertyBodyValidators,
  rejectUnknownFields(propertyFields),
  requestValidation,
];

export const imageBodyValidation = [
  body("imageUrl")
    .isString().withMessage("Enter an HTTPS image URL.")
    .bail()
    .trim()
    .isLength({ min: 1, max: 2048 }).withMessage("Image URL is too long.")
    .bail()
    .custom((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
      } catch {
        return false;
      }
    }).withMessage("Only public HTTPS image URLs are supported; file uploads are not configured."),
  body("altText").optional({ nullable: true }).isString().withMessage("Enter valid alternative text.").bail().trim().isLength({ max: 250 }).withMessage("Alternative text is too long."),
  body("displayOrder").optional().isInt({ min: 0, max: 1000000 }).withMessage("Display order must be a non-negative whole number."),
  body("isPrimary").optional().isBoolean().withMessage("Primary image must be true or false.").toBoolean(),
  rejectUnknownFields(["imageUrl", "altText", "displayOrder", "isPrimary"]),
  requestValidation,
];

export const imagePrimaryValidation = [
  param("id").isUUID().withMessage("Property identifier is invalid."),
  param("imageId").isUUID().withMessage("Image identifier is invalid."),
  requestValidation,
];

export const emptyBodyValidation = [
  rejectUnknownFields([]),
  requestValidation,
];

export const rejectPropertyValidation = [
  body("reason").isString().withMessage("A rejection reason is required.").bail().trim().isLength({ min: 5, max: 2000 }).withMessage("Reason must be between 5 and 2,000 characters."),
  rejectUnknownFields(["reason"]),
  requestValidation,
];
