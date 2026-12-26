import { useId } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ClipboardList, FilePenLine, ShieldCheck, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAdminCatalogRead } from "../../hooks/UseAdminCatalogQuery";
import { useRememberedState } from "../../hooks/UseRememberedState";
import { useAuth } from "../../services/authContext";
import { RequestError, RouteLoading } from "../../utils/RouteState";
import { formatActivityDate } from "../../utils/activityDate";
import StatusPanel from "../ui/StatusPanel";
import { Button } from "../ui/shadcn/button";
import { NativeSelect } from "../ui/shadcn/native-select";

const audit = "admin.audit.";
const scopes = ["auth", "catalog", "account"];
const securityActions = new Set(["signed_in", "signed_out", "password_changed"]);

const catalogFieldLabels = {
  cislo_dilu: "part_number", poznamka: "note", popis: "description",
  publikovat: "vehicle.publish", nazev: "manufacturer_admin.name", kategorie: "category",
  material: "material_text", oem_cisla: "oem_cisla", vyrobce: "vehicle.manufacturer",
  typ_uchyceni: "attached_type", prumer: "diameter", thk: "thickness",
  obrazek: "picture", vektor: "vektor", typ: "type", subkategorie: "subcategory",
  oznaceni: "vehicle.model", objem: "volume", pocet_pistku: "pistku_count",
  roztec_brzdic: "brakepad_spacing", od: "outer_diameter", hd: "pitch_diameter", id: "inside_diameter",
  rok_od: "vehicle.year_from", rok_do: "vehicle.year_to",
};

function eventFieldLabel(field, t) {
  if (["first_name", "last_name", "email"].includes(field)) return t(`admin.account.${field}`);
  if (field === "is_active") return t("admin.users.status");
  if (field === "is_staff") return t("datagrid.user.is_staff");
  if (field === "is_new") return t("admin.record_editor.mark_as_new");
  return t(`datagrid.${catalogFieldLabels[field] ?? field}`, { defaultValue: field.replaceAll("_", " ") });
}

function eventValue(field, value, t) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean" || (["publikovat", "is_new"].includes(field) && [0, 1].includes(value))) {
    return t(value ? "datagrid.yes" : "datagrid.no");
  }
  return String(value);
}

function AuditDetails({ details, t }) {
  const changes = Object.entries(details.changes ?? {});
  const fields = details.fields ?? [];
  const assignments = Object.entries(details.assignments ?? {}).flatMap(([resource, operations]) =>
    Object.entries(operations).filter(([, items]) => items.length).map(([operation, items]) => ({ resource, operation, items })));
  if (!changes.length && !fields.length && !assignments.length && !details.filename) return null;
  return (
    <details className="group mt-2 text-sm text-gray-700">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded font-medium text-red-700 focus-visible:outline-2 focus-visible:outline-red-600 [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
        {t(audit + "details")}
      </summary>
      <div className="mt-2 space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
        {changes.length > 0 && (
          <dl className="grid gap-3">
            {changes.map(([field, { before, after }]) => (
              <div key={field} className="grid min-w-0 gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,2fr)]">
                <dt className="wrap-anywhere font-semibold text-gray-900 first-letter:uppercase">{eventFieldLabel(field, t)}</dt>
                <dd className="wrap-anywhere"><span className="font-medium">{t(audit + "before")} </span>{eventValue(field, before, t)}</dd>
                <dd className="wrap-anywhere"><span className="font-medium">{t(audit + "after")} </span>{eventValue(field, after, t)}</dd>
              </div>
            ))}
          </dl>
        )}
        {fields.length > 0 && <p>{fields.map((field) => eventFieldLabel(field, t)).join(", ")}</p>}
        {assignments.map(({ resource, operation, items }) => (
          <div key={`${resource}-${operation}`}>
            <p className="font-semibold text-gray-900">{t(audit + `operation.${operation}`)} · {t(audit + `resource.${resource}`)}</p>
            <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
              {items.map(({ kod, pozice }, index) => (
                <li key={`${kod}-${pozice}-${index}`}>{t(audit + "assignment", { id: kod, position: pozice })}</li>
              ))}
            </ul>
          </div>
        ))}
        {details.filename && <p className="wrap-anywhere">{t(audit + `media.${details.media_type}`)} · {details.filename}</p>}
      </div>
    </details>
  );
}

function AuditEntry({ event, showActors, viewer, t }) {
  const { action, resource, record_id, record_label, occurred_at, details, source, actor, actor_id } = event;
  const Icon = source === "catalog" ? FilePenLine : securityActions.has(action) ? ShieldCheck : UserRound;
  const recordPath = !record_id ? null : resource !== "user" || viewer.canViewUsers
    ? `/admin/records/${resource}/${record_id}`
    : viewer.raw.user.id === record_id ? "/admin/account" : null;
  return (
    <li className="flex items-start gap-3 px-4 py-4 sm:px-5">
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${source === "catalog" ? "bg-red-50 text-red-700" : "bg-gray-100 text-gray-700"}`}>
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <p className="font-semibold text-gray-950">{t(audit + `action.${action}`)}</p>
          <time dateTime={occurred_at} className="text-xs whitespace-nowrap text-gray-600 tabular-nums sm:text-sm">{formatActivityDate(occurred_at)}</time>
        </div>
        {showActors && (
          <p className="mt-0.5 wrap-anywhere text-sm text-gray-600">
            {t(audit + "log.actor")}{" "}
            <span className="font-medium text-gray-900">{actor?.name || actor?.username || `#${actor_id}`}</span>
            {actor?.name && <> · @{actor.username}</>}
          </p>
        )}
        {resource && (
          <p className="mt-0.5 wrap-anywhere text-sm text-gray-600">
            {t(audit + `resource.${resource}`)}
            {(record_label || record_id != null) && <> · {recordPath ? (
              <Link to={recordPath} state={{ auditReturn: true }} className="font-medium text-red-700 underline underline-offset-2 hover:text-red-900">
                {record_label || `#${record_id}`}
              </Link>
            ) : <span className="font-medium text-gray-900">{record_label || `#${record_id}`}</span>}
            {record_id != null && record_label && <> · #{record_id}</>}</>}
          </p>
        )}
        <AuditDetails details={details} t={t} />
      </div>
    </li>
  );
}

export function AuditResults({ endpoint, filters, cursors, onPageChange, showActors = false }) {
  const { t } = useTranslation(["admin", "translation"]);
  const { userInfo } = useAuth();
  const activity = useAdminCatalogRead(endpoint, {
    scope: ["audit"], params: { ...filters, cursor: cursors.at(-1) }, keepPage: true, staleTime: 0,
  });
  const events = activity.data?.data ?? [];
  const older = activity.data?.next_cursor;
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <div aria-busy={activity.isPending || activity.isPlaceholderData || undefined}>
        {activity.isPending ? <RouteLoading /> : activity.isError ? (
          <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => activity.refetch()} />
        ) : events.length ? (
          <ol className="divide-y divide-gray-100">
            {events.map((event) => <AuditEntry key={`${event.source}-${event.id}`} event={event} showActors={showActors} viewer={userInfo} t={t} />)}
          </ol>
        ) : <StatusPanel icon={ClipboardList} description={t(audit + (filtered ? "empty_filtered" : "empty"))} centered />}
      </div>
      {!activity.isError && (older || cursors.length > 0) && (
        <nav aria-label={t(audit + "pagination")} className="flex flex-wrap justify-between gap-2 border-t border-gray-200 bg-gray-50 px-4 py-3 sm:px-5">
          <Button variant="outline" size="sm" onClick={() => onPageChange(cursors.slice(0, -1))} disabled={!cursors.length || activity.isPlaceholderData}>
            <ChevronLeft aria-hidden="true" />{t(audit + "newer")}
          </Button>
          <Button variant="outline" size="sm" onClick={() => onPageChange([...cursors, older])} disabled={!older || activity.isPlaceholderData}>
            {t(audit + "older")}<ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </>
  );
}

export default function AuditHistory({ endpoint }) {
  const { t } = useTranslation("admin");
  const { userInfo } = useAuth();
  const selectId = useId();
  const [view, setView] = useRememberedState(`private.${userInfo.raw.user.id}.audit.${endpoint}`, { kind: "", cursors: [] });
  const { kind, cursors } = view;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-gray-50 px-4 py-3 sm:px-5">
        <label htmlFor={selectId} className="text-sm font-medium text-gray-700">{t(audit + "filter")}</label>
        <NativeSelect id={selectId} value={kind} onChange={(event) => setView({ kind: event.target.value, cursors: [] })}>
          <option value="">{t(audit + "all")}</option>
          {scopes.map((key) => <option value={key} key={key}>{t(audit + `kind.${key}`)}</option>)}
        </NativeSelect>
      </div>
      <AuditResults key={kind} endpoint={endpoint} filters={{ kind }} cursors={cursors} onPageChange={(next) => setView({ kind, cursors: next })} />
    </>
  );
}
