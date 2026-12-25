import { flexRender } from "@tanstack/react-table";
import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/shadcn/button";
import { Checkbox } from "../../ui/shadcn/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/shadcn/table";

export function CatalogTable({ table, label, busy, isLoading, failed }) {
  const { t } = useTranslation();
  const rows = table.getRowModel().rows;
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
          <TableRow
            key={row.id}
            data-state={row.getIsSelected?.() ? "selected" : undefined}
            className="even:bg-gray-50/65 hover:bg-red-50/65 data-[state=selected]:bg-red-50"
          >
            {(row.getVisibleCells?.() ?? row.getAllCells()).map((cell) => cell.column.id === "select" ? (
              <TableCell key={cell.id} className="w-12 px-3 text-center">
                <Checkbox
                  aria-label={t("datagrid.select_row", { item: row.original.cislo_dilu ?? row.original.oznaceni_vozidla ?? row.id })}
                  checked={row.getIsSelected()}
                  disabled={busy}
                  onCheckedChange={(checked) => row.toggleSelected(checked === true)}
                />
              </TableCell>
            ) : (
              <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
