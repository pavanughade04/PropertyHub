import { Router } from "express";
import {
  imageBodyValidation,
  imageIdValidation,
  imagePrimaryValidation,
  propertyIdValidation,
  createPropertyValidation,
  updatePropertyValidation,
  emptyBodyValidation,
} from "../middleware/propertyValidation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  ownerCreate,
  ownerDelete,
  ownerGet,
  ownerImageAdd,
  ownerImageDelete,
  ownerImageSetPrimary,
  ownerList,
  ownerUpdate,
} from "../controllers/propertyController.js";

const router = Router();

router.use(requireAuth, requireRole("owner"));
router.get("/properties", ownerList);
router.get("/properties/:id", propertyIdValidation, ownerGet);
router.post("/properties", createPropertyValidation, ownerCreate);
router.put("/properties/:id", propertyIdValidation, updatePropertyValidation, ownerUpdate);
router.delete("/properties/:id", propertyIdValidation, emptyBodyValidation, ownerDelete);
router.post("/properties/:id/images", propertyIdValidation, imageBodyValidation, ownerImageAdd);
router.patch("/properties/:id/images/:imageId/primary", imagePrimaryValidation, emptyBodyValidation, ownerImageSetPrimary);
router.delete("/properties/:id/images/:imageId", imageIdValidation, emptyBodyValidation, ownerImageDelete);

export default router;
