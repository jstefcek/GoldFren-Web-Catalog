import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { categories } from "./Categories";
import { filterConfigs } from "./CategoriesFilters";
import { filterKeys, getSearchFilters, hasFilterValue, isFilterEnabled, isFilterVisible, updateFilter } from "./filterState";
import CategoryTabs from "./CategoryTabs";
import { CustomSelect } from "./ui/CustomSelect";
import { CustomRangeSlider } from "./ui/CustomRange";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";
import { Input } from "../ui/shadcn/input";

const dependencyHints = {
  vyrobce: "search.select_manufacturer_first",
  objem: "search.select_volume_first",
  model: "search.select_model_first",
};

function SearchField({ field, filters, category, onChange, invalid }) {
  const { t } = useTranslation();
  const id = useId();
  const { name, label, type, optional } = field;
  const disabled = !isFilterEnabled(field, filters);
  const placeholder = (disabled && dependencyHints[field.dependsOn]) || field.placeholder;
  const changeValue = (event) => onChange(name, { [name]: event.target.value });

  if (type === "select") {
    return (
      <CustomSelect
        id={id}
        name={name}
        label={label}
        value={filters[name]}
        onChange={changeValue}
        placeholder={placeholder}
        disabled={disabled}
        optional={optional}
        invalid={invalid}
        options={field.options}
        getDataAPI={field.getDataAPI}
        getDataAPI_params={field.getDataAPI_params}
        formState={filters}
        selectedCat={category}
      />
    );
  }

  if (type === "range-slider") {
    const [min, max] = filterKeys(field);
    return (
      <CustomRangeSlider
        label={label}
        min={field.minValue}
        max={field.maxValue}
        step={field.step}
        valueMin={filters[min] ?? field.minValue}
        valueMax={filters[max] ?? field.maxValue}
        disabled={disabled}
        onChange={([valueMin, valueMax]) => onChange(name, { [min]: valueMin, [max]: valueMax })}
      />
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-gray-800">
        {t(label)}
        {!optional && <span aria-hidden="true" className="text-red-800"> *</span>}
      </label>
      <Input
        id={id}
        name={name}
        type={type}
        value={filters[name] ?? ""}
        onChange={changeValue}
        placeholder={t(placeholder)}
        disabled={disabled}
        aria-required={!optional}
        aria-invalid={invalid || undefined}
        className="h-11 disabled:bg-gray-50 disabled:opacity-100 aria-invalid:border-red-600"
      />
    </div>
  );
}

export default function SearchForm({ isSearchComplete, initialSearch }) {
  const { t } = useTranslation();
  const [selectedCategory, setSelectedCategory] = useState(initialSearch?.category ?? categories[0].key);
  const [filters, setFilters] = useState(initialSearch?.filters ?? {});
  const [validation, setValidation] = useState(null);
  const fields = filterConfigs[selectedCategory];
  const visibleFields = fields.filter((field) => isFilterVisible(field, filters));

  function changeField(name, values) {
    setFilters((previous) => updateFilter(fields, previous, name, values));
    setValidation(null);
  }

  function clearSelection(category) {
    setFilters({});
    setValidation(null);
    isSearchComplete(null, category);
  }

  function selectCategory(category) {
    setSelectedCategory(category);
    clearSelection(category);
  }

  function submitSearch(event) {
    event.preventDefault();

    const missing = visibleFields.filter(({ name, type, optional }) => !optional && type !== "range-slider" && !hasFilterValue(filters[name]));
    const hasRequiredFields = visibleFields.some(({ optional }) => !optional);
    const hasOptionalValue = visibleFields.some(({ optional, name, type }) => optional && (type === "range-slider" || hasFilterValue(filters[name])));
    if (missing.length || (!hasRequiredFields && !hasOptionalValue)) {
      setValidation({ missing });
      return;
    }

    setValidation(null);
    const search = { category: selectedCategory, filters: getSearchFilters(visibleFields, filters) };
    if (categories.find(({ key }) => key === selectedCategory).type === "vehicle") {
      search.vozidlo_kod = search.filters.year?.vozidlo_kod ?? search.filters.model?.vozidlo_kod;
      if (!search.vozidlo_kod) return;
    }
    isSearchComplete(search);
  }

  return (
    <Card className="mx-4 mb-12 max-w-2xl rounded-2xl shadow-lg sm:mx-auto">
      <CategoryTabs selectedCategory={selectedCategory} onSelect={selectCategory} />
      <form aria-label={t("searchTitle")} onSubmit={submitSearch} onReset={(event) => {
        event.preventDefault();
        clearSelection(selectedCategory);
      }}>
        <div className="space-y-4 p-4 sm:p-6">
          <div className="grid gap-3" key={selectedCategory}>
            {visibleFields.map((field) => (
              <SearchField
                key={field.name}
                field={field}
                filters={filters}
                category={selectedCategory}
                onChange={changeField}
                invalid={validation?.missing.some(({ name }) => name === field.name)}
              />
            ))}
          </div>
          {visibleFields.some(({ optional, type }) => !optional && type !== "range-slider") && (
            <p className="text-xs text-red-800">{t("search.required_fields")}</p>
          )}
          {validation && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <p className="font-semibold">{t("search.required_fields_warning")}</p>
              <ul className="mt-1 list-inside list-disc">
                {validation.missing.length ? validation.missing.map(({ name, label }) => (
                  <li key={name}>{t("search.fill_required_text")}{t(label)}</li>
                )) : <li>{t("search.fill_required_text")}{t("search.at_least_one_required")}</li>}
              </ul>
            </div>
          )}
          <Button type="submit" className="h-11 w-full font-semibold">
            {t("search.search")}
          </Button>
        </div>
        <footer className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-b-2xl border-t border-gray-200 bg-zinc-50 px-4 text-sm text-gray-600 sm:px-6">
          <button type="reset" className="min-h-11 cursor-pointer rounded-sm underline underline-offset-3 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-red-600">
            {t("search.clear_selection")}
          </button>
          <span className="ml-auto inline-flex items-center gap-2 py-2">
            {t("footer.catalog")}
            <img src="/logo/goldfren-logo.svg" alt="GoldFren" width="72" height="18" className="h-4.5 w-18 object-contain" />
          </span>
        </footer>
      </form>
    </Card>
  );
}
