import { PackageOpen, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/shadcn/button";
import { Card } from "../components/ui/shadcn/card";

export default function News() {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="news-title" className="mx-auto max-w-6xl px-4 pt-5 pb-8 sm:px-6 sm:pt-7 xl:px-8">
      <header className="mb-5 border-b border-gray-200 pb-4 sm:mb-6">
        <h1 id="news-title" className="text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">{t("news.title")}</h1>
      </header>

      <Card className="flex min-h-64 flex-col items-center justify-center px-4 py-8 text-center sm:px-8">
        <span className="grid size-12 place-items-center rounded-xl bg-red-50 text-red-700">
          <PackageOpen aria-hidden="true" className="size-6" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-gray-950">{t("news.empty_title")}</h2>
        <p className="mt-1 max-w-md text-sm text-gray-600">{t("news.empty_description")}</p>
        <Button asChild variant="outline" className="mt-5 h-11">
          <Link to="/"><Search aria-hidden="true" />{t("news.search_catalog")}</Link>
        </Button>
      </Card>
    </section>
  );
}
