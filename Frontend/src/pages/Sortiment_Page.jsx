import PublicDataGrid from "../components/DataGrid/public/PublicDataGrid"
import { useTranslation } from 'react-i18next';
import { trackTopSortimentCategory } from '../utils/GoogleAnalytics';
import { useEffect } from "react";
import { catalogApi } from "../services/apiClient";

function Sortiment_Page({ sortiment_category }) {
  // Translation hook
  const { t } = useTranslation();

  // Track category viewed
  useEffect(() => {
    trackTopSortimentCategory({ sortiment_category });
  }, [sortiment_category]);

  // Build page title for translation
  const titleKey = `${sortiment_category}_title`;

  return (
    <div className="container mx-auto">
      <h1 className="text-4xl font-bold mb-4 ml-4 sm:ml-6 text-left mt-8">{t(titleKey)}</h1>
      <div className="p-4 md:p-6">
        <PublicDataGrid category={sortiment_category} catalogPath={catalogApi(`${sortiment_category}/`)} />
      </div>
    </div>
  );
}

export default Sortiment_Page;