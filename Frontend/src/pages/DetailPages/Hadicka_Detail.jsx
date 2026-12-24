import { catalogApi } from "../../services/apiClient";
import Hadicka_Layout from "../../components/DetailsPages/Hadicka_Layout";

function hadicka_detail() {
  return (
    <div className="container mx-auto">
      <Hadicka_Layout category="hadicka_detail" apiUrl={catalogApi("hadicky/")} />
    </div>
  );
}

export default hadicka_detail;