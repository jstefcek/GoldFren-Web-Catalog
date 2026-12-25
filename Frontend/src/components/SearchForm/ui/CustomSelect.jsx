import { useState, useRef, useEffect, useId, useMemo } from "react";
import { ChevronDown, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { categories } from "../Categories";
import { readCatalogCollection, useCatalogRead } from "../../../hooks/UseCatalogQuery";
import { transformers } from "../../../hooks/DataTransformers/SearchDataTransformer";
import { Input } from "../../ui/shadcn/input";

const emptyOptions = [];

function uniqueOptions(options) {
  const seen = new Set();
  return options.reduce((result, item) => {
    const option = typeof item === "object" ? item : { value: item, label: item };
    const label = String(option.label ?? "").trim().toLowerCase();
    if (!seen.has(label)) {
      result.push(option);
      seen.add(label);
    }
    return result;
  }, []);
}

export function CustomSelect({
  id,
  label,
  name,
  value,
  onChange,
  options = emptyOptions,
  optional = false,
  placeholder = "Vyberte...",
  disabled = false,
  invalid = false,
  getDataAPI = null,
  getDataAPI_params = [],
  formState = {},
  selectedCat = null,
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const wrapper = useRef(null);
  const listId = useId();
  const inputId = id ?? `${listId}-input`;
  const expanded = open && !disabled;

  const params = Object.fromEntries(getDataAPI_params.map((key) => {
    const input = key === "kategorie_kod" ? categories.find(({ key }) => key === selectedCat)?.id : formState[key];
    return [key, input?.value ?? input];
  }));
  const query = useCatalogRead(getDataAPI, {
    params,
    enabled: expanded,
    select: transformers[name],
    read: name === "vyrobce" ? readCatalogCollection : undefined,
    staleTime: 300_000,
    allowEmpty: emptyOptions,
  });

  const source = getDataAPI ? query.data ?? emptyOptions : options;
  const allOptions = useMemo(() => uniqueOptions(source), [source]);
  const term = search.toLowerCase();
  const choices = term ? allOptions.filter(({ label }) => String(label ?? "").toLowerCase().includes(term)) : allOptions;
  const activeOption = expanded && choices[focusedIndex] ? `${listId}-${focusedIndex}` : undefined;
  const selectedValue = value?.value ?? value;
  const selectedLabel = value?.label ?? allOptions.find(({ value }) => value === selectedValue)?.label ?? "";
  const Icon = expanded ? Search : ChevronDown;

  function close() {
    setOpen(false);
    setSearch("");
    setFocusedIndex(-1);
  }

  useEffect(() => {
    if (activeOption) document.getElementById(activeOption)?.scrollIntoView?.({ block: "nearest" });
  }, [activeOption]);

  useEffect(() => {
    if (!expanded) return;
    function handleOutside(event) {
      if (!wrapper.current?.contains(event.target)) close();
    }
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [expanded]);

  function select(option) {
    onChange({ target: { name, value: option, vozidlo_kod: option.vozidlo_kod } });
    close();
  }

  function handleKeyDown(event) {
    if (event.key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === "Enter" && expanded) {
      event.preventDefault();
      if (choices[focusedIndex]) select(choices[focusedIndex]);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    setOpen(true);
    setFocusedIndex((index) => {
      if (!choices.length) return -1;
      if (event.key === "ArrowDown") return (index + 1) % choices.length;
      return index <= 0 ? choices.length - 1 : index - 1;
    });
  }

  return (
    <div
      ref={wrapper}
      className="relative flex min-w-0 flex-col gap-1.5"
      onBlur={(event) => {
        if (expanded && !event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <label htmlFor={inputId} className="text-sm font-semibold text-gray-800">
        {t(label)}
        {!optional && <span aria-hidden="true" className="text-red-800"> *</span>}
      </label>
      <div className="relative">
        <Input
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={activeOption}
          aria-required={!optional}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          className="h-11 pr-9 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-50 disabled:opacity-100 aria-invalid:border-red-600"
          placeholder={t(placeholder)}
          onClick={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(event) => {
            setSearch(event.target.value);
            setFocusedIndex(-1);
            setOpen(true);
          }}
          value={expanded ? search : selectedLabel}
          disabled={disabled}
        />
        <Icon aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-gray-500" />
      </div>
      {expanded && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-gray-200 bg-white text-sm shadow-lg">
          <ul id={listId} role="listbox" aria-label={t(label)} aria-busy={Boolean(getDataAPI && query.isFetching)} className="max-h-56 overflow-auto">
            {choices.map((option, index) => {
              const selected = selectedValue === option.value;
              return (
                <li
                  key={`${option.value}-${option.label}`}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={selected}
                  data-highlighted={index === focusedIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(option)}
                  className="cursor-pointer px-3 py-2 hover:bg-red-50 hover:text-red-700 aria-selected:bg-red-50 aria-selected:font-semibold aria-selected:text-red-700 data-[highlighted=true]:bg-red-50 data-[highlighted=true]:text-red-700"
                >
                  {option.label}
                </li>
              );
            })}
          </ul>
          {!choices.length && (
            <div className="px-3 py-2 text-gray-600">
              {getDataAPI && query.isFetching ? (
                <span role="status">{t("loading.data")}</span>
              ) : getDataAPI && query.isError ? (
                <button type="button" className="text-red-700 underline" onClick={() => query.refetch()}>
                  {t("error.loading_failed")} · {t("error.retry")}
                </button>
              ) : <span role="status">{t("not_found")}</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
