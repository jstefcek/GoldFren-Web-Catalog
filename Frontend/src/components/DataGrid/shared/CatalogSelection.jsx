import { useState } from "react";
import { FileText, Printer, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EXPORT_COLUMNS } from "../../../config/export_columns";
import { ExportToCSV } from "../../../utils/ExportFunctions/ExportCSV";
import { PrintData } from "../../../utils/ExportFunctions/ExportPrint";
import { Button } from "../../ui/shadcn/button";

export function CatalogSelection({ data, category, columns, onClear, exportCategory = category + "_public" }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);

  const download = () => {
    setFailed(false);
    try {
      ExportToCSV({
        data,
        columns: EXPORT_COLUMNS[exportCategory]?.columns ?? columns
          .filter(({ type }) => type !== "image" && type !== "vector")
          .map(({ key, label }) => ({ key, header: label })),
        t,
        fileName: `goldfren_${category}_export`,
      });
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="border-b border-red-100 bg-red-50 px-3 py-2.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span aria-live="polite" className="mr-1 text-sm font-semibold text-red-900">{data.length} {t("datagrid.selected")}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="outline" size="sm" title={t("datagrid.export_csv")} onClick={download}>
            <FileText className="text-blue-700" />
            CSV
          </Button>
          <Button variant="outline" size="sm" title={t("datagrid.print_data")} onClick={() => PrintData(data, columns, category, t)}>
            <Printer />
            {t("datagrid.print")}
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t("datagrid.clear_selection")} title={t("datagrid.clear_selection")} onClick={onClear}>
            <X />
          </Button>
        </div>
      </div>
      {failed && <p role="alert" className="mt-2 text-sm text-red-800">{t("datagrid.export_failed")}</p>}
    </div>
  );
}
