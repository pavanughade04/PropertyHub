import { randomUUID } from "node:crypto";

const apiBaseUrl = process.env.PROPERTYHUB_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`;
const origin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
const testEmail = `tracking-login-${randomUUID()}@example.invalid`;

const loginResponse = await fetch(`${apiBaseUrl}/api/auth/login?utm_source=regression-check`, {
  method: "POST",
  headers: {
    Origin: origin,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ email: testEmail, password: randomUUID() }),
});
const loginPayload = await loginResponse.json();
if (
  loginResponse.status !== 401
  || loginPayload.error?.code !== "INVALID_CREDENTIALS"
) {
  throw new Error("Login tracking-parameter regression failed: request did not reach the authentication handler.");
}
console.log("PASS login API URL ignores utm_source and returns the normal invalid-credentials response.");

const searchResponse = await fetch(`${apiBaseUrl}/api/properties?utm_source=regression-check`);
const searchPayload = await searchResponse.json();
if (
  searchResponse.status !== 400
  || searchPayload.error?.code !== "VALIDATION_ERROR"
  || !searchPayload.error.details?.some((detail) => detail.field === "utm_source")
) {
  throw new Error("Property search strict-query regression failed.");
}
console.log("PASS direct property-search API still rejects unsupported query parameters.");
