import "./config/env.js";
import cors from "cors";
import express from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import helmet from "helmet";
import { getDatabaseTarget, pool } from "./config/db.js";
import { sessionCookieName, sessionCookieOptions } from "./config/session.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { createOriginGuard } from "./middleware/originGuard.js";
import authRoutes from "./routes/authRoutes.js";
import adminPropertyRoutes from "./routes/adminPropertyRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import ownerPropertyRoutes from "./routes/ownerPropertyRoutes.js";
import ownerRoutes from "./routes/ownerRoutes.js";
import publicPropertyRoutes from "./routes/publicPropertyRoutes.js";
import protectedRoutes from "./routes/protectedRoutes.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const port = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET;
const clientUrl = process.env.CLIENT_URL
  || process.env.RENDER_EXTERNAL_URL
  || "http://localhost:5173";
const clientOrigin = new URL(clientUrl).origin;
const frontendDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../frontend/dist",
);
const renderExternalOrigin = process.env.RENDER_EXTERNAL_URL
  ? new URL(process.env.RENDER_EXTERNAL_URL).origin
  : null;
const sameOriginFrontend = isProduction
  && (!renderExternalOrigin || clientOrigin === renderExternalOrigin);
const PgSession = connectPgSimple(session);

if (!sessionSecret || sessionSecret.length < 32 || /replace|change.?me|example/i.test(sessionSecret)) {
  throw new Error("Set SESSION_SECRET to a unique random value of at least 32 characters.");
}

if (isProduction) app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));
app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(createOriginGuard(clientOrigin, isProduction));
app.use(express.json({ limit: "10kb" }));
app.use(session({
  name: sessionCookieName,
  store: new PgSession({
    pool,
    tableName: "sessions",
    createTableIfMissing: false,
    pruneSessionInterval: 15,
  }),
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: sessionCookieOptions(isProduction, sameOriginFrontend),
}));
app.use("/api/health", healthRoutes);
app.use("/api/locations", locationRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/owner", ownerRoutes);
app.use("/api/owner", ownerPropertyRoutes);
app.use("/api/admin", adminPropertyRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/properties", publicPropertyRoutes);
app.use("/api/private", protectedRoutes);
if (isProduction) {
  app.use(express.static(frontendDirectory, { index: "index.html" }));
  app.get(/^\/(?!api(?:\/|$)).*/, (_request, response) => {
    response.sendFile(path.join(frontendDirectory, "index.html"));
  });
}
app.use(errorHandler);

const server = app.listen(port, () => {
  console.log(`PropertyHub API listening at http://localhost:${port}`);
  console.info("PropertyHub database target", getDatabaseTarget());
});

function shutdown() {
  server.close(() => {
    pool.end().then(() => process.exit(0));
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
