import { Router } from "express";
import { adminApprove, adminGet, adminPendingList, adminReject } from "../controllers/propertyController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { emptyBodyValidation, propertyIdValidation, rejectPropertyValidation } from "../middleware/propertyValidation.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));
router.get("/properties/pending", adminPendingList);
router.get("/properties/:id", propertyIdValidation, adminGet);
router.patch(
  "/properties/:id/approve",
  propertyIdValidation,
  emptyBodyValidation,
  adminApprove,
);
router.patch(
  "/properties/:id/reject",
  propertyIdValidation,
  rejectPropertyValidation,
  adminReject,
);

export default router;
