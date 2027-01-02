import { useEffect, useState } from "react";
import { Boxes, CarFront, ChevronLeft, ChevronRight, Minus, Plus, Search, SearchX, Undo2, X } from "lucide-react";
import { useAdminCatalogRead } from "../../hooks/UseAdminCatalogQuery";
import { readCatalogCollection, readCatalogPage } from "../../hooks/UseCatalogQuery";
import { catalogApi } from "../../services/apiClient";
import { cn } from "../../utils/cn";
import { RequestError, RouteLoading } from "../../utils/RouteState";
import StatusPanel from "../ui/StatusPanel";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";
import { Input } from "../ui/shadcn/input";
import { NativeSelect } from "../ui/shadcn/native-select";

const scope = ["vehicles", "assignments"];
const itemKey = (item) => `${item.kod}:${item.pozice}`;
const partNumber = (item) => item.cislo_dilu || `#${item.kod}`;
const position = (item) => item.pozice_nazev || `#${item.pozice}`;

function CategoryPicker({ fields, active, values, onSelect, t }) {
  const title = t("setup_board.category");
  return (
    <>
      <NativeSelect wrapperClassName="w-full lg:hidden" aria-label={title} value={active} onChange={(event) => onSelect(event.target.value)}>
        {fields.map(({ key }) => {
          const count = values[key].changes.length;
          return <option key={key} value={key}>{t(key)}{count ? ` (${count})` : ""}</option>;
        })}
      </NativeSelect>
      <Card role="group" aria-label={title} className="hidden shrink-0 grid-cols-7 divide-x divide-gray-200 overflow-hidden lg:grid">
        {fields.map(({ key, icon }) => {
          const count = values[key].changes.length;
          return (
            <button type="button" key={key} aria-pressed={key === active} onClick={() => onSelect(key)}
              className="relative flex cursor-pointer flex-col items-center gap-1 px-2 py-2.5 text-sm font-medium hover:bg-gray-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand aria-pressed:bg-red-50 aria-pressed:text-red-800 aria-pressed:shadow-[inset_0_-3px_var(--color-brand)]">
              <img src={`/icons/${icon}.svg`} alt="" className="size-7 object-contain" />
              {t(key)}
              {count > 0 && <span className="absolute top-2 right-2 rounded-full bg-brand px-1.5 text-xs font-semibold text-white">{count}</span>}
            </button>
          );
        })}
      </Card>
    </>
  );
}

function ProductRow({ item, action, assigned, onToggle, t }) {
  const removed = action === "removed";
  const Icon = action ? Undo2 : assigned ? Minus : Plus;
  const label = t(action ? "setup_board.undo" : assigned ? "setup_board.remove" : "setup_board.add");
  return (
    <li className={cn("flex items-center gap-2 px-3 py-2 text-sm sm:px-4", action && (removed ? "bg-red-50" : "bg-green-50"))}>
      <div className="min-w-0 flex-1 wrap-anywhere">
        <p className="font-semibold text-gray-950">{partNumber(item)}</p>
        <p className="text-xs leading-5 text-gray-600">{position(item)}</p>
      </div>
      {action && (
        <span className={cn("text-xs font-semibold", removed ? "text-red-800" : "text-green-800")}>
          {t(`setup_board.${action}`)}
        </span>
      )}
      {onToggle && (
        <Button size="sm" variant={action || assigned ? "ghost" : "outline"} className="gap-1.5 px-2"
          aria-label={`${label} ${partNumber(item)} · ${position(item)}`} onClick={() => onToggle(item)}>
          <Icon aria-hidden="true" />
          <span className={action ? "sr-only sm:not-sr-only" : undefined}>{label}</span>
        </Button>
      )}
    </li>
  );
}

function ProductList({ assigned = false, hidden, items, count, filter, onFilter, query, pending, changes, onToggle, t, children }) {
  const title = t(assigned ? "setup_board.assigned" : "setup_board.available");
  const Icon = assigned ? CarFront : Boxes;
  const loading = query.isPending || pending;
  return (
    <Card role="region" aria-label={title} className={cn("min-h-0 flex-col overflow-hidden md:flex", hidden ? "hidden" : "flex")}>
      <div className="space-y-3 border-b border-gray-200 p-3 sm:p-4">
        <h3 className="hidden items-center gap-2 text-sm font-semibold text-gray-950 md:flex">
          <Icon className="size-4 text-red-700" aria-hidden="true" />
          {title}
          {!loading && !query.isError && <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs tabular-nums text-gray-700">{count}</span>}
        </h3>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-500" />
          <Input className={filter ? "px-9" : "pl-9"} placeholder={t("setup_board.search")} aria-label={`${title} · ${t("setup_board.search")}`}
            maxLength={255} value={filter} onChange={(event) => onFilter(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
          {filter && (
            <Button size="icon-sm" variant="ghost" className="absolute top-0.5 right-0.5" aria-label={t("clear_search")} onClick={() => onFilter("")}>
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      <div key={`${filter}:${query.data?.page ?? ""}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={loading}>
        {loading ? <RouteLoading /> : query.isError ? (
          <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => query.refetch()} />
        ) : items.length ? (
          <ul className="divide-y divide-gray-100">
            {items.map((item) => (
              <ProductRow key={itemKey(item)} item={item} assigned={assigned} action={changes.get(itemKey(item))}
                onToggle={onToggle} t={t} />
            ))}
          </ul>
        ) : (
          <StatusPanel centered icon={filter ? SearchX : Icon} className="min-h-40"
            title={t(filter ? "datagrid.no_results_found" : assigned ? "setup_board.no_assigned" : "setup_board.no_available")} />
        )}
      </div>
      {!loading && !query.isError && children}
    </Card>
  );
}

function CategoryProducts({ vehicleId, category, changes, onChange, showAssigned, setShowAssigned, t }) {
  const [filter, setFilter] = useState("");
  const [assignedFilter, setAssignedFilter] = useState("");
  const [{ search, page }, setParams] = useState({ search: "", page: 1 });
  const term = filter.trim();
  useEffect(() => {
    if (term === search) return;
    const timer = setTimeout(() => setParams({ search: term, page: 1 }), term ? 200 : 0);
    return () => clearTimeout(timer);
  }, [term, search]);

  const path = (list) => catalogApi(`vozidla/sortiment/${list}/${vehicleId}/type/${category}/`);
  const available = useAdminCatalogRead(path("available"), {
    scope, read: readCatalogPage, params: { page, page_size: 25, search },
  });
  const assigned = useAdminCatalogRead(path("assaigned"), { scope, read: readCatalogCollection });
  const pages = available.data?.total_pages ?? 0;
  // A part can be fitted in several positions. Keep the draft independent of the current search page.
  const actions = new Map(changes.map((item) => [itemKey(item), item.action]));
  const additions = changes.filter((item) => item.action === "added");
  const current = [...additions, ...(assigned.data ?? []).filter((item) => actions.get(itemKey(item)) !== "added")];
  const assignedCount = current.filter((item) => actions.get(itemKey(item)) !== "removed").length;
  const needle = assignedFilter.trim().toLowerCase();
  const matches = current.filter((item) => `${partNumber(item)} ${position(item)}`.toLowerCase().includes(needle));
  const toggle = (item, action) => {
    const key = itemKey(item);
    const next = actions.has(key)
      ? changes.filter((change) => itemKey(change) !== key)
      : [...changes, { ...item, action }];
    onChange(category, { changes: next });
  };

  return (
    <>
      <div className="grid shrink-0 grid-cols-2 gap-1 rounded-lg bg-gray-200 p-1 md:hidden">
        {[false, true].map((isAssigned) => (
          <Button key={String(isAssigned)} variant="ghost" size="sm" aria-pressed={showAssigned === isAssigned}
            className="gap-1 px-1 aria-pressed:bg-white aria-pressed:text-red-800 aria-pressed:shadow-sm"
            onClick={() => setShowAssigned(isAssigned)}>
            {t(isAssigned ? "setup_board.assigned" : "setup_board.available")}
            <span className="text-xs tabular-nums">{isAssigned ? assigned.data && assignedCount : available.data?.count}</span>
          </Button>
        ))}
      </div>
      <div className="grid min-h-56 flex-1 sm:min-h-72 grid-rows-1 gap-4 md:grid-cols-2">
        <ProductList hidden={showAssigned} items={available.data?.data ?? []} count={available.data?.count} query={available}
          filter={filter} onFilter={setFilter} pending={term !== search} changes={actions} onToggle={(item) => toggle(item, "added")} t={t}>
          {pages > 1 && (
            <nav aria-label={t("datagrid.pagination")} className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-3 py-1.5">
              <Button variant="outline" size="icon-sm" aria-label={t("datagrid.previous_page")} disabled={page === 1} onClick={() => setParams({ search, page: page - 1 })}>
                <ChevronLeft />
              </Button>
              <span className="text-sm tabular-nums text-gray-700">{page} / {pages}</span>
              <Button variant="outline" size="icon-sm" aria-label={t("datagrid.next_page")} disabled={page === pages} onClick={() => setParams({ search, page: page + 1 })}>
                <ChevronRight />
              </Button>
            </nav>
          )}
        </ProductList>
        <ProductList assigned hidden={!showAssigned} items={matches} count={assignedCount} query={assigned}
          filter={assignedFilter} onFilter={setAssignedFilter} changes={actions} onToggle={(item) => toggle(item, "removed")} t={t} />
      </div>
    </>
  );
}

export default function SetupBoard({ fields, vehicleId, values, onChange, reviewing, t }) {
  const [active, setActive] = useState(fields[0].key);
  const [showAssigned, setShowAssigned] = useState(false);
  return (
    <>
      <div className={cn("min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain bg-gray-50 p-3 sm:gap-4 sm:px-6 sm:py-5", reviewing ? "hidden" : "flex")}>
        <CategoryPicker fields={fields} active={active} values={values} onSelect={setActive} t={t} />
        <CategoryProducts key={active} vehicleId={vehicleId} category={active} changes={values[active].changes}
          showAssigned={showAssigned} setShowAssigned={setShowAssigned} onChange={onChange} t={t} />
      </div>
      {reviewing && (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-gray-50 p-4 sm:px-6 sm:py-5">
          <h3 className="font-semibold text-gray-950">{t("setup_board.review")}</h3>
          {fields.map(({ key, icon }) => {
            const { changes } = values[key];
            if (!changes.length) return null;
            return (
              <Card key={key} className="overflow-hidden">
                <h4 className="flex items-center gap-2 border-b border-gray-200 px-4 py-3 text-sm font-semibold">
                  <img src={`/icons/${icon}.svg`} alt="" className="size-5 object-contain" />{t(key)}
                </h4>
                <ul className="divide-y divide-gray-100">
                  {changes.map((item) => <ProductRow key={itemKey(item)} item={item} action={item.action} t={t} />)}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
