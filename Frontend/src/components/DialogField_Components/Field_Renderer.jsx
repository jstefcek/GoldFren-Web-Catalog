import { Input } from "../ui/shadcn/input";
import { Button } from "../ui/shadcn/button";
import { Checkbox } from "../ui/shadcn/checkbox";
import { NativeSelect } from "../ui/shadcn/native-select";
import { Textarea } from "../ui/shadcn/textarea";
import {useState, useEffect, useId} from "react";
import { Eye, EyeOff, ImagePlus, ShieldCheck, ShieldOff } from "lucide-react";
import { CustomImageViewer } from "../ui/Custom_ImageViewer";
import { formatDateLong, isFileObject } from "../../utils/utils";
import SetupBoard from "../DialogField_Components/Setup_Board";

export default function FieldRenderer({
  col,
  value,
  t,
  isDisabled,
  onChange,
  onBlur,
  error,
  vyrobceOptions = [],
  filteredSubkategorie = [],
  rowData = null,
}) {
  const id = useId();
  const [showPassword, setShowPassword] = useState(false);

  const [preview, setPreview] = useState(null);
  const imageSrc = typeof value === "string" ? value : preview && preview.file === value ? preview.url : null;

  useEffect(() => {
    if (col.type !== "image" || !isFileObject(value)) return;
    const url = URL.createObjectURL(value);
    let active = true;
    queueMicrotask(() => { if (active) setPreview({ file: value, url }); });
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [value, col.type]);

  const normalizeInputType = (t2) => (t2 === "input" ? "text" : t2 || "text");
  const hasError = !!error;
  const fieldLabel = col.key === "publikovat" ? t("datagrid.vehicle.publish") : t(col.label);

  const controlClass = (col2, isPlaceholder = false) => {
    const textColor = isDisabled(col2)
      ? "text-gray-700"
      : isPlaceholder
      ? "text-gray-400"
      : "text-gray-900";

    return `${textColor} ${
      isDisabled(col2) ? "bg-gray-100 cursor-not-allowed" : "bg-white focus:ring-2"
    } px-3 py-2 border ${
      hasError ? "border-red-600 focus:ring-red-600" : "border-gray-300 focus:ring-gray-600"
    } rounded-md text-sm focus:outline-none focus:ring-2`;
  };

  const wrapper = (children) => (
    <div className="flex flex-col">
      <label htmlFor={id} className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-gray-800">
        {fieldLabel}
        {col.required && <span aria-hidden="true" className="text-red-600">*</span>}
      </label>
      {children}
      {hasError && <span id={`${id}-error`} className="mt-1 text-xs text-red-700">{error}</span>}
    </div>
  );

  const handleImageReplace = (file) => onChange(col.key, file);
  const handleImageDelete = () => onChange(col.key, null);

  if (col.type === "invisible" || col.key === "invisible") {
    return (
      <div className="flex flex-col" aria-hidden="true">
        <div className="h-5 mb-1" />
        <div
          className={`${controlClass(col)} pointer-events-none select-none bg-transparent border-transparent`}
          tabIndex={-1}
        />
      </div>
    );
  }

  if (col.type === "image") {
    const disabled = isDisabled(col);

    return wrapper(
      <div className="relative">
        {imageSrc ? (
          <CustomImageViewer
            key={imageSrc}
            src={imageSrc}
            alt={col.label}
            fullSize
            showControls
            className="h-36 w-full rounded-lg border border-gray-200 bg-gray-50 object-contain sm:h-44"
            allowUpload={!disabled}
            onUpload={handleImageReplace}
            allowDelete={!disabled}
            onDelete={handleImageDelete}
          />
        ) : (
          <label
            className={`flex h-36 w-full flex-col items-center justify-center rounded-lg border border-dashed bg-gray-50 focus-within:ring-2 focus-within:ring-red-600 sm:h-44
            ${hasError ? "border-red-600" : "border-gray-300"}
            ${disabled ? "cursor-not-allowed" : "cursor-pointer hover:border-red-300 hover:bg-red-50/50"}`}
          >
            <div className="flex flex-col items-center justify-center gap-2 p-3 text-center">
              <ImagePlus aria-hidden="true" className="size-6 text-red-700" />
              {!disabled && <p className="text-sm font-medium text-gray-700">{t("admin.record_editor.choose_image")}</p>}
            </div>
            {!disabled && (
              <input
                id={id}
                type="file"
                className="sr-only"
                accept="image/*,.svg"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onChange(col.key, file);
                }}
                onBlur={() => onBlur(col.key)}
              />
            )}
          </label>
        )}
      </div>
    );
  }

  if (col.type === "checkbox") {
    return (
      <div>
        <div className="flex min-h-10 items-center gap-2">
          <Checkbox
            id={id}
            checked={value === true}
            disabled={isDisabled(col)}
            aria-invalid={hasError || undefined}
            aria-describedby={[col.description && `${id}-help`, hasError && `${id}-error`].filter(Boolean).join(" ") || undefined}
            onCheckedChange={(checked) => onChange(col.key, checked === true)}
          />
          <label htmlFor={id} className="text-sm font-semibold text-gray-800">{fieldLabel}</label>
        </div>
        {col.description && <p id={`${id}-help`} className="text-sm leading-5 text-gray-600">{t(col.description)}</p>}
        {hasError && <p id={`${id}-error`} className="text-xs text-red-700">{error}</p>}
      </div>
    );
  }

  if (col.type === "button") {
    const checked = Boolean(value);
    const Icon = checked ? ShieldCheck : ShieldOff;
    const stateLabel = col.key === "publikovat"
      ? t(checked ? "datagrid.vehicle.published" : "datagrid.vehicle.unpublished")
      : t(col.buttonValue?.[checked] || (checked ? "datagrid.yes" : "datagrid.no"));
    return wrapper(
      <Button
        id={id} variant="outline" aria-pressed={checked} disabled={isDisabled(col)}
        aria-label={`${fieldLabel} · ${stateLabel}`}
        onBlur={() => onBlur(col.key)} onClick={() => onChange(col.key, !checked)}
        className={`w-fit ${checked ? "border-green-200 bg-green-50 text-green-800" : "bg-gray-50 text-gray-700"}`}
      >
        <Icon aria-hidden="true" />{stateLabel}
      </Button>
    );
  }

  if (col.key === "vyrobce") {
    const noOptions = (vyrobceOptions || []).length === 0;
    return wrapper(
      <NativeSelect
        id={id}
        wrapperClassName="w-full"
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        value={value ?? ""}
        onChange={(e) => onChange(col.key, e.target.value)}
        onBlur={() => onBlur(col.key)}
        disabled={isDisabled(col)}
        className={controlClass(col, !value)}
        style={!value ? { color: "#8b919cff" } : undefined}
      >
        <option value="" className="text-gray-400">
          {col.placeholder ||
            (noOptions ? t("Nejprve vyberte kategorii") : t("Vyberte výrobce"))}
        </option>
        {!noOptions &&
          vyrobceOptions.map((opt) => (
            <option key={opt.id ?? opt.value} value={String(opt.value)}>
              {opt.label}
            </option>
          ))}
      </NativeSelect>
    );
  }

  if (col.key === "kategorie") {
    return wrapper(
      <NativeSelect
        id={id}
        wrapperClassName="w-full"
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        value={value ?? ""}
        onChange={(e) => onChange(col.key, e.target.value)}
        onBlur={() => onBlur(col.key)}
        disabled={isDisabled(col)}
        className={controlClass(col, !value)}
        style={!value ? { color: "#8b919cff" } : undefined}
      >
        <option value="" className="text-gray-400">
          {col.placeholder || t("Vyberte kategorii")}
        </option>
        {col.value.map((opt) => (
          <option key={opt.id} value={opt.value}>
            {t(opt.label)}
          </option>
        ))}
      </NativeSelect>
    );
  }

  if (col.key === "subkategorie") {
    return wrapper(
      <NativeSelect
        id={id}
        wrapperClassName="w-full"
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        value={value ?? ""}
        onChange={(e) => onChange(col.key, e.target.value)}
        onBlur={() => onBlur(col.key)}
        disabled={isDisabled(col)}
        className={controlClass(col, !value)}
        style={!value ? { color: "#8b919cff" } : undefined}
      >
        <option value="" className="text-gray-400">
          {col.placeholder || t("Vyberte subkategorii")}
        </option>
        {filteredSubkategorie.map((opt) => (
          <option key={opt.id} value={opt.value}>
            {t(opt.label)}
          </option>
        ))}
      </NativeSelect>
    );
  }

  if (col.type === "select" && Array.isArray(col.value)) {
    return wrapper(
      <NativeSelect
        id={id}
        wrapperClassName="w-full"
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        value={value ?? ""}
        onChange={(e) => onChange(col.key, e.target.value)}
        onBlur={() => onBlur(col.key)}
        disabled={isDisabled(col)}
        className={controlClass(col, !value)}
        style={!value ? { color: "#8b919cff" } : undefined}
      >
        <option value="" className="text-gray-400">
          {col.placeholder || t("Vyberte možnost")}
        </option>
        {col.value.map((opt) => (
          <option key={opt.id} value={opt.value}>
            {t(opt.label)}
          </option>
        ))}
      </NativeSelect>
    );
  }

  if (col.type === "textarea") {
    return wrapper(
      <Textarea
        id={id}
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        value={value ?? ""}
        onChange={(e) => onChange(col.key, e.target.value)}
        onBlur={() => onBlur(col.key)}
        rows={5}
        placeholder={col.placeholder || ""}
        disabled={isDisabled(col)}
        readOnly={isDisabled(col)}
        className={controlClass(col) + " resize-y"}
      />
    );
  }

  if (col.type === "label") {
    let labelClassName = "text-gray-900 font-bold ";
    switch (col.label_type) {
      case "big":
        labelClassName += "text-2xl mt-4";
        break;
      case "medium":
        labelClassName += "text-lg mt-4";
        break;
      default:
        labelClassName += "text-base";
    }

    return (
      <div className="flex flex-col">
        <input type="hidden" value={value ?? ""} onChange={(e) => onChange(col.key, e.target.value)} />
        <span className={labelClassName}>{t(col.label)}</span>
      </div>
    );
  }

  if (col.type === "setup_board") {
    const disabled = isDisabled(col);
    return wrapper(
      <SetupBoard
        key={`${rowData?.kod}:${col.key}`}
        col={col}
        value={value}
        t={t}
        disabled={disabled}
        onChange={onChange}
        onBlur={onBlur}
        rowData={rowData}
      />
    );
  }

  if (col.type === "password") {
    return wrapper(
      <div className="relative">
        <Input
          id={id}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? `${id}-error` : undefined}
          type={showPassword ? "text" : "password"}
          value={value ?? ""}
          onChange={(e) => onChange(col.key, e.target.value)}
          onBlur={() => onBlur(col.key)}
          placeholder={col.placeholder || ""}
          disabled={isDisabled(col)}
          readOnly={isDisabled(col)}
          className={controlClass(col) + " w-full pr-12"}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t(showPassword ? "datagrid.hide_password" : "datagrid.show_password")}
          onClick={() => setShowPassword((v) => !v)}
          disabled={isDisabled(col)}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 text-gray-500"
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </Button>
      </div>
    );
  }

  if ((col.key === "username" && col.editable === false) || col.key === "nazev_modelu") {
    return wrapper(
      <Input
        id={id}
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        type="text"
        value={value ?? ""}
        disabled
        onBlur={() => onBlur(col.key)}
        className={`px-3 py-2 border ${
          hasError ? "border-red-600" : "border-gray-300"
        } bg-gray-100 text-gray-700 rounded-md text-sm cursor-not-allowed`}
      />
    );
  }

  if (col.dataType === "date" && value) {
    const date = new Date(value);
    return wrapper(
      <Input
        id={id}
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        type="text"
        value={formatDateLong(date)}
        disabled
        onBlur={() => onBlur(col.key)}
        className={`px-3 py-2 border ${
          hasError ? "border-red-600" : "border-gray-300"
        } bg-gray-100 text-gray-700 rounded-md text-sm cursor-not-allowed`}
      />
    );
  }

  return wrapper(
    <Input
      id={id}
      aria-invalid={hasError || undefined}
      aria-describedby={hasError ? `${id}-error` : undefined}
      type={col.key === "email" ? "email" : normalizeInputType(col.type)}
      value={value ?? ""}
      onChange={(e) => onChange(col.key, e.target.value)}
      onBlur={() => onBlur(col.key)}
      placeholder={col.placeholder || ""}
      disabled={isDisabled(col)}
      readOnly={isDisabled(col)}
      className={controlClass(col)}
    />
  );
}
