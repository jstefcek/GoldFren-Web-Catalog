import { useEffect } from "react";
import { ArrowRight, PackageOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { CatalogPagination } from "../components/DataGrid/shared/CatalogPagination";
import PageHeading from "../components/ui/PageHeading";
import StatusPanel from "../components/ui/StatusPanel";
import { Button } from "../components/ui/shadcn/button";
import { Card } from "../components/ui/shadcn/card";
import { addMediaUrls, readCatalogPage, useCatalogRead } from "../hooks/UseCatalogQuery";
import { productLinks } from "../layouts/HeaderConfig/menuItemsConfig";
import { catalogApi } from "../services/apiClient";
import { RequestError, RouteLoading } from "../utils/RouteState";

const pageSize = 12;
const categories = Object.fromEntries(productLinks.map((product) => [product.label, product]));

function NewsProduct({ product, category }) {
  const { t } = useTranslation();
  const { obrazek, vektor } = addMediaUrls(product, category.label);
  const source = obrazek || vektor;
  const icon = `/icons/${category.icon}.svg`;
  const image = source && /\.jpe?g$|\.png$/i.test(source)
    ? source.replace("/GoldFren_Media/", catalogApi("thumbnails/")) + "?size=card"
    : source;

  return (
    <li className="min-w-0">
      <Link
        to={`${category.path}/${product.kod}`}
        state={{ catalogReturn: true }}
        className="group flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-colors hover:border-red-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <div className="grid aspect-[16/9] place-items-center border-b border-gray-200 bg-gray-50 p-3">
          <img
            src={image || icon}
            onError={(event) => {
              if (event.currentTarget.getAttribute("src") !== icon) event.currentTarget.src = icon;
            }}
            alt=""
            loading="lazy"
            className={image ? "size-full min-h-0 object-contain" : "size-12 object-contain"}
          />
        </div>
        <div className="flex items-center justify-between gap-3 p-3 sm:p-4">
          <div className="min-w-0">
            <p className="text-sm text-gray-600">{t(category.label)}</p>
            <h2 className="wrap-anywhere font-semibold text-gray-950 group-hover:text-brand-hover">{product.cislo_dilu || product.kod}</h2>
          </div>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-brand" />
        </div>
      </Link>
    </li>
  );
}

export default function News() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get("page") ?? 1);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 2 ** 31 - 1 ? requestedPage : 1;

  const news = useCatalogRead(catalogApi("novinky/"), {
    params: { page, page_size: pageSize },
    read: readCatalogPage,
    staleTime: 0,
  });
  const rejectedPage = page > 1 && news.error?.status === 400 && Boolean(news.error.detail?.page);

  useEffect(() => {
    if (!rejectedPage) return;
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete("page");
      return next;
    }, { replace: true });
  }, [rejectedPage, setParams]);

  function changePage(nextPage) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (nextPage === 1) next.delete("page");
      else next.set("page", String(nextPage));
      return next;
    });
    document.getElementById("news-title")?.scrollIntoView?.({ block: "start" });
  }

  return (
    <section aria-labelledby="news-title" className="mx-auto max-w-7xl px-4 pt-5 pb-10 sm:px-6 sm:pt-7 xl:px-8">
      <PageHeading id="news-title" title={t("news.title")} description={t("news.description")} className="mb-5 scroll-mt-24" />

      {news.isPending || rejectedPage ? (
        <Card><RouteLoading /></Card>
      ) : news.isError ? (
        <Card><RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => news.refetch()} /></Card>
      ) : news.data.data.length ? (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {news.data.data.map((product) => <NewsProduct key={product.row_id} product={product} category={categories[product.category]} />)}
          </ul>
          {news.data.total_pages > 1 && (
            <Card className="mt-4 overflow-hidden">
              <CatalogPagination
                total={news.data.count}
                pages={news.data.total_pages}
                page={page}
                pageSize={pageSize}
                displayedPage={news.data.page}
                onPageChange={changePage}
              />
            </Card>
          )}
        </>
      ) : (
        <Card>
          <StatusPanel
            icon={PackageOpen}
            title={t("news.empty_title")}
            titleAs="h2"
            description={t("news.empty_description")}
            centered
            className="min-h-44"
            actions={
              <Button asChild variant="outline"><Link to="/sortiment">{t("news.search_catalog")}</Link></Button>
            }
          />
        </Card>
      )}
    </section>
  );
}
