import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  customerFavoritesPaginationValidation,
  customerProfileValidation,
  customerPropertyIdValidation,
} from "../middleware/customerValidation.js";
import {
  dashboard,
  favoriteAdd,
  favoriteCheck,
  favoriteDelete,
  favoritesList,
  profileGet,
  profileUpdate,
  recentlyViewedList,
  recentlyViewedRecord,
} from "../controllers/customerController.js";

const router = Router();

router.use(requireAuth, requireRole("customer"));
router.get("/dashboard", dashboard);
router.get("/profile", profileGet);
router.put("/profile", customerProfileValidation, profileUpdate);
router.get("/favorites", customerFavoritesPaginationValidation, favoritesList);
router.get("/favorites/check/:propertyId", customerPropertyIdValidation, favoriteCheck);
router.post("/favorites/:propertyId", customerPropertyIdValidation, favoriteAdd);
router.delete("/favorites/:propertyId", customerPropertyIdValidation, favoriteDelete);
router.get("/recently-viewed", recentlyViewedList);
router.post("/recently-viewed/:propertyId", customerPropertyIdValidation, recentlyViewedRecord);

export default router;
