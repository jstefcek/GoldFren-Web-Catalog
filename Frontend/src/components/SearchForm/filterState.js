export function hasFilterValue(value) {
  const input = value?.value ?? value;
  return input != null && String(input).trim() !== "";
}

export function isFilterEnabled(field, filters) {
  if (!field.dependsOn) return true;
  const parent = filters[field.dependsOn];
  return hasFilterValue(parent) && (
    field.dependsOnValue === undefined || (parent?.value ?? parent) === field.dependsOnValue
  );
}

export function isFilterVisible(field, filters) {
  return !field.dependsOn || (field.dependsOnShow ?? isFilterEnabled(field, filters));
}

export function filterKeys({ name, type }) {
  return type === "range-slider" ? [`${name}_min`, `${name}_max`] : [name];
}

export function updateFilter(fields, filters, name, values) {
  const next = { ...filters, ...values };
  const changed = new Set([name]);

  // Category configurations list each dependency before its children.
  for (const field of fields) {
    if (!changed.has(field.dependsOn)) continue;
    changed.add(field.name);
    for (const key of filterKeys(field)) delete next[key];
  }

  return next;
}

export function getSearchFilters(fields, values) {
  const filters = {};
  for (const field of fields) {
    if (field.type === "range-slider") {
      const [min, max] = filterKeys(field);
      filters[min] = values[min] ?? field.minValue;
      filters[max] = values[max] ?? field.maxValue;
    } else if (values[field.name] !== undefined) {
      filters[field.name] = values[field.name];
    }
  }
  return filters;
}
