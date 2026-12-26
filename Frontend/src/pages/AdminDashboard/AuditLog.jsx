import { useState } from "react";
import { ListFilter } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AdminPage, AdminPageHeading } from "../../components/DashboardPages/AdminPage";
import { AuditResults } from "../../components/DashboardPages/AuditHistory";
import ActiveFilters from "../../components/ui/ActiveFilters";
import { Button } from "../../components/ui/shadcn/button";
import { Card } from "../../components/ui/shadcn/card";
import { Input } from "../../components/ui/shadcn/input";
import { NativeSelect } from "../../components/ui/shadcn/native-select";
import { useRememberedState } from "../../hooks/UseRememberedState";
import { useAuth } from "../../services/authContext";
import { catalogApi } from "../../services/apiClient";

const audit = "admin.audit.";
const log = audit + "log.";
const actions = {
  auth: ["signed_in", "signed_out", "password_changed"],
  account: ["profile_updated", "account_created", "account_updated"],
  catalog: ["created", "updated", "published", "unpublished", "assignments_updated", "media_uploaded"],
};
const resources = ["user", "vozidla", "vyrobce", "adaptery", "brzdice", "desticky", "hadicky", "kotouce", "pumpy", "prislusenstvi"];
const emptyForm = { actor: "", kind: "", action: "", resource: "", record_id: "", search: "", start: "", end: "" };

function dateBoundary(value, inclusiveEnd = false) {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  if (inclusiveEnd) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

function FilterField({ label, id, children, wide = false }) {
  return (
    <div className={wide ? "col-span-2 min-w-0 sm:col-span-1" : "min-w-0"}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-800">{label}</label>
      {children}
    </div>
  );
}

export default function AuditLog() {
  const { t, i18n } = useTranslation(["admin", "translation"]);
  const { userInfo } = useAuth();
  const [view, setView] = useRememberedState(`private.${userInfo.raw.user.id}.audit.log`, { applied: emptyForm, cursors: [] });
  const { applied, cursors } = view;
  const [draft, setDraft] = useState(applied);
  const input = (field) => ({
    id: `audit-log-${field}`,
    value: draft[field],
    onChange: (event) => setDraft({ ...draft, [field]: event.target.value }),
  });
  const apply = (event) => {
    event.preventDefault();
    setView({ applied: { ...draft, actor: draft.actor.trim(), search: draft.search.trim() }, cursors: [] });
  };
  const reset = () => {
    setDraft(emptyForm);
    setView({ applied: emptyForm, cursors: [] });
  };
  const remove = (field) => {
    setDraft({ ...draft, [field]: "" });
    setView({ applied: { ...applied, [field]: "" }, cursors: [] });
  };
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" });
  const chips = [
    { key: "actor", label: t(log + "user"), value: applied.actor },
    { key: "search", label: t(log + "search"), value: applied.search },
    { key: "kind", label: t(audit + "filter"), value: applied.kind && t(audit + `kind.${applied.kind}`) },
    { key: "action", label: t(log + "action"), value: applied.action && t(audit + `action.${applied.action}`) },
    { key: "resource", label: t(log + "record_type"), value: applied.resource && t(applied.resource === "none" ? log + "no_record" : audit + `resource.${applied.resource}`) },
    { key: "record_id", label: t(log + "record_id"), value: applied.record_id },
    { key: "start", label: t(log + "start"), value: applied.start && date.format(new Date(dateBoundary(applied.start))) },
    { key: "end", label: t(log + "end"), value: applied.end && date.format(new Date(dateBoundary(applied.end))) },
  ].filter(({ value }) => value);
  const { start, end, record_id, ...terms } = applied;
  const filters = {
    ...terms,
    record_id: record_id ? Number(record_id) : undefined,
    from_at: dateBoundary(start),
    until_at: dateBoundary(end, true),
  };
  const canReset = Object.values(draft).some(Boolean) || chips.length > 0;

  return (
    <AdminPage>
      <AdminPageHeading title={t(log + "title")} description={t(log + "description")} />
      <Card className="overflow-hidden">
        <form aria-label={t(log + "filters")} onSubmit={apply} className="border-b border-gray-200 bg-gray-50 px-4 py-4 sm:px-5">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <FilterField id="audit-log-actor" label={t(log + "user")} wide>
              <Input type="search" maxLength={255} placeholder={t(log + "user_placeholder")} className="h-10" {...input("actor")} />
            </FilterField>
            <FilterField id="audit-log-search" label={t(log + "search")} wide>
              <Input type="search" maxLength={255} placeholder={t(log + "search_placeholder")} className="h-10" {...input("search")} />
            </FilterField>
            <FilterField id="audit-log-kind" label={t(audit + "filter")}>
              <NativeSelect wrapperClassName="w-full" {...input("kind")}>
                <option value="">{t(audit + "all")}</option>
                {Object.keys(actions).map((kind) => <option key={kind} value={kind}>{t(audit + `kind.${kind}`)}</option>)}
              </NativeSelect>
            </FilterField>
            <FilterField id="audit-log-action" label={t(log + "action")}>
              <NativeSelect wrapperClassName="w-full" {...input("action")}>
                <option value="">{t(log + "all_actions")}</option>
                {Object.entries(actions).map(([kind, values]) => (
                  <optgroup key={kind} label={t(audit + `kind.${kind}`)}>
                    {values.map((action) => <option key={action} value={action}>{t(audit + `action.${action}`)}</option>)}
                  </optgroup>
                ))}
              </NativeSelect>
            </FilterField>
            <FilterField id="audit-log-resource" label={t(log + "record_type")}>
              <NativeSelect wrapperClassName="w-full" {...input("resource")}>
                <option value="">{t(log + "all_records")}</option>
                <option value="none">{t(log + "no_record")}</option>
                {resources.map((resource) => <option key={resource} value={resource}>{t(audit + `resource.${resource}`)}</option>)}
              </NativeSelect>
            </FilterField>
            <FilterField id="audit-log-record_id" label={t(log + "record_id")}>
              <Input type="number" min={1} max={2147483647} step={1} inputMode="numeric" placeholder={t(log + "any_id")} className="h-10" {...input("record_id")} />
            </FilterField>
            <FilterField id="audit-log-start" label={t(log + "start")}>
              <Input type="date" max={draft.end || undefined} className="h-10" {...input("start")} />
            </FilterField>
            <FilterField id="audit-log-end" label={t(log + "end")}>
              <Input type="date" min={draft.start || undefined} className="h-10" {...input("end")} />
            </FilterField>
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={reset} disabled={!canReset}>{t(log + "reset")}</Button>
            <Button type="submit"><ListFilter aria-hidden="true" />{t(log + "apply")}</Button>
          </div>
        </form>
        <ActiveFilters items={chips} onRemove={remove} />
        <AuditResults key={JSON.stringify(filters)} endpoint={catalogApi("audit/")} filters={filters} cursors={cursors}
          onPageChange={(next) => setView({ applied, cursors: next })} showActors />
      </Card>
    </AdminPage>
  );
}
