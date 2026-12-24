import { lazy, Suspense } from "react";
import { RouteLoading } from "../../../utils/RouteState";

// Load the table code when a catalog grid is shown.
const CatalogGrid = lazy(() => import("../shared/CatalogGrid"));

export default function PublicDataGrid(props) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <CatalogGrid {...props} />
    </Suspense>
  );
}
