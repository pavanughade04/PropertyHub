import assert from "node:assert/strict";
import test from "node:test";
import { buildPropertySearchApiUrl } from "../src/utils/propertySearchUrl.js";

test("login URLs with UTM tracking parameters do not produce property-search requests", () => {
  assert.equal(
    buildPropertySearchApiUrl("/login", "?utm_source=campaign"),
    null,
  );
});

test("property search omits UTM parameters but retains real filters", () => {
  assert.equal(
    buildPropertySearchApiUrl("/properties", "?city=Pune&utm_source=campaign"),
    "/api/properties?city=Pune",
  );
});

test("property search preserves unsupported parameters for strict API validation", () => {
  assert.equal(
    buildPropertySearchApiUrl("/properties", "?unsupported=value&utm_source=campaign"),
    "/api/properties?unsupported=value",
  );
});

test("property search retains selected hierarchy IDs with existing filters", () => {
  assert.equal(
    buildPropertySearchApiUrl(
      "/properties",
      "?state_id=4&district_id=12&city_id=85&locality_id=103&max_price=5000000&utm_source=campaign",
    ),
    "/api/properties?state_id=4&district_id=12&city_id=85&locality_id=103&max_price=5000000",
  );
});
