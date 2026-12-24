import { useState } from "react";
import { FileSpreadsheet, FileText, Printer, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EXCEL_COLUMN_CONFIG } from "../../../config/export_excel_config";
import { ExportToCSV } from "../../../utils/ExportFunctions/ExportCSV";
import { ExportToExcel } from "../../../utils/ExportFunctions/ExportExcel";
import { PrintData } from "../../../utils/ExportFunctions/ExportPrint";
import { Button } from "../../ui/shadcn/button";

export function CatalogSelection({ data, category, columns, onClear, exportCategory = category + "_public" }) {
  const { t } = useTranslation();
  const [exporting, setExporting] = useState(false);
  const [failed, setFailed] = useState(false);

  const download = async (exporter) => {
    setFailed(false);
    setExporting(true);
    try {
      await exporter({
        data,
        category: exportCategory,
        columns: EXCEL_COLUMN_CONFIG[exportCategory]?.columns ?? columns
          .filter(({ type }) => type !== "image" && type !== "vector")
          .map(({ key, label }) => ({ key, header: t(label) })),
        t,
        fileName: `goldfren_${category}_export`,
        onError: () => setFailed(true),
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="border-b border-red-100 bg-red-50 px-3 py-2.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span aria-live="polite" className="mr-1 text-sm font-semibold text-red-900">{data.length} {t("datagrid.selected")}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="outline" size="sm" title={t("datagrid.export_excel")} disabled={exporting} onClick={() => download(ExportToExcel)}>
            <FileSpreadsheet className="text-green-700" />
            Excel
          </Button>
          <Button variant="outline" size="sm" title={t("datagrid.export_csv")} disabled={exporting} onClick={() => download(ExportToCSV)}>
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
