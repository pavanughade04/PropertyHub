import { useEffect, useState } from "react";
import LocationAutocomplete from "../LocationAutocomplete.jsx";
import { apiRequest } from "../../services/api.js";

export default function PropertyLocationFields({ values, setValues }) {
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/api/locations/states", { signal: controller.signal })
      .then((response) => setStates(response.states))
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!values.stateId) {
      setDistricts([]);
      return undefined;
    }
    const controller = new AbortController();
    apiRequest(`/api/locations/districts?stateId=${encodeURIComponent(values.stateId)}`, {
      signal: controller.signal,
    })
      .then((response) => setDistricts(response.districts))
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message);
      });
    return () => controller.abort();
  }, [values.stateId]);

  function chooseState(event) {
    const selected = states.find((state) => state.id === event.target.value);
    setValues((current) => ({
      ...current,
      stateId: event.target.value,
      state: selected?.name ?? "",
      districtId: "",
      district: "",
      cityId: "",
      city: "",
      localityId: "",
      locality: "",
    }));
    setError("");
  }

  function chooseDistrict(event) {
    const selected = districts.find((district) => district.id === event.target.value);
    setValues((current) => ({
      ...current,
      districtId: event.target.value,
      district: selected?.name ?? "",
      cityId: "",
      city: "",
      localityId: "",
      locality: "",
    }));
  }

  function updateCity(value) {
    setValues((current) => ({
      ...current,
      city: value,
      cityId: "",
      localityId: "",
      locality: "",
    }));
  }

  function selectCity(city) {
    setValues((current) => ({
      ...current,
      city: city.name,
      cityId: city.id,
      districtId: city.districtId ?? "",
      district: city.districtName ?? "",
      localityId: "",
      locality: "",
    }));
  }

  function updateLocality(value) {
    setValues((current) => ({ ...current, locality: value, localityId: "" }));
  }

  function selectLocality(locality) {
    setValues((current) => ({
      ...current,
      locality: locality.name,
      localityId: locality.id,
    }));
  }

  return (
    <>
      <label className="pm-field">
        State *
        <select value={values.stateId} onChange={chooseState} required>
          <option value="">Choose a state or union territory</option>
          {states.map((state) => (
            <option value={state.id} key={state.id}>{state.name}</option>
          ))}
        </select>
      </label>
      <label className="pm-field">
        District
        <select value={values.districtId} onChange={chooseDistrict} disabled={!values.stateId}>
          <option value="">Choose a district (optional)</option>
          {districts.map((district) => (
            <option value={district.id} key={district.id}>{district.name}</option>
          ))}
        </select>
      </label>
      <div className="pm-field">
        <LocationAutocomplete
          label="City or town *"
          value={values.city}
          onChange={updateCity}
          onSelect={selectCity}
          endpoint="/api/locations/cities"
          searchParams={{ stateId: values.stateId, districtId: values.districtId }}
          placeholder="Type a city or town"
          disabled={!values.stateId}
        />
      </div>
      <div className="pm-field">
        <LocationAutocomplete
          label="Locality or neighbourhood"
          value={values.locality}
          onChange={updateLocality}
          onSelect={selectLocality}
          endpoint="/api/locations/localities"
          searchParams={{ cityId: values.cityId }}
          placeholder="Choose a locality or enter it manually"
          disabled={!values.cityId}
        />
        <small>Unlisted localities can be entered manually and will be saved under the selected city.</small>
      </div>
      {error && <p className="pm-field-error" role="alert">{error}</p>}
    </>
  );
}
