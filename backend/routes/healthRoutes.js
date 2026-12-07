import { Router } from "express";
import { checkDatabaseConnection } from "../config/db.js";

const router = Router();

router.get("/", (_request, response) => {
  response.json({ status: "ok" });
});

router.get("/db", async (_request, response, next) => {
  try {
    await checkDatabaseConnection();
    response.json({ status: "ok", database: "connected" });
  } catch (error) {
    next(error);
  }
});

export default router;
