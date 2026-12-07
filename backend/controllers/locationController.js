import { matchedData } from "express-validator";
import {
  listLocationCities,
  listLocationDistricts,
  listLocationLocalities,
  listLocationStates,
  searchLocations,
} from "../services/locationService.js";

export async function states(_request, response, next) {
  try {
    const items = await listLocationStates();
    return response.json({ states: items });
  } catch (error) {
    return next(error);
  }
}

export async function districts(request, response, next) {
  try {
    const { stateId } = matchedData(request, { locations: ["query"] });
    const items = await listLocationDistricts(stateId);
    return response.json({ districts: items });
  } catch (error) {
    return next(error);
  }
}

export async function cities(request, response, next) {
  try {
    const { stateId, districtId, q, limit = 30 } = matchedData(request, { locations: ["query"] });
    const items = await listLocationCities({ stateId, districtId, q, limit });
    return response.json({ cities: items });
  } catch (error) {
    return next(error);
  }
}

export async function localities(request, response, next) {
  try {
    const { cityId, q, limit = 30 } = matchedData(request, { locations: ["query"] });
    const items = await listLocationLocalities({ cityId, q, limit });
    return response.json({ localities: items });
  } catch (error) {
    return next(error);
  }
}

export async function search(request, response, next) {
  try {
    const { q } = matchedData(request, { locations: ["query"] });
    const locations = await searchLocations(q);
    return response.json({ locations });
  } catch (error) {
    return next(error);
  }
}
