import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  publicAmenities,
  publicDetail,
  publicInquiryCreate,
  publicSearch,
  publicViewRecord,
} from "../controllers/propertyController.js";
import { optionalAuth } from "../middleware/auth.js";
import { publicInquiryValidation, propertyViewValidation } from "../middleware/inquiryValidation.js";
import { propertySearchValidation } from "../middleware/propertySearchValidation.js";
import { slugValidation } from "../middleware/propertyValidation.js";

const router = Router();

const viewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many property views. Please try again later." } },
});
const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many inquiries. Please try again later." } },
});

function allowCustomerOrGuest(request, response, next) {
  if (request.authUser && !["customer", "owner"].includes(request.authUser.role)) {
    return response.status(403).json({
      error: { code: "FORBIDDEN", message: "Admins cannot submit property inquiries." },
    });
  }
  return next();
}

router.get("/", propertySearchValidation, publicSearch);
router.get("/amenities", publicAmenities);
router.post("/:propertyId/views", viewLimiter, propertyViewValidation, optionalAuth, publicViewRecord);
router.post(
  "/:propertyId/inquiries",
  inquiryLimiter,
  optionalAuth,
  allowCustomerOrGuest,
  publicInquiryValidation,
  publicInquiryCreate,
);
router.get("/:slug", slugValidation, publicDetail);

export default router;
