import { Router } from "express";
import {
  cities,
  districts,
  localities,
  search,
  states,
} from "../controllers/locationController.js";
import {
  locationCitiesValidation,
  locationDistrictsValidation,
  locationLocalitiesValidation,
  locationSearchValidation,
} from "../middleware/locationValidation.js";

const router = Router();

router.get("/search", locationSearchValidation, search);
router.get("/states", states);
router.get("/districts", locationDistrictsValidation, districts);
router.get("/cities", locationCitiesValidation, cities);
router.get("/localities", locationLocalitiesValidation, localities);

export default router;
