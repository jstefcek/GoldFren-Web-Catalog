import { Check, ChevronDown, Ellipsis } from "lucide-react";
import { useTranslation } from "react-i18next";
import { categories } from "./Categories";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/shadcn/dropdown-menu";

const vehicleCategories = categories.filter(({ type }) => type === "vehicle");
const partCategories = categories.filter(({ type }) => type === "sortiment");
const tabClass = "relative flex min-h-16 cursor-pointer flex-col items-center justify-center gap-0.5 border-gray-200 px-1 py-1.5 text-center text-xs leading-tight font-medium text-gray-950 after:absolute after:inset-x-0 after:bottom-0 after:h-0.75 hover:bg-gray-50 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-600";

function CategoryIcon({ icon, className = "size-9" }) {
  return <img src={`/icons/${icon}.svg`} alt="" className={className} draggable={false} />;
}

export default function CategoryTabs({ selectedCategory, onSelect }) {
  const { t } = useTranslation();
  const selectedPart = partCategories.find(({ key }) => key === selectedCategory);

  return (
    <div role="group" aria-label={t("search.categories")} className="grid grid-cols-[minmax(0,6fr)_minmax(4rem,1fr)] overflow-hidden rounded-t-2xl border-b border-gray-200">
      <div className="flex min-w-0 overflow-x-auto overscroll-x-contain [scrollbar-width:thin]">
        {vehicleCategories.map(({ key, icon }) => (
          <button
            key={key}
            type="button"
            className={`${tabClass} min-w-16 shrink-0 basis-1/6 border-r aria-pressed:bg-zinc-200 aria-pressed:after:bg-brand`}
            aria-pressed={key === selectedCategory}
            onClick={() => onSelect(key)}
          >
            <CategoryIcon icon={icon} />
            <span className="wrap-anywhere">{t(`category.${key}`)}</span>
          </button>
        ))}
      </div>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          type="button"
          aria-current={selectedPart ? "true" : undefined}
          className={`${tabClass} min-w-0 aria-[current=true]:bg-zinc-200 aria-[current=true]:after:bg-brand`}
        >
          {selectedPart
            ? <CategoryIcon icon={selectedPart.icon} />
            : <span className="grid h-9 place-items-center"><Ellipsis aria-hidden="true" className="size-5" /></span>}
          <span className="flex min-w-0 items-center justify-center gap-1">
            <span className="wrap-anywhere">{t(selectedPart ? `category.${selectedPart.key}` : "search.more_categories")}</span>
            <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="z-60">
          {partCategories.map(({ key, icon }) => (
            <DropdownMenuItem key={key} aria-current={key === selectedCategory ? "true" : undefined} onSelect={() => onSelect(key)} className="gap-2">
              <CategoryIcon icon={icon} className="size-6" />
              {t(`category.${key}`)}
              {key === selectedCategory && <Check aria-hidden="true" className="ml-auto size-4 text-red-700" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
