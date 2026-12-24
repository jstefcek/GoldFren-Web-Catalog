import { dialogColumnsConfig } from "../../config/ColumnConfigs/AddDialog_Config";
import { transformFormData } from "../../config/DataTransormation/AddDialog_Transformation";
import CatalogRecordDialog from "./CatalogRecordDialog";

export default function CustomAddDialog({ category, access_token, onClose, onSuccess }) {
  const config = dialogColumnsConfig[category];
  if (!config) return null;
  return (
    <CatalogRecordDialog
      mode="add" config={config} category={category} token={access_token} transform={transformFormData}
      onClose={onClose} onSuccess={onSuccess}
    />
  );
}
