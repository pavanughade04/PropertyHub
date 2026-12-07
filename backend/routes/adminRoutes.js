import { Router } from "express";
import {
  analytics,
  auditLogs,
  dashboard,
  inquiriesList,
  inquiryGet,
  passwordUpdate,
  profileGet,
  profileUpdate,
  propertiesList,
  userGet,
  usersList,
  userStatusUpdate,
} from "../controllers/adminController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  adminAuditListValidation,
  adminIdValidation,
  adminInquiryListValidation,
  adminProfileValidation,
  adminPropertyListValidation,
  adminUserListValidation,
  adminUserStatusValidation,
} from "../middleware/adminValidation.js";
import { body } from "express-validator";
import { requestValidation } from "../middleware/requestValidation.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/dashboard", dashboard);
router.get("/users", adminUserListValidation, usersList);
router.get("/users/:id", adminIdValidation, userGet);
router.patch("/users/:id/status", adminUserStatusValidation, userStatusUpdate);
router.get("/owners", adminUserListValidation, (request, _response, next) => {
  request.adminFilters.role = "owner";
  next();
}, usersList);
router.get("/customers", adminUserListValidation, (request, _response, next) => {
  request.adminFilters.role = "customer";
  next();
}, usersList);
router.get("/properties", adminPropertyListValidation, propertiesList);
router.get("/inquiries", adminInquiryListValidation, inquiriesList);
router.get("/inquiries/:id", adminIdValidation, inquiryGet);
router.get("/analytics", analytics);
router.get("/audit-logs", adminAuditListValidation, auditLogs);
router.get("/profile", profileGet);
router.patch("/profile", adminProfileValidation, profileUpdate);
router.patch(
  "/password",
  (request, response, next) => {
    const unknownFields = Object.keys(request.body ?? {}).filter((field) => !["currentPassword", "newPassword"].includes(field));
    if (unknownFields.length) {
      return response.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "The request includes unsupported fields." },
      });
    }
    return next();
  },
  body("currentPassword").isString().notEmpty().isLength({ max: 72 }),
  body("newPassword").isString().isLength({ min: 10, max: 72 }).bail()
    .custom((password) => Buffer.byteLength(password, "utf8") <= 72)
    .withMessage("Password must not exceed 72 UTF-8 bytes."),
  requestValidation,
  passwordUpdate,
);

export default router;
