# PropertyHub

PropertyHub is a PERN real-estate platform starter. Phase 1 established the React/Vite frontend, Express API, and PostgreSQL connection; Phase 2 added the premium India-wide demo marketplace; Phase 3 adds PostgreSQL-backed customer, owner, and admin authentication; Phase 4 adds the normalized property marketplace schema; Phase 5 provides owner listing management and private admin review; Phase 6 adds public property search, filtering, sorting, and pagination; Phase 7 adds customer profiles, saved properties, account settings, and recent-view history; Phase 8 adds the owner workspace, listing analytics, availability management, and property inquiries; Phase 9 adds normalized India location records and location-aware search. Home-page showcase cards remain illustrative sample content; discovery results come only from eligible database listings.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- PostgreSQL

## Install

In PowerShell, from the `PropertyHub` directory:

```powershell
npm install --prefix frontend
npm install --prefix backend
Copy-Item backend\.env.example backend\.env
```

Set `DATABASE_URL` in `backend\.env` to a PostgreSQL connection string for the `propertyhub` database. Set `CLIENT_URL` to the exact frontend origin and replace `SESSION_SECRET` with a unique random value of at least 32 characters. For example:

```dotenv
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/propertyhub
CLIENT_URL=http://localhost:5173
SESSION_SECRET=<unique-random-secret-at-least-32-characters>
NODE_ENV=development
```

The backend and its scripts resolve `backend\.env` relative to the backend source, regardless of the current working directory. Startup and database checks report only the safe database host, port, name, and schema—not the connection URL or credentials.

Generate a session secret with Node.js:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Create the database if needed:

```sql
CREATE DATABASE propertyhub;
```

Apply the safe, idempotent authentication migration. It creates the users, PostgreSQL session-store, password-reset-token, and migration-history tables without dropping existing data:

```powershell
npm run db:migrate --prefix backend
```

### Phase 4 database

The ordered `002_property_marketplace.sql` migration adds:

- `properties`, owned by an existing `owner` user and optionally reviewed by an existing `admin`.
- `property_images`, with a partial unique index allowing at most one primary image per property.
- `amenities` and the `property_amenities` many-to-many relation.
- `favorites`, unique per user and property.

Property fields use UUID relationships, INR defaults, bounded geographic coordinates, and checks for non-negative prices/counts, positive area, valid purposes, types, and statuses. Foreign keys preserve owner/reviewer accounts; image, amenity-link, and favorite rows are cleaned up with their property as appropriate. No soft-delete column is included because there are no APIs yet to consistently hide soft-deleted listings.

Apply migrations, seed common amenities (repeatable; existing amenity records are preserved), and run rollback-based schema checks:

```powershell
npm run db:migrate --prefix backend
npm run db:seed:amenities --prefix backend
npm run db:verify:phase4 --prefix backend
```

The verification uses a transaction and rolls back its temporary test users, property, images, amenities, and favorite. It checks the Phase 4 tables, role-bound foreign keys, indexes, uniqueness and validation constraints, and seeded lookup rows. The migration runner records each ordered file once in `schema_migrations`.

The initial admin is created from `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend\.env`. Running the setup command again synchronizes the existing admin’s name, normalized email, active/verified status, and bcrypt password hash to those values; it also invalidates that admin’s existing sessions. It will not modify customer or owner accounts, and it stops if the configured email belongs to one. Admin login accepts only the configured `ADMIN_EMAIL` and verifies the password against its stored bcrypt hash. Run setup again and restart the backend whenever you change the admin credentials. Use a unique password of at least 12 characters:

```powershell
npm run admin:setup --prefix backend
```

### Phase 5 property management

Owners manage only their own listings at `/owner/properties`; new and edited listings enter `pending` review. Admins review submissions at `/admin/properties/pending`. The API uses the authenticated session for owner/admin identity, validates UUIDs and request fields, parameterizes SQL, and wraps property/amenity writes and image/review changes in transactions. Public detail responses are limited to `approved` or `active` properties and omit private owner and review fields.

Owner endpoints: `GET/POST /api/owner/properties`, `GET/PUT/DELETE /api/owner/properties/:id`, plus image URL add/primary/delete routes. Admin endpoints: `GET /api/admin/properties/pending`, `GET /api/admin/properties/:id`, and `PATCH /api/admin/properties/:id/approve|reject`. Public detail and amenity lookup are `GET /api/properties/:slug` and `GET /api/properties/amenities`.

Run the API verification while the local backend and PostgreSQL are running:

```powershell
npm run db:verify:phase5 --prefix backend
```

It creates uniquely identified temporary owner/customer accounts and listings, exercises role access and property workflows through the API, and removes those fixtures and their sessions in a `finally` cleanup. No test accounts or property listings are intended to remain.

Cloudinary is not configured, so Phase 5 does not upload files or delete remote images. Owners may attach HTTPS image URLs; removing an image record with a Cloudinary public ID is refused until a remote cleanup integration is configured. Deleting a property cascades its database image, amenity-link, and favorite rows but never attempts remote cleanup. Property listings are not seeded automatically; see the local demo listing seed instructions below.

### Local demo property listings

The database supports 15 property types: `apartment`, `flat`, `house`, `villa`, `plot`, `land`, `commercial`, `office`, `shop`, `warehouse`, `industrial`, `farmhouse`, `studio`, `building`, and `other`. The owner property form and database type constraint use the same set. The homepage's six category cards and showcase listings are illustrative content; marketplace discovery still reads only publicly eligible database listings.

To create an India-wide approved demo marketplace, first apply migrations and seed the amenity lookup rows, then run:

```powershell
npm run db:migrate --prefix backend
npm run db:seed:amenities --prefix backend
npm run db:seed:demo-properties --prefix backend
npm run db:verify:india-demo-properties --prefix backend
```

The property seed is restricted to `NODE_ENV=development` and the local `propertyhub` database. It uses the reserved `propertyhub-demo-owner@example.invalid` account and deterministic IDs/slugs, preserves existing records, and inserts only missing listings inside one transaction. Each run verifies at least five approved demo listings in every state/UT and every supported type. On the current 75-listing baseline, that state requirement needs at least 160 additions; one extra Nanded listing supports the requested city-search example, producing 236 total without deleting or rewriting any of the original 75. The script requires an active admin for review metadata and fails safely if a deterministic ID or reserved account conflicts. The generated owner password is never printed; use the local development reset-link command below to set one before signing in.

All seed-generated listings, descriptions, images, prices, and availability are illustrative demo content—not verified real-world properties. Database-backed cards and details identify reserved demo-owner listings as illustrative. The existing homepage showcase remains separately labelled as sample/demo content.

Location IDs are used whenever the imported catalog provides a reliable city relationship. For Andaman and Nicobar Islands, the imported catalog contains no city row; the seed uses the official UT administration's **Sri Vijaya Puram** name and the matching LGD **South Andamans** district as text-only demo location (no fabricated normalized city ID). Where a city has no confidently mapped district, the property retains that district as unavailable rather than guessing. The additional city name was checked against the Andaman and Nicobar Islands Administration site on 7 December 2026: [andamannicobar.gov.in](https://andamannicobar.gov.in/). The South Andaman district portal is [southandaman.nic.in](https://southandaman.nic.in/).

### Phase 6 public discovery

`GET /api/properties` searches only `approved` and `active` listings. It supports `q` across title, description, city, locality, district, state, and postal code; location fields (`city`, `state`, `district`, `locality`, `postal_code`); purpose/type; price, bedroom, bathroom, area/unit, furnishing, and amenity filters; six sort modes; and bounded pagination (12 by default, 48 maximum). Multiple selected amenities use AND semantics. The response includes `{ success, data: { properties, pagination } }` with primary-image metadata and no private owner fields. Invalid or unknown query parameters return HTTP 400.

The `/properties` page uses the public API, synchronizes filters with the URL, debounces text entry, and provides responsive advanced filters and pagination. Existing property indexes are reused; no Phase 6 migration or additional index was needed.

### Phase 9 India locations

The additive `007_india_locations.sql` migration creates country, state/UT, district, city/town, locality, and source-import tables. Existing property text fields and records are retained; nullable city/locality foreign keys support gradual backfill. `008_location_relationship_checks.sql` enforces that owner-entered localities and property locality references belong to a city. Public `/api/locations` endpoints provide state/district/city/locality lookups and autocomplete. Property search accepts location IDs as well as the existing free-text filters, and still restricts results to `approved` or `active` listings. Owner submissions resolve a city against the selected state/district; manually entered localities are validated and saved under that city.

The repeatable importer is restricted to `NODE_ENV=development` and the local `propertyhub` database. Apply migrations and seed the public datasets with:

```powershell
npm run db:migrate --prefix backend
$env:NODE_ENV = "development"
npm run db:seed:india-locations --prefix backend
Remove-Item Env:NODE_ENV
npm run db:verify:india-locations --prefix backend
```

The imported snapshot contains **28 States, 8 Union Territories, 790 districts, 7,281 populated-place/city records, and 2,643 locality records**. Import runs, source hashes, reported update dates, and record counts are stored in `location_import_runs`; reruns upsert source records and preserve user/property data.
The verification command is read-only and requires PostgreSQL plus the local backend to be running.

Sources used for the current snapshot:

- Government of India Local Government Directory (LGD), state/UT directory and district lookup: [LGD state/UT directory](https://lgdirectory.gov.in/globalviewstateforcitizen.do) and [LGD district lookup](https://lgdirectory.gov.in/dwr/call/plaincall/lgdDwrDistrictService.getDistrictList.dwr). The directory reported an update date of **6 December 2026** when imported.
- GeoNames India extract and administrative-code files: [India dump](https://download.geonames.org/export/dump/IN.zip), [admin1 codes](https://download.geonames.org/export/dump/admin1CodesASCII.txt), and [admin2 codes](https://download.geonames.org/export/dump/admin2Codes.txt). The India archive's HTTP `Last-Modified` date was **7 December 2026**; the newest record modification in the extract was **4 December 2026**. GeoNames data is licensed under [CC BY 4.0](https://www.geonames.org/).

Coverage is source-bounded, not exhaustive: GeoNames supplied the listed place-name records, not a complete authoritative India city registry. Eleven candidate GeoNames records lacked a resolvable state and were skipped. **1,657 imported cities and 670 locality records have no confidently matched LGD district.** GeoNames locality points generally do not identify their parent city; those 2,643 records are retained with their known state/district context but are not falsely attached to cities. City-specific locality suggestions are therefore limited to already-associated records, while owners can enter a locality manually for a selected city. The application does not claim complete neighbourhood coverage. LGD remains the source of state/district relationships; city/district matches are only stored when the source names can be conservatively reconciled.

Run the API verification while PostgreSQL and the local backend are running:

```powershell
npm run db:verify:phase6 --prefix backend
```

It inserts uniquely tagged temporary listings, tests search/filter/sort/pagination and public visibility, reports a representative query plan, and removes all temporary records in cleanup.

### Phase 7 customer dashboard

Customer-only pages are available at `/customer/dashboard`, `/customer/profile`, `/customer/favorites`, `/customer/recently-viewed`, and `/customer/settings`. Customer APIs are mounted under `/api/customer`; all derive identity from the authenticated session. Profile edits are limited to name and phone (email is read-only); saved properties are limited to publicly visible listings and paginated at 12 by default (48 maximum).

The `003_customer_activity.sql` migration adds `customer_recently_viewed`, with customer-role and property foreign keys, unique customer/property rows, and a recent-history index. Viewing an eligible listing upserts its timestamp and retains at most 20 properties. Apply the migration and run the temporary-fixture API verification with:

```powershell
npm run db:migrate --prefix backend
npm run db:verify:phase7 --prefix backend
```

The verification exercises customer, owner, admin, and anonymous access; profile validation; favorites; recent-view ordering and retention; and public listing visibility. Temporary accounts, sessions, and properties are removed afterward.

### Phase 8 owner workspace

Owner-only pages are available at `/owner/dashboard`, `/owner/properties`, `/owner/analytics`, `/owner/inquiries`, `/owner/profile`, and `/owner/settings`. The dashboard and analytics APIs aggregate only properties owned by the authenticated session. Listings support title/status filtering, newest/oldest sorting, image and view counts, public preview, and deletion confirmation.

Owners can change availability only after admin approval: approved/active/inactive listings may be made active or inactive, sale listings may be marked sold, and rental listings may be marked rented. Sold/rented listings cannot be reopened directly. Editing an approved listing still returns it to pending review through the existing Phase 5 workflow; owner requests cannot set review fields or approve listings.

The `004_property_analytics.sql` migration adds property view events. Opening a public listing records at most one view per browser session and property within a rolling 30-minute window; the stored session identifier is HMAC-hashed, owner self-views are excluded, and no customer identity is shown in analytics. All-time totals count accepted events since tracking was introduced; the trend covers the last 30 days. These analytics are separate from customer recently-viewed history; no historical counts are backfilled.

The `005_property_inquiries.sql` migration adds one-way property inquiries with optional guest contact details. Authenticated customers use their session profile; guests provide a name and email. Owners can list, view, paginate/filter, and update inquiry status only for their own listings. Public property contact details are not exposed, inquiry submissions are rate-limited, and this is not a messaging system. Listing status-change history is not available, so the dashboard shows real recent listings rather than fabricating a status timeline.

Apply the migrations and run the temporary-fixture API verification while PostgreSQL and the local backend are running:

```powershell
npm run db:migrate --prefix backend
npm run db:verify:phase8 --prefix backend
```

The verification checks owner/customer/admin authorization, profile restrictions, analytics deduplication and scoping, inquiry ownership/status controls, availability transitions, and public visibility. Its temporary accounts, sessions, inquiries, view events, and properties are removed afterward.

Admin registration is not public. The private admin sign-in page is at `http://localhost:5173/admin/login`.

## Run independently

Frontend:

```powershell
npm run dev --prefix frontend
```

Backend:

```powershell
npm run dev --prefix backend
```

The frontend is at `http://localhost:5173` and the API is at `http://localhost:5000`. Vite proxies `/api` requests to the backend during development.

For deployments where the frontend and API are on separate domains, copy `frontend\.env.example` to `frontend\.env` and set `VITE_API_URL` to the public API origin. This value is an API URL, not a secret. Never put backend secrets in a Vite environment variable.

### Free one-service production deployment

The preferred zero-cost architecture is Render Free for the Node.js web service and Neon Free for PostgreSQL. The backend serves the Vite production build from the same origin, avoiding cross-site session-cookie and CORS complexity.

Before deployment:

1. Create a Neon Free project and database; do not use the local database.
2. Configure `DATABASE_URL`, `SESSION_SECRET`, `CLIENT_URL`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the Render service environment.
3. Set `NODE_ENV=production` and `DB_SSL=true`.
4. Use the repository root and the provided `render.yaml`, or set build/start commands manually:

```text
Build: npm run build
Start: npm start
Health check: /api/health
```

After the first deployment, apply migrations with the existing script by running a Render shell or one-off job:

```text
npm run db:migrate
```

Create or synchronize the private administrator with the existing setup command after migrations:

```text
npm run admin:setup --prefix backend
```

## Verify

```powershell
npm run build --prefix frontend
npm run db:check --prefix backend
```

The API liveness endpoint is `GET http://localhost:5000/api/health`. PostgreSQL connectivity is checked separately at `GET http://localhost:5000/api/health/db` and with the `db:check` script. Both database checks require a configured and running PostgreSQL instance.

## Authentication

- Public account types are `customer` and `owner`; admin accounts are created only by the protected setup script.
- Authentication uses server-side PostgreSQL sessions. Session identifiers are kept in HTTP-only cookies, not browser storage.
- `POST /api/auth/register`, `/login`, `/logout`, `/forgot-password`, `/reset-password`, and `/admin/login` are available; `GET /api/auth/me` returns the signed-in user.
- Role-protected placeholder APIs are `GET /api/private/customer`, `/owner`, and `/admin`. The pages are placeholders; dashboards are not part of Phase 3.
- Forgot-password requests return a generic response and do not claim that email was sent. No email provider is configured. For local development only, issue an expiring one-time reset link with `npm run auth:dev-reset --prefix backend -- user@example.com`; the link is printed once by this explicit local command and is never written to server logs or stored in plaintext.
- The frontend checks `/api/auth/me` on load and sends credentialed requests. It does not store session IDs or passwords in local storage.

For production, configure HTTPS, a strong unique `SESSION_SECRET`, and `CLIENT_URL` as the exact deployed frontend origin. The API enables credentialed CORS only for that origin, requires HTTPS-secure `SameSite=None` cookies, and trusts one reverse proxy hop. Configure a production email provider before enabling password-recovery delivery.
