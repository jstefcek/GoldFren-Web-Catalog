import { useEffect, useState } from "react";
import { Car, Bike, Plane, AlertCircle, Loader2 } from "lucide-react";
import { useParams } from "react-router-dom";
import { useProductDetail } from "../../hooks/UseCatalogQuery";
import { catalogApi } from "../../services/apiClient";
import { useTranslation } from "react-i18next";
import { NavigationStrip } from "../ui/Custom_NavigationStrip";
import PublicDataGrid from "../DataGrid/public/PublicDataGrid";
import DetailImage from "../ui/Custom_DetailImage";
import { trackSortimentItemView } from '../../utils/GoogleAnalytics';

export default function BrakePadDetail({ category = "", apiUrl = null }) {
  // Get the ID from the URL
  const { id } = useParams();

  // Validate that ID is a number
  const productId = Number(id);
  const isValidId = /^\d+$/.test(id || "") && productId > 0 && productId <= 2 ** 31 - 1;

  // Track if ID of item is valid
  useEffect(() => {
    if (!isValidId) return;
    const Category = "Kotouce";
    trackSortimentItemView({ Category, id });
  }, [apiUrl, id, isValidId]);

  // State for controlling vehicle compatibility loading
  const [showVehicles, setShowVehicles] = useState(false);
  const { t } = useTranslation();

  // Call API to get data
  const path = category && apiUrl && isValidId ? apiUrl + productId : null;
  const { data: kotoucData, isPending, isError, refetch } = useProductDetail(path, category);
  const loading = path && isPending;
  const error = isError ? t("error.loading_failed") : !path && t("error.invalid_id");

  // Helper function to safely display data with fallbacks
  const displayData = (data, fallback = "-") => {
    return data || fallback;
  };

  // Handle loading state
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <Loader2 className="h-8 w-8 text-red-600 animate-spin mb-4" />
        <p className="text-gray-700">
          {t("loading.data") || "Loading data..."}
        </p>
      </div>
    );
  }

  // Handle error or invalid ID
  if (error || !isValidId) {
    return (
      <div className="p-6 w-full mb-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-start">
          <AlertCircle className="h-6 w-6 text-red-600 mr-4 flex-shrink-0 mt-1" />
          <div>
            <h2 className="text-lg font-medium text-red-700 mb-2">
              {t("error.title") || "Error"}
            </h2>
            <p className="text-red-600">
              {error || t("error.invalid_id") || "Invalid product ID"}
            </p>
            {isError && (
              <button type="button" className="mt-3 rounded border border-red-500 px-4 py-2 hover:bg-red-100" onClick={() => refetch()}>
                {t("error.retry")}
              </button>
            )}
            <button
              onClick={() => window.history.back()}
              className="mt-4 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-md transition-colors"
            >
              {t("error.btn_go_back") || "Go Back"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-4 w-full mb-8">
      {/* Top navigation strip */}
      <NavigationStrip
        to="/kotouce"
        label={t("back_to_list") || "Back to list"}
        description="kotouce_title"
      />

      {/* Page title */}
      <h1 className="text-3xl font-bold text-gray-800 mb-4 mt-8">
        {t("kotouc_title")} - {displayData(kotoucData.cislo_dilu)}
      </h1>

      {/* Top sections in a grid */}
      <div className="flex flex-col lg:flex-row gap-8 mb-8">
        {/* Image and vector drawing */}
        <div className="lg:w-full rounded-lg shadow border border-gray-200 bg-white p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Image */}
            <DetailImage
              title={t("datagrid.picture")}
              imageUrl={kotoucData.obrazek}
              altText={`Brake disc image for ${displayData(
                kotoucData.cislo_dilu
              )}`}
              noImageText={t("datagrid.no_image") || "No image available"}
            />

            {/* Technical Drawing */}
            <DetailImage
              title={t("datagrid.vektor")}
              imageUrl={kotoucData.vektor}
              altText={`Brake disc technical image for ${displayData(
                kotoucData.cislo_dilu
              )}`}
              noImageText={t("datagrid.no_image") || "No image available"}
            />
          </div>
        </div>
      </div>

      {/* Third section */}
      <div className="flex flex-col lg:flex-row gap-8 mb-8">
        {/* Product details */}
        <div className="lg:w-full rounded-lg shadow border border-gray-200 bg-white p-8">
          <div className="bg-gray-50 p-4 rounded-md">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Type */}
              <div>
                <h3 className="text-lg font-medium mb-2">
                  {t("datagrid.type")}
                </h3>
                <p className="text-gray-700">{displayData(kotoucData.typ)}</p>
              </div>

              {/* Note */}
              <div>
                <h3 className="text-lg font-medium mb-2">
                  {t("datagrid.pocet_der")}
                </h3>
                <p className="text-gray-700">
                  {displayData(kotoucData.poznamka)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Competition details */}
        <div className="lg:w-full rounded-lg shadow border border-gray-200 bg-white p-8">
          <div className="bg-gray-50 p-4 rounded-md">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Braking */}
              <div>
                <h3 className="text-lg font-medium mb-2">Braking</h3>
                <p className="text-gray-700">
                  {displayData(kotoucData.konkurence_braking)}
                </p>
              </div>

              {/* NGBrakes */}
              <div>
                <h3 className="text-lg font-medium mb-2">NGBrakes</h3>
                <p className="text-gray-700">
                  {displayData(kotoucData.konkurence_ngbrakes)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Third section */}
      <div className="flex flex-col lg:flex-row gap-8 mb-8">
        {/* Product dimension details */}
        <div className="lg:w-full rounded-lg shadow border border-gray-200 bg-white p-6">
          <div className="bg-gray-50 p-4 rounded-md">
            <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 md:grid-cols-4 gap-6">
              {/* Outer diameter */}
              <div>
                <h3 className="text-lg font-medium mb-2">
                  {t("datagrid.outer_diameter")}
                </h3>
                <p className="text-gray-700">
                  {displayData(kotoucData.vnejsi_prumer)}
                </p>
              </div>

              {/* Pitch diameter */}
              <div>
                <h3 className="text-lg font-medium mb-2">
                  {t("datagrid.pitch_diameter")}
                </h3>
                <p className="text-gray-700">
                  {displayData(kotoucData.roztecny_prumer)}
                </p>
              </div>

              {/* Inner diameter */}
              <div>
                <h3 className="text-lg font-medium mb-2">
                  {t("datagrid.inside_diameter")}
                </h3>
                <p className="text-gray-700">
                  {displayData(kotoucData.vnitrni_prumer)}
                </p>
              </div>

              {/* Thickness */}
              <div>
                <h3 className="text-lg font-medium mb-2">
                  {t("datagrid.thickness")}
                </h3>
                <p className="text-gray-700">
                  {displayData(kotoucData.tloustka)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Vehicle Compatibility Section */}
      <div className="rounded-lg shadow border border-gray-200 bg-white p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
          <h2 className="text-xl font-semibold text-gray-700">
            {t("datagrid.compatible_vehicles")}
          </h2>
          {!showVehicles && (
            <button
              onClick={() => setShowVehicles(true)}
              className="bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-md transition-colors flex items-center gap-2 cursor-pointer"
              disabled={!isValidId}
            >
              <span>
                {t("datagrid.load_vehicles") || "Load Compatible Vehicles"}
              </span>
            </button>
          )}
        </div>

        {showVehicles ? (
          <div className="mt-4">
            <PublicDataGrid
              category="kotouc_vozidla"
              catalogPath={catalogApi(`kotouce/${kotoucData.id}/compatibility/`)}
            />
          </div>
        ) : (
          <div className="h-40 flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-md">
            <div className="flex items-center mb-4">
              <Car className="h-8 w-8 mr-4 text-gray-500" />
              <Bike className="h-8 w-8 mr-4 text-gray-500" />
              <Plane className="h-8 w-8 text-gray-500" />
            </div>
            <p className="text-gray-500 text-center max-w-md">
              {t("datagrid.vehicle_notload_text") ||
                "Click the button above to load compatible vehicle information"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
