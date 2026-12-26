import { addMediaUrls } from "../hooks/UseCatalogQuery";

const materialParts = ["plech_a", "plech_b", "izolator_a", "izolator_b", "segment_a", "segment_b"];

export function editableProduct(row, category) {
  const product = addMediaUrls(row, category);
  if (category === "adaptery") product.roztec_brzdice = row.roztec_brzdic;
  if (category === "kotouce") {
    Object.assign(product, {
      vnejsi_prumer: row.od, roztecny_prumer: row.hd, vnitrni_prumer: row.id, tloustka: row.thk,
    });
  }
  if (category === "desticky") {
    product.material_text = row.material;
    for (const part of materialParts) {
      for (const field of ["material", "tloustka", "matrice"]) {
        product[`material_${part}_${field}`] = row[`${part}_${field}`];
      }
    }
  }
  return product;
}

