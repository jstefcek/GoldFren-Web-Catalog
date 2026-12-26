import { dialogColumnsConfig } from "../../config/ColumnConfigs/EditDialog_Config";
import { transformFormData } from "../../config/DataTransormation/EditDialog_Transformation";
import CatalogRecordDialog from "./CatalogRecordDialog";

export default function CustomEditDialog({
  category, rowData, recordLabel, dialogTitle, access_token, loadingError, onRetry, onClose, onSuccess,
  readOnlyFields = [],
}) {
  const categoryConfig = dialogColumnsConfig[category];
  if (!categoryConfig) return null;
  const config = readOnlyFields.length ? {
    ...categoryConfig,
    fields: categoryConfig.fields.map((field) => readOnlyFields.includes(field.key) ? { ...field, editable: false } : field),
  } : categoryConfig;
  const transform = (...args) => {
    const data = transformFormData(...args);
    for (const key of readOnlyFields) delete data[key];
    return data;
  };
  return (
    <CatalogRecordDialog
      mode="edit" config={config} category={category} rowData={rowData} token={access_token} transform={transform}
      title={dialogTitle} description={recordLabel} loadingError={loadingError} onRetry={onRetry}
      onClose={onClose} onSuccess={onSuccess}
    />
  );
}
