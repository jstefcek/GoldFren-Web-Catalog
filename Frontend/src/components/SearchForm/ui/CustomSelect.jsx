import { useState, useRef, useEffect, useId, useMemo } from "react";
import { ChevronDown, Search } from "lucide-react";
import i18next from 'i18next';
import { categories } from "../Categories";
import { readCatalogCollection, useCatalogRead } from "../../../hooks/UseCatalogQuery";
import { transformers } from "../../../hooks/DataTransformers/SearchDataTransformer";
import { Input } from "../../ui/shadcn/input";

// Deduplicate by label with case-insensitive
const useUniqueByLabel = (options) =>
  useMemo(() => {
    const seen = new Set();
    return options.filter(({ label = "" }) => {
      const key = String(label).toLowerCase().trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [options]);

export const CustomSelect = ({
  label,
  name,
  value,
  onChange,
  options = [],
  optional = false,
  placeholder = "Vyberte...",
  disabled = false,
  getDataAPI = null,
  getDataAPI_params = [],
  formState = {},
  selectedCat = null,
}) => {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [isSearching, setIsSearching] = useState(false);
  const wrapperRef = useRef(null);
  const listId = useId();

  // Prepare dependent options using the current category and selected values.
  const categoryId = categories.find(({ key }) => key === selectedCat)?.id;
  const params = Object.fromEntries(getDataAPI_params.map((key) => {
    const value = key === "kategorie_kod" ? categoryId : formState[key];
    return [key, value?.value ?? value];
  }));
  const optionsQuery = useCatalogRead(getDataAPI, {
    params,
    enabled: open && !disabled,
    select: transformers[name],
    read: name === "vyrobce" ? readCatalogCollection : undefined,
    staleTime: 300_000,
    allowEmpty: [],
  });

  // Map options to standard format
  const allOptionsRaw = getDataAPI
    ? optionsQuery.data || []
    : options.map((opt) =>
        typeof opt === "object" ? opt : { value: opt, label: opt }
      );

  // Deduplicate by label
  const allOptions = useUniqueByLabel(allOptionsRaw);

  // Filter options by search
  const filteredOptions = allOptions.filter((option) =>
    String(option.label ?? "").toLowerCase().includes(searchTerm.toLowerCase())
  );
  const activeOption = open && filteredOptions[focusedIndex] ? `${listId}-${focusedIndex}` : undefined;

  useEffect(() => {
    if (activeOption) document.getElementById(activeOption)?.scrollIntoView({ block: "nearest" });
  }, [activeOption]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
        setSearchTerm("");
        setFocusedIndex(-1);
        setIsSearching(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle selection
  const handleSelect = (val) => {
    const selectedOption = allOptions.find((opt) => opt.value === val);

    onChange({
      target: {
        name,
        value: selectedOption,
        vozidlo_kod: selectedOption?.vozidlo_kod,
      },
    });

    setOpen(false);
    setSearchTerm("");
    setFocusedIndex(-1);
    setIsSearching(false);
  };

  // Handle keyboard navigation
  const handleKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true);
        setFocusedIndex(e.key === "ArrowDown" ? 0 : filteredOptions.length - 1);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex(prev =>
          prev < filteredOptions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex(prev =>
          prev > 0 ? prev - 1 : filteredOptions.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (focusedIndex >= 0 && filteredOptions[focusedIndex]) {
          handleSelect(filteredOptions[focusedIndex].value);
        }
        break;
      case 'Escape':
      case 'Tab':
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
        }
        setOpen(false);
        setSearchTerm("");
        setFocusedIndex(-1);
        setIsSearching(false);
        break;
    }
  };

  // Handle input change for search
  const handleInputChange = (e) => {
    const newValue = e.target.value;
    setSearchTerm(newValue);
    setFocusedIndex(-1);
    setIsSearching(true);

    if (!open) {
      setOpen(true);
    }
  };

  // Handle input click
  const handleInputClick = () => {
    if (!disabled) {
      setOpen(true);
      setIsSearching(true);
    }
  };

  // Get display value for input
  const getDisplayValue = () => {
    if (isSearching) {
      return searchTerm;
    }

    if (typeof value === "object" && value !== null) {
      return value.label || "";
    }

    const foundOption = allOptions.find((opt) => opt.value === value);
    return foundOption?.label || "";
  };

  return (
    <div
      className="flex flex-col gap-1 relative text-sm md:text-base"
      ref={wrapperRef}
      onKeyDown={handleKeyDown}
    >
      {/* Label */}
      <label htmlFor={name} className="font-medium text-gray-800">
        {i18next.t(label)}
        {!optional && <span className="text-red-800">&nbsp;*</span>}
      </label>

      {/* Input field with search */}
      <div className="relative">
        <Input
          id={name}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && !disabled}
          aria-controls={open && !disabled ? listId : undefined}
          aria-activedescendant={activeOption}
          autoComplete="off"
          className="pr-10 disabled:cursor-not-allowed disabled:bg-gray-50"
          placeholder={i18next.t(placeholder)}
          onClick={handleInputClick}
          onChange={handleInputChange}
          value={getDisplayValue()}
          disabled={disabled}
        />
        {open ? (
          <Search aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
        ) : (
          <ChevronDown aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
        )}
      </div>

      {/* Dropdown */}
      {open && !disabled && (
        <div
          className="absolute top-full z-50 mt-1 w-full overflow-hidden rounded-lg border border-gray-200 bg-white text-sm shadow-lg"
        >
          <ul id={listId} role="listbox" aria-label={i18next.t(label)} className="max-h-70 overflow-auto">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option, index) => {
                const isSelected = (typeof value === "object" && value?.value === option.value) || value === option.value;
                const isFocused = index === focusedIndex;

                return (
                  <li
                    key={option.value}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(option.value)}
                    className={`px-3 py-2 cursor-pointer transition-all duration-150 ease-in-out ${
                      isSelected
                        ? "bg-red-50 text-red-700 font-semibold border-l-4 border-red-700"
                        : isFocused
                        ? "bg-red-50 text-red-700"
                        : "hover:bg-red-50 hover:text-red-700"
                    }`}
                  >
                    {option.label}
                  </li>
                );
              })
            ) : (
              <li role="presentation" className="px-3 py-2 text-gray-500">
                {getDataAPI && optionsQuery.isFetching ? (
                  <span role="status">{i18next.t("loading.data")}</span>
                ) : getDataAPI && optionsQuery.isError ? (
                  <button type="button" className="text-red-700 underline" onClick={() => optionsQuery.refetch()}>
                    {i18next.t("error.loading_failed")} · {i18next.t("error.retry")}
                  </button>
                ) : i18next.t("not_found")}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
