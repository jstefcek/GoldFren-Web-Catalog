import React, { useState } from "react";
import { categories } from "./Categories";
import { filterConfigs } from "./CategoriesFilters";
import { CustomSelect } from "./ui/CustomSelect";
import { CustomRangeSlider } from "./ui/CustomRange";
import { Button } from "./ui/CustomButton";
import { Tooltip } from "./ui/CustomTooltip";
import { Card } from "./ui/CustomCard";
import { useTranslation } from "react-i18next";

// CategoryIcon component to display category icons
const CategoryIcon = ({ name }) => (
  <img
    src={`/icons/${name}.svg`}
    alt={name}
    className="h-14 w-14 sm:h-16 sm:w-16"
    loading="lazy"
    draggable={false}
  />
);

export default function CategorySearch({ isSearchComplete, initialSearch }) {
  const { t } = useTranslation();
  const [selectedCat, setSelectedCat] = useState(initialSearch?.category || categories[0].key);
  const [formState, setFormState] = useState(initialSearch?.filters || {});
  const [resetSignal, setResetSignal] = useState(false);
  const [missingFields, setMissingFields] = useState([]);
  const currentCategory = categories.find((cat) => cat.key === selectedCat);
  const categoryType = currentCategory?.type || "unknown";

  // Get the filter configuration for the selected category
  const fields = React.useMemo(() => filterConfigs[selectedCat] || [], [selectedCat]);

  // Function to determine if a field should be shown based on its dependencies
  const shouldShowField = React.useCallback(
    (field) => {
      if (!field.dependsOn) return true;

      if (field.dependsOnShow === false) return false;

      if (field.dependsOnShow === true) return true;

      if (!field.dependsOnValue) {
        return !!formState[field.dependsOn];
      }

      const parent = formState[field.dependsOn];
      return (parent?.value ?? parent) === field.dependsOnValue;
    },
    [formState]
  );

  // Function to reset dependent fields
  const resetDependentFields = React.useCallback(
    (fieldName) => {
      setFormState((prev) => {
        const newState = { ...prev }; 
        let shouldReset = false;
        
        fields.forEach((field) => {
          // Start resetting once we've passed the changed field
          if (field.name === fieldName) {
            shouldReset = true;
            return; 
          }
          
          // Reset all subsequent fields that are part of the dependency chain
          if (shouldReset && field.dependsOn) {
            // For range sliders, reset both min and max values
            if (field.type === "range-slider") {
              delete newState[`${field.name}_min`];
              delete newState[`${field.name}_max`];
            } else {
              delete newState[field.name];
            }
          }
        });
        
        return newState;
      });
      
      // Force reset signal to trigger re-render of dependent CustomSelect components
      setResetSignal(prev => !prev);
    },
    [fields]
  );

  // Enhanced handle input changes with dependent field reset
  const handleChange = (name) => (e) => {
    const newValue = e.target.value;

    // Reset dependent fields when this field changes
    resetDependentFields(name);

    setFormState((prev) => ({
      ...prev,
      [name]: newValue,
    }));

    // Clear missing fields when user starts typing/selecting
    if (missingFields.length > 0) {
      setMissingFields([]);
    }
  };

  // Handle reset button click
  const handleReset = () => {
    setFormState({});
    setResetSignal(!resetSignal);
    setMissingFields([]);
    isSearchComplete(null, selectedCat);
  };

  // Handle form submission and validate required fields
  const handleSubmit = (e) => {
    e.preventDefault();

    const visibleFields = fields.filter(shouldShowField);
    const requiredFields = visibleFields.filter((f) => !f.optional);
    const optionalFields = visibleFields.filter((f) => f.optional);

    // Validate required fields
    const missing = requiredFields
      .filter(({ name, type }) => {
        if (type === "range-slider") return false;
        const value = formState[name];
        if (typeof value === "string") return value.trim() === "";
        return value === undefined || value === null || value === "";
      })
      .map((f) => f.label);

    // Determine if at least one optional field has meaningful input
    const atLeastOneOptionalFilled = optionalFields.some(
      ({ name, type }) => {
        if (type === "range-slider") {
          return true;
        } else {
          const val = formState[name];
          return (
            val !== undefined && val !== null && val.toString().trim() !== ""
          );
        }
      }
    );

    // Handle validation errors
    if (
      missing.length > 0 ||
      (requiredFields.length === 0 && !atLeastOneOptionalFilled)
    ) {
      setMissingFields(
        missing.length > 0
          ? missing
          : [
              t("search.at_least_one_required") ||
                "Please fill at least one filter.",
            ]
      );
      return;
    }

    // If everything is valid, proceed with the search and reset missing fields
    setMissingFields([]);

    // Keep only the active fields from the submitted category.
    const filters = {};
    for (const field of visibleFields) {
      if (field.type === "range-slider") {
        filters[`${field.name}_min`] = formState[`${field.name}_min`] ?? field.minValue;
        filters[`${field.name}_max`] = formState[`${field.name}_max`] ?? field.maxValue;
      } else if (formState[field.name] !== undefined) {
        filters[field.name] = formState[field.name];
      }
    }

    if (categoryType === "vehicle") {
      const vozidlo_kod = filters.year?.vozidlo_kod ?? filters.model?.vozidlo_kod;
      if (vozidlo_kod) isSearchComplete({ category: selectedCat, filters, vozidlo_kod });
    } else {
      isSearchComplete({ category: selectedCat, filters });
    }
  };

  // Function to get the input class based on state
  const getInputClass = (isDisabled, hasValue) =>
    [
      "w-full border rounded-lg px-3 py-2 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-600",
      hasValue ? "text-black" : "text-gray-400",
      isDisabled &&
        "bg-gray-100 text-gray-400 cursor-not-allowed opacity-50 border-gray-200",
    ]
      .filter(Boolean)
      .join(" ");

  return (
    <Card className="max-w-2xl mx-4 sm:mx-auto p-6 sm:p-6 border-gray-200 shadow-lg mb-12">
      {/* CATEGORY ICON BAR */}
      <div className="-mx-6 -mt-6 overflow-x-auto rounded-t-2xl border-b border-gray-100 scrollbar-thin scrollbar-thumb-gray-400/50 hover:scrollbar-thumb-gray-500/60">
        <div className="flex w-fit">
          {categories.map(({ key, icon }) => {
            const label = t(`category.${key}`);
            return (
              <Tooltip key={key} label={label} position="bottom">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  active={key === selectedCat}
                  className="border-r last:border-r-0 border-gray-300"
                  onClick={() => {
                    setSelectedCat(key);
                    setFormState({});
                    setMissingFields([]);
                    isSearchComplete(null, key);
                  }}
                  aria-label={label}
                >
                  <CategoryIcon name={icon} />
                </Button>
              </Tooltip>
            );
          })}
        </div>
      </div>

      {/* FILTER FORM */}
      <form
        className="flex flex-col gap-6 pt-6"
        onSubmit={handleSubmit}
        onReset={handleReset}
      >
        {fields.filter(shouldShowField).map((field) => {
          const {
            name,
            label,
            placeholder,
            type,
            options,
            optional = false,
            dependsOn,
            dependsOnValue,
            dependsOnShow = true,
            minValue,
            maxValue,
            step,
            getDataAPI,
            getDataAPI_params,
          } = field;

          // Check if the field should be disabled based on its dependencies
          const isDisabled =
            dependsOn &&
            (formState[dependsOn] === undefined ||
              (dependsOnValue !== undefined &&
                (formState[dependsOn]?.value ?? formState[dependsOn]) !== dependsOnValue));

          // Common properties for input types
          const commonProps = {
            name,
            label,
            value: formState[name] || "",
            onChange: handleChange(name),
            placeholder,
            disabled: isDisabled,
            optional,
            dependsOn,
            dependsOnValue,
            dependsOnShow,
          };

          {/* FILTER FORM - Select component */}
          switch (type) {
            case "select":
              return (
                <CustomSelect
                  key={`${name}-${resetSignal}`}
                  {...commonProps}
                  value={formState[name] || ""}
                  options={options}
                  getDataAPI={getDataAPI}
                  getDataAPI_params={getDataAPI_params}
                  formState={formState}
                  selectedCat={selectedCat}
                />
              );

            /* FILTER FORM - Range slider component */
            case "range-slider":
              return (
                <CustomRangeSlider
                  key={name}
                  label={label}
                  min={minValue}
                  max={maxValue}
                  step={step}
                  valueMin={formState[`${name}_min`] ?? minValue}
                  valueMax={formState[`${name}_max`] ?? maxValue}
                  disabled={isDisabled}
                  onChangeMin={(value) =>
                    setFormState((prev) => ({
                      ...prev,
                      [`${name}_min`]: value,
                    }))
                  }
                  onChangeMax={(value) =>
                    setFormState((prev) => ({
                      ...prev,
                      [`${name}_max`]: value,
                    }))
                  }
                />
              );

            /* FILTER FORM - Number component */
            case "number":
              return (
                <div key={name} className="flex flex-col gap-1">
                  <label
                    htmlFor={name}
                    className="text-sm font-medium text-gray-800"
                  >
                    {t(label)}
                    {!optional && <span className="text-red-600"> *</span>}
                  </label>
                  <input
                    type="number"
                    id={name}
                    label={label}
                    onChange={handleChange(name)}
                    value={formState[name] ?? ""}
                    placeholder={t(placeholder)}
                    disabled={isDisabled}
                    className={getInputClass(isDisabled, !!formState[name])}
                  />
                </div>
              );

            /* FILTER FORM - Text component */
            default:
              return (
                <div key={name} className="flex flex-col gap-1">
                  <label
                    htmlFor={name}
                    className="text-sm md:text-base font-medium text-gray-800"
                  >
                    {t(label)}
                    {!optional && <span className="text-red-600"> *</span>}
                  </label>
                  <input
                    type="text"
                    id={name}
                    onChange={handleChange(name)}
                    value={formState[name] ?? ""}
                    placeholder={t(placeholder)}
                    className={`${getInputClass(
                      isDisabled,
                      !!formState[name]
                    )} text-sm md:text-base text-gray-800`}
                  />
                </div>
              );
          }
        })}

        {/* REQUIRED FIELDS - text */}
        <p className="text-xs font-normal text-red-800 -mt-3">
          {t("search.required_fields")}
        </p>

        {/* MISSING FIELDS - text */}
        {missingFields.length > 0 && (
          <div className="bg-red-100 text-red-700 px-4 py-2 rounded-lg border border-red-300 font-bold text-sm md:text-base">
            {t("search.required_fields_warning")}
            <ul className="list-disc list-inside mt-1 font-normal">
              {missingFields.map((label, idx) => (
                <li key={idx}>
                  {t("search.fill_required_text") + t(label)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ACTION BUTTONS - part */}
        <div className="flex flex-col sm:flex-row items-stretch gap-4 pt-2">
          <Button
            type="submit"
            className="w-full sm:w-36 bg-red-600 text-white hover:bg-red-700 focus:ring-2 focus:ring-red-600 rounded-xl"
          >
            {t("search.search")}
          </Button>
          <Button
            type="reset"
            className="w-full sm:w-36 border border-gray-300 rounded-xl hover:bg-gray-100 hover:text-black"
          >
            {t("search.reset")}
          </Button>
        </div>
      </form>
    </Card>
  );
}