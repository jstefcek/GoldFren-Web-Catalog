import { isFileObject } from "../utils/utils";
import { apiUrl, catalogApi } from "../services/apiClient";

export async function uploadImage(file, sortiment, file_type, componentId, access_token) {
  // Skip if no file
  if (!isFileObject(file)) return;

  // Prepare form data
  const formData = new FormData();
  formData.append('sortiment', sortiment);
  formData.append('file_type', file_type);
  formData.append('component_id', componentId);
  formData.append('file_object', file);

  // Send request with data
  const response = await fetch(apiUrl(catalogApi("image/")), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${access_token}`,
    },
    body: formData
  });

  // Check for errors
  if (!response.ok) {
    throw new Error(`Image upload failed: ${response.statusText}`);
  }

  return await response.json();
}
