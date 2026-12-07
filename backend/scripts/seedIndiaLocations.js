import "../config/env.js";
import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
import { getDatabaseTarget, pool } from "../config/db.js";

const lgdBaseUrl = "https://lgdirectory.gov.in";
const geonamesBaseUrl = "https://download.geonames.org/export/dump";
const expectedStates = 36;
const expectedStateCount = 28;
const expectedUnionTerritoryCount = 8;
const cityFeatureCodes = new Set(["PPLA", "PPLA2", "PPLA3", "PPLA4", "PPLA5", "PPLC"]);
const localityFeatureCodes = new Set(["PPLL", "PPLX"]);
const districtAliases = new Map([
  ["karnataka|bangalore urban", "bengaluru urban"],
  ["karnataka|bangalore rural", "bengaluru rural"],
  ["haryana|gurgaon", "gurugram"],
  ["haryana|mewat", "nuh"],
  ["uttar pradesh|allahabad", "prayagraj"],
  ["uttar pradesh|faizabad", "ayodhya"],
  ["madhya pradesh|hoshangabad", "narmadapuram"],
  ["maharashtra|ahmednagar", "ahilyanagar"],
  ["maharashtra|ahmadnagar", "ahilyanagar"],
  ["maharashtra|aurangabad", "chhatrapati sambhajinagar"],
  ["maharashtra|osmanabad", "dharashiv"],
]);
const districtNameAliases = new Map([
  ["delhi", ["NCT of Delhi", "National Capital Territory of Delhi"]],
  ["the dadra and nagar haveli and daman and diu", ["Dadra and Nagar Haveli and Daman and Diu"]],
]);

function assertSafeLocalTarget() {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("India location seeding is permitted only with NODE_ENV=development.");
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be configured before seeding India locations.");
  }

  const target = getDatabaseTarget();
  const host = target.host?.toLowerCase().replace(/^\[|\]$/g, "");
  if (!["localhost", "127.0.0.1", "::1"].includes(host) || target.database !== "propertyhub") {
    throw new Error("India location seeding is restricted to the local propertyhub database.");
  }
}

function normalizeName(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function decodeHtml(value) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchResource(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) {
    throw new Error(`Location source request failed with HTTP ${response.status}: ${url}`);
  }
  return {
    bytes: Buffer.from(await response.arrayBuffer()),
    lastModified: response.headers.get("last-modified"),
  };
}

function modifiedDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`A location source returned an invalid Last-Modified value: ${value}`);
  }
  return date;
}

function sourceDay(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function parseLgdStates(html) {
  const table = html.match(/<table\b[^>]*id="view_state_table"[^>]*>([\s\S]*?)<\/table>/i)?.[1];
  if (!table) throw new Error("The LGD state directory table could not be found.");

  const states = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map((rowMatch) => [...rowMatch[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)]
      .map((cellMatch) => decodeHtml(cellMatch[1])))
    .filter((cells) => cells.length >= 5)
    .map((cells) => {
      const sourceType = cells[4].toLowerCase();
      const stateType = sourceType === "ut" ? "union_territory" : sourceType;
      if (
        !/^\d+$/.test(cells[1])
        || !cells[2]
        || !["state", "union_territory"].includes(stateType)
      ) {
        throw new Error("The LGD state directory contained an invalid state or union territory row.");
      }
      return {
        code: cells[1],
        name: cells[2],
        type: stateType,
        alternateNames: districtNameAliases.get(normalizeName(cells[2])) ?? [],
      };
    });

  const uniqueCodes = new Set(states.map((state) => state.code));
  if (
    states.length !== expectedStates
    || uniqueCodes.size !== states.length
    || states.filter((state) => state.type === "state").length !== expectedStateCount
    || states.filter((state) => state.type === "union_territory").length !== expectedUnionTerritoryCount
  ) {
    throw new Error(`LGD returned ${states.length} unique States/UTs; expected 28 states and 8 union territories.`);
  }
  return states;
}

async function fetchLgdDistricts() {
  const statePage = await fetch(`${lgdBaseUrl}/globalviewstateforcitizen.do`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (!statePage.ok) {
    throw new Error(`LGD state directory request failed with HTTP ${statePage.status}.`);
  }
  const stateHtml = await statePage.text();
  const states = parseLgdStates(stateHtml);
  const cookie = statePage.headers.get("set-cookie")?.split(";")[0];
  const dashboardPage = await fetch(`${lgdBaseUrl}/`, { signal: AbortSignal.timeout(30_000) });
  if (!dashboardPage.ok) {
    throw new Error(`LGD directory home page request failed with HTTP ${dashboardPage.status}.`);
  }
  const dashboardHtml = await dashboardPage.text();
  const reportedDate = dashboardHtml.match(/Data last updated on\s*(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})/i)?.[1];
  if (!reportedDate) {
    throw new Error("The LGD directory did not publish a recognizable data update date.");
  }
  const sourceUpdatedAt = sourceDay(reportedDate);
  if (!sourceUpdatedAt) throw new Error(`LGD published an invalid data update date: ${reportedDate}`);

  const districts = [];
  for (const state of states) {
    const body = [
      "callCount=1",
      "page=/globalviewdistrictforcitizen.do",
      "httpSessionId=",
      "scriptSessionId=",
      "instanceId=0",
      "c0-scriptName=lgdDwrDistrictService",
      "c0-methodName=getDistrictList",
      "c0-id=0",
      `c0-param0=number:${state.code}`,
      "batchId=0",
    ].join("\n");
    const response = await fetch(
      `${lgdBaseUrl}/dwr/call/plaincall/lgdDwrDistrictService.getDistrictList.dwr`,
      {
        method: "POST",
        headers: {
          "content-type": "text/plain",
          ...(cookie ? { cookie } : {}),
        },
        body,
        signal: AbortSignal.timeout(30_000),
      },
    );
    const responseText = await response.text();
    if (!response.ok || responseText.includes("handleBatchException")) {
      throw new Error(`LGD district lookup failed for ${state.name} with HTTP ${response.status}.`);
    }

    const stateDistricts = [...responseText.matchAll(
      /districtCode:(\d+),districtNameEnglish:"((?:\\.|[^"\\])*)"/g,
    )].map((match) => ({
      code: match[1],
      name: JSON.parse(`"${match[2]}"`),
      stateCode: state.code,
    }));
    if (stateDistricts.length === 0) {
      throw new Error(`LGD returned no parseable districts for ${state.name}.`);
    }
    districts.push(...stateDistricts);
    await new Promise((resolve) => setTimeout(resolve, 75));
  }

  const uniqueCodes = new Set(districts.map((district) => district.code));
  if (uniqueCodes.size !== districts.length) {
    throw new Error("LGD returned duplicate district codes across States/UTs.");
  }
  return {
    states,
    districts,
    sourceUpdatedAt,
    sha256: createHash("sha256").update(JSON.stringify({ states, districts })).digest("hex"),
  };
}

function parseCodeFile(content, prefix) {
  const results = new Map();
  for (const line of content.split(/\r?\n/)) {
    if (!line.startsWith(prefix)) continue;
    const [code, name, asciiName] = line.split("\t");
    if (code && name) results.set(code.slice(prefix.length), { name, asciiName: asciiName || name });
  }
  return results;
}

function pickAlternateNames(rawNames, names) {
  const excluded = new Set(names.map(normalizeName));
  const aliases = [];
  const seen = new Set();
  for (const alias of rawNames.split(",")) {
    const value = alias.trim();
    const key = normalizeName(value);
    if (
      !value
      || value.length > 180
      || !key
      || excluded.has(key)
      || seen.has(key)
      || !/^[\p{L}\p{N} .&'’()-]+$/u.test(value)
    ) continue;
    seen.add(key);
    aliases.push(value);
    if (aliases.length === 30) break;
  }
  return aliases;
}

function parseGeoNames(zipBytes, admin1Bytes, admin2Bytes) {
  const archive = unzipSync(new Uint8Array(zipBytes));
  if (!archive["IN.txt"]) throw new Error("The GeoNames India archive did not contain IN.txt.");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(archive["IN.txt"]);
  const admin1 = parseCodeFile(admin1Bytes.toString("utf8"), "IN.");
  const admin2 = parseCodeFile(admin2Bytes.toString("utf8"), "IN.");
  const cities = [];
  const localities = [];
  let latestRecordDate = null;
  let skippedUnrecognizedFeatures = 0;

  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const fields = line.split("\t");
    if (fields.length < 19 || fields[8] !== "IN" || fields[6] !== "P") continue;
    const featureCode = fields[7];
    const name = fields[1]?.trim();
    if (!name || name.length > 180) continue;
    const admin1Location = admin1.get(fields[10]);
    if (!admin1Location) continue;
    const admin2Location = admin2.get(`${fields[10]}.${fields[11]}`);
    const modified = fields[18] || null;
    if (modified && (!latestRecordDate || modified > latestRecordDate)) latestRecordDate = modified;
    const asciiName = (fields[2] || name).trim().slice(0, 180);
    const alternateNames = pickAlternateNames(fields[3] || "", [name, asciiName]);
    const common = {
      geonamesId: fields[0],
      stateName: admin1Location.name,
      districtName: admin2Location?.name ?? null,
      name,
      asciiName,
      alternateNames,
      latitude: fields[4] ? Number(fields[4]) : null,
      longitude: fields[5] ? Number(fields[5]) : null,
      modifiedAt: modified,
    };

    if (featureCode === "PPL" && Number(fields[14]) > 0) {
      cities.push({
        ...common,
        featureCode,
        population: Number(fields[14]),
      });
    } else if (cityFeatureCodes.has(featureCode)) {
      cities.push({
        ...common,
        featureCode,
        population: Number(fields[14]) || 0,
      });
    } else if (localityFeatureCodes.has(featureCode)) {
      localities.push({
        ...common,
        featureCode,
      });
    } else if (featureCode.startsWith("PPL")) {
      skippedUnrecognizedFeatures += 1;
    }
  }

  if (cities.length === 0 || localities.length === 0 || !latestRecordDate) {
    throw new Error("The GeoNames India archive did not contain the expected populated place and locality data.");
  }
  return {
    admin1,
    cities,
    localities,
    latestRecordDate,
    skippedUnrecognizedFeatures,
  };
}

function districtAliasTarget(stateName, districtName) {
  const direct = normalizeName(districtName);
  return districtAliases.get(`${normalizeName(stateName)}|${direct}`) ?? direct;
}

function dbArray(values, type) {
  return values.map((value) => value === undefined ? null : value);
}

async function upsertGeoNamesPlaces(client, records, stateIds, districtIds, { locality = false } = {}) {
  const values = [];
  const districtAliasesById = new Map();
  const districtNamesById = new Map(
    [...districtIds].map(([key, id]) => [id, key.split("|").at(-1)]),
  );
  let missingState = 0;
  let missingDistrict = 0;

  for (const record of records) {
    const normalizedState = normalizeName(record.stateName).replace(/^the /, "");
    const stateId = stateIds.get(normalizedState);
    if (!stateId) {
      missingState += 1;
      continue;
    }

    let districtId = null;
    if (record.districtName) {
      const districtKey = `${stateId}|${districtAliasTarget(record.stateName, record.districtName)}`;
      districtId = districtIds.get(districtKey) ?? null;
      if (districtId && normalizeName(record.districtName) !== districtNamesById.get(districtId)) {
        const aliases = districtAliasesById.get(districtId) ?? new Set();
        aliases.add(record.districtName);
        districtAliasesById.set(districtId, aliases);
      }
    }
    if (!districtId && !locality) {
      const placeDistrictId = districtIds.get(`${stateId}|${normalizeName(record.name)}`) ?? null;
      districtId = placeDistrictId;
    }
    if (!districtId) missingDistrict += 1;

    values.push({ ...record, stateId, districtId });
  }

  const table = locality ? "location_localities" : "location_cities";
  for (let offset = 0; offset < values.length; offset += 400) {
    const chunk = values.slice(offset, offset + 400);
    if (locality) {
      await client.query(
        `INSERT INTO ${table} (
           state_id, district_id, geonames_id, name, ascii_name, alternate_names,
           feature_code, latitude, longitude, source
         )
         SELECT incoming.state_id, incoming.district_id, incoming.geonames_id,
                incoming.name, incoming.ascii_name,
                ARRAY(SELECT jsonb_array_elements_text(incoming.alternate_names::jsonb)),
                incoming.feature_code, incoming.latitude, incoming.longitude, 'geonames'
         FROM unnest(
           $1::bigint[], $2::bigint[], $3::bigint[], $4::text[], $5::text[],
           $6::text[], $7::text[], $8::numeric[], $9::numeric[]
         ) AS incoming(
           state_id, district_id, geonames_id, name, ascii_name, alternate_names,
           feature_code, latitude, longitude
         )
         ON CONFLICT (geonames_id) DO UPDATE SET
           state_id = EXCLUDED.state_id,
           district_id = EXCLUDED.district_id,
           name = EXCLUDED.name,
           ascii_name = EXCLUDED.ascii_name,
           alternate_names = EXCLUDED.alternate_names,
           feature_code = EXCLUDED.feature_code,
           latitude = EXCLUDED.latitude,
           longitude = EXCLUDED.longitude,
           updated_at = NOW()`,
        [
          chunk.map((record) => record.stateId),
          chunk.map((record) => record.districtId),
          chunk.map((record) => record.geonamesId),
          chunk.map((record) => record.name),
          chunk.map((record) => record.asciiName),
          chunk.map((record) => JSON.stringify(record.alternateNames)),
          chunk.map((record) => record.featureCode),
          chunk.map((record) => record.latitude),
          chunk.map((record) => record.longitude),
        ],
      );
    } else {
      await client.query(
        `INSERT INTO ${table} (
           state_id, district_id, geonames_id, name, ascii_name, alternate_names,
           feature_code, population, latitude, longitude, source_updated_at
         )
         SELECT incoming.state_id, incoming.district_id, incoming.geonames_id,
                incoming.name, incoming.ascii_name,
                ARRAY(SELECT jsonb_array_elements_text(incoming.alternate_names::jsonb)),
                incoming.feature_code, incoming.population, incoming.latitude,
                incoming.longitude, incoming.source_updated_at
         FROM unnest(
           $1::bigint[], $2::bigint[], $3::bigint[], $4::text[], $5::text[],
           $6::text[], $7::text[], $8::bigint[], $9::numeric[], $10::numeric[],
           $11::date[]
         ) AS incoming(
           state_id, district_id, geonames_id, name, ascii_name, alternate_names,
           feature_code, population, latitude, longitude, source_updated_at
         )
         ON CONFLICT (geonames_id) DO UPDATE SET
           state_id = EXCLUDED.state_id,
           district_id = EXCLUDED.district_id,
           name = EXCLUDED.name,
           ascii_name = EXCLUDED.ascii_name,
           alternate_names = EXCLUDED.alternate_names,
           feature_code = EXCLUDED.feature_code,
           population = EXCLUDED.population,
           latitude = EXCLUDED.latitude,
           longitude = EXCLUDED.longitude,
           source_updated_at = EXCLUDED.source_updated_at,
           updated_at = NOW()`,
        [
          chunk.map((record) => record.stateId),
          chunk.map((record) => record.districtId),
          chunk.map((record) => record.geonamesId),
          chunk.map((record) => record.name),
          chunk.map((record) => record.asciiName),
          chunk.map((record) => JSON.stringify(record.alternateNames)),
          chunk.map((record) => record.featureCode),
          chunk.map((record) => record.population),
          chunk.map((record) => record.latitude),
          chunk.map((record) => record.longitude),
          chunk.map((record) => record.modifiedAt),
        ],
      );
    }
  }

  for (const [districtId, aliases] of districtAliasesById) {
    await client.query(
      `UPDATE location_districts
       SET alternate_names = ARRAY(
             SELECT DISTINCT alias
             FROM unnest(alternate_names || $2::text[]) AS alias
             WHERE alias <> ''
           ),
           updated_at = NOW()
       WHERE id = $1`,
      [districtId, [...aliases]],
    );
  }

  return {
    imported: values.length,
    missingState,
    missingDistrict,
  };
}

async function recordImport(client, { sourceName, sourceUrl, sourceUpdatedAt, sha256, recordCounts }) {
  await client.query(
    `INSERT INTO location_import_runs (
       source_name, source_url, source_updated_at, sha256, record_counts
     )
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [sourceName, sourceUrl, sourceUpdatedAt, sha256, JSON.stringify(recordCounts)],
  );
}

async function seed() {
  assertSafeLocalTarget();

  const lgd = await fetchLgdDistricts();
  const [indiaZip, admin1File, admin2File] = await Promise.all([
    fetchResource(`${geonamesBaseUrl}/IN.zip`),
    fetchResource(`${geonamesBaseUrl}/admin1CodesASCII.txt`),
    fetchResource(`${geonamesBaseUrl}/admin2Codes.txt`),
  ]);
  const geonames = parseGeoNames(indiaZip.bytes, admin1File.bytes, admin2File.bytes);
  const geonamesUpdatedAt = modifiedDate(indiaZip.lastModified);
  if (!geonamesUpdatedAt) {
    throw new Error("GeoNames did not provide a Last-Modified timestamp for its India archive.");
  }
  const geonamesHash = createHash("sha256")
    .update(indiaZip.bytes)
    .update(admin1File.bytes)
    .update(admin2File.bytes)
    .digest("hex");

  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    await client.query("SELECT pg_advisory_xact_lock(hashtext('propertyhub-india-location-seed'))");

    const { rows: countries } = await client.query(
      "SELECT id FROM location_countries WHERE iso_code = 'IN'",
    );
    if (!countries[0]) throw new Error("The India country row is missing; apply the location migration first.");
    const countryId = countries[0].id;
    const stateIds = new Map();

    for (const state of lgd.states) {
      const { rows } = await client.query(
        `INSERT INTO location_states (
           country_id, lgd_code, name, state_type, alternate_names, source_updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (country_id, lgd_code) DO UPDATE SET
           name = EXCLUDED.name,
           state_type = EXCLUDED.state_type,
           alternate_names = EXCLUDED.alternate_names,
           source_updated_at = EXCLUDED.source_updated_at,
           updated_at = NOW()
         RETURNING id`,
        [countryId, state.code, state.name, state.type, state.alternateNames, lgd.sourceUpdatedAt],
      );
      stateIds.set(normalizeName(state.name).replace(/^the /, ""), rows[0].id);
    }

    const stateByCode = new Map(lgd.states.map((state) => [state.code, state]));
    const districtsByKey = new Map();
    const districtValues = lgd.districts.map((district) => {
      const state = stateByCode.get(district.stateCode);
      if (!state) throw new Error(`LGD district ${district.name} refers to an unknown state code.`);
      const stateId = stateIds.get(normalizeName(state.name).replace(/^the /, ""));
      return { ...district, stateId, alternateNames: [] };
    });

    for (const district of districtValues) {
      const { rows } = await client.query(
        `INSERT INTO location_districts (
           state_id, lgd_code, name, alternate_names, source_updated_at
         )
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (lgd_code) DO UPDATE SET
           state_id = EXCLUDED.state_id,
           name = EXCLUDED.name,
           alternate_names = EXCLUDED.alternate_names,
           source_updated_at = EXCLUDED.source_updated_at,
           updated_at = NOW()
         RETURNING id`,
        [district.stateId, district.code, district.name, district.alternateNames, lgd.sourceUpdatedAt],
      );
      districtsByKey.set(`${district.stateId}|${normalizeName(district.name)}`, rows[0].id);
    }

    const cityResult = await upsertGeoNamesPlaces(
      client,
      geonames.cities,
      stateIds,
      districtsByKey,
    );
    const localityResult = await upsertGeoNamesPlaces(
      client,
      geonames.localities,
      stateIds,
      districtsByKey,
      { locality: true },
    );

    await client.query(
      `WITH matched AS (
         SELECT p.id AS property_id, MIN(city.id) AS city_id
         FROM properties p
         JOIN location_states state
           ON state.country_id = $1
          AND state.normalized_name = lower(btrim(p.state))
         JOIN location_cities city
           ON city.state_id = state.id
          AND (
            city.normalized_name = lower(btrim(p.city))
            OR lower(city.ascii_name) = lower(btrim(p.city))
            OR EXISTS (
              SELECT 1
              FROM unnest(city.alternate_names) AS alias
              WHERE lower(alias) = lower(btrim(p.city))
            )
          )
         LEFT JOIN location_districts district ON district.id = city.district_id
         WHERE p.location_city_id IS NULL
           AND (
             NULLIF(btrim(p.district), '') IS NULL
             OR district.id IS NULL
             OR lower(district.name) = lower(btrim(p.district))
             OR EXISTS (
               SELECT 1
               FROM unnest(district.alternate_names) AS alias
               WHERE lower(alias) = lower(btrim(p.district))
             )
           )
         GROUP BY p.id
         HAVING COUNT(DISTINCT city.id) = 1
       )
       UPDATE properties p
       SET location_city_id = matched.city_id
       FROM matched
       WHERE p.id = matched.property_id`,
      [countryId],
    );

    const counts = {
      states: lgd.states.length,
      stateCount: lgd.states.filter((state) => state.type === "state").length,
      unionTerritories: lgd.states.filter((state) => state.type === "union_territory").length,
      districts: lgd.districts.length,
      geonamesCities: cityResult.imported,
      citiesWithoutDistrict: cityResult.missingDistrict,
      geonamesLocalities: localityResult.imported,
      localitiesWithoutDistrict: localityResult.missingDistrict,
      geonamesRecordsWithoutState: cityResult.missingState + localityResult.missingState,
      skippedUnrecognizedFeatures: geonames.skippedUnrecognizedFeatures,
      geonamesLatestRecordDate: geonames.latestRecordDate,
    };

    await recordImport(client, {
      sourceName: "Local Government Directory",
      sourceUrl: `${lgdBaseUrl}/globalviewstateforcitizen.do and ${lgdBaseUrl}/dwr/call/plaincall/lgdDwrDistrictService.getDistrictList.dwr`,
      sourceUpdatedAt: lgd.sourceUpdatedAt,
      sha256: lgd.sha256,
      recordCounts: { states: counts.states, districts: counts.districts },
    });
    await recordImport(client, {
      sourceName: "GeoNames",
      sourceUrl: `${geonamesBaseUrl}/IN.zip`,
      sourceUpdatedAt: geonamesUpdatedAt,
      sha256: geonamesHash,
      recordCounts: {
        cities: counts.geonamesCities,
        citiesWithoutDistrict: counts.citiesWithoutDistrict,
        localities: counts.geonamesLocalities,
        localitiesWithoutDistrict: counts.localitiesWithoutDistrict,
        recordsWithoutState: counts.geonamesRecordsWithoutState,
        latestRecordDate: counts.geonamesLatestRecordDate,
      },
    });

    await client.query("COMMIT");
    transactionStarted = false;
    console.log("India location import completed. Existing user and property rows were preserved.");
    console.log(JSON.stringify(counts, null, 2));
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

await seed();
