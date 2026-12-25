import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";

const catalogOrigin = "https://catalog.goldfren.cz";

export default function PageMetadata({ title, titleKey, description, descriptionKey, canonicalPath, paginated, noIndex }) {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const indexable = !noIndex && !(pathname === "/" && params.has("catalog"));
  const heading = title ?? (titleKey ? t(titleKey) : "");
  const pageTitle = heading ? `${heading} | GOLDfren` : t("site_title");
  const summary = description ?? t(descriptionKey || "seo.catalog_description");
  const canonical = new URL(catalogOrigin);
  canonical.pathname = canonicalPath || pathname.replace(/\/+$/, "") || "/";
  // Unfiltered pages have different product links. Filter and sort URLs point to the listing.
  const filtered = ["filters", "sort", "size", "category", "search"].some((key) => params.has(key));
  const page = Number(params.get("page"));
  if (paginated && !filtered && Number.isInteger(page) && page > 1 && page <= 2 ** 31 - 1) {
    canonical.searchParams.set("page", String(page));
  }
  const canonicalUrl = canonical.href;

  useEffect(() => {
    const descriptionTag = document.querySelector('meta[name="description"]');
    const robotsTag = document.querySelector('meta[name="robots"]');
    const originalTitle = document.title;
    const originalDescription = descriptionTag.content;
    const originalRobots = robotsTag.content;
    const link = document.createElement("link");

    document.title = pageTitle;
    descriptionTag.content = summary;
    robotsTag.content = indexable ? "index, follow" : "noindex, follow";
    if (indexable) {
      link.rel = "canonical";
      link.href = canonicalUrl;
      document.head.append(link);
    }

    return () => {
      document.title = originalTitle;
      descriptionTag.content = originalDescription;
      robotsTag.content = originalRobots;
      link.remove();
    };
  }, [canonicalUrl, indexable, pageTitle, summary]);

  return null;
}
