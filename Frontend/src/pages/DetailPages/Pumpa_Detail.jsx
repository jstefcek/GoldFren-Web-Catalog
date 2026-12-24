import { catalogApi } from "../../services/apiClient";
import Hadicka_Layout from "../../components/DetailsPages/Pumpa_Layout";

function pumpa_detail() {
  return (
    <div className="container mx-auto">
      <Hadicka_Layout category="pumpa_detail" apiUrl={catalogApi("pumpy/")} />
    </div>
  );
}

export default pumpa_detail;