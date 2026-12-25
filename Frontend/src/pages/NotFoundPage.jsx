import { ArrowLeft, ArrowRight, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import PageMetadata from "../components/Catalog/PageMetadata";
import PageHeading from "../components/ui/PageHeading";
import { Button } from "../components/ui/shadcn/button";
import { Card } from "../components/ui/shadcn/card";
import { homeLink, sortimentLink } from "../layouts/HeaderConfig/menuItemsConfig";

const dashboard = { path: "/admin/dashboard", label: "admin:admin.layout.dashboard_text" };
const messages = "catalog.not_found.";

export default function NotFound({ category, admin = false, recovery }) {
  const { t } = useTranslation();
  const primary = admin ? recovery ?? dashboard : category ?? sortimentLink;
  const secondary = admin ? recovery && dashboard : category ? sortimentLink : homeLink;
  const title = t(messages + (category ? "product_title" : "title"));
  const description = t(messages + (admin ? "admin_message" : category ? "product_message" : "message"));
  const isReturn = admin || Boolean(category);

  return (
    <section aria-labelledby="not-found-title" className={admin ? "mx-auto max-w-xl px-4 py-6 sm:py-8" : "mx-auto max-w-2xl px-4 py-10 sm:py-16"}>
      <PageMetadata title={title} description={description} noIndex />
      <Card className={admin ? "border-t-3 border-t-brand p-4 sm:p-5" : "border-t-4 border-t-brand p-5 sm:p-8"}>
        <PageHeading
          variant="plain"
          id="not-found-title"
          eyebrow="404"
          title={title}
          description={description}
          leading={<SearchX aria-hidden="true" className="size-5 text-brand" />}
        />
        <div className={admin ? "mt-4 flex flex-wrap gap-2" : "mt-6 flex flex-wrap gap-2"}>
          <Button asChild size={admin ? "sm" : "default"}>
            <Link to={primary.path}>
              {isReturn && <ArrowLeft aria-hidden="true" />}
              {t(primary.label)}
              {!isReturn && <ArrowRight aria-hidden="true" />}
            </Link>
          </Button>
          {secondary && <Button asChild variant="outline" size={admin ? "sm" : "default"}><Link to={secondary.path}>{t(secondary.label)}</Link></Button>}
        </div>
      </Card>
    </section>
  );
}
