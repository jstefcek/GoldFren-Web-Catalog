import { Columns3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/shadcn/dropdown-menu";

export function CatalogColumns({ columns, onToggle, onReset }) {
  const { t } = useTranslation();
  const hideable = columns.filter(({ canHide }) => canHide);
  if (!hideable.length) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Columns3 />
          {t("datagrid.columns")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={t("datagrid.columns")}>
        {hideable.map(({ id, label, visible }) => (
          <DropdownMenuCheckboxItem
            key={id}
            checked={visible}
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(checked) => onToggle(id, checked)}
          >
            {label}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuItem disabled={hideable.every(({ visible }) => visible)} className="mt-1 border-t border-gray-200 font-medium" onSelect={onReset}>
          {t("datagrid.reset_columns")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
