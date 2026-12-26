import { useRef, useState } from "react";
import { Activity, CircleUserRound, Pencil, Search, SearchX } from "lucide-react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { useAdminCatalogRead } from "../../hooks/UseAdminCatalogQuery";
import { readCatalogPage } from "../../hooks/UseCatalogQuery";
import { useGridFilterDebounce } from "../../hooks/UseGridFilterDebounce";
import { useRememberedState } from "../../hooks/UseRememberedState";
import { useViewScroll } from "../../hooks/UseViewScroll";
import { useAuth } from "../../services/authContext";
import { catalogApi } from "../../services/apiClient";
import { RequestError, RouteLoading } from "../../utils/RouteState";
import { accountName, canEditAccount, canToggleAccountStatus } from "../../utils/accountActions";
import { CatalogPagination, CatalogPageSize } from "../DataGrid/shared/CatalogPagination";
import AlertDialog from "../ui/Custom_AlertDialog";
import ActiveFilters from "../ui/ActiveFilters";
import CustomAddDialog from "../ui/Custom_AddDialog";
import CustomEditDialog from "../ui/Custom_EditDialog";
import RecordDialog from "../ui/Custom_RecordDialog";
import StatusPanel from "../ui/StatusPanel";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";
import { Input } from "../ui/shadcn/input";
import { NativeSelect } from "../ui/shadcn/native-select";
import { AdminAddButton, AdminPage, AdminPageHeading } from "./AdminPage";
import AuditHistory from "./AuditHistory";
import AccountStatusDialog from "./AccountStatusDialog";

const users = "admin.users.";
const directoryColumns = "lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,12rem)]";
const initialFilters = { search: "", group: "", status: "", ordering: "username" };
const accountReadOnly = ["is_staff", "is_valid"];
const sortLabels = { username: "sort_username", "-last_login": "sort_login", "-date_joined": "sort_newest" };

function AccountRow({ user, canEdit, canAudit, canChangeStatus, onEdit, onAudit, onStatus, date, t }) {
  const name = accountName(user);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toLocaleUpperCase();

  return (
    <li className={`grid gap-3 px-4 py-4 transition-colors hover:bg-gray-50/60 sm:px-5 lg:items-center lg:gap-4 ${directoryColumns}`}>
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg border border-red-100 bg-red-50 text-sm font-bold text-red-800">
          {initials || <CircleUserRound className="size-5" />}
        </span>
        <div className="min-w-0">
          <p className="wrap-anywhere font-semibold text-gray-950">{name}</p>
          <p className="wrap-anywhere text-xs text-gray-600">{name !== user.username ? `@${user.username}` : ""}{name !== user.username && user.email ? " · " : ""}{user.email}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${user.is_valid ? "bg-green-50 text-green-800 ring-green-200" : "bg-gray-100 text-gray-700 ring-gray-200"}`}>
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
          {t(`admin.account.${user.is_valid ? "active" : "inactive"}`)}
        </span>
        {user.groups.length ? user.groups.map((group) => (
          <span key={group} className="wrap-anywhere rounded-full bg-gray-100 px-2 py-1 text-xs font-medium text-gray-700">
            {t(users + `group.${group}`, { defaultValue: group })}
          </span>
        )) : <span className="text-xs text-gray-600">{t(users + "no_group")}</span>}
        {user.is_staff && <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-800">{t("header.admin_role")}</span>}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-xs sm:text-sm lg:grid-cols-1 lg:gap-1">
        <div className="min-w-0">
          <dt className="text-xs text-gray-600">{t("datagrid.user.last_login")}</dt>
          <dd className="font-medium text-gray-950">
            {user.last_login ? <time dateTime={user.last_login}>{date.format(new Date(user.last_login))}</time> : t(users + "never_signed_in")}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-gray-600">{t("datagrid.user.date_joined")}</dt>
          <dd className="text-gray-700"><time dateTime={user.date_joined}>{date.format(new Date(user.date_joined))}</time></dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
        {canAudit && <Button variant="outline" size="sm" onClick={onAudit} aria-label={t(users + "activity_for", { name })}><Activity aria-hidden="true" />{t(users + "activity")}</Button>}
        {canEdit && <Button variant="ghost" size="sm" onClick={onEdit} aria-label={t(users + "edit_for", { name })}><Pencil aria-hidden="true" />{t(users + "edit")}</Button>}
        {canChangeStatus && (
          <Button variant="ghost" size="sm" className={user.is_valid ? "text-red-700 hover:text-red-900" : undefined}
            onClick={onStatus} aria-label={t(users + (user.is_valid ? "deactivate_title" : "reactivate_title"), { name })}>
            {t(users + (user.is_valid ? "deactivate" : "reactivate"))}
          </Button>
        )}
      </div>
    </li>
  );
}

function AccountActivityDialog({ id, account, scope, onClose }) {
  const { t } = useTranslation("admin");
  return (
    <RecordDialog title={account ? t(users + "activity_for", { name: accountName(account) }) : t("admin.audit.title")}
      description={account ? `@${account.username}` : undefined} icon={Activity} onClose={onClose}
      className="h-fit max-h-[calc(100dvh-1rem)] max-w-3xl sm:h-fit sm:max-h-[min(48rem,calc(100dvh-2rem))]" structured>
      <AccountActivityContent id={id} scope={scope} />
    </RecordDialog>
  );
}

function AccountActivityContent({ id, scope }) {
  const viewport = useRef(null);
  const content = useRef(null);
  useViewScroll(content, { viewportRef: viewport, scope });
  return (
    <div ref={viewport} className="min-h-0 flex-1 overflow-y-auto">
      <div ref={content}><AuditHistory endpoint={catalogApi(`users/${id}/audit/`)} /></div>
    </div>
  );
}

export default function Users_Detail_Layout() {
  const { userInfo } = useAuth();
  const { t, i18n } = useTranslation(["admin", "translation"]);
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState(null);
  const viewKey = `private.${userInfo.raw.user.id}.users`;
  const [filters, setFilters] = useRememberedState(viewKey + ".filters", initialFilters);
  const [page, setPage] = useRememberedState(viewKey + ".page", 1);
  const [pageSize, setPageSize] = useRememberedState(viewKey + ".size", 25);
  const search = useGridFilterDebounce(filters.search.trim());
  const directory = useAdminCatalogRead(catalogApi("users/"), {
    scope: ["admin-list", "users"], read: readCatalogPage, keepPage: true,
    enabled: !search.waiting,
    params: {
      search: search.applied, group: filters.group, is_active: filters.status,
      ordering: filters.ordering, page, page_size: pageSize, include_self: true,
    },
  });
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" });
  const result = directory.data;
  const requestedActivity = Number(params.get("activity"));
  const activityId = Number.isInteger(requestedActivity) && requestedActivity > 0 && requestedActivity <= 2147483647 ? requestedActivity : null;
  const rememberedAccount = result?.data.find(({ id }) => id === activityId);
  const activityAccount = useAdminCatalogRead(
    userInfo.canViewAudit && activityId && !rememberedAccount
      ? catalogApi(`users/${activityId}/`) : null,
    { scope: ["admin-list", "users", "detail"] },
  );
  const audited = rememberedAccount ?? activityAccount.data;
  const rejectedPage = page > 1 && directory.isError && Boolean(directory.error?.detail?.page);
  if (rejectedPage) setPage(1);

  const updateFilter = (key, value) => {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  };
  const editor = {
    access_token: userInfo.access_token,
    onClose: () => setDialog(null),
    onSuccess: () => {
      setDialog(null);
      setNotice(t(dialog.type === "create" ? "admin.record_editor.created" : "datagrid.record_updated"));
    },
  };
  const editing = dialog?.type === "edit" ? dialog.user : null;
  const chips = [
    { key: "search", label: t(users + "search"), value: search.applied },
    { key: "group", label: t(users + "group_label"), value: filters.group && t(users + `group.${filters.group}`) },
    { key: "status", label: t(users + "status"), value: filters.status && t(filters.status === "true" ? "admin.account.active" : "admin.account.inactive") },
    { key: "ordering", label: t(users + "sort_by"), value: filters.ordering !== "username" && t(users + sortLabels[filters.ordering]) },
  ].filter(({ value }) => value);
  const selectActivity = (id) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (id) next.set("activity", id);
      else next.delete("activity");
      return next;
    }, { replace: true, preventScrollReset: true });
  };

  return (
    <AdminPage>
      <AdminPageHeading
        title={t(users + "page_title")}
        description={t(users + "description")}
        actions={userInfo.canAddUsers && <AdminAddButton onClick={() => setDialog({ type: "create" })}>{t(users + "add_user_button_text")}</AdminAddButton>}
      />
      <Card className="overflow-hidden" role="region" aria-label={t(users + "directory")}>
        <div className="flex flex-wrap items-end gap-3 border-b border-gray-200 bg-gray-50 px-4 py-4 sm:px-5">
          <div className="min-w-0 flex-[1_1_16rem]">
            <label htmlFor="user-directory-search" className="mb-1.5 block text-xs font-semibold text-gray-700">{t(users + "search")}</label>
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-500" />
              <Input id="user-directory-search" type="search" maxLength={255} placeholder={t(users + "search_placeholder")}
                className="h-10 pl-9" value={filters.search} onChange={(event) => updateFilter("search", event.target.value)} />
            </div>
          </div>
          <div className="grid min-w-0 flex-[1_1_20rem] grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            <div className="min-w-0 flex-1">
              <label htmlFor="user-directory-group" className="mb-1.5 block text-xs font-semibold text-gray-700">{t(users + "group_label")}</label>
              <NativeSelect id="user-directory-group" wrapperClassName="w-full" value={filters.group} onChange={(event) => updateFilter("group", event.target.value)}>
                <option value="">{t(users + "all_groups")}</option>
                <option value="Internal">{t(users + "group.Internal")}</option>
                <option value="External">{t(users + "group.External")}</option>
              </NativeSelect>
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="user-directory-status" className="mb-1.5 block text-xs font-semibold text-gray-700">{t(users + "status")}</label>
              <NativeSelect id="user-directory-status" wrapperClassName="w-full" value={filters.status} onChange={(event) => updateFilter("status", event.target.value)}>
                <option value="">{t(users + "all_statuses")}</option>
                <option value="true">{t("admin.account.active")}</option>
                <option value="false">{t("admin.account.inactive")}</option>
              </NativeSelect>
            </div>
            <div className="col-span-2 min-w-0 flex-[1.25]">
              <label htmlFor="user-directory-order" className="mb-1.5 block text-xs font-semibold text-gray-700">{t(users + "sort_by")}</label>
              <NativeSelect id="user-directory-order" wrapperClassName="w-full" value={filters.ordering} onChange={(event) => updateFilter("ordering", event.target.value)}>
                <option value="username">{t(users + "sort_username")}</option>
                <option value="-last_login">{t(users + "sort_login")}</option>
                <option value="-date_joined">{t(users + "sort_newest")}</option>
              </NativeSelect>
            </div>
          </div>
        </div>
        <ActiveFilters items={chips} onRemove={(key) => updateFilter(key, initialFilters[key])} />
        <div aria-busy={directory.isPending || directory.isPlaceholderData || search.waiting || undefined}>
          {rejectedPage || directory.isPending && !result ? <RouteLoading /> : directory.isError ? (
            <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => directory.refetch()} />
          ) : result?.data.length ? (
            <>
              <div aria-hidden="true" className={`hidden items-center gap-4 border-b border-gray-200 bg-gray-50/60 px-5 py-3 text-xs font-semibold text-gray-600 lg:grid ${directoryColumns}`}>
                <span>{t(users + "account_column")}</span>
                <span>{t(users + "access_column")}</span>
                <span>{t(users + "dates_column")}</span>
                {(userInfo.canChangeUsers || userInfo.canViewAudit) && <span className="text-right">{t(users + "actions_column")}</span>}
              </div>
              <ul className="divide-y divide-gray-100">
                {result.data.map((user) => (
                  <AccountRow user={user} key={user.id} date={date} t={t}
                    canEdit={canEditAccount(userInfo, user)} canAudit={userInfo.canViewAudit} canChangeStatus={canToggleAccountStatus(userInfo, user)}
                    onEdit={() => setDialog({ type: "edit", user })}
                    onAudit={() => selectActivity(user.id)}
                    onStatus={() => setDialog({ type: "status", user })} />
                ))}
              </ul>
            </>
          ) : (
            <StatusPanel icon={SearchX} description={t(users + "empty")} centered className="min-h-36"
              actions={(filters.search || filters.group || filters.status) && (
                <Button variant="outline" size="sm" onClick={() => { setFilters(initialFilters); setPage(1); }}>
                  {t("datagrid.reset")}
                </Button>
              )} />
          )}
        </div>
        {result && !directory.isError && (
          <div className="flex flex-wrap justify-between border-t border-gray-200 bg-gray-50">
            <CatalogPagination total={result.count} pages={result.total_pages} page={page} pageSize={pageSize}
              displayedPage={result.page} displayedPageSize={result.page_size}
              disabled={directory.isPlaceholderData || search.waiting} onPageChange={setPage} />
            <div className="px-4 py-2 sm:px-5"><CatalogPageSize pageSize={pageSize} onChange={(size) => { setPageSize(size); setPage(1); }} /></div>
          </div>
        )}
      </Card>
      {dialog?.type === "create" && <CustomAddDialog category="users" {...editor} />}
      {editing && (
        <CustomEditDialog category="users" rowData={editing} recordLabel={editing.username}
          dialogTitle={t("admin.record_editor.edit_user")} readOnlyFields={accountReadOnly} {...editor} />
      )}
      {dialog?.type === "status" && (
        <AccountStatusDialog account={dialog.user} onClose={editor.onClose} onSuccess={(message) => {
          setDialog(null);
          setNotice(message);
        }} />
      )}
      {activityId && userInfo.canViewAudit && (
        <AccountActivityDialog key={activityId} id={activityId} account={audited}
          scope={viewKey + `.activity.${activityId}`} onClose={() => selectActivity(null)} />
      )}
      {notice && <AlertDialog title={t("datagrid.vehicle.saved")} message={notice} type="success" duration={5} onClose={() => setNotice(null)} />}
    </AdminPage>
  );
}
