import { Router } from "express";
import { body } from "express-validator";
import rateLimit from "express-rate-limit";
import {
  adminLogin,
  currentUser,
  forgotPassword,
  login,
  logout,
  register,
  resetPassword,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { requestValidation } from "../middleware/requestValidation.js";

const router = Router();

function createLimiter(windowMs, limit, message) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message } },
  });
}

const registrationLimiter = createLimiter(60 * 60 * 1000, 5, "Too many registration attempts. Please try again later.");
const loginLimiter = createLimiter(15 * 60 * 1000, 10, "Too many sign-in attempts. Please try again later.");
const recoveryLimiter = createLimiter(15 * 60 * 1000, 5, "Too many password recovery attempts. Please try again later.");

function rejectUnknownFields(allowedFields) {
  const allowed = new Set(allowedFields);
  return function rejectUnsupportedFields(request, response, next) {
    const unknownFields = Object.keys(request.body ?? {}).filter((field) => !allowed.has(field));
    if (unknownFields.length) {
      return response.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "The request includes unsupported fields.",
          details: unknownFields.map((field) => ({ field, message: "This field cannot be set." })),
        },
      });
    }
    return next();
  };
}

const emailValidation = body("email")
  .isString().withMessage("Enter a valid email address.")
  .bail()
  .trim()
  .isEmail().withMessage("Enter a valid email address.")
  .isLength({ max: 320 }).withMessage("Email address is too long.")
  .customSanitizer((email) => email.toLowerCase());

const passwordValidation = body("password")
  .isString().withMessage("Enter a password.")
  .bail()
  .isLength({ min: 10, max: 72 }).withMessage("Use a password between 10 and 72 characters.")
  .bail()
  .custom((password) => Buffer.byteLength(password, "utf8") <= 72)
  .withMessage("Password must not exceed 72 UTF-8 bytes.");

router.post(
  "/register",
  registrationLimiter,
  rejectUnknownFields(["fullName", "email", "phone", "password", "accountType"]),
  body("fullName").isString().withMessage("Enter your full name.").bail().trim().isLength({ min: 2, max: 120 }).withMessage("Name must be between 2 and 120 characters."),
  emailValidation,
  body("phone").optional({ values: "falsy" }).isString().withMessage("Enter a valid phone number.").bail().trim().matches(/^[+0-9 ()-]{7,24}$/).withMessage("Enter a valid phone number."),
  passwordValidation,
  body("accountType").isIn(["customer", "owner"]).withMessage("Choose a customer or owner account."),
  requestValidation,
  register,
);

const loginPasswordValidation = body("password")
  .isString().withMessage("Enter a password.")
  .bail()
  .custom((password) => Buffer.byteLength(password, "utf8") <= 72)
  .withMessage("Password is invalid.");

router.post("/login", loginLimiter, rejectUnknownFields(["email", "password"]), emailValidation, loginPasswordValidation, requestValidation, login);
router.post("/admin/login", loginLimiter, rejectUnknownFields(["email", "password"]), emailValidation, loginPasswordValidation, requestValidation, adminLogin);
router.post("/logout", logout);
router.get("/me", requireAuth, currentUser);
router.post("/forgot-password", recoveryLimiter, rejectUnknownFields(["email"]), emailValidation, requestValidation, forgotPassword);
router.post(
  "/reset-password",
  recoveryLimiter,
  rejectUnknownFields(["token", "password"]),
  body("token").isString().withMessage("Reset link is invalid or expired.").bail().matches(/^[A-Za-z0-9_-]{43}$/).withMessage("Reset link is invalid or expired."),
  passwordValidation,
  requestValidation,
  resetPassword,
);

export default router;
