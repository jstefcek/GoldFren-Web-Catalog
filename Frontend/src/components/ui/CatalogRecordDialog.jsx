import { useId, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Boxes, Check, FileImage, ListChecks, LoaderCircle, Pencil, Plus, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SelectValueConfig } from "../../config/ColumnConfigs/EditDialog_Config";
import SetupBoard from "../DialogField_Components/Setup_Board";
import FieldRenderer from "../DialogField_Components/Field_Renderer";
import { useVehicleManufacturers } from "../../hooks/UseAdminCatalogQuery";
import { useUnsavedChanges } from "../../hooks/UseUnsavedChanges";
import { uploadImage } from "../../hooks/UploadImage_APIHook";
import { useAuth } from "../../services/authContext";
import { requestJson } from "../../services/apiClient";
import { RequestError, RouteLoading } from "../../utils/RouteState";
import { isFileObject } from "../../utils/utils";
import { productLinks } from "../../layouts/HeaderConfig/menuItemsConfig";
import RecordDialog from "./Custom_RecordDialog";
import { Button } from "./shadcn/button";

const messages = "admin.record_editor.";
const mediaFields = [["obrazek", "image"], ["vektor", "vector"]];
const statusFields = new Set(["publikovat", "is_new", "is_valid", "is_staff"]);
const newProductField = { key: "is_new", label: messages + "mark_as_new", description: messages + "news_help", type: "checkbox", editable: true };
const wideFields = new Set(["cislo_dilu", "nazev_modelu", "username", "popis", "poznamka"]);
const sections = [
  { key: "details", icon: ListChecks },
  { key: "media", icon: FileImage },
  { key: "status", icon: ShieldCheck },
];
const normalize = (value) => String(value ?? "").trim().toLowerCase();
const findOption = (options, value) => options.find((option) =>
  normalize(option.value) === normalize(value) || normalize(option.label) === normalize(value));

// Resolve the codes used by existing editors before displaying the form.
function initialValues(fields, category, record) {
  const values = {
    ...record,
    ...Object.fromEntries(fields.map((column) => [column.key, record?.[column.key] ?? column.buildInitial?.(record) ?? ""])),
  };
  if (!record) return values;
  const vehicleCategory = findOption(SelectValueConfig.kategorie_vozidel, values.kategorie);
  if (vehicleCategory) values.kategorie = String(vehicleCategory.value);
  const subcategory = findOption(SelectValueConfig.subkategorie_vozidel.filter(({ category: label }) => label === vehicleCategory?.label), values.subkategorie);
  if (subcategory) values.subkategorie = String(subcategory.value);
  const padType = category === "desticky" && findOption(SelectValueConfig.typ_desticky, values.typ);
  if (padType) values.typ = String(padType.value);
  return values;
}

function getSection(column) {
  if (column.type === "image") return "media";
  if (statusFields.has(column.key)) return "status";
  return "details";
}

function fieldError(column, value, t) {
  if (column?.key === "email" && value && !/^[^\s@]+@[^\s@]+$/.test(value)) return t(messages + "invalid_email");
  if (!column?.required || column.editable === false || column.type === "button") return undefined;
  const empty = !String(value ?? "").trim() || (column.dataType === "number" && !Number.isFinite(Number(value)));
  return empty ? t(messages + "required_field") : undefined;
}

export default function CatalogRecordDialog({
  mode, config, title, description, rowData, category, token, transform, onClose, onSuccess, loadingError, onRetry,
}) {
  const { t } = useTranslation(["admin", "translation"]);
  const creating = mode === "add";
  const dialogTitle = title || t(messages + (creating ? "add_title" : "edit_title"));
  const subtitle = description || t(messages + (creating ? "add_description" : "edit_description"));
  const assignmentBoard = category === "vozidlo_sortiment";
  const chrome = {
    title: dialogTitle, description: subtitle, icon: creating ? Plus : assignmentBoard ? Boxes : Pencil, structured: true,
    className: assignmentBoard ? "max-w-6xl max-sm:[&>header>span]:hidden" : "max-w-3xl",
  };
  if (creating || rowData) {
    return <CatalogRecordForm {...{ mode, config, rowData, category, token, transform, onClose, onSuccess, chrome }} />;
  }

  return (
    <RecordDialog {...chrome} onClose={onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        {loadingError ? <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={onRetry} /> : <RouteLoading />}
      </div>
    </RecordDialog>
  );
}

function fieldChanged(column, previous, current) {
  if (column.editable === false || column.type === "label") return false;
  if (column.type === "setup_board") return Boolean(current?.changes?.length);
  if (column.type === "button" || column.type === "checkbox") return Boolean(previous) !== Boolean(current);
  if (isFileObject(previous) || isFileObject(current)) return previous !== current;
  return String(previous ?? "") !== String(current ?? "");
}

function CatalogRecordForm({ mode, config, rowData, category, token, transform, onClose, onSuccess, chrome }) {
  const { t } = useTranslation(["admin", "translation"]);
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  const writing = useRef(false);
  const scrollArea = useRef(null);
  const formId = useId();
  const creating = mode === "add";
  const isProduct = productLinks.some(({ label }) => label === category);
  const [initial] = useState(() => initialValues(config.fields, category, rowData));
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [created, setCreated] = useState(null);
  const uploaded = useRef(new Set());
  const manufacturerOptions = useVehicleManufacturers(category === "vozidla" ? values.kategorie : null, rowData);
  const chosenCategory = findOption(SelectValueConfig.kategorie_vozidel, values.kategorie);
  const subcategories = SelectValueConfig.subkategorie_vozidel.filter(({ category: label }) => label === chosenCategory?.label);
  const manufacturer = findOption(manufacturerOptions, values.vyrobce);
  const model = [manufacturer?.label, values.typ, values.objem, values.oznaceni]
    .map((value) => String(value ?? "").trim()).filter(Boolean).join(" ").replace(/\s+/g, " ");
  const visible = config.fields.filter((field) => field.show !== false && field.type !== "invisible");
  if (isProduct) visible.push(newProductField);
  const isLocked = confirming || saving || created !== null;
  const guard = useUnsavedChanges(visible.some((field) => fieldChanged(field, initial[field.key], values[field.key])));
  const close = () => guard.close(onClose);

  const change = (key, value) => {
    setValues((previous) => {
      if (key === "kategorie" && category === "vozidla" && String(previous.kategorie) !== String(value)) {
        return { ...previous, kategorie: value, subkategorie: "", vyrobce: "" };
      }
      return { ...previous, [key]: value };
    });
    if (errors[key]) setErrors((previous) => ({ ...previous, [key]: fieldError(visible.find((column) => column.key === key), value, t) }));
    setFailure("");
  };

  const blur = (key) => {
    const error = fieldError(visible.find((column) => column.key === key), values[key], t);
    if (error || errors[key]) setErrors((previous) => ({ ...previous, [key]: error }));
  };

  const refreshLists = () => {
    queryClient.invalidateQueries({ queryKey: ["catalog", "private", "admin-list", category] });
    if (category !== "users") {
      queryClient.invalidateQueries({ queryKey: ["catalog", "public"] });
      queryClient.invalidateQueries({ queryKey: ["catalog", "private", "manufacturer-report"] });
    }
  };

  const upload = async (id) => {
    for (const [field, type] of mediaFields) {
      if (!isFileObject(values[field]) || uploaded.current.has(field)) continue;
      await uploadImage(values[field], category, type, id, token);
      if (creating) uploaded.current.add(field);
    }
  };

  // Keep the new record ID if an attachment needs retrying after creation.
  const save = async () => {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setFailure("");
    let newRecordId = created;
    try {
      const id = rowData?.[config.primaryKey];
      const endpoint = creating ? config.addEndpoint() : config.editEndpoint(id);
      if (!creating && !id) throw new Error(t(messages + "save_failed"));
      if (!creating) await upload(id);
      if (!newRecordId) {
        const payload = transform(category, values, creating ? null : id);
        if (isProduct && (creating || values.is_new !== initial.is_new)) payload.is_new = values.is_new === true;
        const result = await requestJson(endpoint, {
          token,
          method: creating ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (creating && mediaFields.some(([field]) => isFileObject(values[field]))) {
          newRecordId = result.id ?? result.user_id;
          if (!newRecordId) {
            refreshLists();
            setCreated(false);
            setFailure(t(messages + "created_without_media"));
            return;
          }
          setCreated(newRecordId);
          refreshLists();
        }
      }
      if (newRecordId) await upload(newRecordId);
      refreshLists();
      guard.release();
      onSuccess();
    } catch (error) {
      if (error.status === 401) {
        logout(t("login_screen.session_expired"), location.pathname + location.search + location.hash);
        return;
      }
      const message = error.detail?.message || error.detail?.detail || error.detail?.error;
      setFailure(newRecordId ? t(messages + "media_failed")
        : typeof message === "string" ? message : t(messages + "save_failed"));
      const rejected = Object.fromEntries(visible.flatMap(({ key }) => {
        const messages = error.detail?.[key];
        const message = Array.isArray(messages) ? messages.join(" ") : messages;
        return typeof message === "string" ? [[key, message]] : [];
      }));
      if (Object.keys(rejected).length) setErrors(rejected);
      setConfirming(false);
    } finally {
      writing.current = false;
      setSaving(false);
    }
  };

  const assignmentBoard = category === "vozidlo_sortiment";
  const changeCount = assignmentBoard ? visible.reduce((count, { key }) => count + values[key].changes.length, 0) : 0;
  const noChanges = assignmentBoard && !changeCount;
  const submit = (event) => {
    event.preventDefault();
    if (noChanges) return;
    if (confirming || created) {
      save();
      return;
    }
    const invalid = Object.fromEntries(visible.flatMap((column) => {
      const error = fieldError(column, values[column.key], t);
      return error ? [[column.key, error]] : [];
    }));
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      scrollArea.current?.querySelector(`[data-record-field="${first}"] input, [data-record-field="${first}"] select, [data-record-field="${first}"] textarea`)?.focus();
      return;
    }
    setConfirming(true);
  };

  const primary = assignmentBoard && !saving
    ? t(confirming ? messages + "save" : "setup_board.review")
    : t(messages + (saving ? "saving" : created ? "retry_media" : confirming ? "confirm" : creating ? "create" : "save"));

  const backLabel = assignmentBoard ? "setup_board.back" : messages + "back";

  return (
    <RecordDialog {...chrome} onClose={close} saving={saving}>
      <form onSubmit={submit} noValidate aria-busy={saving || undefined} className="flex min-h-0 flex-1 flex-col" id={formId}>
        {assignmentBoard ? (
          <SetupBoard fields={visible} vehicleId={rowData.kod} values={values} onChange={change} reviewing={confirming} t={t} />
        ) : (
          <div ref={scrollArea} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-gray-50 px-4 py-4 sm:px-6 sm:py-5">
            {sections.map(({ key, icon: Icon }) => {
              const fields = visible.filter((column) => getSection(column) === key);
              if (!fields.length) return null;
              return (
                <section key={key} aria-labelledby={`${formId}-${key}`} className="rounded-xl border border-gray-200 bg-white shadow-sm">
                  <h3 id={`${formId}-${key}`} className="flex items-center gap-2 border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-950">
                    <Icon aria-hidden="true" className="size-4 text-red-700" />{t(messages + key)}
                  </h3>
                  <div className="grid gap-4 p-4 sm:grid-cols-2">
                    {fields.map((column) => (
                      <div key={column.key} data-record-field={column.key} className={column.type === "label" || wideFields.has(column.key) || fields.length === 1 ? "min-w-0 sm:col-span-2" : "min-w-0"}>
                        <FieldRenderer
                          col={column} value={column.key === "nazev_modelu" ? model : values[column.key]} t={t}
                          isDisabled={(field) => field.editable === false || isLocked}
                          onChange={change} onBlur={blur} error={errors[column.key]}
                          vyrobceOptions={manufacturerOptions} filteredSubkategorie={subcategories}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
        <footer className="shrink-0 space-y-3 border-t border-gray-200 bg-white px-4 py-3 sm:px-6 sm:py-4">
          {failure && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{failure}</p>}
          {confirming && !assignmentBoard && !saving && !created && <p role="status" className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">{t(messages + (creating ? "confirm_create" : "confirm_save"))}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {assignmentBoard && (
              <span role="status" className="mr-auto w-full text-sm font-medium text-gray-700 sm:w-auto">
                {t("setup_board.changes")} <span className="ml-1 rounded-md bg-gray-100 px-2 py-1 tabular-nums">{changeCount}</span>
              </span>
            )}
            <Button variant="outline" disabled={saving} className={assignmentBoard ? "max-sm:px-2" : undefined}
              onClick={confirming && created === null ? () => setConfirming(false) : close}>
              {t(confirming && created === null ? backLabel : messages + "close")}
            </Button>
            <Button type="submit" disabled={saving || created === false || noChanges} className={assignmentBoard ? "max-sm:px-2 max-sm:[&_svg]:hidden" : undefined}>
              {saving ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : confirming || !creating ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
              {primary}
            </Button>
          </div>
        </footer>
      </form>
    </RecordDialog>
  );
}
