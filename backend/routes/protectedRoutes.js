import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/customer", requireAuth, requireRole("customer"), (_request, response) => {
  response.json({ message: "Customer area placeholder. No dashboard features are available yet." });
});

router.get("/owner", requireAuth, requireRole("owner"), (_request, response) => {
  response.json({ message: "Owner area placeholder. No dashboard features are available yet." });
});

router.get("/admin", requireAuth, requireRole("admin"), (_request, response) => {
  response.json({ message: "Admin area placeholder. No dashboard features are available yet." });
});

export default router;
