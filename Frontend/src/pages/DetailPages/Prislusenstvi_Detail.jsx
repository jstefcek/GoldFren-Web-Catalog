import { catalogApi } from "../../services/apiClient";
import Hadicka_Layout from "../../components/DetailsPages/Prislusenstvi_Layout";

function prislusenstvi_detail() {
  return (
    <div className="container mx-auto">
      <Hadicka_Layout category="prislusenstvi_detail" apiUrl={catalogApi("prislusenstvi/")} />
    </div>
  );
}

export default prislusenstvi_detail;