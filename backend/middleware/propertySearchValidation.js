import { matchedData, query, validationResult } from "express-validator";

const propertyTypes = [
  "apartment", "flat", "house", "villa", "plot", "land", "commercial",
  "office", "shop", "warehouse", "industrial", "farmhouse", "studio",
  "building", "other",
];
const propertyTypeAliases = {
  apartments: "apartment",
  "independent house": "house",
  "independent houses": "house",
  villas: "villa",
  "plot & land": "plot",
  "plots & land": "plot",
  "commercial space": "commercial",
  "commercial spaces": "commercial",
  "office space": "office",
  "office spaces": "office",
};
const allowedQueryFields = new Set([
  "q", "city", "state", "district", "locality", "postal_code",
  "purpose", "type", "min_price", "max_price", "bedrooms", "bathrooms",
  "min_area", "max_area", "area_unit", "furnishing_status", "amenities",
  "sort_by", "sort_order", "page", "limit",
  "location", "transaction", "maxPrice",
  "state_id", "district_id", "city_id", "locality_id",
]);
const sortModes = [
  "newest", "oldest", "price_low_to_high", "price_high_to_low",
  "area_low_to_high", "area_high_to_low", "price", "area", "created_at",
  "price-low", "price-high",
];

function amenitySlugs(value) {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((item) => typeof item === "string" ? item.split(",") : [item])
    .map((item) => typeof item === "string" ? item.trim().toLowerCase() : item);
}

function sendValidationError(response, errors) {
  return response.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Please correct the property search filters and try again.",
      details: errors,
    },
  });
}

const textFilter = (field, maxLength) => query(field)
  .optional()
  .isString().withMessage(`${field} must be a single text value.`)
  .bail()
  .trim()
  .isLength({ min: 1, max: maxLength }).withMessage(`${field} must be between 1 and ${maxLength} characters.`);

const nonNegativeNumber = (field, max) => query(field)
  .optional()
  .isFloat({ min: 0, max }).withMessage(`${field} must be a non-negative number within the supported range.`)
  .bail()
  .toFloat();

const locationId = (field) => query(field)
  .optional()
  .isString().withMessage(`${field} must be a positive identifier.`)
  .bail()
  .matches(/^[1-9]\d{0,18}$/).withMessage(`${field} must be a positive identifier.`);

export const propertySearchValidation = [
  (request, response, next) => {
    const unknownFields = Object.keys(request.query).filter((field) => !allowedQueryFields.has(field));
    if (unknownFields.length) {
      return sendValidationError(response, unknownFields.map((field) => ({
        field,
        message: "This query parameter is not supported.",
      })));
    }
    return next();
  },
  query("q").optional().isString().withMessage("q must be a single text value.").bail().trim().isLength({ min: 1, max: 180 }).withMessage("q must be between 1 and 180 characters."),
  textFilter("location", 180),
  textFilter("city", 120),
  textFilter("state", 120),
  textFilter("district", 120),
  textFilter("locality", 160),
  textFilter("postal_code", 16),
  locationId("state_id"),
  locationId("district_id"),
  locationId("city_id"),
  locationId("locality_id"),
  query("purpose").optional().isString().withMessage("purpose must be sale or rent.").bail().trim().toLowerCase().isIn(["sale", "rent"]).withMessage("purpose must be sale or rent."),
  query("transaction").optional().isString().withMessage("transaction must be buy, rent, commercial, or all.").bail().trim().toLowerCase().isIn(["buy", "rent", "commercial", "all"]).withMessage("transaction must be buy, rent, commercial, or all."),
  query("type")
    .optional()
    .isString().withMessage("type must be a supported property type.")
    .bail()
    .trim()
    .toLowerCase()
    .custom((value) => propertyTypes.includes(value) || Object.hasOwn(propertyTypeAliases, value))
    .withMessage("type must be a supported property type.")
    .bail()
    .customSanitizer((value) => propertyTypeAliases[value] ?? value),
  nonNegativeNumber("min_price", 9999999999999.99),
  nonNegativeNumber("max_price", 9999999999999.99),
  nonNegativeNumber("maxPrice", 9999999999999.99),
  query("bedrooms").optional().isInt({ min: 0, max: 32767 }).withMessage("bedrooms must be a non-negative whole number.").bail().toInt(),
  nonNegativeNumber("bathrooms", 999.9),
  query("min_area").optional().isFloat({ min: 0.01, max: 9999999999.99 }).withMessage("min_area must be greater than zero and within the supported range.").bail().toFloat(),
  query("max_area").optional().isFloat({ min: 0.01, max: 9999999999.99 }).withMessage("max_area must be greater than zero and within the supported range.").bail().toFloat(),
  query("area_unit").optional().isString().withMessage("area_unit must be sqft, sqm, or acre.").bail().trim().toLowerCase().isIn(["sqft", "sqm", "acre"]).withMessage("area_unit must be sqft, sqm, or acre."),
  query("furnishing_status").optional().isString().withMessage("furnishing_status is invalid.").bail().trim().toLowerCase().isIn(["unfurnished", "semi_furnished", "furnished"]).withMessage("furnishing_status is invalid."),
  query("amenities")
    .optional()
    .custom((value) => {
      const slugs = amenitySlugs(value);
      return slugs.length <= 20
        && slugs.every((slug) => typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
        && new Set(slugs).size === slugs.length;
    }).withMessage("amenities must contain up to 20 unique amenity slugs."),
  query("amenities").optional().customSanitizer(amenitySlugs),
  query("sort_by")
    .optional()
    .isString().withMessage("sort_by is invalid.")
    .bail()
    .trim()
    .toLowerCase()
    .isIn(sortModes).withMessage("sort_by is not supported.")
    .bail()
    .customSanitizer((value) => value === "price-low" ? "price_low_to_high" : value === "price-high" ? "price_high_to_low" : value),
  query("sort_order").optional().isString().withMessage("sort_order must be asc or desc.").bail().trim().toLowerCase().isIn(["asc", "desc"]).withMessage("sort_order must be asc or desc."),
  query("page").optional().isInt({ min: 1, max: 1000000 }).withMessage("page must be a positive whole number.").bail().toInt(),
  query("limit").optional().isInt({ min: 1, max: 48 }).withMessage("limit must be between 1 and 48.").bail().toInt(),
  (request, response, next) => {
    const errors = validationResult(request).array({ onlyFirstError: true }).map(({ path, msg }) => ({
      field: path,
      message: msg,
    }));
    if (errors.length) return sendValidationError(response, errors);

    const values = matchedData(request, { locations: ["query"], includeOptionals: false });
    const minPrice = values.min_price;
    const maxPrice = values.max_price ?? values.maxPrice;
    const minArea = values.min_area;
    const maxArea = values.max_area;
    const amenities = values.amenities ?? [];
    const legacyTransaction = values.transaction;

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      return sendValidationError(response, [{ field: "max_price", message: "max_price cannot be lower than min_price." }]);
    }
    if (minArea !== undefined && maxArea !== undefined && minArea > maxArea) {
      return sendValidationError(response, [{ field: "max_area", message: "max_area cannot be lower than min_area." }]);
    }
    if ((minArea !== undefined || maxArea !== undefined) && values.area_unit === undefined) {
      return sendValidationError(response, [{ field: "area_unit", message: "area_unit is required with an area range." }]);
    }
    if (legacyTransaction && !["buy", "rent", "commercial", "all"].includes(legacyTransaction)) {
      return sendValidationError(response, [{ field: "transaction", message: "transaction must be buy, rent, commercial, or all." }]);
    }

    request.propertySearchFilters = {
      q: values.q ?? values.location,
      city: values.city,
      state: values.state,
      district: values.district,
      locality: values.locality,
      stateId: values.state_id,
      districtId: values.district_id,
      cityId: values.city_id,
      localityId: values.locality_id,
      postalCode: values.postal_code,
      purpose: values.purpose ?? (legacyTransaction === "buy" ? "sale" : legacyTransaction === "rent" ? "rent" : undefined),
      propertyType: values.type ?? (legacyTransaction === "commercial" ? "commercial" : undefined),
      minPrice,
      maxPrice,
      bedrooms: values.bedrooms,
      minBathrooms: values.bathrooms,
      minArea,
      maxArea,
      areaUnit: values.area_unit,
      furnishingStatus: values.furnishing_status,
      amenities,
      sortBy: values.sort_by ?? (values.sort_order ? "created_at" : "newest"),
      sortOrder: values.sort_order,
      page: values.page ?? 1,
      limit: values.limit ?? 12,
    };
    return next();
  },
];
