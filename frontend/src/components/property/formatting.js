export function formatPropertyPrice(price, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(price));
}

export function formatPropertyArea(area, areaUnit) {
  const units = { sqft: "sq ft", sqm: "sq m", acre: "acres" };
  return `${Number(area).toLocaleString("en-IN")} ${units[areaUnit] ?? areaUnit}`;
}

export function formatPropertyLocation(property) {
  return [property.locality, property.city, property.state].filter(Boolean).join(", ");
}
