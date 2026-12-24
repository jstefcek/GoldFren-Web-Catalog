import { dialogColumnsConfig } from "../../config/ColumnConfigs/EditDialog_Config";
import { transformFormData } from "../../config/DataTransormation/EditDialog_Transformation";
import CatalogRecordDialog from "./CatalogRecordDialog";

export default function CustomEditDialog({ category, rowData, recordLabel, dialogTitle, access_token, loadingError, onRetry, onClose, onSuccess }) {
  const config = dialogColumnsConfig[category];
  if (!config) return null;
  return (
    <CatalogRecordDialog
      mode="edit" config={config} category={category} rowData={rowData} token={access_token} transform={transformFormData}
      title={dialogTitle} description={recordLabel} loadingError={loadingError} onRetry={onRetry}
      onClose={onClose} onSuccess={onSuccess}
    />
  );
}
