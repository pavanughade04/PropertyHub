import { useEffect, useId, useState } from "react";
import { apiRequest } from "../services/api.js";

export default function LocationAutocomplete({
  value,
  onChange,
  onSelect,
  endpoint = "/api/locations/search",
  searchParams = {},
  label,
  ariaLabel,
  placeholder,
  id,
  disabled = false,
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listId = `${inputId}-options`;
  const [options, setOptions] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const serializedParams = new URLSearchParams(
    Object.entries(searchParams).filter(([, parameter]) => parameter !== "" && parameter != null),
  ).toString();

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) {
      setOptions([]);
      setError("");
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(serializedParams);
      params.set("q", query);
      apiRequest(`${endpoint}?${params.toString()}`, { signal: controller.signal })
        .then((response) => {
          const matches = response.locations ?? response.cities ?? response.localities ?? [];
          setOptions(matches);
          setActiveIndex(0);
          setError("");
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) {
            setOptions([]);
            setError(requestError.message);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [endpoint, serializedParams, value]);

  function chooseOption(option) {
    onChange(option.label ?? option.name);
    onSelect(option);
    setOptions([]);
    setError("");
    setIsOpen(false);
    setActiveIndex(0);
  }

  return (
    <div className="location-autocomplete">
      {label && <label htmlFor={inputId}>{label}</label>}
      <input
        id={inputId}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen && options.length > 0}
        aria-controls={listId}
        aria-activedescendant={isOpen && options.length ? `${listId}-${activeIndex}` : undefined}
        aria-label={ariaLabel || label || "Search locations"}
        autoComplete="off"
        disabled={disabled}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOptions([]);
          setError("");
          setIsOpen(true);
          setActiveIndex(0);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => window.setTimeout(() => setIsOpen(false), 120)}
        onKeyDown={(event) => {
          if (!options.length) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setIsOpen(true);
            setActiveIndex((index) => Math.min(index + 1, options.length - 1));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          } else if (event.key === "Enter" && isOpen) {
            event.preventDefault();
            chooseOption(options[activeIndex]);
          } else if (event.key === "Escape") {
            setIsOpen(false);
          }
        }}
        placeholder={placeholder}
      />
      {isOpen && options.length > 0 && (
        <ul className="location-autocomplete-options" id={listId} role="listbox">
          {options.map((option, index) => (
            <li key={`${option.type ?? endpoint}-${option.id}`} role="presentation">
              <button
                type="button"
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActiveIndex(index)}
                onClick={() => chooseOption(option)}
              >
                <span>{option.label ?? option.name}</span>
                {option.type && <small>{option.type}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {isOpen && error && <p className="location-autocomplete-error" role="alert">{error}</p>}
    </div>
  );
}
