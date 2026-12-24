import { catalogApi } from "../../services/apiClient";
import Kotouc_Layout from "../../components/DetailsPages/Kotouc_Layout"

function kotouc_detail({ variant = false }) {
  return (
    <div className="container mx-auto">
      <Kotouc_Layout category="kotouc_detail" apiUrl={catalogApi(variant ? "kotouce/variants/" : "kotouce/")} />
    </div>
  );
}

export default kotouc_detail;