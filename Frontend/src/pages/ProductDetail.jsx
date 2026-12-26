import { useEffect, useId, useState } from "react";
import { ArrowLeft, CarFront, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router";
import CatalogBreadcrumbs from "../components/Catalog/CatalogBreadcrumbs";
import PageMetadata from "../components/Catalog/PageMetadata";
import { productDetails } from "../components/Catalog/productDetails";
import PublicDataGrid from "../components/DataGrid/public/PublicDataGrid";
import DetailImage from "../components/ui/Custom_DetailImage";
import PageHeading from "../components/ui/PageHeading";
import { Button } from "../components/ui/shadcn/button";
import { Card } from "../components/ui/shadcn/card";
import { useProductDetail } from "../hooks/UseCatalogQuery";
import { useRememberedState } from "../hooks/UseRememberedState";
import { catalogApi } from "../services/apiClient";
import { trackSortimentItemView } from "../utils/GoogleAnalytics";
import { RequestError, RouteLoading } from "../utils/RouteState";
import NotFound from "./NotFoundPage";

const pageClass = "mx-auto max-w-7xl px-4 pt-5 pb-10 sm:px-6 sm:pt-7 xl:px-8";
const sectionTitle = "text-base font-semibold text-gray-950 sm:text-lg";
const hasValue = (value) => value != null && String(value).trim() !== "";

function valuesList(value) {
  return [...new Set(String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean))];
}

function Specifications({ product, fields, category }) {
  const { t } = useTranslation();
  const materials = category === "desticky" ? valuesList(product.material) : [];
  const details = [
    ...fields,
    ...(hasValue(product.popis) ? [["popis", "datagrid.description"]] : []),
    ...(category !== "kotouce" && hasValue(product.poznamka) ? [["poznamka", "datagrid.note"]] : []),
  ];

  return (
    <Card className="p-4 sm:p-5">
      <h2 className={sectionTitle}>{t("catalog.specifications")}</h2>
      <dl className="mt-3 divide-y divide-gray-200 border-t border-gray-200 text-sm">
        {details.map(([key, label]) => (
          <div key={key} className="grid gap-1 py-2.5 @sm/detail:grid-cols-2 @sm/detail:gap-3">
            <dt className="text-gray-600">{t(label)}</dt>
            <dd className="min-w-0 wrap-anywhere whitespace-pre-wrap font-medium text-gray-950">
              {hasValue(product[key]) ? product[key] : "—"}
            </dd>
          </div>
        ))}
        {category === "desticky" && (
          <div className="grid gap-1.5 py-2.5">
            <dt className="text-gray-600">{t("datagrid.material_text")}</dt>
            <dd>
              {materials.length ? (
                <ul className="flex flex-wrap gap-1.5">
                  {materials.map((material) => (
                    <li key={material} className="wrap-anywhere rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 font-medium text-gray-950">{material}</li>
                  ))}
                </ul>
              ) : <span className="text-gray-600">{t("datagrid.no_material")}</span>}
            </dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

function OemReferences({ value }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const codes = valuesList(value);

  return (
    <Card className="p-4 sm:p-5">
      <h2 className={sectionTitle}>{t("datagrid.oem_cisla")}</h2>
      {codes.length ? (
        <ul id={listId} className="mt-3 flex flex-wrap gap-1.5">
          {(expanded ? codes : codes.slice(0, 10)).map((code) => (
            <li key={code} className="wrap-anywhere rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-sm font-medium text-gray-900">{code}</li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-gray-600">{t("catalog.no_oem_references")}</p>}
      {codes.length > 10 && (
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded(!expanded)}
        >
          {t(expanded ? "datagrid.show_less" : "datagrid.show_more")}
          <ChevronDown aria-hidden="true" className={expanded ? "rotate-180" : undefined} />
        </Button>
      )}
    </Card>
  );
}

function CrossReferences({ references }) {
  const { t } = useTranslation();
  const entries = Object.entries(references).filter(([, code]) => hasValue(code));

  return (
    <Card className="p-4 sm:p-5">
      <h2 className={sectionTitle}>{t("catalog.cross_references")}</h2>
      {entries.length ? (
        <table className="mt-3 w-full table-fixed border-t border-gray-200 text-left text-sm">
          <thead className="border-b border-gray-200 text-gray-600">
            <tr>
              <th scope="col" className="w-2/5 py-2 pr-3 font-medium">{t("datagrid.brand")}</th>
              <th scope="col" className="py-2 font-medium">{t("datagrid.brand_code")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-gray-950">
            {entries.map(([brand, code]) => (
              <tr key={brand}>
                <th scope="row" className="wrap-anywhere py-2 pr-3 font-semibold">{brand}</th>
                <td className="wrap-anywhere py-2">{code}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="mt-3 text-sm text-gray-600">{t("catalog.no_cross_references")}</p>}
    </Card>
  );
}

function Compatibility({ category, productId, gridCategory }) {
  const { t } = useTranslation();
  const [showVehicles, setShowVehicles] = useRememberedState(`public.compatibility.${category}.${productId}`, false);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={`flex items-center gap-2 ${sectionTitle}`}>
          <CarFront aria-hidden="true" className="size-5 shrink-0 text-gray-500" />
          {t("datagrid.compatible_vehicles")}
        </h2>
        {!showVehicles && (
          <Button onClick={() => setShowVehicles(true)}>
            {t("datagrid.load_vehicles")}
          </Button>
        )}
      </div>
      {showVehicles ? (
        <div className="mt-4">
          <PublicDataGrid category={gridCategory} catalogPath={catalogApi(`${category}/${productId}/compatibility/`)} />
        </div>
      ) : <p className="mt-2 text-sm text-gray-600">{t("datagrid.vehicle_notload_text")}</p>}
    </Card>
  );
}

function ProductContent({ product, category, detail, canonicalPath }) {
  const { t } = useTranslation();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { label, icon } = category;
  const isPad = label === "desticky";
  const isDisc = label === "kotouce";
  const partNumber = product.cislo_dilu || String(product.id);
  const hasSpecs = detail.fields.length > 0 || hasValue(product.popis) || hasValue(product.poznamka);
  const images = [
    ["datagrid.picture", isPad ? product.image : product.obrazek],
    ["datagrid.vektor", product.vektor],
  ];

  return (
    <article aria-labelledby="product-title" className={pageClass}>
      <PageMetadata
        title={`${partNumber} · ${t(label)}`}
        description={t("seo.part_description", { partNumber, category: t(label) })}
        canonicalPath={canonicalPath}
      />
      <CatalogBreadcrumbs category={category} product />
      {state?.catalogReturn && (
        <Button variant="ghost" size="sm" className="mb-2 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft aria-hidden="true" />{t("catalog.back_to_results")}
        </Button>
      )}
      <PageHeading
        id="product-title"
        eyebrow={t("datagrid.part_number")}
        title={partNumber}
        description={isPad && product.obchodni_nazev !== partNumber ? product.obchodni_nazev : undefined}
        leading={<img src={`/icons/${icon}.svg`} alt="" className="size-8 object-contain sm:size-9" />}
        className="mb-5 sm:mb-6"
      />
      <div className={`grid items-start gap-4 ${hasSpecs ? "xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
        <div className="grid min-w-0 gap-4">
          <Card className="grid min-w-0 gap-4 p-4 sm:grid-cols-2 sm:p-5">
            {images.map(([title, url]) => (
              <DetailImage key={title} title={t(title)} imageUrl={url} altText={`${t(title)} – ${partNumber}`} noImageText={t("datagrid.no_image")} />
            ))}
          </Card>
          {isPad && (
            <CrossReferences references={Object.fromEntries(
              Object.entries(product.konkurence ?? {}).map(([brand, code]) => [brand.toUpperCase(), code])
            )} />
          )}
        </div>
        {hasSpecs && (
          <div className="@container/detail grid min-w-0 gap-4">
            <Specifications product={product} fields={detail.fields} category={label} />
            {isPad && <OemReferences value={product.oem_cisla} />}
            {isDisc && <CrossReferences references={{ Braking: product.konkurence_braking, NGBrakes: product.konkurence_ngbrakes }} />}
          </div>
        )}
      </div>
      <div className="mt-4">
        <Compatibility category={label} productId={product.id} gridCategory={detail.compatibility} />
      </div>
    </article>
  );
}

export default function ProductDetail({ category, variant = false }) {
  const { id } = useParams();
  const { t } = useTranslation();
  const { label } = category;
  const detail = productDetails[label];
  const productId = Number(id);
  const validId = /^\d+$/.test(id ?? "") && productId > 0 && productId <= 2 ** 31 - 1;
  const path = validId ? catalogApi(`${label}/${variant ? "variants/" : ""}${productId}`) : null;
  const { data: product, error, isPending, isError, refetch } = useProductDetail(path, detail.transformer);

  useEffect(() => {
    if (product?.id) trackSortimentItemView({ Category: label[0].toUpperCase() + label.slice(1), id });
  }, [label, id, product?.id]);

  if (!validId || error?.status === 404) return <NotFound category={category} />;
  if (isPending) return <RouteLoading />;
  if (isError || !product?.id) {
    return (
      <div className={pageClass}>
        <CatalogBreadcrumbs category={category} product />
        <Card><RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => refetch()} /></Card>
      </div>
    );
  }
  const canonicalPath = `${category.path}/${variant ? "variants/" : ""}${productId}`;
  return <ProductContent key={path} product={product} category={category} detail={detail} canonicalPath={canonicalPath} />;
}
