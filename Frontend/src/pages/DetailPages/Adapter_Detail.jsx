import { catalogApi } from "../../services/apiClient";
import Adapter_Layout from "../../components/DetailsPages/Adapter_Layout";

function adapter_detail() {
  return (
    <div className="container mx-auto">
      <Adapter_Layout category="adapter_detail" apiUrl={catalogApi("adaptery/")} />
    </div>
  );
}

export default adapter_detail;