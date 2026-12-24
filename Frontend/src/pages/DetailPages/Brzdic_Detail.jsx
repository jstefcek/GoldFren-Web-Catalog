import { catalogApi } from "../../services/apiClient";
import Brzdice_Layout from "../../components/DetailsPages/Brzdice_Layout";

function brzdic_detail() {
  return (
    <div className="container mx-auto">
      <Brzdice_Layout category="brzdic_detail" apiUrl={catalogApi("brzdice/")} />
    </div>
  );
}

export default brzdic_detail;