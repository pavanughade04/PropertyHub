import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { customerProfileValidation } from "../middleware/customerValidation.js";
import {
  ownerAvailabilityValidation,
  ownerInquiryIdValidation,
  ownerInquiryListValidation,
  ownerInquiryStatusValidation,
} from "../middleware/ownerValidation.js";
import {
  ownerAvailabilityUpdate,
} from "../controllers/propertyController.js";
import {
  analytics,
  dashboard,
  inquiriesList,
  inquiryGet,
  inquiryStatusUpdate,
  profileGet,
  profileUpdate,
} from "../controllers/ownerController.js";

const router = Router();

router.use(requireAuth, requireRole("owner"));
router.get("/dashboard", dashboard);
router.get("/analytics", analytics);
router.get("/profile", profileGet);
router.put("/profile", customerProfileValidation, profileUpdate);
router.patch("/properties/:id/availability", ownerAvailabilityValidation, ownerAvailabilityUpdate);
router.get("/inquiries", ownerInquiryListValidation, inquiriesList);
router.get("/inquiries/:id", ownerInquiryIdValidation, inquiryGet);
router.patch("/inquiries/:id/status", ownerInquiryStatusValidation, inquiryStatusUpdate);

export default router;
