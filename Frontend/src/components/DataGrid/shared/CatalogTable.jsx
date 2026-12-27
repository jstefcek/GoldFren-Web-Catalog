import { memo, useMemo } from "react";
import { flexRender } from "@tanstack/react-table";
import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/shadcn/button";
import { Checkbox } from "../../ui/shadcn/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/shadcn/table";

// A filtered page may contain the same records in different positions. Compare all
// fields because edit actions also use properties that aren't displayed in the table.
function sameRecord(previous, next) {
  if (previous.columns !== next.columns) return false;
  const first = previous.record;
  const second = next.record;
  if (first === second) return true;
  const keys = Object.keys(first);
  return keys.length === Object.keys(second).length
    && keys.every((key) => Object.hasOwn(second, key) && Object.is(first[key], second[key]));
}

const CatalogValues = memo(function CatalogValues({ columns, record }) {
  return columns.map(({ id, columnDef }) => (
    <TableCell key={id}>{columnDef.meta.renderValue(record)}</TableCell>
  ));
}, sameRecord);

const CatalogRow = memo(function CatalogRow({ row, columns, reportCells, selectable, selected, t }) {
  return (
    <TableRow
      data-state={selected ? "selected" : undefined}
      className="even:bg-gray-50/65 hover:bg-red-50/65 data-[state=selected]:bg-red-50"
    >
      {selectable && (
        <TableCell className="w-12 px-3 text-center">
          <input
            type="checkbox"
            className="size-[18px] cursor-pointer align-middle accent-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            aria-label={t("datagrid.select_row", { item: row.original.cislo_dilu ?? row.original.oznaceni_vozidla ?? row.id })}
            checked={selected}
            onChange={(event) => row.toggleSelected(event.target.checked)}
          />
        </TableCell>
      )}
      {columns ? <CatalogValues columns={columns} record={row.original} /> : reportCells.map((cell) => (
        <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
      ))}
    </TableRow>
  );
});

export function CatalogTable({ table, label, busy, isLoading, failed }) {
  const { t } = useTranslation();
  const rows = table.getRowModel().rows;
  // Resolve the visible columns once per table. Analytics reports use TanStack's
  // full cell context, while catalog and vehicle columns read the record directly.
  const visible = table.getVisibleLeafColumns?.() ?? table.getAllLeafColumns();
  const selectable = visible[0]?.id === "select";
  const columns = useMemo(() => {
    const values = selectable ? visible.slice(1) : visible;
    return values.every((column) => column.columnDef.meta?.renderValue) ? values : null;
  }, [selectable, visible]);
  const pageChecked = Boolean(table.getIsAllPageRowsSelected?.())
    || (table.getIsSomePageRowsSelected?.() ? "indeterminate" : false);

  return (
    <Table aria-label={label} scrollLabel={label}>
      <TableHeader className="bg-gray-100">
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id}>
            {group.headers.map((header) => {
              const { id, column } = header;
              if (column.id === "select") {
                return (
                  <TableHead key={id} className="w-12 px-3 text-center">
                    <Checkbox
                      aria-label={t("datagrid.select_page")}
                      checked={pageChecked}
                      disabled={busy || isLoading || failed || !rows.length}
                      onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked === true)}
                    />
                  </TableHead>
                );
              }
              const sort = column.getIsSorted();
              const Icon = sort === "asc" ? ArrowUp : sort === "desc" ? ArrowDown : ArrowDownUp;
              const label = flexRender(column.columnDef.header, header.getContext());
              return (
                <TableHead key={id} aria-sort={sort === "asc" ? "ascending" : sort === "desc" ? "descending" : undefined}>
                  {column.getCanSort() ? (
                    <Button variant="ghost" size="sm" className="-ml-2.5 font-semibold text-inherit" onClick={column.getToggleSortingHandler()}>
                      {label}
                      <Icon aria-hidden="true" className={sort ? "text-red-700" : "text-gray-500"} />
                    </Button>
                  ) : label}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody inert={busy || undefined}>
        {!isLoading && !failed && rows.map((row) => (
          <CatalogRow
            key={row.id}
            row={row}
            columns={columns}
            reportCells={columns ? undefined : row.getAllCells()}
            selectable={selectable}
            selected={Boolean(row.getIsSelected?.())}
            t={t}
          />
        ))}
      </TableBody>
    </Table>
  );
}
